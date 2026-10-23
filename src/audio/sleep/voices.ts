// Sleep v10 voices (DESIGN §8.13). Each takes a plan whose random numbers were already drawn,
// wires every node before any oscillator starts, and disconnects itself when it has ended.
import type { ModuleCtx } from '../module';
import type { Layer } from '../../content/types';
import type { Draw } from './draw';
import type { LineNote } from './line';
import type { VoiceNote } from './voice';
import { highpass } from '../highpass';
import { FORMANTS, type PadStage } from './score';

export const UP = Float32Array.from({ length: 48 }, (_, i) =>
  Math.sin(((i / 47) * Math.PI) / 2),
);
export const DOWN = Float32Array.from({ length: 48 }, (_, i) =>
  Math.cos(((i / 47) * Math.PI) / 2),
);
const scaled = (curve: Float32Array, k: number) => curve.map((v) => v * k);
export interface Bus {
  input: AudioNode;
  lp: BiquadFilterNode;
  g: GainNode;
}
export function bus(
  M: ModuleCtx,
  wet: number,
  layer: Layer,
  hp: number,
  lp: number,
): Bus {
  const h = M.pool.track(highpass(M.ctx, hp, 0.5));
  const l = M.pool.track(M.ctx.createBiquadFilter());
  l.type = 'lowpass';
  l.frequency.value = lp;
  l.Q.value = 0.6;
  const g = M.pool.track(M.ctx.createGain());
  h.connect(l);
  l.connect(g);
  M.out(g, wet, layer);
  return { input: h, lp: l, g };
}
function panned(M: ModuleCtx, node: AudioNode, pan: number, dest: AudioNode) {
  const p = M.pool.track(M.ctx.createStereoPanner());
  p.pan.value = pan;
  node.connect(p);
  p.connect(dest);
  return p;
}
function sine(M: ModuleCtx, f: number, amp: number, dest: AudioNode) {
  const o = M.pool.source(M.ctx.createOscillator(), true);
  o.frequency.value = f;
  const g = M.pool.track(M.ctx.createGain());
  g.gain.value = amp;
  o.connect(g);
  g.connect(dest);
  return { o, g };
}
// Two saws above the third harmonic only (4th-order high-pass at 2.6 f), so the core stays exact.
function sawPair(
  M: ModuleCtx,
  f: number,
  cents: readonly number[],
  amp: number,
  dest: AudioNode,
): OscillatorNode[] {
  const hp1 = M.pool.track(M.ctx.createBiquadFilter()),
    hp2 = M.pool.track(M.ctx.createBiquadFilter());
  for (const h of [hp1, hp2]) {
    h.type = 'highpass';
    h.frequency.value = f * 2.6;
    h.Q.value = 0.7;
  }
  hp1.connect(hp2);
  hp2.connect(dest);
  return cents.map((c) => {
    const o = M.pool.source(M.ctx.createOscillator(), true);
    o.type = 'sawtooth';
    o.frequency.value = f;
    o.detune.value = c;
    const g = M.pool.track(M.ctx.createGain());
    g.gain.value = amp;
    o.connect(g);
    g.connect(hp1);
    return o;
  });
}

/** One pad tone: random numbers drawn in the reference order (core pan, then four detunes). */
export interface PadTonePlan {
  pan: number;
  detune: [number, number, number, number];
}
export function planPadTone(d: Draw, D: PadStage): PadTonePlan {
  const pan = d.r(-0.15, 0.15);
  const detune = D.det.map((c) => c + d.r(-1.5, 1.5)) as PadTonePlan['detune'];
  return { pan, detune };
}
/** Steady core (f and 2f) plus four detuned saws, two each side; power-save keeps the outer two. */
export function padTone(
  M: ModuleCtx,
  D: PadStage,
  f: number,
  level: number,
  plan: PadTonePlan,
  dest: AudioNode,
  oscillators: OscillatorNode[],
): GainNode {
  const tone = M.pool.track(M.ctx.createGain());
  tone.gain.value = level;
  tone.connect(dest);
  const core = M.pool.track(M.ctx.createGain());
  panned(M, core, plan.pan, tone);
  oscillators.push(sine(M, f, 1, core).o, sine(M, f * 2, 0.32, core).o);
  const lite = M.quality() === 'lite';
  for (const side of [-1, 1]) {
    const sideOut = M.pool.track(M.ctx.createGain());
    panned(M, sideOut, side * 0.7, tone);
    const cents = side < 0 ? plan.detune.slice(0, 2) : plan.detune.slice(2);
    // Power-save: only the outer saw of each side, √2 louder so the power stays the same.
    const kept = lite ? [side < 0 ? cents[0]! : cents[1]!] : cents;
    oscillators.push(
      ...sawPair(M, f, kept, (D.ens / 2) * (lite ? Math.SQRT2 : 1), sideOut),
    );
  }
  return tone;
}

/** One note of the high line (and its harmony note below, with `harmony`). */
export function lineNote(
  M: ModuleCtx,
  f: number,
  note: Pick<LineNote, 't' | 'A' | 'H' | 'R'>,
  detune: readonly number[],
  level: number,
  pan: [number, number],
  lowpass: number,
  dest: AudioNode,
): void {
  const { t, A, H, R } = note,
    end = t + A + H + R;
  M.pool.group(() => {
    const g = M.pool.track(M.ctx.createGain());
    g.gain.value = 0;
    g.gain.setValueCurveAtTime(scaled(UP, level), t, A);
    g.gain.setValueCurveAtTime(scaled(DOWN, level), t + A + H, R);
    const lp = M.pool.track(M.ctx.createBiquadFilter());
    lp.type = 'lowpass';
    lp.Q.value = 0.5;
    lp.frequency.value = lowpass;
    const p = M.pool.track(M.ctx.createStereoPanner());
    p.pan.setValueAtTime(pan[0], t);
    p.pan.linearRampToValueAtTime(pan[1], end);
    g.connect(p);
    p.connect(lp);
    lp.connect(dest);
    const oscillators = [
      sine(M, f, 1, g).o,
      sine(M, f * 2, 0.3, g).o,
      sine(M, f * 3, 0.1, g).o,
    ];
    if (M.quality() !== 'lite')
      oscillators.push(
        ...sawPair(M, f, [-7 + detune[0]!, 6 + detune[1]!], 0.22, g),
      );
    for (const o of oscillators) {
      o.start(t);
      o.stop(end + 0.1);
    }
  });
}

const vowel = (fr: number) =>
  0.12 +
  FORMANTS.reduce((s, [fc, bw, g]) => s + g / (1 + ((fr - fc) / bw) ** 2), 0);
/** One note of the vocal pad: additive partials shaped like an "aah", each drifting on its own. */
export function voiceNote(
  M: ModuleCtx,
  f: number,
  note: VoiceNote,
  dest: AudioNode,
): void {
  const { t, A, H, R, level } = note,
    end = t + A + H + R;
  const lite = M.quality() === 'lite',
    count = lite ? 5 : 8;
  M.pool.group(() => {
    const g = M.pool.track(M.ctx.createGain());
    g.gain.value = 0;
    g.gain.setValueCurveAtTime(scaled(UP, level), t, A);
    g.gain.setValueCurveAtTime(scaled(DOWN, level), t + A + H, R);
    panned(M, g, note.pan, dest);
    const amps = Array.from(
      { length: count },
      (_, i) => vowel((i + 1) * f) / Math.pow(i + 1, 0.6),
    );
    const norm = 1 / Math.sqrt(amps.reduce((s, a) => s + a * a, 0));
    const oscillators = amps.map((a, i) => {
      const { o, g: partial } = sine(M, f * (i + 1), a * norm, g);
      for (const [x, factor] of note.drift[i]!)
        partial.gain.linearRampToValueAtTime(a * norm * factor, x);
      return o;
    });
    if (!lite)
      oscillators.push(
        ...sawPair(M, f, [-8 + note.detune[0], 8 + note.detune[1]], 0.12, g),
      );
    for (const o of oscillators) {
      o.start(t);
      o.stop(end + 0.1);
    }
  });
}

/** A struck partial set (stars and their echoes): linear attack, exponential decay. */
export function bell(
  M: ModuleCtx,
  f: number,
  t: number,
  attack: number,
  level: number,
  pan: number,
  partials: readonly (readonly [number, number, number])[],
  dest: AudioNode,
): void {
  M.pool.group(() => {
    const g = M.pool.track(M.ctx.createGain());
    g.gain.value = level;
    panned(M, g, pan, dest);
    for (const [ratio, amp, tau] of partials) {
      const o = M.pool.source(M.ctx.createOscillator(), true);
      o.frequency.value = f * ratio;
      const e = M.pool.track(M.ctx.createGain());
      e.gain.value = 0;
      e.gain.setValueAtTime(0, t);
      e.gain.linearRampToValueAtTime(amp, t + attack);
      e.gain.setTargetAtTime(0, t + attack, tau);
      o.connect(e);
      e.connect(g);
      o.start(t);
      o.stop(t + attack + 8 * tau);
    }
  });
}

/** A slow sine swell with a sin / cos envelope (the warm low bloom). */
export function swell(
  M: ModuleCtx,
  f: number,
  t: number,
  A: number,
  H: number,
  R: number,
  level: number,
  dest: AudioNode,
): void {
  const end = t + A + H + R;
  M.pool.group(() => {
    const g = M.pool.track(M.ctx.createGain());
    g.gain.value = 0;
    g.gain.setValueCurveAtTime(scaled(UP, level), t, A);
    g.gain.setValueCurveAtTime(scaled(DOWN, level), t + A + H, R);
    g.connect(dest);
    const oscillators = [
      sine(M, f, 1, g).o,
      sine(M, f * 2, 0.35, g).o,
      sine(M, f * 3, 0.08, g).o,
    ];
    for (const o of oscillators) {
      o.start(t);
      o.stop(end + 0.1);
    }
  });
}
