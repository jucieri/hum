import type { ModuleCtx } from '../module';
import type { Phase } from '../phase';
import { KEYS, clamp, deg, SCALES } from '../theory';
import { makeForm, PROGRESSION } from '../lullaby';
import { AUDIO_META } from '../../content/audio-copy';
import type { Bias } from '../bias';
import { rng } from '../rng';
export function cradle(M: ModuleCtx, ph: Phase, bias: Bias): void {
  const accompaniment = rng(M.seed + 50000);
  const root = M.pick([55, 53, 57, 52, 50]),
    beat = 60 / (M.bpm = Math.round(66 * ph.tempo));
  M.key = KEYS[root % 12] + AUDIO_META.cradle;
  M.noise('brown', {
    layer: 'amb',
    level: 0.045,
    freq: 420,
    gainLfoRate: 0.16,
    gainLfoDepth: 0.025,
    wet: 0,
  });
  let form = makeForm(M.rand),
    index = 0;
  M.seq(
    (time, i) => {
      const bar = i % 8;
      if (i > 0 && bar === 0) {
        index++;
        if (index >= form.length) {
          form = makeForm(M.rand);
          index = 0;
        }
      }
      const chord = PROGRESSION[bar]!,
        phrase = form[index]!;
      for (const note of phrase) {
        if (note.bar !== bar) continue;
        M.pluck(root + deg(SCALES.maj, note.idx), time + note.off * beat, {
          layer: 'mel',
          type: 'sine',
          harm: 0.2,
          ratio: 3,
          level: 0.075,
          decay: clamp(note.dur * beat + 0.9, 1, 3.2),
          wet: 0.55,
          cutoff: 5200,
          pan: M.r(-0.25, 0.25),
          ry: 0.24 + (10 - note.idx) * 0.04,
        });
      }
      M.pluck(root - 12 + chord[0]!, time, {
        layer: 'bass',
        type: 'sine',
        level: 0.07,
        decay: beat * 3,
        wet: 0.2,
        ripple: false,
        pan: 0,
      });
      for (const [offset, pan] of [
        [1, -0.2],
        [2, 0.2],
      ] as const) {
        if (accompaniment() >= Math.min(1, bias.density)) continue;
        M.pluck(root + chord[offset]!, time + beat * offset, {
          layer: 'harm',
          level: 0.016,
          decay: 0.7,
          wet: 0.3,
          ripple: false,
          cutoff: 1300,
          pan,
        });
      }
      M.pad(
        chord.map((pitch) => root + pitch),
        time,
        beat * 3 + 1.4,
        {
          layer: 'harm',
          level: 0.012,
          attack: 0.9,
          release: 1.2,
          cutoff: 750,
          type: 'sine',
          wet: 0.6,
        },
      );
    },
    () => beat * 3,
  );
}
