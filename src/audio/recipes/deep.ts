import type { ModuleCtx } from '../module';
import type { Phase } from '../phase';
import type { Bias } from '../bias';
import { KEYS, SCALES as SC, deg, clamp, mtof } from '../theory';
import { AUDIO_META } from '../../content/audio-copy';
export function deep(M: ModuleCtx, ph: Phase, bias: Bias): void {
  const root = M.pick([45, 43, 47, 41]),
    beat = 60 / (M.bpm = Math.round(48 * ph.tempo)),
    f = mtof(root);
  M.key = KEYS[root % 12] + AUDIO_META.deep;
  M.drone(f, { layer: 'harm', p: -1, level: 0.045, wet: 0 });
  M.drone(f + 10, { layer: 'harm', p: 1, level: 0.045, wet: 0 });
  M.drone(f / 2, {
    type: 'triangle',
    level: 0.03,
    cutoff: 260,
    wet: 0.1,
    layer: 'bass',
  });
  M.noise('brown', {
    layer: 'amb',
    level: 0.12,
    freq: 450,
    lfoRate: 0.05,
    lfoDepth: 150,
    wet: 0.05,
  });
  M.seq(
    (t) =>
      M.pad(
        [12, 19, 24, 27].map((x) => root + x),
        t,
        beat * 24,
        {
          layer: 'harm',
          level: 0.022,
          attack: 6,
          release: 8,
          cutoff: 700,
          type: 'sine',
        },
      ),
    () => beat * 16,
  );
  M.seq(
    (t) => {
      if (M.rand() < Math.min(1, 0.7 * bias.density))
        M.pluck(root + 24 + deg(SC.min, Math.floor(M.r(0, 7))), t, {
          layer: 'mel',
          type: 'sine',
          level: 0.03,
          decay: 4.5,
          wet: 0.75,
          cutoff: 3000,
        });
    },
    () => beat * M.pick([3, 4, 6]),
  );
}
