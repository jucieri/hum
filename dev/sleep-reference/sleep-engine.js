/* hum Sleep engine — reference implementation for DESIGN §8.11 (Sleep v10).
   "current"   = the shipped Sleep recipe (src/audio/recipes/sleep.ts), unchanged, including its flaws:
                 detuned oscillator pairs (beat dropouts every ~4.5 s) and a 6 s noise loop.
   "candidate" = Sleep v10 (approved 2026-10-15 with the 星光 motif): v9's opening and base (layers that build at
                 their own speeds, stage pads, slow re-voicing), with a foreground of voices that take turns all night:
                 the high line, a warm vocal pad and occasional flavour (a distant star echo, a warm low swell).
                 Sea, wind and the quiet noise layers come from real recordings when G.rec is loaded (opts.real
                 = false, or no recordings, falls back to the synthetic beds).
   Everything is synthesized in real time except the sea and wind beds of v10, which play the two recordings in
   rec/ (sources and licences in rec/SOURCES.md). */
const HumSleep = (() => {
  'use strict';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, k) => a + (b - a) * clamp(k, 0, 1);
  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const KEYS = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
  const SC = { maj: [0, 2, 4, 7, 9], min: [0, 3, 5, 7, 10] };
  const deg = (s, i) => s[((i % s.length) + s.length) % s.length] + 12 * Math.floor(i / s.length);
  function rng(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  /* Both versions are compared with the same night-time parameters. */
  const NIGHT = { zh: '深夜', tempo: 0.84, bright: 0.75 };

  function noiseBuf(ctx, kind, seed, seconds = 6, rate = ctx.sampleRate) {
    const sr = rate, len = Math.round(sr * seconds), N = 4096, b = ctx.createBuffer(2, len, sr);
    for (let c = 0; c < 2; c++) {
      const r = rng(seed + 100 * (c + 1)), tmp = new Float32Array(len + N);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, last = 0;
      for (let i = 0; i < len + N; i++) {
        const w = r() * 2 - 1;
        if (kind === 'white') tmp[i] = w * 0.5;
        else if (kind === 'pink') {
          b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852;
          b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
          tmp[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11; b6 = w * 0.115926;
        } else { last = (last + 0.02 * w) / 1.02; tmp[i] = last * 3.5; }
      }
      const d = b.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = i < N ? tmp[i] * (i / N) + tmp[len + i] * (1 - i / N) : tmp[i];
    }
    return b;
  }
  /* Exponentially decaying stereo noise impulse; seeded so renders repeat exactly. */
  function impulse(ctx, sec, decay, seed) {
    const sr = ctx.sampleRate, len = Math.floor(sr * sec), b = ctx.createBuffer(2, len, sr);
    for (let c = 0; c < 2; c++) {
      const r = rng(seed + c), d = b.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (r() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return b;
  }

  function createGraph(ctx) {
    const master = ctx.createGain(); master.gain.value = 0;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.knee.value = 10; comp.ratio.value = 3; comp.attack.value = 0.01; comp.release.value = 0.4;
    const analyser = ctx.createAnalyser(); analyser.fftSize = 1024;
    master.connect(comp); comp.connect(analyser); analyser.connect(ctx.destination);
    /* Shipped room: 3.4 s. */
    const verb = ctx.createConvolver(); verb.buffer = impulse(ctx, 3.4, 2.8, 4);
    const damp = ctx.createBiquadFilter(); damp.type = 'lowpass'; damp.frequency.value = 4200;
    const vg = ctx.createGain(); vg.gain.value = 0.75;
    verb.connect(damp); damp.connect(vg); vg.connect(master);
    /* Candidate hall: 30 ms pre-delay, 6.5 s tail, darker damping. */
    const pre = ctx.createDelay(0.1); pre.delayTime.value = 0.03;
    const hall = ctx.createConvolver(); hall.buffer = impulse(ctx, 6.5, 3.4, 40);
    const hdamp = ctx.createBiquadFilter(); hdamp.type = 'lowpass'; hdamp.frequency.value = 3200;
    const hlow = ctx.createBiquadFilter(); hlow.type = 'highpass'; hlow.frequency.value = 120;
    const hg = ctx.createGain(); hg.gain.value = 0.7;
    pre.connect(hall); hall.connect(hdamp); hdamp.connect(hlow); hlow.connect(hg); hg.connect(master);
    const bufs = { white: noiseBuf(ctx, 'white', 1), pink: noiseBuf(ctx, 'pink', 2), brown: noiseBuf(ctx, 'brown', 3) };
    /* v3 noise source material: one 13 s buffer per colour at 24 kHz (the beds are low-passed far below 12 kHz).
       It is never looped as a whole: M.noiseBed plays random segments of it, so there is no repeat period. */
    const seg = { pink: noiseBuf(ctx, 'pink', 12, 13, 24000), brown: noiseBuf(ctx, 'brown', 13, 13, 24000), white: noiseBuf(ctx, 'white', 14, 13, 24000) };
    return { ctx, master, analyser, verb, hall: pre, bufs, seg, td: new Float32Array(1024) };
  }

  function makeModule(G, which, seed, opts = {}) {
    const ctx = G.ctx, ph = NIGHT, t0 = ctx.currentTime;
    /* Per-recipe processing. v3: 6.5 s hall + gentle output tone (its noise beds use M.noiseBed, below). */
    const FX = { current: { hall: false }, candidate: { hall: true } }[which];
    const M = { which, seed, alive: true, nodes: [], seqs: [], timer: 0, rand: rng(seed), events: opts.events || [],
      state: { chord: '', phase: '', notes: 0 }, ageOffset: opts.ageOffset || 0, t0, opts };
    /* Optional event trace for tests (opts.trace = []): note on/off, chord changes and bells, in schedule order. */
    M.log = (e) => { if (opts.trace) opts.trace.push(e); };
    M.r = (a, b) => a + (b - a) * M.rand();
    M.pick = (arr) => arr[Math.floor(M.rand() * arr.length)];
    M.age = (t) => t - t0 + M.ageOffset;
    M.dry = ctx.createGain(); M.wet = ctx.createGain();
    M.dry.gain.value = 0; M.wet.gain.value = 0;
    M.trim = ctx.createGain(); M.trim.gain.value = opts.trim || 1;
    if (FX.hall) {
      /* Gentle output tone: remove sub-rumble, soften digital top end. */
      const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 28; hp.Q.value = 0.6;
      const hs = ctx.createBiquadFilter(); hs.type = 'highshelf'; hs.frequency.value = 7000; hs.gain.value = -3;
      M.dry.connect(hp); hp.connect(hs); hs.connect(M.trim);
      M.wet.connect(G.hall);
    } else {
      M.dry.connect(M.trim);
      M.wet.connect(G.verb);
    }
    M.trim.connect(opts.output || G.master);
    const L = {};
    for (const k of ['amb', 'harm', 'mel', 'bass']) {
      const d = ctx.createGain(), w = ctx.createGain(); d.connect(M.dry); w.connect(M.wet); L[k] = { d, w };
    }
    const lfo = (rate, depth, param, phase = 0) => {
      const l = ctx.createOscillator(); l.frequency.value = rate;
      const g = ctx.createGain(); g.gain.value = depth; l.connect(g); g.connect(param);
      l.start(ctx.currentTime + phase); M.nodes.push(l); return l;
    };
    const pan = (node, p) => { if (!ctx.createStereoPanner || !p) return node; const s = ctx.createStereoPanner(); s.pan.value = p; node.connect(s); return s; };
    const out = (node, wet, layer) => { node.connect(L[layer].d); if (wet > 0) { const s = ctx.createGain(); s.gain.value = wet; node.connect(s); s.connect(L[layer].w); } };
    const rx = (m) => clamp((m - 38) / 54, 0.08, 0.92);
    M.ctx = ctx; M.G = G; M.out = out; M.panNode = pan;
    const envelope = (g, t, dur, level, attack, release) => {
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + attack);
      g.gain.setValueAtTime(level, Math.max(t + attack, t + dur - release)); g.gain.linearRampToValueAtTime(0, t + dur);
    };

    /* Shipped noise bed: the shared 6 s buffer looped, so its texture repeats every 6 s (kept as shipped). */
    M.noise = (kind, o = {}) => {
      const { level = 0.05, type = 'lowpass', freq = 800, q = 0.5, lfoRate = 0, lfoDepth = 0, wet = 0.1, layer = 'amb' } = o;
      const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
      const g = ctx.createGain(); g.gain.value = level;
      f.connect(g); out(g, wet, layer);
      if (lfoRate) lfo(lfoRate, lfoDepth, f.frequency);
      const src = ctx.createBufferSource(); src.buffer = G.bufs[kind]; src.loop = true;
      src.connect(f); src.start(ctx.currentTime); M.nodes.push(src);
      return { f, g };
    };
    /* Non-repeating noise bed (v3): random segments of a 13 s buffer, each 6–10 s long, joined by 2 s equal-power
       crossfades. Two independent noise segments add in power, so the level stays constant through a crossfade,
       and because every segment starts at a random point there is no loop period to hear.
       A segment only ends when its successor starts: if the page's timers stall (screen locked, busy phone),
       the current segment keeps looping instead of the bed falling silent.
       The same player plays the recorded nature beds of §8.12 (with longer segments). */
    const XF = 2, upC = new Float32Array(32), downC = new Float32Array(32);
    for (let i = 0; i < 32; i++) { upC[i] = Math.sin(((i / 31) * Math.PI) / 2); downC[i] = Math.cos(((i / 31) * Math.PI) / 2); }
    M.noiseBed = (kind, o = {}) => {
      const { level = 0.05, type = 'lowpass', freq = 800, q = 0.5, wet = 0.1, layer = 'amb', from = null, until = null } = o;
      const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
      const g = ctx.createGain(); g.gain.value = level;
      const d = ctx.createGain(); // post gain, free for a recipe to duck the bed
      f.connect(g); g.connect(d); out(d, wet, layer);
      const buf = G.seg[kind];
      let len = 8, cur = null;
      M.nodes.push({ stop: () => { if (cur) cur.src.stop(); } }); // module stop ends whichever segment is playing
      /* from / until (optional): a layer that only exists for part of the night starts its first segment at
         `from` and stops for good at `until` (its own gain must already be down by then). */
      M.seq((t) => {
        if (from !== null && t < from - 1e-6) { len = from - t; return; }
        if (until !== null && t >= until) { if (cur) { cur.src.stop(t); cur = null; } len = 1e7; return; }
        len = M.r(6, 10);
        const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
        const sg = ctx.createGain(); sg.gain.value = 0; // not sounding yet; the curve starts at 0
        sg.gain.setValueCurveAtTime(upC, t, XF);
        src.connect(sg); sg.connect(f);
        src.start(t, M.r(0, buf.duration));
        src.onended = () => { try { sg.disconnect(); } catch (e) {} }; // a finished segment leaves the graph
        if (cur) { cur.sg.gain.setValueCurveAtTime(downC, t, XF); cur.src.stop(t + XF + 0.05); }
        cur = { src, sg };
      }, () => len);
      return { f, g, d };
    };
    /* Recorded beds: random segments of a decoded recording joined by equal-power crossfades, like M.noiseBed but
       with longer segments and its own crossfade length. A segment never runs past the end of the buffer unless the
       recording is marked as a seamless loop. `tap` carries the raw sum at unity level, for an envelope follower.
       Signal path: segments → tap → high-pass → shaping filter → (compressor) → level g → post gain d → out.
       One sequencer per bed, as M.noiseBed, so a recipe consumes the same random streams with or without recordings. */
    M.recBed = (buf, o = {}) => {
      const { seg = [20, 40], xf = 4, hp = 30, type = 'lowpass', freq = 1500, q = 0.5, level = 0.05, wet = 0.1, layer = 'amb',
        from = null, until = null, comp = null, loop = false, pair = false } = o;
      const up = new Float32Array(48), dn = new Float32Array(48);
      for (let i = 0; i < 48; i++) { const x = ((i / 47) * Math.PI) / 2; up[i] = Math.sin(x); dn[i] = Math.cos(x); }
      const tap = ctx.createGain();
      const h = ctx.createBiquadFilter(); h.type = 'highpass'; h.frequency.value = hp; h.Q.value = 0.5;
      const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
      const g = ctx.createGain(); g.gain.value = level;
      const d = ctx.createGain();
      tap.connect(h); h.connect(f);
      if (comp) { const c = ctx.createDynamicsCompressor(); c.threshold.value = comp.threshold; c.knee.value = comp.knee; c.ratio.value = comp.ratio; c.attack.value = comp.attack; c.release.value = comp.release; f.connect(c); c.connect(g); }
      else f.connect(g);
      g.connect(d); out(d, wet, layer);
      let len = seg[0], cur = null;
      M.nodes.push({ stop: () => { if (cur) cur.srcs.forEach((x) => { try { x.stop(); } catch (e) {} }); } });
      M.seq((t) => {
        if (from !== null && t < from - 1e-6) { len = from - t; return; }
        if (until !== null && t >= until) { if (cur) { cur.srcs.forEach((x) => { try { x.stop(t); } catch (e) {} }); cur = null; } len = 1e7; return; }
        len = M.r(seg[0], seg[1]);
        /* pair: two stretches of the recording at once (√½ each), like a longer beach; it evens out single crashes. */
        const sg = ctx.createGain(); sg.gain.value = 0;
        sg.gain.setValueCurveAtTime(up, t, xf); sg.connect(tap);
        const span = len + xf + 1, room = Math.max(0, buf.duration - span - 0.2), srcs = [];
        for (let k = 0; k < (pair ? 2 : 1); k++) {
          const src = ctx.createBufferSource(); src.buffer = buf; src.loop = loop;
          const off = loop ? M.r(0, buf.duration) : 0.1 + M.r(0, room);
          if (pair) { const pg = ctx.createGain(); pg.gain.value = Math.SQRT1_2; src.connect(pg); pg.connect(sg); } else src.connect(sg);
          src.start(t, off);
          if (!loop) src.stop(t + Math.min(span + 2, buf.duration - off)); // safety: never past the end
          srcs.push(src);
        }
        srcs[0].onended = () => { try { sg.disconnect(); } catch (e) {} };
        if (cur) { cur.sg.gain.setValueCurveAtTime(dn, t, xf); cur.srcs.forEach((x) => { try { x.stop(t + xf + 0.05); } catch (e) {} }); }
        cur = { srcs, sg, src: srcs[0] };
      }, () => len);
      return { tap, h, f, g, d };
    };
    /* Shipped pad: 2 detuned oscillators per note (±7 cents), one lowpass, linear envelope.
       The equal-amplitude pair beats; with octave/fifth voicings the nulls line up every ~4.5 s. Kept as shipped. */
    M.pad = (midis, t, dur, o = {}) => {
      const { level = 0.04, attack = 3, release = 4, type = 'triangle', cutoff = 1000, wet = 0.5, detune = 7, layer = 'harm' } = o;
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cutoff * ph.bright; f.Q.value = 0.3;
      const g = ctx.createGain(); envelope(g, t, dur, level, attack, release);
      f.connect(g); out(g, wet, layer);
      const per = 1 / Math.sqrt(midis.length * 2);
      for (const m of midis) for (const d of [-detune, detune]) {
        const osc = ctx.createOscillator(); osc.type = type; osc.frequency.value = mtof(m); osc.detune.value = d;
        const og = ctx.createGain(); og.gain.value = per; osc.connect(og); og.connect(f);
        osc.start(t); osc.stop(t + dur + 0.1);
      }
    };
    M.pluck = (m, t, o = {}) => {
      const { level = 0.06, decay = 1.8, type = 'triangle', wet = 0.45, cutoff = 2600, harm = 0, ratio = 2, layer = 'mel' } = o;
      const osc = ctx.createOscillator(); osc.type = type; osc.frequency.value = mtof(m);
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cutoff;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(level, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
      osc.connect(f); f.connect(g);
      out(pan(g, o.pan === undefined ? M.r(-0.5, 0.5) : o.pan), wet, layer);
      if (harm) { const o2 = ctx.createOscillator(); o2.type = 'sine'; o2.frequency.value = mtof(m) * ratio; const h = ctx.createGain(); h.gain.value = harm; o2.connect(h); h.connect(f); o2.start(t); o2.stop(t + decay * 0.6); }
      osc.start(t); osc.stop(t + decay + 0.05);
      M.state.notes++;
      if (o.ripple !== false) { M.events.push({ at: t, x: rx(m), y: 0.28 + M.rand() * 0.44 }); if (M.events.length > 80) M.events.shift(); }
    };
    /* Sequencers. Each has its own random stream derived from the seed, and pump() runs steps from all
       sequencers in time order. Together this makes a seed sound the same however the scheduler is driven
       (120 ms ticks in real time, one long pump offline), and a sequencer that reads another one's state
       (bells read the current chord) always sees the state at its own step time. */
    M.seq = (step, dur) => {
      const k = M.seqs.length;
      const s = { next: t0 + 0.15, i: 0, step, dur, rand: rng((Math.imul(seed ^ 0x5bd1e995, 0x9e3779b1) + Math.imul(k + 1, 0x85ebca6b)) >>> 0) };
      M.seqs.push(s); M.pump(t0 + 1.2);
    };
    M.pump = (until) => {
      if (!M.alive) return;
      const base = M.rand;
      for (;;) {
        let s = null;
        for (const q of M.seqs) if (q.next < until && (!s || q.next < s.next)) s = q;
        if (!s) break;
        M.rand = s.rand;
        s.step(s.next, s.i++); s.next += Math.max(0.04, s.dur(s.i));
      }
      M.rand = base;
    };
    M.run = () => { M.timer = setInterval(() => M.pump(ctx.currentTime + 1.2), 120); };
    M.fadeIn = (s) => { const t = ctx.currentTime; for (const g of [M.dry, M.wet]) { g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(1, t + s); } };
    M.stop = (s = 2) => {
      M.alive = false; clearInterval(M.timer);
      const t = ctx.currentTime;
      for (const g of [M.dry, M.wet]) { g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0, t + s); }
      setTimeout(() => { M.nodes.forEach((n) => { try { n.stop(); } catch (e) {} }); try { M.trim.disconnect(); } catch (e) {} }, (s + 0.4) * 1000);
    };
    /* Stems for analysis: opts.parts = ['pad', 'bass', 'bells', 'noise'] keeps only those parts audible.
       Muted parts are still scheduled (same random draws), so every stem comes from the same piece. */
    const parts = opts.parts || (opts.noBells ? ['pad', 'bass', 'noise'] : null);
    M.part = (p) => (!parts || parts.includes(p) ? 1 : 0);
    RECIPES[which](M, ph);
    return M;
  }

  const RECIPES = {
    /* Shipped Sleep (src/audio/recipes/sleep.ts), density 1. ageOffset only shifts its 20-minute fade. */
    current(M, ph) {
      const t0 = M.t0, a0 = M.ageOffset;
      const root = M.pick([45, 43, 46, 41]), beat = 60 / (M.bpm = Math.round(40 * ph.tempo));
      M.key = KEYS[root % 12] + ' 小调';
      const P = { noise: M.part('noise'), pad: M.part('pad'), bells: M.part('bells') }; // stems for analysis only
      const n = M.noise('brown', { level: lerp(0.18, 0.1, a0 / 1200) * P.noise, freq: 320, lfoRate: 0.03, lfoDepth: 80, wet: 0.05 });
      if (a0 < 1200) { n.g.gain.setValueAtTime(lerp(0.18, 0.1, a0 / 1200) * P.noise, t0 + 3); n.g.gain.linearRampToValueAtTime(0.1 * P.noise, t0 + 1200 - a0); }
      M.state.chord = '同一个和弦';
      M.state.phase = '不分阶段';
      M.seq((t) => M.pad([-12, -5, 0, 7].map((x) => root + x), t, beat * 16, { level: 0.03 * P.pad + 1e-6, attack: 6, release: 7, cutoff: 480, type: 'sine', wet: 0.6 }), () => beat * 12);
      M.seq((t) => {
        const fade = Math.max(0.3, 1 - M.age(t) / 1200);
        if (M.rand() < 0.6) M.pluck(root + 12 + deg(SC.min, Math.floor(M.r(0, 6))), t, { type: 'sine', level: 0.025 * fade * P.bells + 1e-6, decay: 5, wet: 0.8, cutoff: 1500 });
      }, () => beat * M.pick([4, 6, 8]));
    },

    /* Sleep v10 — v9's opening and base, with the foreground of v8 made richer: voices that take turns all night.
       Lessons from listening to v9: the opening is better (pad first, stars at 4 s); everything after it was too flat.
       Copying the reference app's skeleton (fewer roles later, long rests, quiet stage handovers) does not work for
       synthesized layers: its roles are long recordings that move inside, ours are simple, so taking roles away left
       one pad. The slow background changes (wind, handovers, re-voicing) were barely audible; the variety the ear
       follows comes from the main synth voices alternating in the foreground.
       v10 rules:
       - Opening, sea, breathing pad (with its stage pads and 10–14 min re-voicing) as v9; the wind is now audible but
         light, with clearer gusts.
       - Foreground conductor (see below): the high line, a warm vocal pad and occasional flavour take turns, with a
         hand-over or a short stretch of base only between them; at most two at once; base-only stretches at most
         35 s in the first 20 min, 60 s up to 40 min, 90 s after that; the same kind rarely twice, never three times.
       - Key, tuning (just intonation, major pentatonic, no sixth in the moving voices), timbres of pad, line and
         stars unchanged. */
    candidate(M, ph) {
      const ctx = M.ctx, t0 = M.t0, a0 = M.age(t0);
      const root = M.pick([50, 51, 53, 48]); // pad root: D3, E♭3, F3 or C3
      const f0 = mtof(root);
      M.bpm = 0;
      M.key = KEYS[root % 12] + ' 大调 · 纯律';
      const STAGE = (a) => (a < 1200 ? 1 : a < 2400 ? 2 : 3);
      const NAME = ['', '入睡准备', '慢慢沉下', '平稳维持'];
      const JI = { 0: 1, 2: 9 / 8, 4: 5 / 4, 7: 3 / 2, 9: 5 / 3 };
      const hz = (semi) => { const pc = ((semi % 12) + 12) % 12, oct = Math.floor(semi / 12); if (!(pc in JI)) throw new Error('not pentatonic: ' + semi); return f0 * JI[pc] * Math.pow(2, oct); };
      const P = { noise: M.part('noise'), env: M.part('env'), pad: M.part('pad'), upper: M.part('upper'), voice: M.part('voice'), flavour: M.part('flavour'), stars: M.part('stars') };
      const motifId = clamp((M.opts && M.opts.motif) | 0, 0, 2);
      const at = (age) => t0 + age - a0; // context time at which the session reaches a given age
      const T20 = at(1200), T40 = at(2400);

      const bus = (wet, layer, hp, lp) => {
        const h = ctx.createBiquadFilter(); h.type = 'highpass'; h.frequency.value = hp; h.Q.value = 0.5;
        const l = ctx.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = lp; l.Q.value = 0.6;
        const g = ctx.createGain(); h.connect(l); l.connect(g); M.out(g, wet, layer); return { input: h, lp: l, g };
      };
      const panTo = (node, p, dest) => { if (ctx.createStereoPanner) { const s = ctx.createStereoPanner(); s.pan.value = p; node.connect(s); s.connect(dest); return s; } node.connect(dest); return null; };
      const up = new Float32Array(48), down = new Float32Array(48);
      for (let i = 0; i < 48; i++) { const x = ((i / 47) * Math.PI) / 2; up[i] = Math.sin(x); down[i] = Math.cos(x); }
      const scaled = (c, k) => c.map((v) => v * k);

      /* ---------- the sea: there from the first second ----------
         With recordings (G.rec, the default since the user approved v10): a real surf recording, two stretches of it
         at once (a longer beach), low-passed (1.2 kHz, darker later in the night) and gently compressed so single
         crashes do not jump out; the pad follows the recording's own waves through an envelope follower. Without them: v8's brown-noise sea with synthetic surges. */
      const FOLLOW_K = 118; // 0.6 / the recording's envelope swing (std of the smoothed rectified signal ≈ 0.0051)
      const REAL = !!(M.G.rec && M.G.rec.waves && M.G.rec.wind) && !(M.opts && M.opts.real === false);
      M.real = REAL;
      const RL = { ocean: 0.414, wind: 0.123, far: 0.25, air: 0.043 }; // recording levels, set so each matches the synthetic layer it replaces
      const OCEAN_COMP = { threshold: -40, knee: 10, ratio: 3.5, attack: 0.25, release: 1.5 };
      const ocean = REAL ? M.recBed(M.G.rec.waves, { seg: [20, 40], xf: 4, hp: 40, freq: 1200, q: 0.5, level: 0.0001, wet: 0.08, comp: OCEAN_COMP, pair: true })
        : M.noiseBed('brown', { level: 0.0001, freq: 320, q: 0.5, wet: 0.05 });
      const oceanAt = (a) => (a < 1200 ? lerp(0.17, 0.14, a / 1200) : lerp(0.14, 0.12, (a - 1200) / 1200));
      const oceanLv = (a) => oceanAt(a) * (REAL ? RL.ocean / 0.17 : 1);
      const oceanLp = (a) => (REAL ? lerp(1200, 900, a / 2400) : lerp(320, 290, a / 2400));
      let wo = 1;
      ocean.g.gain.setValueAtTime(oceanLv(a0) * P.noise + 0.0001, t0);
      ocean.f.frequency.setValueAtTime(oceanLp(a0), t0);
      M.seq((t, i) => {
        const end = t + 60, a = M.age(end);
        if (i > 0) wo = clamp(wo + M.r(-0.05, 0.05), 0.92, 1.08);
        ocean.g.gain.linearRampToValueAtTime(oceanLv(a) * wo * P.noise + 0.0001, end);
        ocean.f.frequency.linearRampToValueAtTime(oceanLp(a), end);
      }, () => 60);
      const waveLate = ctx.createDelay(2); waveLate.delayTime.value = 1.5;
      /* Envelope follower (real sea): rectify, smooth to 0.5 Hz, remove the mean, scale so its swing matches the
         synthetic surges (about ±0.6), and soft-limit to ±1.2 so one big crash cannot pump the pad. */
      if (REAL) {
        const n = 1025, abs = new Float32Array(n), lim = new Float32Array(n);
        for (let k = 0; k < n; k++) { const x = (k / (n - 1)) * 2 - 1; abs[k] = Math.abs(x); lim[k] = 1.2 * Math.tanh((x * 3) / 1.2); }
        const rect = ctx.createWaveShaper(); rect.curve = abs;
        /* Sub-hertz filters as one-pole IIR filters (double precision); biquads lose these corners to rounding. */
        const sr = ctx.sampleRate, p = Math.exp((-2 * Math.PI * 0.5) / sr), R = Math.exp((-2 * Math.PI * 0.04) / sr);
        const l1 = ctx.createIIRFilter([1 - p], [1, -p]), l2 = ctx.createIIRFilter([1 - p], [1, -p]), dc = ctx.createIIRFilter([1, -1], [1, -R]);
        const k = ctx.createGain(); k.gain.value = FOLLOW_K / 3;
        const sat = ctx.createWaveShaper(); sat.curve = lim;
        ocean.tap.connect(rect); rect.connect(l1); l1.connect(l2); l2.connect(dc); dc.connect(k); k.connect(sat); sat.connect(waveLate);
      }
      const wave = !REAL && ctx.createConstantSource ? ctx.createConstantSource() : null;
      if (wave) {
        wave.offset.value = 0; wave.start(t0); M.nodes.push(wave);
        const toF = ctx.createGain(); toF.gain.value = 70; wave.connect(toF); toF.connect(ocean.f.frequency);
        const toG = ctx.createGain(); toG.gain.value = 0.12; wave.connect(toG); toG.connect(ocean.d.gain);
        wave.connect(waveLate);
      }
      let waveNext = 1;
      M.seq((t) => {
        const rise = M.r(3.5, 6), fall = M.r(5.5, 9), hi = M.r(0.45, 1), lo = -M.r(0.45, 1);
        if (wave) { wave.offset.setTargetAtTime(hi, t, rise / 3); wave.offset.setTargetAtTime(lo, t + rise, fall / 3); }
        M.log({ k: 'wave', t, rise, fall, hi, lo });
        waveNext = rise + fall;
      }, () => waveNext);

      /* ---------- environment layers, each on its own time scale ---------- */
      const ENV = {
        /* Levels put the wind about 7 dB and the noise layers about 15 dB under the sea: the wind is heard, lightly. */
        wind: { level: 0.11, A: 80, R: 100 },   // first 20 min: soft wind, band-passed pink noise with clear gusts
        hiss: { level: 0.029, A: 20, R: 20 },   // first 40 min: light low-passed pink noise
        white: { level: 0.029, A: 40 },          // after 40 min: low-passed white noise
      };
      /* A layer that already runs when a late start begins comes in over 4 s instead. */
      const layer = (name, bed, startT, endT, R) => {
        const E = ENV[name], g = bed.g.gain, A = startT <= t0 + 0.01 && a0 > 0 ? 4 : E.A, s0 = Math.max(startT, t0);
        g.setValueAtTime(0.0001, s0); g.linearRampToValueAtTime(E.level * P.env + 0.0001, s0 + A);
        if (endT !== null) { g.setValueAtTime(E.level * P.env + 0.0001, endT); g.linearRampToValueAtTime(0.0001, endT + R); }
        M.log({ k: 'layer', name, t: s0, A, end: endT, R: endT !== null ? R : null });
      };
      let gustNext = 20;
      /* With recordings: the wind is a real wind recording (the first 160 s of a 3.5 min take, played in random 10–20 s stretches), high-passed to keep its
         rumble out of the sea; the quiet noise layers become a far, dark surf (the sea recording below 450 Hz) for the
         first 40 minutes and a soft air (the wind recording, 150 Hz–1 kHz) after that. */
      if (REAL) { ENV.wind.level = RL.wind; ENV.hiss.level = RL.far; ENV.white.level = RL.air; }
      if (a0 < 1200) {
        const wind = REAL ? M.recBed(M.G.rec.wind, { seg: [10, 20], xf: 3, hp: 120, type: 'lowpass', freq: 1200, q: 0.5, level: 0.0001, wet: 0.2, until: T20 + ENV.wind.R + 1 })
          : M.noiseBed('pink', { level: 0.0001, type: 'bandpass', freq: 900, q: 0.5, wet: 0.2, layer: 'amb', until: T20 + ENV.wind.R + 1 });
        layer('wind', wind, t0, T20, ENV.wind.R);
        /* Gusts: 15–40 s, level −5…+3 dB and the band moving between 600 and 1600 Hz; their own rhythm, not the sea's. */
        /* A real recording has gusts of its own, so the added ones are half as deep there. */
        M.seq((t) => { const d = M.r(15, 40), gv = M.r(0.55, 1.45); wind.d.gain.setTargetAtTime(REAL ? 1 + (gv - 1) * 0.5 : gv, t, d / 3); wind.f.frequency.setTargetAtTime(M.r(600, 1600), t, d / 3); M.log({ k: 'gust', t, d }); gustNext = d; }, () => gustNext);
      }
      if (a0 < 2400) {
        const hiss = REAL ? M.recBed(M.G.rec.waves, { seg: [20, 40], xf: 4, hp: 40, freq: 450, q: 0.5, level: 0.0001, wet: 0.1, until: T40 + ENV.hiss.R + 1 })
          : M.noiseBed('pink', { level: 0.0001, freq: 1000, q: 0.6, wet: 0.06, until: T40 + ENV.hiss.R + 1 });
        layer('hiss', hiss, t0, T40, ENV.hiss.R);
      }
      const white = REAL ? M.recBed(M.G.rec.wind, { seg: [10, 20], xf: 3, hp: 150, freq: 1000, q: 0.5, level: 0.0001, wet: 0.08, from: Math.max(T40, t0) })
        : M.noiseBed('white', { level: 0.0001, freq: 1000, q: 0.5, wet: 0.05, from: Math.max(T40, t0) });
      layer('white', white, Math.max(T40, t0), null, 0);

      /* ---------- the pad: one per stage, re-voiced every 10–14 minutes ---------- */
      const PADS = {
        1: { level: 0.0126, ens: 1.4, det: [-12, -5, 4, 11], color: 14, A: 4,
             variants: [[[0, 1], [7, 0.72], [12, 0.55], [16, 0.42]], [[0, 1], [7, 0.72], [16, 0.5], [19, 0.36]], [[-5, 0.55], [0, 1], [7, 0.7], [16, 0.42]]] },
        2: { level: 0.0118, ens: 1.7, det: [-15, -6, 5, 14], color: 16, A: 10,
             variants: [[[-5, 0.7], [0, 1], [7, 0.7], [14, 0.4]], [[0, 1], [7, 0.75], [14, 0.42], [19, 0.32]], [[-5, 0.7], [7, 0.7], [12, 0.55], [14, 0.4]]] },
        3: { level: 0.0118, ens: 1.1, det: [-10, -4, 4, 10], color: 19, A: 45,
             variants: [[[0, 1], [7, 0.7], [12, 0.5]], [[-5, 0.7], [0, 1], [7, 0.65]], [[0, 1], [7, 0.7], [19, 0.32]]] },
      };
      const padLp = (a) => (a < 1200 ? 1500 : a < 2400 ? 1300 : 1050) * ph.bright;
      const padW = (a) => oceanAt(a) / 0.17;
      const padIn = ctx.createBiquadFilter(); padIn.type = 'highpass'; padIn.frequency.value = 80; padIn.Q.value = 0.5;
      const padLpf = ctx.createBiquadFilter(); padLpf.type = 'lowpass'; padLpf.frequency.value = padLp(a0); padLpf.Q.value = 0.5;
      const breath = ctx.createGain(); breath.gain.value = 1;
      const padOut = ctx.createGain(); padOut.gain.value = padW(a0) * P.pad;
      padIn.connect(padLpf); padLpf.connect(breath); breath.connect(padOut); M.out(padOut, 0.8, 'harm');
      { const toB = ctx.createGain(); toB.gain.value = 0.35; waveLate.connect(toB); toB.connect(breath.gain);
        const toL = ctx.createGain(); toL.gain.value = 260 * ph.bright; waveLate.connect(toL); toL.connect(padLpf.frequency); }
      M.seq((t) => { const d = 60, a = M.age(t + d); padOut.gain.linearRampToValueAtTime(padW(a) * P.pad, t + d); padLpf.frequency.linearRampToValueAtTime(padLp(a), t + d); }, () => 60);
      /* One pad note (as v8): steady core + four detuned saws above the second harmonic. */
      const padNote = (D, semi, lv, t, dest, oscs) => {
        const f = hz(semi), tg = ctx.createGain(); tg.gain.value = D.level * lv; tg.connect(dest);
        const core = ctx.createGain(); core.gain.value = 1; panTo(core, M.r(-0.15, 0.15), tg);
        for (const [h, amp] of [[1, 1], [2, 0.32]]) { const o = ctx.createOscillator(); o.frequency.value = f * h; const g = ctx.createGain(); g.gain.value = amp; o.connect(g); g.connect(core); oscs.push(o); }
        for (const side of [-1, 1]) {
          const hp1 = ctx.createBiquadFilter(), hp2 = ctx.createBiquadFilter();
          for (const h of [hp1, hp2]) { h.type = 'highpass'; h.frequency.value = f * 2.6; h.Q.value = 0.7; }
          hp1.connect(hp2); panTo(hp2, side * 0.7, tg);
          for (const c of side < 0 ? D.det.slice(0, 2) : D.det.slice(2)) {
            const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = c + M.r(-1.5, 1.5);
            const g = ctx.createGain(); g.gain.value = D.ens / 2; o.connect(g); g.connect(hp1); oscs.push(o);
          }
        }
        return tg;
      };
      const padSet = (st, vi, t, A) => {
        const D = PADS[st], out = ctx.createGain(), oscs = [];
        /* Every voicing carries the same power as v8's (1, .72, .55, .42), so a re-voicing changes colour, not level. */
        const norm = Math.sqrt(1.997 / D.variants[vi].reduce((x, [, lv]) => x + lv * lv, 0));
        out.gain.value = 0; out.gain.setValueCurveAtTime(up, t, A); out.connect(padIn);
        /* val: the gain each tone holds now, so later ramps start from a known point at a known time. */
        const tones = D.variants[vi].map(([semi, lv]) => ({ semi, lv: lv * norm, val: D.level * lv * norm, g: padNote(D, semi, lv * norm, t, out, oscs) }));
        const color = { semi: D.color, val: 0.0001, g: padNote(D, D.color, 1, t, out, oscs) };
        color.g.gain.value = 0.0001;
        oscs.forEach((o) => o.start(t));
        const set = { st, vi, t, A, out, oscs, tones, color, D };
        M.nodes.push({ stop: () => { set.oscs.forEach((o) => { try { o.stop(); } catch (e) {} }); } });
        return set;
      };
      const release = (set, t, R) => {
        t = Math.max(t, set.t + set.A + 0.01); // never cut into its own swell-in
        set.out.gain.setValueCurveAtTime(down, t, R);
        set.oscs.forEach((o) => o.stop(t + R + 0.2));
        set.oscs[0].onended = () => { try { set.out.disconnect(); } catch (e) {} };
      };
      let curSet = null, padNext = 0;
      const nextBoundary = (t) => [T20, T40].find((b) => b > t + 1) ?? null;
      M.seq((t, i) => {
        const st = STAGE(M.age(t) + 0.5);
        if (i === 0) {
          const vi = Math.floor(M.r(0, 3));
          curSet = padSet(st, vi, t, 4);
          M.log({ k: 'padset', t, stage: st, variant: vi, A: 4, R: null, why: 'start', midis: PADS[st].variants[vi].map(([s]) => root + s), color: root + PADS[st].color });
        } else {
          const newStage = st !== curSet.st;
          const vi = newStage ? Math.floor(M.r(0, 3)) : M.pick([0, 1, 2].filter((v) => v !== curSet.vi));
          const A = newStage ? PADS[st].A : 45, R = 45;
          release(curSet, t, R);
          curSet = padSet(st, vi, t, A);
          M.log({ k: 'padset', t, stage: st, variant: vi, A, R, why: newStage ? 'stage' : 'revoice', midis: PADS[st].variants[vi].map(([s]) => root + s), color: root + PADS[st].color });
        }
        /* Next: a re-voicing in 10–14 min, unless a stage change comes first or would follow within 2 min. */
        const macro = t + M.r(600, 850), nb = nextBoundary(t);
        padNext = (nb !== null && macro > nb - 120 ? nb : macro) - t;
      }, () => padNext);
      /* Slow colour inside a pad (as v8): its upper tones thin out and fill in (40–90 s), and the colour tone comes and goes. */
      M.seq((t, i) => {
        if (i === 0 || !curSet) return;
        const d = M.r(20, 30), D = curSet.D;
        const ramp = (x, v) => { x.g.gain.setValueAtTime(x.val, t); x.g.gain.linearRampToValueAtTime(v, t + d); x.val = v; };
        for (const x of curSet.tones.slice(2)) ramp(x, D.level * x.lv * M.r(0.45, 1));
        const on = M.rand() < 0.4;
        ramp(curSet.color, on ? D.level * 0.35 : 0.0001);
        M.log({ k: 'color', t, on });
      }, () => M.r(40, 90));

      /* ---------- the overture (as v8, first star at 4 s so the pad surfaces first) ---------- */
      const MOTIFS = [
        { name: '星光', semis: [-5, 0, 2, 4, 7, 4], ioi: [0.9, 0.9, 0.9, 1.0, 1.3] },
        { name: '摇篮', semis: [4, 7, 12, 9, 7, 4], ioi: [0.85, 0.85, 1.3, 0.85, 1.15] },
        { name: '闪烁', semis: [0, 4, 7, 4, 9, 7], ioi: [1, 1, 1, 0.8, 1.2] },
      ];
      const MOT = MOTIFS[motifId];
      const T = 12 * Math.round((85 - MOT.semis.reduce((x, v) => x + v, 0) / 6 - root) / 12);
      M.motif = MOT.name;
      const SPAN = [6, 10, 12.5, 16.5], GAP = [7, 9, 11], PANS = [-0.35, 0.25, -0.15, 0.35, -0.25, 0.15];
      const stars = bus(0.75, 'mel', 300, 5000 * ph.bright);
      stars.g.gain.value = P.stars;
      for (const [dt, p] of [[0.38, -0.7], [0.57, 0.7]]) {
        const dl = ctx.createDelay(1); dl.delayTime.value = dt;
        const fb = ctx.createGain(); fb.gain.value = 0.25; const fl = ctx.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = 2200;
        const send = ctx.createGain(); send.gain.value = 0.16;
        stars.g.connect(dl); dl.connect(fl); fl.connect(fb); fb.connect(dl); fl.connect(send);
        const s = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
        if (s) { s.pan.value = p; send.connect(s); M.out(s, 0.4, 'mel'); } else M.out(send, 0.4, 'mel');
      }
      const STAR_LV = 0.04;
      const star = (semi, t, pass, k) => {
        const f = hz(T + semi), stretch = SPAN[pass] / 6, att = 0.006 + 0.003 * pass;
        const lo = Math.min(...MOT.semis), hi = Math.max(...MOT.semis), lv = STAR_LV * [1, 0.86, 0.74, 0.62][pass] * (0.88 + 0.12 * (semi - lo) / (hi - lo));
        const bright = [1, 0.85, 0.7, 0.55][pass], tau1 = 1.8 * Math.pow(stretch, 0.4);
        const g = ctx.createGain(); g.gain.value = lv;
        panTo(g, PANS[k], stars.input);
        for (const [ratio, amp, tau] of [[1, 1, tau1], [2, 0.28 * bright, 0.9 * tau1 / 1.8], [3, 0.08 * bright, 0.5], [5.4, 0.05 * bright, 0.18]]) {
          const o = ctx.createOscillator(); o.frequency.value = f * ratio;
          const e = ctx.createGain(); e.gain.value = 0;
          e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(amp, t + att); e.gain.setTargetAtTime(0, t + att, tau);
          o.connect(e); e.connect(g); o.start(t); o.stop(t + att + 8 * tau);
          if (ratio === 1) o.onended = () => { try { g.disconnect(); } catch (err) {} };
        }
        M.state.notes++;
        M.events.push({ at: t, x: clamp(0.5 + PANS[k] * 1.1, 0.1, 0.9), y: clamp(0.62 - (semi + 5) / 40, 0.15, 0.7) }); if (M.events.length > 80) M.events.shift();
        M.log({ k: 'star', t, midi: root + T + semi, pass, idx: k });
      };
      const queue = []; let qi = 0, lastStar = null;
      if (a0 < 1) {
        let x = t0 + 4;
        for (let pass = 0; pass < 4; pass++) {
          const u = SPAN[pass] / 6; let y = x;
          MOT.semis.forEach((semi, k) => { queue.push({ t: y, semi, pass, k }); if (k < 5) y += MOT.ioi[k] * u; });
          lastStar = y;
          x += SPAN[pass] + (pass < 3 ? GAP[pass] : 0);
        }
        M.log({ k: 'overture', t: t0 + 4, last: lastStar, motif: MOT.name });
      }
      M.seq((t) => { while (qi < queue.length && queue[qi].t < t + 0.6) { const q = queue[qi++]; star(q.semi, q.t, q.pass, q.k); } }, () => 0.5);

      /* ---------- the foreground: three kinds of voices that take turns, all night ---------- */
      /* What makes the night feel alive is the main synth voices coming and going and handing over to each other, at
         the scale of tens of seconds to a couple of minutes, not slow background changes. A conductor picks the next
         voice (rarely the same kind twice, never three times), starts it either while the previous one is fading (a hand-over)
         or after a short stretch of base only, and keeps at most two foreground voices sounding at once.
         - line: the high line of v8, phrases of long stepwise notes with a third or fourth below;
         - voice: a warm, vocal "aah" pad in the middle-high register (additive partials shaped by vowel formants,
           each partial drifting on its own) with a slowly moving top note, e.g. F♯ → E → F♯ (third, ninth, third);
         - flavour, every few minutes at most: a distant echo of two or three notes of the star motif, or a warm low
           swell under the pad.
         Later stages: fewer lines, more of the vocal pad, longer gaps, quieter and darker, but never silent for long. */
      const FG = {
        1: { w: { line: 0.5, voice: 0.35, flavour: 0.15 }, gap: [8, 35], over: 0.4, flavourEvery: 180, lv: 1, lp: 3000, notes: [4, 6] },
        2: { w: { line: 0.35, voice: 0.45, flavour: 0.2 }, gap: [20, 60], over: 0.3, flavourEvery: 150, lv: 0.85, lp: 2600, notes: [3, 5] },
        3: { w: { line: 0.3, voice: 0.45, flavour: 0.25 }, gap: [40, 90], over: 0.2, flavourEvery: 150, lv: 0.7, lp: 2200, notes: [2, 4] },
      };
      const LINE = [19, 24, 26, 28, 31], STABLE = [19, 24, 28, 31];
      const BELOW = { 19: null, 24: 19, 26: 19, 28: 24, 31: 28 };
      const UP_LV = 0.013, VOICE_LV = 0.0147, BLOOM_LV = 0.0107, ECHO_LV = 0.022;
      const upper = bus(0.85, 'harm', 180, 3200 * ph.bright);
      upper.g.gain.value = P.upper;
      const lineNote = (semi, t, A, H, R, lv, pan0, pan1, lpf) => {
        const f = hz(semi), end = t + A + H + R;
        const g = ctx.createGain(); g.gain.value = 0;
        g.gain.setValueCurveAtTime(scaled(up, lv), t, A); g.gain.setValueCurveAtTime(scaled(down, lv), t + A + H, R);
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 0.5; lp.frequency.value = lpf;
        const pn = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
        if (pn) { pn.pan.setValueAtTime(pan0, t); pn.pan.linearRampToValueAtTime(pan1, end); g.connect(pn); pn.connect(lp); } else g.connect(lp);
        lp.connect(upper.input);
        const osc = [];
        for (const [h, amp] of [[1, 1], [2, 0.3], [3, 0.1]]) { const o = ctx.createOscillator(); o.frequency.value = f * h; const og = ctx.createGain(); og.gain.value = amp; o.connect(og); og.connect(g); osc.push(o); }
        const hp1 = ctx.createBiquadFilter(), hp2 = ctx.createBiquadFilter();
        for (const h of [hp1, hp2]) { h.type = 'highpass'; h.frequency.value = f * 2.6; h.Q.value = 0.7; }
        hp1.connect(hp2); hp2.connect(g);
        for (const c of [-7, 6]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = c + M.r(-1.5, 1.5); const og = ctx.createGain(); og.gain.value = 0.22; o.connect(og); og.connect(hp1); osc.push(o); }
        osc.forEach((o) => { o.start(t); o.stop(end + 0.1); });
        osc[0].onended = () => { try { g.disconnect(); lp.disconnect(); if (pn) pn.disconnect(); } catch (err) {} };
      };
      const items = []; // foreground items: { type, t, rel, end }
      /* line: one phrase (as v8). */
      const playLine = (t, st, first) => {
        const E = FG[st], n = E.notes[0] + Math.floor(M.r(0, E.notes[1] - E.notes[0] + 1));
        const lv = UP_LV * E.lv, lpf = E.lp * ph.bright;
        const arch = M.rand() < 0.6;
        let idx = LINE.indexOf(arch ? M.pick([19, 24]) : M.pick([19, 24, 26])), x = t, dir = 1;
        const notes = [];
        for (let j = 0; j < n; j++) {
          const last = j === n - 1;
          if (j > 0) {
            if (arch && j === Math.ceil(n / 2)) dir = -1;
            const prev2 = notes.length >= 2 ? LINE.indexOf(notes[notes.length - 2].semi) : -1;
            const moves = [dir, dir * 2, -dir, -dir * 2].map((m) => idx + m).filter((k) => k >= 0 && k < LINE.length && k !== prev2);
            const k = moves.length > 1 && M.rand() < 0.25 ? moves[1] : moves[0];
            if (k !== undefined) { dir = Math.sign(k - idx) || dir; idx = k; }
          }
          if (last && !STABLE.includes(LINE[idx])) {
            const prev = notes.length ? notes[notes.length - 1].semi : LINE[idx];
            idx = LINE.indexOf(STABLE.filter((v) => v !== prev).sort((p, q) => Math.abs(p - prev) - Math.abs(q - prev) || q - p)[0]);
          }
          const semi = LINE[idx], dur = last ? M.r(12, 16) : M.r(9, 14);
          const A = first && j === 0 ? 6 : M.r(4, 6), R = last ? M.r(8, 12) : M.r(6, 8);
          notes.push({ semi, t: x, A, dur, R });
          x += dur;
        }
        let end = t, rel = t;
        notes.forEach((nt, k) => {
          const next = notes[k + 1], relAt = next ? next.t + 1.5 : nt.t + nt.dur;
          nt.H = Math.max(0.5, relAt - nt.t - nt.A); nt.end = nt.t + nt.A + nt.H + nt.R; end = Math.max(end, nt.end);
          if (!next) rel = nt.t + nt.A + nt.H;
          const p0 = M.r(-0.5, 0.5), p1 = clamp(p0 + M.r(-0.4, 0.4), -0.6, 0.6);
          lineNote(nt.semi, nt.t, nt.A, nt.H, nt.R, lv, p0, p1, lpf);
          if (BELOW[nt.semi] !== null) lineNote(BELOW[nt.semi], nt.t + 0.4, nt.A, nt.H, nt.R, lv * 0.6, -p0 * 0.6, -p1 * 0.6, lpf * 0.9);
          M.log({ k: 'unote', t: nt.t, A: nt.A, H: nt.H, R: nt.R, end: nt.end, midi: root + nt.semi, below: BELOW[nt.semi] === null ? null : root + BELOW[nt.semi], stage: st });
        });
        M.events.push({ at: t + 3, x: M.r(0.25, 0.75), y: 0.2 }); if (M.events.length > 80) M.events.shift();
        return { rel, end, detail: { n } };
      };
      /* voice: a vowel-shaped additive pad. Partial n of a note gets the "aah" envelope (formants near 750, 1150 and
         2600 Hz) and drifts ±2 dB on its own every 3–7 s, which reads as a breathing choir without any beating; two
         saws detuned ±8 cents above the third harmonic add a faint chorus. */
      const voiceBus = bus(0.85, 'harm', 160, 3400 * ph.bright);
      voiceBus.g.gain.value = P.voice;
      const FORM = [[750, 110, 1], [1150, 140, 0.55], [2600, 220, 0.22]];
      const vowel = (fr) => 0.12 + FORM.reduce((s, [fc, bw, g]) => s + g / (1 + Math.pow((fr - fc) / bw, 2)), 0);
      const voiceNote = (semi, t, A, H, R, lv, pan) => {
        const f = hz(semi), end = t + A + H + R;
        const g = ctx.createGain(); g.gain.value = 0;
        g.gain.setValueCurveAtTime(scaled(up, lv), t, A); g.gain.setValueCurveAtTime(scaled(down, lv), t + A + H, R);
        panTo(g, pan, voiceBus.input);
        const osc = [];
        let norm = 0; const amps = [];
        for (let n = 1; n <= 8; n++) { const a = vowel(n * f) / Math.pow(n, 0.6); amps.push(a); norm += a * a; }
        norm = 1 / Math.sqrt(norm);
        amps.forEach((a, i) => {
          const o = ctx.createOscillator(); o.frequency.value = f * (i + 1);
          const og = ctx.createGain(); const base = a * norm; og.gain.value = base;
          for (let x = t + M.r(1, 3); x < end; x += M.r(3, 7)) og.gain.linearRampToValueAtTime(base * M.r(0.8, 1.25), x);
          o.connect(og); og.connect(g); osc.push(o);
        });
        const hp1 = ctx.createBiquadFilter(), hp2 = ctx.createBiquadFilter();
        for (const h of [hp1, hp2]) { h.type = 'highpass'; h.frequency.value = f * 2.6; h.Q.value = 0.7; }
        hp1.connect(hp2); hp2.connect(g);
        for (const c of [-8, 8]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = c + M.r(-1.5, 1.5); const og = ctx.createGain(); og.gain.value = 0.12; o.connect(og); og.connect(hp1); osc.push(o); }
        osc.forEach((o) => { o.start(t); o.stop(end + 0.1); });
        osc[0].onended = () => { try { g.disconnect(); } catch (err) {} };
      };
      /* Two held notes and a top note that moves slowly (12–20 s per step) and resolves. */
      const VOICES = [
        { held: [19, 24], top: [28, 26, 28] },   // A4 D5 + F♯5 → E5 → F♯5 (in D)
        { held: [19, 24], top: [26, 28] },       // + E5 → F♯5: the ninth rising to the third
        { held: [19, 24], top: [31, 28] },       // + A5 → F♯5
        { held: [24, 28], top: [31, 36, 31] },   // D5 F♯5 + A5 → D6 → A5
      ];
      const playVoice = (t, st) => {
        const E = FG[st], lv = VOICE_LV * E.lv;
        const avoid = curSet ? curSet.tones.map((x) => x.semi).concat(curSet.color.val > 0.001 ? [curSet.color.semi] : []) : [];
        let opts = VOICES.map((v, i) => i).filter((i) => ![...VOICES[i].held, ...VOICES[i].top].some((s) => avoid.includes(s)));
        if (!opts.length) opts = VOICES.map((v, i) => i);
        const vi = M.pick(opts), V = st === 3 ? { held: VOICES[vi].held, top: VOICES[vi].top.slice(-2) } : VOICES[vi]; // late at night: shorter
        const A = M.r(8, 12), steps = V.top.map(() => M.r(12, 20)), H = steps.reduce((x, v) => x + v, 0) + M.r(2, 6), R = M.r(12, 18);
        const spread = M.r(0.25, 0.45);
        V.held.forEach((s, k) => voiceNote(s, t, A, H, R, lv * (k ? 0.85 : 0.75), k ? spread : -spread));
        let x = t + M.r(1, 3), topNotes = [];
        V.top.forEach((s, k) => {
          const last = k === V.top.length - 1, start = x, a = k ? 5 : A, until = last ? t + A + H : x + steps[k] + 2, r = last ? R : 7;
          voiceNote(s, start, a, Math.max(0.5, until - start - a), r, lv * 0.9, M.r(-0.15, 0.15));
          topNotes.push(root + s); x += steps[k];
        });
        M.events.push({ at: t + A, x: 0.5, y: 0.35 }); if (M.events.length > 80) M.events.shift();
        return { rel: t + A + H, end: t + A + H + R, detail: { voicing: vi, held: V.held.map((s) => root + s), top: topNotes } };
      };
      /* flavour: a distant echo of the star motif, or a warm low swell. */
      const echoStar = (semi, t, lv, pan) => {
        const f = hz(T + semi), tau = 2.6, g = ctx.createGain(); g.gain.value = lv;
        panTo(g, pan, stars.input);
        for (const [ratio, amp, tt] of [[1, 1, tau], [2, 0.18, 1.2], [3, 0.05, 0.4]]) {
          const o = ctx.createOscillator(); o.frequency.value = f * ratio;
          const e = ctx.createGain(); e.gain.value = 0;
          e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(amp, t + 0.02); e.gain.setTargetAtTime(0, t + 0.02, tt);
          o.connect(e); e.connect(g); o.start(t); o.stop(t + 0.02 + 8 * tt);
          if (ratio === 1) o.onended = () => { try { g.disconnect(); } catch (err) {} };
        }
        M.events.push({ at: t, x: clamp(0.5 + pan, 0.1, 0.9), y: 0.3 }); if (M.events.length > 80) M.events.shift();
      };
      const bloomBus = bus(0.5, 'bass', 30, 420);
      bloomBus.g.gain.value = P.flavour;
      let flavourKind = M.rand() < 0.5 ? 'echo' : 'bloom';
      const playFlavour = (t, st) => {
        const E = FG[st], kind = flavourKind; flavourKind = kind === 'echo' ? 'bloom' : 'echo';
        if (kind === 'echo') {
          const len = M.pick([2, 3, 3]), from = Math.floor(M.r(0, 6 - len + 1)), side = M.rand() < 0.5 ? -0.6 : 0.6, ioi = M.r(2.6, 3.6);
          const notes = MOT.semis.slice(from, from + len);
          notes.forEach((s, k) => echoStar(s, t + k * ioi, ECHO_LV * E.lv * (1 - 0.12 * k), side * (1 - 0.2 * k)));
          const lastT = t + (notes.length - 1) * ioi;
          return { rel: lastT, end: lastT + 8, detail: { kind, midis: notes.map((s) => root + T + s) } };
        }
        const A = M.r(8, 12), H = M.r(15, 25), R = M.r(12, 18), f = hz(-12), lv = BLOOM_LV * E.lv, end = t + A + H + R;
        const g = ctx.createGain(); g.gain.value = 0;
        g.gain.setValueCurveAtTime(scaled(up, lv), t, A); g.gain.setValueCurveAtTime(scaled(down, lv), t + A + H, R);
        g.connect(bloomBus.input);
        const osc = [];
        for (const [h, amp] of [[1, 1], [2, 0.35], [3, 0.08]]) { const o = ctx.createOscillator(); o.frequency.value = f * h; const og = ctx.createGain(); og.gain.value = amp; o.connect(og); og.connect(g); osc.push(o); }
        osc.forEach((o) => { o.start(t); o.stop(end + 0.1); });
        osc[0].onended = () => { try { g.disconnect(); } catch (err) {} };
        return { rel: t + A + H, end, detail: { kind, midi: root - 12 } };
      };
      /* The conductor. */
      let fgNext = 0, lastType = null, lastType2 = null, lastFlavour = -1e9;
      /* The same kind can come twice running, but rarely (a quarter of its weight) and never three times. */
      const pickType = (t, st) => {
        const E = FG[st], w = { ...E.w };
        if (lastType) w[lastType] *= lastType === lastType2 ? 0 : 0.25;
        if (t - lastFlavour < E.flavourEvery) w.flavour = 0;
        const tot = w.line + w.voice + w.flavour;
        let r = M.rand() * tot;
        for (const k of ['line', 'voice', 'flavour']) { if ((r -= w[k]) < 0) return k; }
        return 'line';
      };
      const firstAt = lastStar !== null ? lastStar + M.r(12, 16) : t0 + M.r(4, 12);
      M.seq((t, i) => {
        if (i === 0) { fgNext = firstAt - t; return; }
        const st = STAGE(M.age(t)), E = FG[st];
        const type = i === 1 ? 'line' : pickType(t, st);
        const it = type === 'line' ? playLine(t, st, i === 1) : type === 'voice' ? playVoice(t, st) : playFlavour(t, st);
        if (type === 'flavour') lastFlavour = t;
        lastType2 = lastType; lastType = type;
        const item = { type, t, rel: it.rel, end: it.end, stage: st };
        items.push(item);
        /* Next: a hand-over inside this one's fade, or a short stretch of base only. */
        const over = M.rand() < E.over;
        let next = over ? it.rel + M.r(0, 0.6) * (it.end - it.rel) : it.end + M.r(E.gap[0], E.gap[1]);
        /* Never three at once: the next one waits until the one before this has fully gone. */
        const before = items[items.length - 2];
        if (before) next = Math.max(next, before.end);
        M.log({ k: 'fg', type, t, rel: it.rel, end: it.end, stage: st, over, next, ...it.detail });
        fgNext = next - t;
      }, () => fgNext);

      /* ---------- what the page shows ---------- */
      M.seq((t) => {
        const a = M.age(t), st = STAGE(a);
        M.state.phase = NAME[st];
        const NAMES = { line: '高音在走', voice: '人声铺底', flavour: '一点点缀' };
        let s = '只有底色';
        if (lastStar !== null && t < lastStar + 4) { const k = queue.filter((q) => q.t <= t).reduce((m, q) => Math.max(m, q.pass), 0); s = `开幕 · 第 ${k + 1} 遍`; }
        else { const on = items.filter((w) => w.t <= t && w.end > t).map((w) => NAMES[w.type]); if (on.length) s = [...new Set(on)].join(' · '); }
        M.state.chord = s;
      }, () => 1);
    },
  };

  return { createGraph, makeModule, rng, NIGHT };
})();
if (typeof window !== 'undefined') window.HumSleep = HumSleep;
