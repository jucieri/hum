import { createEngine } from '../../../src/audio/engine';
import { recipes } from '../../../src/audio/recipes';
import { defaultBias, deriveBias } from '../../../src/audio/bias';
import type { ModuleId } from '../../../src/content/types';
import type { Quality } from '../../../src/audio/types';
import { traceVoices, type VoiceCall } from './voice-trace';
import { metrics } from './audio-metrics';

export async function renderVoices(
  id: ModuleId,
  quality: Quality = 'standard',
  seconds = 8,
  busy = false,
) {
  const ctx = new OfflineAudioContext(2, 48000 * seconds, 48000);
  const engine = createEngine({ context: ctx });
  engine.setQuality(quality);
  const calls: VoiceCall[] = [];
  const bias = busy
    ? deriveBias(
        Array.from({ length: 3 }, () => ({
          id,
          seed: 427,
          kind: 'meh' as const,
          reasons: ['busy'],
          at: 100,
        })),
        id,
        100,
      )
    : defaultBias();
  const original = recipes[id];
  recipes[id] = (module, phase, bias) => {
    traceVoices(module, calls);
    original(module, phase, bias);
  };
  try {
    engine.start(id, 427, { phaseOverride: 'afternoon', bias });
  } finally {
    recipes[id] = original;
  }
  engine.prepareOffline(seconds);
  const buffer = await ctx.startRendering();
  const events = [...engine.events];
  engine.dispose();
  const notes = calls.filter(
    (call) => typeof call.args[1] !== 'number' || call.args[1] < seconds,
  );
  return { buffer, calls: notes, events, metrics: await metrics(buffer) };
}
export async function compare(id: ModuleId) {
  const first = await renderVoices(id),
    second = await renderVoices(id);
  const lite = await renderVoices(id, 'lite');
  const liteSecond = await renderVoices(id, 'lite');
  function difference(first: AudioBuffer, second: AudioBuffer) {
    let max = 0;
    for (let channel = 0; channel < first.numberOfChannels; channel++) {
      const a = first.getChannelData(channel),
        b = second.getChannelData(channel);
      for (let i = 0; i < a.length; i++)
        max = Math.max(max, Math.abs(a[i]! - b[i]!));
    }
    return max;
  }
  return {
    first: first.metrics,
    second: second.metrics,
    lite: lite.metrics,
    maxDifference: difference(first.buffer, second.buffer),
    liteDifference: difference(lite.buffer, liteSecond.buffer),
    liteTrace: lite.calls,
    liteSecondTrace: liteSecond.calls,
    firstTrace: first.calls,
    secondTrace: second.calls,
    firstEvents: first.events,
    secondEvents: second.events,
  };
}
export async function cradleDensity() {
  const first = await renderVoices('cradle', 'standard', 60);
  const adjusted = await renderVoices('cradle', 'standard', 60, true);
  const notes = (calls: VoiceCall[], layer: string) =>
    calls.filter(
      (call) =>
        call.voice === 'pluck' &&
        (call.args[2] as { layer: string }).layer === layer,
    );
  return {
    before: notes(first.calls, 'harm').length,
    after: notes(adjusted.calls, 'harm').length,
    melody: notes(first.calls, 'mel'),
    adjustedMelody: notes(adjusted.calls, 'mel'),
  };
}
