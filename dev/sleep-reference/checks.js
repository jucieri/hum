/* Structural checks for Sleep v10. Runs in the harness page next to sleep-engine.js.
   It schedules a whole session without rendering audio, reads the engine's event trace and checks the rules the ear
   cares about: layers that come in at their own speeds, irregular sea surges and wind gusts, the opening star motif
   (six notes, four times, slower each time, then gone), the foreground voices taking turns all night (never more
   than two at once, never the same kind three times running, base-only stretches no longer than 35 / 60 / 90 s),
   the high line's phrases of long, stepwise, overlapping notes that end on chord tones, the pad handovers at 20 and
   40 minutes and its re-voicing every 10–14 minutes, nothing outside the major pentatonic, and determinism.
   Usage: runChecks(seed, { ageOffset: 0, seconds: 3000, motif: 0 }) → { pass, failures, stats } */
(() => {
  const SPAN = [6, 10, 12.5, 16.5], GAP = [7, 9, 11];
  const FG = { 1: { gap: [8, 35], notes: [4, 6], flavourEvery: 180 }, 2: { gap: [20, 60], notes: [3, 5], flavourEvery: 150 }, 3: { gap: [40, 90], notes: [2, 4], flavourEvery: 150 } };
  const PAD_A = { 2: 10, 3: 45 };
  const PENTA = [0, 2, 4, 7, 9], CHORD = [0, 4, 7];
  const stageOf = (a) => (a < 1200 ? 1 : a < 2400 ? 2 : 3);
  const near = (x, y, tol = 1e-6) => Math.abs(x - y) <= tol;
  const within = (x, [a, b]) => x >= a - 1e-6 && x <= b + 1e-6;

  function schedule(seed, ageOffset, seconds, mode, motif) {
    const ctx = new OfflineAudioContext(2, 128, 24000);
    const G = HumSleep.createGraph(ctx), trace = [];
    const M = HumSleep.makeModule(G, 'candidate', seed, { ageOffset, trace, motif });
    if (mode === 'once') M.pump(seconds);
    else for (let now = 0; now < seconds; now += 0.12) M.pump(now + 1.2);
    return { trace: trace.filter((e) => e.t < seconds - 1.3), key: M.key, motif: M.motif };
  }

  window.runChecks = (seed, { ageOffset = 0, seconds = 3000, motif = 0 } = {}) => {
    const failures = [], fail = (rule, detail = {}) => { if (failures.length < 40) failures.push({ rule, ...detail }); };
    const { trace, key, motif: motifName } = schedule(seed, ageOffset, seconds, 'once', motif);
    const ticks = schedule(seed, ageOffset, seconds, 'ticks', motif).trace;
    const canon = (tr) => JSON.stringify(tr.map((e) => Object.fromEntries(Object.entries(e).map(([k, v]) => [k, typeof v === 'number' ? +v.toFixed(6) : v]))));
    if (canon(trace) !== canon(ticks)) fail('determinism', { note: 'one long pump and 120 ms ticks scheduled different events' });
    const age = (t) => t + ageOffset; // t0 = 0 in a fresh OfflineAudioContext
    const tAt = (a) => a - ageOffset;
    const rootPc = { 'C': 0, 'C♯': 1, 'D': 2, 'E♭': 3, 'E': 4, 'F': 5, 'F♯': 6, 'G': 7, 'A♭': 8, 'A': 9, 'B♭': 10, 'B': 11 }[key.split(' ')[0]];
    const pcOf = (m) => (((m - rootPc) % 12) + 12) % 12;
    const penta = (m) => PENTA.includes(pcOf(m));
    const late = ageOffset > 0;

    /* 1. Layers come in at their own speeds and hand over at 20 and 40 minutes. */
    const layers = Object.fromEntries(trace.filter((e) => e.k === 'layer').map((e) => [e.name, e]));
    const wantLayer = (name, start, A, end, R) => {
      const e = layers[name];
      if (!e) { fail('layer present', { name }); return; }
      if (!near(e.t, start, 1e-6) || !near(e.A, A) || (end === null ? e.end !== null : !near(e.end, end, 1e-6)) || (R !== null && !near(e.R, R))) fail('layer timing', { name, t: e.t, A: e.A, end: e.end, R: e.R });
    };
    if (ageOffset < 1200) wantLayer('wind', 0, late ? 4 : 80, tAt(1200), 100); else if (layers.wind) fail('no wind after 20 min');
    if (ageOffset < 2400) wantLayer('hiss', 0, late ? 4 : 20, tAt(2400), 20); else if (layers.hiss) fail('no noise layer after 40 min');
    if (Math.max(0, tAt(2400)) < seconds - 2) wantLayer('white', Math.max(0, tAt(2400)), ageOffset >= 2400 ? 4 : 40, null, null);
    const gusts = trace.filter((e) => e.k === 'gust');
    if (ageOffset < 1200 && !gusts.every((g) => within(g.d, [15, 40]))) fail('gust length');
    const waves = trace.filter((e) => e.k === 'wave'), wl = waves.slice(1).map((w, k) => w.t - waves[k].t);
    if (wl.some((d) => d < 9 - 1e-6 || d > 15 + 1e-6)) fail('wave length', { min: Math.min(...wl), max: Math.max(...wl) });
    const wm = wl.reduce((x, v) => x + v, 0) / wl.length, wsd = Math.sqrt(wl.reduce((x, v) => x + (v - wm) ** 2, 0) / wl.length);
    if (!(wsd > 0.8)) fail('waves irregular', { sd: +wsd.toFixed(2) });

    /* 2. The pad: there at once; new pad exactly at each stage change (10 s in at 20 min, 45 s at 40 min, the old one
       leaving over 45 s); otherwise a re-voicing every 10–14 minutes, never within 2 minutes of a stage change. */
    const sets = trace.filter((e) => e.k === 'padset').sort((a, b) => a.t - b.t);
    if (!sets.length || sets[0].t > 0.2 || sets[0].why !== 'start' || sets[0].A !== 4) fail('pad start');
    const bounds = [1200, 2400].map(tAt).filter((b) => b > 1 && b < seconds - 2);
    for (const b of bounds) {
      const s = sets.find((x) => near(x.t, b, 1e-6));
      if (!s || s.why !== 'stage' || s.A !== PAD_A[stageOf(age(b) + 0.5)] || s.R !== 45) fail('pad handover', { at: b });
    }
    sets.forEach((s, k) => {
      if (s.stage !== stageOf(age(s.t) + 0.5)) fail('pad stage', { at: +s.t.toFixed(1) });
      if (!(s.midis.every(penta) && penta(s.color))) fail('pad pitches', { at: +s.t.toFixed(1) });
      const prev = sets[k - 1];
      if (s.why === 'revoice') {
        if (!prev || !within(s.t - prev.t, [600, 850])) fail('re-voice interval', { at: +s.t.toFixed(1), after: prev ? +(s.t - prev.t).toFixed(1) : null });
        if (prev && prev.stage === s.stage && prev.variant === s.variant) fail('re-voice changes the voicing', { at: +s.t.toFixed(1) });
        if (bounds.some((b) => b > s.t && b - s.t < 120 - 1e-6)) fail('no re-voice just before a stage change', { at: +s.t.toFixed(1) });
        if (s.A !== 45 || s.R !== 45) fail('re-voice crossfade', { at: +s.t.toFixed(1) });
      }
      const next = sets[k + 1];
      /* At most 14 min, or up to 2 min more when a re-voicing would have landed just before a stage change. */
      if (next && next.t - s.t > 850 + 120 + 1e-6) fail('pad never sits too long', { at: +s.t.toFixed(1) });
    });
    const padTop = Math.max(...sets.flatMap((s) => [...s.midis, s.color]));

    /* 3. The overture: first star at 4 s. */
    const stars = trace.filter((e) => e.k === 'star');
    const ov = trace.find((e) => e.k === 'overture');
    let lastStar = null;
    if (late) {
      if (stars.length) fail('no overture after the start', { stars: stars.length });
    } else {
      if (stars.length !== 24) fail('overture notes', { stars: stars.length });
      const passes = [0, 1, 2, 3].map((p) => stars.filter((s) => s.pass === p).sort((a, b) => a.t - b.t));
      if (stars.length && !near(stars[0].t, 4, 1e-3)) fail('first star at 4 s', { first: +stars[0].t.toFixed(2) });
      const motifMidis = passes[0].map((s) => s.midi).join(',');
      passes.forEach((ps, p) => {
        if (ps.length !== 6) { fail('six notes per pass', { pass: p, notes: ps.length }); return; }
        if (ps.map((s) => s.midi).join(',') !== motifMidis) fail('same six notes every pass', { pass: p });
        const unit = SPAN[p] / 6;
        if (!near(ps[5].t, ps[0].t + (SPAN[p] - unit), 1e-3)) fail('pass length', { pass: p, want: SPAN[p] });
        if (p < 3 && passes[p + 1].length && !near(passes[p + 1][0].t - (ps[0].t + SPAN[p]), GAP[p], 1e-3)) fail('gap between passes', { pass: p });
        if (!ps.every((s) => penta(s.midi) && s.midi > padTop)) fail('star pitches', { pass: p });
      });
      lastStar = stars.length ? Math.max(...stars.map((s) => s.t)) : null;
      if (!ov || (lastStar !== null && !near(ov.last, lastStar, 1e-6))) fail('overture trace');
    }

    /* 4. The foreground: voices that take turns all night. */
    const fg = trace.filter((e) => e.k === 'fg').sort((a, b) => a.t - b.t);
    const unotes = trace.filter((e) => e.k === 'unote').sort((a, b) => a.t - b.t);
    if (!fg.length) fail('foreground appears');
    if (fg.length) {
      const first = fg[0];
      if (first.type !== 'line') fail('the line opens the foreground');
      if (lastStar !== null) { const d = first.t - lastStar; if (!within(d, [12, 16])) fail('foreground after the stars', { delay: +d.toFixed(1) }); }
      else if (first.t > 12) fail('foreground early in a late start', { at: +first.t.toFixed(1) });
    }
    fg.forEach((f, k) => {
      if (f.stage !== stageOf(age(f.t))) fail('foreground stage', { at: +f.t.toFixed(1) });
      if (k >= 2 && fg[k - 1].type === f.type && fg[k - 2].type === f.type) fail('never three of a kind running', { at: +f.t.toFixed(1) });
      /* Never more than two at once. */
      if (k >= 2 && f.t < fg[k - 2].end - 1e-6) fail('at most two foreground voices', { at: +f.t.toFixed(1) });
      const prev = fg[k - 1];
      if (prev) {
        if (f.t < prev.end - 1e-6) { if (f.t < prev.rel - 1e-6) fail('hand-over starts in the fade', { at: +f.t.toFixed(1) }); }
        else {
          const gap = f.t - prev.end, held = k >= 2 && near(f.t, fg[k - 2].end, 1e-6);
          if (!held && !within(gap, FG[prev.stage].gap)) fail('gap between voices', { at: +f.t.toFixed(1), gap: +gap.toFixed(1) });
        }
      }
      if (f.type === 'flavour') {
        const pf = fg.slice(0, k).reverse().find((x) => x.type === 'flavour');
        if (pf && f.t - pf.t < FG[f.stage].flavourEvery - 1e-6) fail('flavour not too often', { at: +f.t.toFixed(1) });
        const ms = f.kind === 'echo' ? f.midis : [f.midi];
        if (!ms.every(penta)) fail('flavour pitches', { at: +f.t.toFixed(1) });
      }
      if (f.type === 'voice') {
        const ms = [...f.held, ...f.top];
        if (!ms.every((m) => penta(m) && pcOf(m) !== 9)) fail('voice pitches', { at: +f.t.toFixed(1) });
      }
      if (f.type === 'line' && f.end <= seconds - 2) {
        const E = FG[f.stage], ns = unotes.filter((n) => n.t >= f.t - 1e-6 && n.t < f.rel + 1e-6);
        if (ns.length !== f.n || !within(f.n, E.notes)) fail('notes per phrase', { at: +f.t.toFixed(1), n: ns.length });
        if (!ns.length || !near(ns[0].t, f.t)) fail('phrase starts with its first note', { at: +f.t.toFixed(1) });
        ns.forEach((n, j) => {
          if (!penta(n.midi) || pcOf(n.midi) === 9 || (n.below !== null && !penta(n.below))) fail('line pitches', { at: +n.t.toFixed(1) });
          if (!within(n.A, [4, 6])) fail('note swell-in', { at: +n.t.toFixed(1) });
          const next = ns[j + 1];
          if (next) {
            if (!within(next.t - n.t, [9, 14])) fail('note length', { at: +n.t.toFixed(1) });
            if (next.midi === n.midi) fail('line moves', { at: +next.t.toFixed(1) });
            if (Math.abs(next.midi - n.midi) > 7) fail('small steps', { at: +next.t.toFixed(1) });
            if (!near(n.t + n.A + n.H, next.t + 1.5, 1e-6)) fail('legato hand-over', { at: +next.t.toFixed(1) });
            const after = ns[j + 2];
            if (after && j + 2 < ns.length - 1 && after.midi === n.midi) fail('no A–B–A wobble', { at: +after.t.toFixed(1) });
          } else {
            if (!CHORD.includes(pcOf(n.midi))) fail('phrase ends on a chord tone', { at: +n.t.toFixed(1) });
            if (!within(n.R, [8, 12])) fail('last note rings out', { at: +n.t.toFixed(1) });
            if (!near(f.rel, n.t + n.A + n.H, 1e-6)) fail('line item timing', { at: +f.t.toFixed(1) });
          }
        });
      }
    });
    /* Base only (no foreground voice) never longer than the stage allows. */
    const longest = { 1: 0, 2: 0, 3: 0 };
    for (let k = 1; k < fg.length; k++) {
      const lastEnd = Math.max(...fg.slice(0, k).map((x) => x.end)), gap = fg[k].t - lastEnd;
      if (gap > 0) { const st = stageOf(age(lastEnd)); longest[st] = Math.max(longest[st], gap); if (gap > FG[st].gap[1] + 1e-6) fail('base-only stretch too long', { at: +lastEnd.toFixed(1), gap: +gap.toFixed(1) }); }
    }

    /* Stats. */
    const share = (st) => { let on = 0, tot = 0; for (let t = 0; t < seconds - 60; t++) { if (stageOf(age(t)) !== st) continue; tot++; if (fg.some((x) => x.t <= t && x.end > t)) on++; } return tot ? +(on / tot).toFixed(2) : null; };
    const count = (st) => ['line', 'voice', 'flavour'].map((ty) => fg.filter((x) => x.stage === st && x.type === ty).length);
    const stats = { key, motif: motifName, lastStar: lastStar === null ? null : +lastStar.toFixed(2), firstFg: fg.length ? +fg[0].t.toFixed(1) : null,
      share: { 1: share(1), 2: share(2), 3: share(3) }, counts: { 1: count(1), 2: count(2), 3: count(3) }, longestBaseOnly: Object.fromEntries(Object.entries(longest).map(([k, v]) => [k, +v.toFixed(0)])),
      pads: sets.map((s) => [+age(s.t).toFixed(0), s.stage, s.variant, s.why]), waveSd: +wsd.toFixed(1) };
    return { pass: failures.length === 0, failures, stats };
  };
})();
