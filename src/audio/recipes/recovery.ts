import type { ModuleCtx } from '../module';
import type { Phase } from '../phase';
import type { Bias } from '../bias';
import { KEYS, SCALES as SC, deg, clamp, mtof } from '../theory';
import { AUDIO_META } from '../../content/audio-copy';
export function recovery(M: ModuleCtx, ph: Phase, bias: Bias): void {
  const root = M.pick([52, 50, 54, 49]),
    beat = 60 / (M.bpm = Math.round(56 * ph.tempo));
  M.key = KEYS[root % 12] + AUDIO_META.recovery;
  // The rain, 2 dB under the T3 level (user, 2026-10-21); the mix 「环境」 slider can raise it.
  M.noise('white', {
    layer: 'amb',
    level: 0.0175,
    type: 'bandpass',
    freq: 4200,
    q: 0.35,
    wet: 0.25,
    gainLfoRate: 0.13,
    gainLfoDepth: 0.0048,
  });
  M.noise('pink', { layer: 'amb', level: 0.03, freq: 500, wet: 0 });
  M.seq(
    (t) => {
      if (
        M.rand() <
        Math.min(1, 0.5 * bias.density * (M.quality() === 'lite' ? 0.5 : 1))
      )
        M.pluck(Math.round(M.r(88, 100)), t, {
          type: 'sine',
          level: M.r(0.004, 0.012),
          decay: 0.06,
          wet: 0.3,
          ripple: false,
          layer: 'amb',
        });
    },
    () => M.r(0.06, 0.3),
  );
  const chords = [
    [0, 7, 11, 14],
    [5, 9, 12, 16],
    [-3, 4, 7, 12],
    [2, 5, 9, 14],
  ];
  let ci = 0;
  M.seq(
    (t) =>
      M.pad(
        chords[ci++ % 4]!.map((x) => root + x),
        t,
        beat * 14,
        { layer: 'harm', level: 0.026, attack: 4, release: 5, cutoff: 900 },
      ),
    () => beat * 10,
  );
  M.seq(
    (t) => {
      if (M.rand() < Math.min(1, 0.65 * bias.density))
        M.pluck(root + 24 + deg(SC.maj, Math.floor(M.r(0, 8))), t, {
          layer: 'mel',
          type: 'sine',
          harm: 0.2,
          ratio: 2.76,
          level: 0.022,
          decay: 4.5,
          wet: 0.75,
          cutoff: 6000,
        });
    },
    () => beat * M.pick([2, 3, 5]),
  );
}
