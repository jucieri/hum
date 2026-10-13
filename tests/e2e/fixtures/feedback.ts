import { createEngine } from '../../../src/audio/engine';
import { deriveBias } from '../../../src/audio/bias';
import { metrics } from './audio-metrics';
async function density(adjusted: boolean) {
  const context = new OfflineAudioContext(2, 24000 * 60, 24000),
    engine = createEngine({ context });
  let events = 0;
  const push = engine.events.push.bind(engine.events);
  engine.events.push = (...items) => {
    events += items.filter((event) => event.at < 60).length;
    return push(...items);
  };
  const feedback = adjusted
    ? Array.from({ length: 3 }, () => ({
        id: 'focus' as const,
        seed: 427,
        kind: 'meh' as const,
        reasons: ['busy'],
        at: 100,
      }))
    : [];
  engine.start('focus', 427, {
    phaseOverride: 'afternoon',
    bias: deriveBias(feedback, 'focus', 100),
  });
  engine.prepareOffline(60);
  const result = await metrics(await context.startRendering());
  engine.dispose();
  return { events, ...result };
}
declare global {
  interface Window {
    feedbackDensity: typeof density;
  }
}
window.feedbackDensity = density;
