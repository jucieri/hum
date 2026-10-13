import type { ModuleCtx } from '../module';
import type { Phase } from '../phase';
import type { Bias } from '../bias';
import { KEYS, SCALES as SC, deg, clamp, mtof } from '../theory';
import { AUDIO_META } from '../../content/audio-copy';
export function wobble(M: ModuleCtx, ph: Phase, bias: Bias): void {
  const root = M.pick([48, 50, 53, 45]),
    e = 60 / (M.bpm = Math.round(96 * ph.tempo)) / 2;
  M.key = KEYS[root % 12] + AUDIO_META.wobble;
  const chords = [
    [0, 4, 7, 11],
    [2, 6, 9, 14],
    [-3, 0, 4, 7],
    [-5, 2, 7, 11],
  ];
  M.seq(
    (t, i) => {
      const s = i % 8,
        bar = Math.floor(i / 8),
        ch = chords[Math.floor(bar / 2) % 4]!;
      if (s === 0 && bar % 2 === 0)
        M.pad(
          ch.map((x) => root + x),
          t,
          e * 16 + 1,
          {
            layer: 'harm',
            level: 0.016,
            attack: 0.4,
            release: 1.2,
            cutoff: 900,
            type: 'sine',
            wet: 0.4,
          },
        );
      if (
        s === 0 ||
        s === 3 ||
        (s === 6 && M.rand() < Math.min(1, 0.6 * bias.density))
      )
        M.boing(root - 12 + ch[0]! + (s === 6 ? 7 : 0), t, {
          layer: 'bass',
          level: 0.08,
          dur: e * 1.6,
        });
      if (s === 2 || s === 6)
        M.pluck(root + 36 + M.pick([0, 7]), t, {
          type: 'sine',
          level: 0.025,
          decay: 0.07,
          wet: 0.05,
          ripple: false,
          layer: 'amb',
        });
      if (M.rand() < Math.min(1, (s % 2 ? 0.3 : 0.5) * bias.density))
        M.pluck(root + 12 + deg(SC.maj, Math.floor(M.r(0, 10))), t, {
          layer: 'mel',
          level: 0.045,
          decay: 0.45,
          wet: 0.3,
          cutoff: 2200,
          vib: 22,
          vibRate: 6.5,
        });
    },
    () => e,
  );
}
