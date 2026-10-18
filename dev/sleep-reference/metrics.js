/* Offline render + objective metrics for the Sleep A/B comparison (runs in headless Chromium). */
(() => {
  function fft(re, im) {
    const n = re.length;
    for (let i = 1, j = 0; i < n; i++) {
      let bit = n >> 1;
      for (; j & bit; bit >>= 1) j ^= bit;
      j ^= bit;
      if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
    }
    for (let len = 2; len <= n; len <<= 1) {
      const ang = (-2 * Math.PI) / len, wr = Math.cos(ang), wi = Math.sin(ang);
      for (let i = 0; i < n; i += len) {
        let cr = 1, ci = 0;
        for (let k = 0; k < len / 2; k++) {
          const a = i + k, b = a + len / 2;
          const tr = re[b] * cr - im[b] * ci, ti = re[b] * ci + im[b] * cr;
          re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti;
          const ncr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = ncr;
        }
      }
    }
  }
  /* RBJ biquad, direct form I, used for an approximate BS.1770 K-weighting. */
  function biquad(x, type, f0, sr, q, gainDb = 0) {
    const A = Math.pow(10, gainDb / 40), w = (2 * Math.PI * f0) / sr, c = Math.cos(w), s = Math.sin(w), al = s / (2 * q);
    let b0, b1, b2, a0, a1, a2;
    if (type === 'hp') { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = (1 + c) / 2; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
    else { const sq = 2 * Math.sqrt(A) * al;
      b0 = A * ((A + 1) + (A - 1) * c + sq); b1 = -2 * A * ((A - 1) + (A + 1) * c); b2 = A * ((A + 1) + (A - 1) * c - sq);
      a0 = (A + 1) - (A - 1) * c + sq; a1 = 2 * ((A - 1) - (A + 1) * c); a2 = (A + 1) - (A - 1) * c - sq; }
    const y = new Float32Array(x.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < x.length; i++) {
      const v = (b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0;
      x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v;
    }
    return y;
  }
  const kw = (x, sr) => biquad(biquad(x, 'hs', 1500, sr, 0.707, 4), 'hp', 38, sr, 0.5);

  /* Real recordings for v10 (sea and wind); decoded once and shared by every render. window.__real = false skips them. */
  window.loadRec = async () => {
    if (window.__rec) return window.__rec;
    const dec = new OfflineAudioContext(2, 1, 44100), get = async (u) => dec.decodeAudioData(await (await fetch(u)).arrayBuffer());
    window.__rec = { waves: await get('rec/waves.mp3'), wind: await get('rec/wind.mp3') };
    return window.__rec;
  };
  async function render(which, seed, ageOffset, seconds, sr = 24000, trim = 1) {
    const ctx = new OfflineAudioContext(2, Math.round(seconds * sr), sr);
    const G = HumSleep.createGraph(ctx);
    if (window.__real !== false) G.rec = await window.loadRec();
    G.master.gain.value = 1.6; // volume 80 %
    const M = HumSleep.makeModule(G, which, seed, { ageOffset, trim, noBells: window.__noBells, parts: window.__parts || undefined, real: window.__real });
    M.fadeIn(0.3);
    M.pump(seconds + 2);
    const log = [];
    const buf = await ctx.startRendering();
    return { buf, M, log };
  }

  function analyse(buf, notes) {
    const sr = buf.sampleRate, L = buf.getChannelData(0), R = buf.getChannelData(1), n = L.length;
    let peak = 0, nan = 0, sum = 0;
    for (let i = 0; i < n; i++) {
      const a = L[i], b = R[i];
      if (!Number.isFinite(a) || !Number.isFinite(b)) { nan++; continue; }
      peak = Math.max(peak, Math.abs(a), Math.abs(b)); sum += a * a + b * b;
    }
    const rms = Math.sqrt(sum / (2 * n));
    /* Loudness: K-weighted mean square per 1 s, integrated over the whole render (skip first 8 s fade-in). */
    const kL = kw(L, sr), kR = kw(R, sr), sec = Math.floor(n / sr), st = [];
    for (let s = 0; s < sec; s++) {
      let m = 0; for (let i = s * sr; i < (s + 1) * sr; i++) m += kL[i] * kL[i] + kR[i] * kR[i];
      st.push(-0.691 + 10 * Math.log10(m / sr + 1e-12));
    }
    const body = st.slice(8);
    const integ = -0.691 + 10 * Math.log10(body.reduce((a, v) => a + Math.pow(10, (v + 0.691) / 10), 0) / body.length);
    let maxJump = 0, jumpAt = 0; for (let i = 9; i < st.length; i++) { const j = Math.abs(st[i] - st[i - 1]); if (j > maxJump) { maxJump = j; jumpAt = i; } }
    /* 3 s short-term loudness range (p10–p95), as in EBU LRA but without gating. */
    const st3 = []; for (let i = 10; i + 3 <= st.length; i++) st3.push(10 * Math.log10((Math.pow(10, st[i] / 10) + Math.pow(10, st[i + 1] / 10) + Math.pow(10, st[i + 2] / 10)) / 3));
    const sorted = [...st3].sort((a, b) => a - b), q = (p) => sorted[Math.floor(p * (sorted.length - 1))];
    /* Fast swells: 100 ms K-weighted envelope minus its 30 s moving average; energy of 2–14 s periods (0.07–0.5 Hz)
       and the most prominent periodicity between 2 and 8 s (the shipped pad beats at ~4.5 s). */
    const hop = sr / 10, env = [];
    for (let i = 8 * sr; i + hop <= n; i += hop) { let m = 0; for (let j = i; j < i + hop; j++) m += kL[j] * kL[j] + kR[j] * kR[j]; env.push(10 * Math.log10(m / hop + 1e-12)); }
    const half = 150, res = [];
    for (let i = half; i < env.length - half; i++) { let a = 0; for (let j = i - half; j < i + half; j++) a += env[j]; res.push(env[i] - a / (2 * half)); }
    let swellDb = 0, period = 0, periodR = 0, periodProm = 0;
    if (res.length > 200) {
      const mu = res.reduce((x, v) => x + v, 0) / res.length;
      let P = 1; while (P < res.length) P <<= 1;
      const re = new Float64Array(P), im = new Float64Array(P);
      res.forEach((v, i) => { re[i] = v - mu; });
      fft(re, im);
      let pw = 0; for (let k = 1; k < P / 2; k++) { const f = (k * 10) / P; if (f >= 0.07 && f <= 0.5) pw += 2 * (re[k] * re[k] + im[k] * im[k]); }
      swellDb = Math.sqrt(pw) / res.length;
      /* Periodicity = a real autocorrelation peak between 2 and 8 s, not just slow drift:
         the lag must be a local maximum, and its prominence is measured against the lowest value between lag/2 and lag
         (a periodic dropout every P seconds gives a trough near P/2 and a peak at P). */
      const c0 = res.reduce((x, v) => x + (v - mu) * (v - mu), 0), r = [];
      for (let lag = 0; lag <= 81; lag++) { let c = 0; for (let i = 0; i + lag < res.length; i++) c += (res[i] - mu) * (res[i + lag] - mu); r.push(c / c0); }
      for (let lag = 20; lag <= 80; lag++) {
        if (!(r[lag] >= r[lag - 1] && r[lag] >= r[lag + 1])) continue;
        let dip = Infinity; for (let l = Math.ceil(lag / 2); l <= lag; l++) dip = Math.min(dip, r[l]);
        const prom = r[lag] - dip;
        if (prom > periodProm) { periodProm = prom; periodR = r[lag]; period = lag / 10; }
      }
    }
    /* Spectral shape per 5 s window: chroma (80–1000 Hz) and 24 log bands (40 Hz–10 kHz). */
    const N = 8192, win = new Float32Array(N); for (let i = 0; i < N; i++) win[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N);
    const W = 5 * sr, windows = Math.floor(n / W), chroma = [], bands = [];
    const edges = Array.from({ length: 25 }, (_, k) => 40 * Math.pow(10000 / 40, k / 24));
    for (let w = 1; w < windows; w++) { // skip first window (fade-in)
      const ch = new Float64Array(12), bd = new Float64Array(24);
      for (let f = 0; f < 6; f++) {
        const start = w * W + Math.floor((f * (W - N)) / 5), re = new Float64Array(N), im = new Float64Array(N);
        for (let i = 0; i < N; i++) re[i] = (L[start + i] + R[start + i]) * 0.5 * win[i];
        fft(re, im);
        for (let k = 1; k < N / 2; k++) {
          const fr = (k * sr) / N, mag = Math.hypot(re[k], im[k]);
          if (fr >= 80 && fr <= 1000) { const pc = ((Math.round(12 * Math.log2(fr / 440)) % 12) + 12) % 12; ch[pc] += mag * mag; }
          for (let b = 0; b < 24; b++) if (fr >= edges[b] && fr < edges[b + 1]) { bd[b] += mag * mag; break; }
        }
      }
      const cn = Math.hypot(...ch) || 1; chroma.push(Array.from(ch, (v) => v / cn));
      bands.push(Array.from(bd, (v) => 10 * Math.log10(v + 1e-12)));
    }
    const cos = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
    const lag = 6; // 30 s
    const sim30 = [], spec30 = [];
    for (let i = 0; i + lag < chroma.length; i++) {
      sim30.push(cos(chroma[i], chroma[i + lag]));
      spec30.push(bands[i].reduce((s, v, k) => s + Math.abs(v - bands[i + lag][k]), 0) / 24);
    }
    const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;
    /* How many distinct chroma "states" occur: windows whose chroma differs (cos < 0.9) from all earlier states. */
    const states = [];
    for (const c of chroma) if (!states.some((s) => cos(s, c) > 0.9)) states.push(c);
    return {
      seconds: +(n / sr).toFixed(1), peak: +peak.toFixed(4), rms: +rms.toFixed(4), nan,
      lufs: +integ.toFixed(2), maxJump1s: +maxJump.toFixed(2), jumpAt, lra: +(q(0.95) - q(0.1)).toFixed(2),
      chromaSim30: +mean(sim30).toFixed(3), spectralChange30dB: +mean(spec30).toFixed(2), chromaStates: states.length,
      notesPerMin: +((notes / (n / sr)) * 60).toFixed(1),
      swell2to14sDb: +swellDb.toFixed(2), periodS: period, periodR: +periodR.toFixed(2), periodProm: +periodProm.toFixed(2),
    };
  }

  window.runCase = async (which, seed, ageOffset, seconds, trim = 1) => {
    const { buf, M } = await render(which, seed, ageOffset, seconds, 24000, trim);
    return { which, seed, ageOffset, ...analyse(buf, M.state.notes), key: M.key, phase: M.state.phase };
  };
})();
