import type { ModuleCtx } from '../module';
import type { Phase } from '../phase';
import type { Bias } from '../bias';
import { KEYS, SCALES as SC, deg, clamp, mtof } from '../theory';
import { AUDIO_META } from '../../content/audio-copy';
export function sleep(M: ModuleCtx, ph: Phase, bias: Bias): void {
  const root = M.pick([45, 43, 46, 41]),
    beat = 60 / (M.bpm = Math.round(40 * ph.tempo)),
    t0 = M.ctx.currentTime;
  M.key = KEYS[root % 12] + AUDIO_META.sleep;
  const n = M.noise('brown', {
    layer: 'amb',
    level: 0.18,
    freq: 320,
    lfoRate: 0.03,
    lfoDepth: 80,
    wet: 0.05,
  });
  n.g.gain.linearRampToValueAtTime(0.18, t0 + 3);
  n.g.gain.linearRampToValueAtTime(0.1, t0 + 1200);
  M.seq(
    (t) =>
      M.pad(
        [-12, -5, 0, 7].map((x) => root + x),
        t,
        beat * 16,
        {
          layer: 'harm',
          level: 0.03,
          attack: 6,
          release: 7,
          cutoff: 480,
          type: 'sine',
          wet: 0.6,
        },
      ),
    () => beat * 12,
  );
  M.seq(
    (t) => {
      const fade = Math.max(0.3, 1 - (t - t0) / 1200);
      if (M.rand() < Math.min(1, 0.6 * bias.density))
        M.pluck(root + 12 + deg(SC.min, Math.floor(M.r(0, 6))), t, {
          layer: 'mel',
          type: 'sine',
          level: 0.025 * fade,
          decay: 5,
          wet: 0.8,
          cutoff: 1500,
        });
    },
    () => beat * M.pick([4, 6, 8]),
  );
}
