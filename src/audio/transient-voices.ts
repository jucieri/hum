import { clamp, mtof } from './theory';
import type { VoiceOptions, BoingOptions } from './types';
import { lfo, panner, emit, type VoiceContext } from './voice-context';
export function pluck(
  v: VoiceContext,
  midi: number,
  time: number,
  o: VoiceOptions,
): void {
  const {
    level = 0.06,
    decay = 1.8,
    type = 'triangle',
    wet = 0.45,
    cutoff = 2600,
    vib = 0,
    vibRate = 5.5,
    harm = 0,
    ratio = 2,
    layer,
  } = o;
  const osc = v.pool.source(v.ctx.createOscillator(), true);
  osc.type = type;
  osc.frequency.value = mtof(midi);
  const filter = v.pool.track(v.ctx.createBiquadFilter());
  filter.type = 'lowpass';
  filter.frequency.value = cutoff;
  const gain = v.pool.track(v.ctx.createGain());
  gain.gain.setValueAtTime(0.0001, time);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, level), time + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, time + decay);
  osc.connect(filter);
  filter.connect(gain);
  v.out(
    panner(v, gain, o.pan === undefined ? v.r(-0.5, 0.5) : o.pan),
    wet,
    layer,
  );
  if (vib) lfo(v, vibRate, vib, osc.detune, time).stop(time + decay + 0.05);
  if (harm) {
    const overtone = v.pool.source(v.ctx.createOscillator(), true),
      mix = v.pool.track(v.ctx.createGain());
    overtone.type = 'sine';
    overtone.frequency.value = mtof(midi) * ratio;
    mix.gain.value = harm;
    overtone.connect(mix);
    mix.connect(filter);
    overtone.start(time);
    overtone.stop(time + decay * 0.6);
  }
  osc.start(time);
  osc.stop(time + decay + 0.05);
  if (o.ripple !== false)
    emit(v, {
      at: time,
      x: clamp((midi - 38) / 54, 0.08, 0.92),
      y: o.ry === undefined ? 0.28 + v.rand() * 0.44 : o.ry,
      s: o.rs || 1,
    });
}
export function boing(
  v: VoiceContext,
  midi: number,
  time: number,
  o: BoingOptions,
): void {
  const { level = 0.08, dur = 0.4, wet = 0.2, layer } = o,
    frequency = mtof(midi);
  const osc = v.pool.source(v.ctx.createOscillator(), true);
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(frequency * 0.6, time);
  osc.frequency.exponentialRampToValueAtTime(
    frequency * 1.06,
    time + dur * 0.3,
  );
  osc.frequency.exponentialRampToValueAtTime(frequency, time + dur);
  const filter = v.pool.track(v.ctx.createBiquadFilter());
  filter.type = 'lowpass';
  filter.frequency.value = 900;
  const gain = v.pool.track(v.ctx.createGain());
  gain.gain.setValueAtTime(0.0001, time);
  gain.gain.exponentialRampToValueAtTime(level, time + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);
  osc.connect(filter);
  filter.connect(gain);
  v.out(gain, wet, layer);
  osc.start(time);
  osc.stop(time + dur + 0.05);
  emit(v, { at: time, x: 0.5 + v.r(-0.12, 0.12), y: 0.62, s: 1.7 });
}
