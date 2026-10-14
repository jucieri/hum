/* hum Sleep A/B engine.
   "current"   = the shipped Sleep recipe (src/audio/recipes/sleep.ts), unchanged.
   "candidate" = Sleep v2 proposal (DESIGN §8.11 draft): staged arrangement + upgraded voices.
   Everything is synthesized in real time; no audio files. */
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

  function noiseBuf(ctx, kind, seed) {
    const sr = ctx.sampleRate, len = sr * 6, N = 4096, b = ctx.createBuffer(2, len, sr);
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
    return { ctx, master, analyser, verb, hall: pre, bufs, td: new Float32Array(1024) };
  }

  function makeModule(G, which, seed, opts = {}) {
    const ctx = G.ctx, ph = NIGHT, t0 = ctx.currentTime;
    const v2 = which === 'candidate';
    const M = { which, seed, alive: true, nodes: [], seqs: [], timer: 0, rand: rng(seed), events: opts.events || [],
      state: { chord: '', phase: '', notes: 0 }, ageOffset: opts.ageOffset || 0, t0 };
    M.r = (a, b) => a + (b - a) * M.rand();
    M.pick = (arr) => arr[Math.floor(M.rand() * arr.length)];
    M.age = (t) => t - t0 + M.ageOffset;
    M.dry = ctx.createGain(); M.wet = ctx.createGain();
    M.dry.gain.value = 0; M.wet.gain.value = 0;
    M.trim = ctx.createGain(); M.trim.gain.value = opts.trim || 1;
    if (v2) {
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
    if (v2) {
      /* Stereo chorus on the harmony layer: two slowly modulated delays panned apart. */
      for (const [side, base, rate] of [[-0.8, 0.012, 0.13], [0.8, 0.017, 0.11]]) {
        const d = ctx.createDelay(0.05); d.delayTime.value = base;
        lfo(rate, 0.0025, d.delayTime);
        const g = ctx.createGain(); g.gain.value = 0.32;
        const p = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
        L.harm.d.connect(d); d.connect(g);
        if (p) { p.pan.value = side; g.connect(p); p.connect(M.dry); } else g.connect(M.dry);
      }
    }
    const pan = (node, p) => { if (!ctx.createStereoPanner || !p) return node; const s = ctx.createStereoPanner(); s.pan.value = p; node.connect(s); return s; };
    const out = (node, wet, layer) => { node.connect(L[layer].d); if (wet > 0) { const s = ctx.createGain(); s.gain.value = wet; node.connect(s); s.connect(L[layer].w); } };
    const rx = (m) => clamp((m - 38) / 54, 0.08, 0.92);
    const envelope = (g, t, dur, level, attack, release, curve) => {
      if (curve === 'eqpow') {
        const up = new Float32Array(64), down = new Float32Array(64);
        for (let i = 0; i < 64; i++) { const k = i / 63; up[i] = level * Math.sin((k * Math.PI) / 2); down[i] = level * Math.cos((k * Math.PI) / 2); }
        g.gain.setValueAtTime(0, t);
        g.gain.setValueCurveAtTime(up, t, attack);
        g.gain.setValueCurveAtTime(down, t + dur - release, release);
      } else {
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + attack);
        g.gain.setValueAtTime(level, Math.max(t + attack, t + dur - release)); g.gain.linearRampToValueAtTime(0, t + dur);
      }
    };

    M.noise = (kind, o = {}) => {
      const { level = 0.05, type = 'lowpass', freq = 800, q = 0.5, lfoRate = 0, lfoDepth = 0, wet = 0.1, layer = 'amb' } = o;
      const src = ctx.createBufferSource(); src.buffer = G.bufs[kind]; src.loop = true;
      const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
      const g = ctx.createGain(); g.gain.value = level;
      src.connect(f); f.connect(g); out(g, wet, layer);
      if (lfoRate) lfo(lfoRate, lfoDepth, f.frequency);
      /* Start each noise bed at a different point of the loop so beds never phase-lock. */
      src.start(ctx.currentTime, v2 ? M.r(0, 5.5) : 0); M.nodes.push(src);
      return { f, g };
    };
    /* Shipped pad: 2 detuned oscillators per note, one lowpass, linear envelope. */
    M.pad = (midis, t, dur, o = {}) => {
      const { level = 0.04, attack = 3, release = 4, type = 'triangle', cutoff = 1000, wet = 0.5, detune = 7, layer = 'harm', curve = 'linear' } = o;
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cutoff * ph.bright; f.Q.value = 0.3;
      const g = ctx.createGain(); envelope(g, t, dur, level, attack, release, curve);
      f.connect(g); out(g, wet, layer);
      const per = 1 / Math.sqrt(midis.length * 2);
      for (const m of midis) for (const d of [-detune, detune]) {
        const osc = ctx.createOscillator(); osc.type = type; osc.frequency.value = mtof(m); osc.detune.value = d;
        const og = ctx.createGain(); og.gain.value = per; osc.connect(og); og.connect(f);
        osc.start(t); osc.stop(t + dur + 0.1);
      }
    };
    /* Warm pad: 3 sawtooth voices per note (-8/0/+8 cents) with slow detune drift,
       24 dB lowpass whose cutoff breathes ±12 %, notes spread across the stereo field. */
    M.padWarm = (midis, t, dur, o = {}) => {
      const { level = 0.03, attack = 8, release = 10, cutoff = 600, wet = 0.6, layer = 'harm', spread = 0.5 } = o;
      const f1 = ctx.createBiquadFilter(), f2 = ctx.createBiquadFilter();
      f1.type = f2.type = 'lowpass'; f1.Q.value = 0.5; f2.Q.value = 0.7;
      const fc = cutoff * ph.bright; f1.frequency.value = fc; f2.frequency.value = fc;
      const breathe = ctx.createOscillator(); breathe.frequency.value = M.r(0.03, 0.06);
      const bg = ctx.createGain(); bg.gain.value = fc * 0.12; breathe.connect(bg); bg.connect(f1.frequency); bg.connect(f2.frequency);
      breathe.start(t); breathe.stop(t + dur + 0.1);
      const drift = ctx.createOscillator(); drift.frequency.value = M.r(0.05, 0.09);
      const dg = ctx.createGain(); dg.gain.value = 3; drift.connect(dg);
      drift.start(t); drift.stop(t + dur + 0.1);
      const g = ctx.createGain(); envelope(g, t, dur, level, attack, release, 'eqpow');
      f1.connect(f2); f2.connect(g); out(g, wet, layer);
      const per = 1 / Math.sqrt(midis.length * 3);
      midis.forEach((m, n) => {
        const p = midis.length > 1 ? -spread + (2 * spread * n) / (midis.length - 1) : 0;
        const ng = ctx.createGain(); ng.gain.value = per;
        const target = pan(ng, p); target.connect(f1);
        for (const d of [-8, 0, 8]) {
          const osc = ctx.createOscillator(); osc.type = 'sawtooth'; osc.frequency.value = mtof(m); osc.detune.value = d;
          if (d !== 0) { const inv = ctx.createGain(); inv.gain.value = d > 0 ? 1 : -1; dg.connect(inv); inv.connect(osc.detune); }
          osc.connect(ng); osc.start(t); osc.stop(t + dur + 0.1);
        }
      });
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
    /* Soft bell: inharmonic partials (struck-bar ratios), each with its own decay, felt-soft attack. */
    M.bell = (m, t, o = {}) => {
      const { level = 0.02, decay = 7, attack = 0.05, wet = 0.85, cutoff = 2400, layer = 'mel' } = o;
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cutoff;
      const g = ctx.createGain(); g.gain.value = level;
      f.connect(g); out(pan(g, M.r(-0.45, 0.45)), wet, layer);
      for (const [ratio, amp, dk] of [[1, 1, 1], [2.756, 0.16, 0.45], [5.404, 0.05, 0.22], [2.001, 0.1, 0.7]]) {
        const osc = ctx.createOscillator(); osc.type = 'sine'; osc.frequency.value = mtof(m) * ratio; osc.detune.value = M.r(-2, 2);
        const pg = ctx.createGain(), end = t + decay * dk;
        pg.gain.setValueAtTime(0.0001, t); pg.gain.exponentialRampToValueAtTime(amp, t + attack); pg.gain.exponentialRampToValueAtTime(0.0001, end);
        osc.connect(pg); pg.connect(f); osc.start(t); osc.stop(end + 0.05);
      }
      M.state.notes++;
      M.events.push({ at: t, x: rx(m), y: 0.28 + M.rand() * 0.44 }); if (M.events.length > 80) M.events.shift();
    };
    M.seq = (step, dur) => {
      const s = { next: t0 + 0.15, i: 0, step, dur };
      M.seqs.push(s); M.pump(t0 + 1.2);
    };
    M.pump = (until) => {
      if (!M.alive) return;
      for (const s of M.seqs) while (s.next < until) { s.step(s.next, s.i++); s.next += Math.max(0.04, s.dur(s.i)); }
    };
    M.run = () => { M.timer = setInterval(() => M.pump(ctx.currentTime + 1.2), 120); };
    M.fadeIn = (s) => { const t = ctx.currentTime; for (const g of [M.dry, M.wet]) { g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(1, t + s); } };
    M.stop = (s = 2) => {
      M.alive = false; clearInterval(M.timer);
      const t = ctx.currentTime;
      for (const g of [M.dry, M.wet]) { g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0, t + s); }
      setTimeout(() => { M.nodes.forEach((n) => { try { n.stop(); } catch (e) {} }); try { M.trim.disconnect(); } catch (e) {} }, (s + 0.4) * 1000);
    };
    RECIPES[which](M, ph);
    return M;
  }

  const RECIPES = {
    /* Shipped Sleep (src/audio/recipes/sleep.ts), density 1. ageOffset only shifts its 20-minute fade. */
    current(M, ph) {
      const t0 = M.t0, a0 = M.ageOffset;
      const root = M.pick([45, 43, 46, 41]), beat = 60 / (M.bpm = Math.round(40 * ph.tempo));
      M.key = KEYS[root % 12] + ' 小调';
      const n = M.noise('brown', { level: lerp(0.18, 0.1, a0 / 1200), freq: 320, lfoRate: 0.03, lfoDepth: 80, wet: 0.05 });
      if (a0 < 1200) { n.g.gain.setValueAtTime(lerp(0.18, 0.1, a0 / 1200), t0 + 3); n.g.gain.linearRampToValueAtTime(0.1, t0 + 1200 - a0); }
      M.state.chord = '同一个和弦';
      M.state.phase = '不分阶段';
      M.seq((t) => M.pad([-12, -5, 0, 7].map((x) => root + x), t, beat * 16, { level: 0.03, attack: 6, release: 7, cutoff: 480, type: 'sine', wet: 0.6 }), () => beat * 12);
      M.seq((t) => {
        const fade = Math.max(0.3, 1 - M.age(t) / 1200);
        if (M.rand() < 0.6) M.pluck(root + 12 + deg(SC.min, Math.floor(M.r(0, 6))), t, { type: 'sine', level: 0.025 * fade, decay: 5, wet: 0.8, cutoff: 1500 });
      }, () => beat * M.pick([4, 6, 8]));
    },

    /* Sleep v2. Three stages by listening time (paused time does not count):
       P1 0–20 min 入睡准备: music in front, irregular distant swells, chords move every 32–48 s, soft bells every 12–24 s.
       P2 20–40 min 慢慢沉下: swells gone by 23 min, chords every 45–70 s, bells every 25–50 s fading out by 40 min.
       P3 40 min+ 平稳维持: noise bed in front, three-voice chords every 70–110 s, no melodic events. */
    candidate(M, ph) {
      const t0 = M.t0;
      const root = M.pick([45, 43, 46, 41]);
      M.bpm = Math.round(40 * ph.tempo);
      M.key = KEYS[root % 12] + ' 小调 · 三段渐变';
      const STAGE = (a) => (a < 1200 ? 1 : a < 2400 ? 2 : 3);
      const NAME = ['', '入睡准备', '慢慢沉下', '平稳维持'];
      /* Natural-minor chord voicings as offsets from the key root; [0] is the chord root. */
      const CH = {
        i: [0, 7, 14, 15], VI: [-4, 3, 7, 12], III: [-9, -2, 3, 7],
        VII: [-2, 5, 10, 12], iv: [-7, 3, 8, 12], v: [-5, 2, 5, 10],
      };
      const NEXT = { i: ['VI', 'iv', 'VII', 'III'], VI: ['III', 'iv', 'i', 'VII'], III: ['VII', 'VI', 'iv'],
        VII: ['i', 'III', 'v'], iv: ['i', 'VII', 'VI'], v: ['i', 'VI'] };
      const SPAN = { 1: [32, 48, 10], 2: [45, 70, 12], 3: [70, 110, 16] };
      const CUT = { 1: [420, 950], 2: [300, 650], 3: [220, 460] };
      const musicW = (a) => (a < 900 ? 1 : a < 1800 ? lerp(1, 0.72, (a - 900) / 900) : lerp(0.72, 0.55, (a - 1800) / 600));
      let chord = 'i', prev = '', cut = 650, recent = [];

      /* Noise beds: brown + pink. Balance moves from music-forward (P1) to bed-forward (P3);
         level ±18 % and colour (cutoff) wander slowly every 20 s. */
      const brown = M.noise('brown', { level: 0.0001, freq: 320, q: 0.5, wet: 0.05 });
      const pink = M.noise('pink', { level: 0.0001, freq: 900, q: 0.4, wet: 0.08 });
      const bedAt = (a) => ({
        b: lerp(0.09, 0.105, a / 2400), p: lerp(0.03, 0.012, a / 2400),
        bc: [lerp(220, 190, a / 2400), lerp(520, 360, a / 2400)], pc: [lerp(650, 420, a / 2400), lerp(1400, 850, a / 2400)],
      });
      let wb = 1, wp = 1, bc = 320, pc = 900;
      brown.g.gain.setValueAtTime(0.0001, t0); pink.g.gain.setValueAtTime(0.0001, t0);
      brown.f.frequency.setValueAtTime(bc, t0); pink.f.frequency.setValueAtTime(pc, t0);
      M.seq((t, i) => {
        const end = i === 0 ? t + 6 : t + 20, B = bedAt(M.age(end));
        wb = clamp(wb + M.r(-0.1, 0.1), 0.82, 1.18); wp = clamp(wp + M.r(-0.12, 0.12), 0.78, 1.22);
        bc = clamp(bc + M.r(-70, 70), B.bc[0], B.bc[1]); pc = clamp(pc + M.r(-180, 180), B.pc[0], B.pc[1]);
        brown.g.gain.linearRampToValueAtTime(B.b * wb, end); pink.g.gain.linearRampToValueAtTime(B.p * wp, end);
        brown.f.frequency.linearRampToValueAtTime(bc, end); pink.f.frequency.linearRampToValueAtTime(pc, end);
      }, (i) => (i === 1 ? 6 : 20));

      /* Distant swells: irregular 9–16 s waves, P1 only, faded out between 17 and 23 min.
         Rise takes 40–50 % of the wave so loudness never jumps more than ~2 dB per second. */
      const surf = M.noise('pink', { level: 0.008, freq: 350, q: 0.7, wet: 0.3 });
      surf.g.gain.setValueAtTime(0.008, t0); surf.f.frequency.setValueAtTime(350, t0);
      const surfW = (a) => clamp((1380 - a) / 360, 0, 1);
      let period = 12;
      M.seq((t) => {
        period = M.r(9, 16);
        const w = surfW(M.age(t));
        if (w <= 0) { period = 30; return; }
        const amp = M.r(0.45, 1), peak = t + period * M.r(0.4, 0.5);
        surf.g.gain.linearRampToValueAtTime(0.008 + 0.034 * w * amp, peak); surf.g.gain.linearRampToValueAtTime(0.008, t + period);
        surf.f.frequency.linearRampToValueAtTime(350 + 650 * amp * w, peak); surf.f.frequency.linearRampToValueAtTime(350, t + period);
      }, () => period);

      /* Moving chords: warm pad with equal-power crossfades, plus the chord root on the bass layer. */
      let span = 40;
      M.seq((t, i) => {
        const a = M.age(t), st = STAGE(a), S = SPAN[st], C = CUT[st];
        if (i > 0) {
          const options = NEXT[chord].filter((c) => c !== prev && (c !== 'v' || M.rand() < 0.35));
          prev = chord; chord = M.pick(options.length ? options : NEXT[chord]);
        }
        span = M.r(S[0], S[1]);
        const ov = S[2], fadeIn = i === 0 ? 8 : ov;
        cut = clamp(cut + M.r(-160, 160), C[0], C[1]);
        let voices = CH[chord].map((x) => root + 12 + x);
        if (st === 3) voices = voices.slice(0, 3);
        const w = musicW(a);
        M.padWarm(voices, t, span + ov, { level: 0.03 * w, attack: fadeIn, release: ov, cutoff: cut, wet: 0.6 });
        let bass = root + CH[chord][0]; while (bass < 33) bass += 12; while (bass > 44) bass -= 12;
        M.pad([bass], t, span + ov, { level: 0.022 * w, attack: fadeIn, release: ov, cutoff: 260, type: 'sine', wet: 0.08, layer: 'bass', detune: 0, curve: 'eqpow' });
        M.state.chord = chord; M.state.phase = NAME[st];
      }, () => span);

      /* Soft bells from the current chord; never one of the last three pitches. */
      const noteW = (a) => (a < 2100 ? 1 : clamp((2400 - a) / 300, 0, 1));
      let gap = 18;
      M.seq((t, i) => {
        const a = M.age(t), st = STAGE(a);
        gap = st === 1 ? M.r(12, 24) : st === 2 ? M.r(25, 50) : 60;
        if (i === 0 || st === 3 || noteW(a) <= 0) return;
        const pool = [];
        for (const x of CH[chord]) for (const o of [12, 24]) { const m = root + x + o; if (m >= 60 && m <= 84 && !recent.includes(m)) pool.push(m); }
        if (!pool.length) return;
        const m = M.pick(pool); recent = [m, ...recent].slice(0, 3);
        M.bell(m, t, { level: 0.02 * noteW(a), decay: 7, attack: 0.05, wet: 0.85, cutoff: 2600 * ph.bright });
      }, () => gap);
    },
  };

  return { createGraph, makeModule, rng, NIGHT };
})();
if (typeof window !== 'undefined') window.HumSleep = HumSleep;
