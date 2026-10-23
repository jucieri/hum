// T14: does the shipped pad (an equal pair detuned ±7 cents) beat audibly in the other modules?
// Renders a module either whole or with every voice but the pads silenced (same random draws).
import { ModuleCtx } from '../../../src/audio/module';
import { createGraph } from '../../../src/audio/graph';
import { recipes } from '../../../src/audio/recipes';
import { phaseById } from '../../../src/audio/phase';
import { defaultBias } from '../../../src/audio/bias';
import type { ModuleId } from '../../../src/content/types';
import { analyse } from '../helpers/audio-metrics';

async function measure(id: ModuleId, seed: number, padOnly: boolean) {
  const context = new OfflineAudioContext(2, 24000 * 240, 24000);
  const graph = createGraph(context, 'standard');
  graph.master.gain.value = 1.6;
  const phase = phaseById('afternoon'),
    bias = defaultBias();
  const module = new ModuleCtx(id, seed, {
    context,
    master: graph.master,
    reverb: graph.reverb,
    buffers: graph.buffers,
    phase,
    bias,
    quality: () => 'standard',
    events: [],
  });
  if (padOnly) {
    // Silence by level only, so every voice still draws the same random numbers.
    const { noise, drone, pluck, boing } = module;
    module.noise = (kind, o) =>
      noise(kind, { ...o, level: 0, gainLfoDepth: 0 });
    module.drone = (f, o) => drone(f, { ...o, level: 0 });
    module.pluck = (m, t, o) => pluck(m, t, { ...o, level: 1e-9 });
    module.boing = (m, t, o) => boing(m, t, { ...o, level: 1e-9 });
  }
  recipes[id](module, phase, bias);
  module.fadeIn(0.3);
  module.pump(240);
  const buffer = await context.startRendering();
  module.dispose();
  graph.dispose();
  const m = analyse(buffer, 0);
  return {
    id,
    seed,
    padOnly,
    periodS: m.periodS,
    periodR: m.periodR,
    periodProm: m.periodProm,
    lufs: m.lufs,
  };
}
window.padTests = { measure };
declare global {
  interface Window {
    padTests: { measure: typeof measure };
  }
}
