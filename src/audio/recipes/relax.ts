import type { ModuleCtx } from '../module';
import type { Phase } from '../phase';
import type { Bias } from '../bias';
import { KEYS, SCALES as SC, deg, clamp, mtof } from '../theory';
import { AUDIO_META } from '../../content/audio-copy';
export function relax(M: ModuleCtx, ph: Phase, bias: Bias): void {
  const root = M.pick([53, 51, 55, 50]),
    beat = 60 / (M.bpm = Math.round(52 * ph.tempo));
  M.key = KEYS[root % 12] + AUDIO_META.relax;
  M.noise('pink', {
    layer: 'amb',
    level: 0.05,
    freq: 800,
    lfoRate: 0.07,
    lfoDepth: 450,
    gainLfoRate: 0.083,
    gainLfoDepth: 0.035,
    wet: 0.15,
  });
  const chords = [
    [0, 4, 7, 14],
    [-3, 4, 7, 12],
    [-7, 0, 4, 9],
    [-5, 2, 7, 11],
  ];
  let ci = 0;
  M.seq(
    (t) =>
      M.pad(
        chords[ci++ % 4]!.map((x) => root + x),
        t,
        beat * 14,
        { layer: 'harm', level: 0.03, attack: 4, release: 5, cutoff: 1000 },
      ),
    () => beat * 10,
  );
  M.seq(
    (t) => {
      if (M.rand() < Math.min(1, 0.55 * bias.density))
        M.pluck(root + 12 + deg(SC.maj, Math.floor(M.r(3, 11))), t, {
          layer: 'mel',
          type: 'sine',
          harm: 0.12,
          ratio: 2.01,
          level: 0.035,
          decay: 3.5,
          wet: 0.7,
        });
    },
    () => beat * M.pick([2, 3, 4]),
  );
}
