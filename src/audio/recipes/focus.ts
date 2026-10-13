import type { ModuleCtx } from '../module';
import type { Phase } from '../phase';
import type { Bias } from '../bias';
import { KEYS, SCALES as SC, deg, clamp, mtof } from '../theory';
import { AUDIO_META } from '../../content/audio-copy';
export function focus(M: ModuleCtx, ph: Phase, bias: Bias): void {
  const root = M.pick([50, 52, 48, 53, 47]),
    beat = 60 / (M.bpm = Math.round(64 * ph.tempo));
  M.key = KEYS[root % 12] + AUDIO_META.focus;
  M.noise('pink', {
    layer: 'amb',
    level: 0.035,
    freq: 900 * ph.bright,
    wet: 0.05,
  });
  const chords = [
    [0, 7, 11, 16],
    [-3, 4, 9, 12],
    [-7, 0, 4, 9],
    [-5, 2, 7, 14],
  ];
  let ci = 0;
  M.seq(
    (t) =>
      M.pad(
        chords[ci++ % 4]!.map((n) => root + n),
        t,
        beat * 20,
        { layer: 'harm', level: 0.03, attack: 3, release: 5, cutoff: 950 },
      ),
    () => beat * 16,
  );
  let idx = 5;
  M.seq(
    (t) => {
      if (M.rand() < Math.min(1, 0.55 * bias.density)) {
        idx = clamp(idx + M.pick([-2, -1, -1, 0, 1, 1, 2]), 2, 11);
        M.pluck(root + 12 + deg(SC.maj, idx), t, {
          layer: 'mel',
          level: 0.05,
          decay: 2.4,
          wet: 0.5,
          cutoff: 2400 * ph.bright * bias.bright,
        });
      }
    },
    () => beat * M.pick([1, 1, 1, 2, 0.5]),
  );
  M.seq(
    (t) =>
      M.pluck(root - 12, t, {
        type: 'sine',
        level: 0.055,
        decay: 3,
        wet: 0.2,
        ripple: false,
        pan: 0,
        layer: 'bass',
      }),
    () => beat * 8,
  );
}
