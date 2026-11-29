import type { Layer, ModuleId } from '../content/types';
import { defaultBias } from './bias';
import { phaseById, phaseOf } from './phase';
import { clamp } from './theory';
import { ModuleCtx } from './module';
import { createGraph, type AudioGraph } from './graph';
import { ramp } from './automation';
import { testTone } from './test-tone';
import { recipes } from './recipes';
import type { Current, Quality, Ripple, StartOptions } from './types';
import {
  sampleCache,
  type SampleBuffers,
  type SampleId,
  type SampleLease,
} from './samples';
import { TEMPLE_DEFAULTS } from './recipes/temple-space';
import type { SleepRecordings } from './types';
import { awaitRecordings, sleepPreview } from './sleep/loading';
interface EngineOptions {
  context?: BaseAudioContext;
  recordings?: SampleBuffers;
  recorded?: boolean;
  onSegment?: (time: number, duration: number, offsets: number[]) => void;
}
export function createEngine({
  context,
  recordings,
  recorded = true,
  onSegment,
}: EngineOptions = {}) {
  let graph: AudioGraph | undefined;
  let samples: ReturnType<typeof sampleCache> | undefined;
  let current: ModuleCtx | undefined, fading: ModuleCtx | undefined;
  let quality: Quality = 'standard',
    volume = 0.8,
    playing = false;
  let pauseTimer: ReturnType<typeof setTimeout> | undefined;
  let version = 0,
    startToken = 0;
  // Sleep waits up to 1.5 s for its recordings before it starts (DESIGN §8.12).
  let pending: Current | undefined;
  const events: Ripple[] = [];
  const stateListeners = new Set<(state: string) => void>();
  function requireActivation(property: 'isActive' | 'hasBeenActive'): void {
    if (navigator.userActivation?.[property] === false)
      throw new Error('Audio playback requires a user gesture');
  }
  function ensure(): AudioGraph {
    if (graph) return graph;
    if (!context) {
      requireActivation('isActive');
      const session = (
        navigator as Navigator & { audioSession?: { type: string } }
      ).audioSession;
      if (session) session.type = 'playback';
      context = new AudioContext();
    }
    graph = createGraph(context, quality);
    samples = sampleCache(
      context,
      recordings,
      recorded &&
        import.meta.env.MODE !== 'single' &&
        !(context instanceof OfflineAudioContext),
    );
    if (context instanceof AudioContext)
      context.addEventListener('statechange', () => {
        stateListeners.forEach((listener) => listener(context!.state));
      });
    return graph;
  }
  function resume(): void {
    const g = ensure();
    if (g.ctx instanceof AudioContext) {
      requireActivation('hasBeenActive');
      if (g.ctx.state !== 'running') void g.ctx.resume();
    }
    version++;
    clearTimeout(pauseTimer);
    playing = true;
    ramp(g.master.gain, volume * 2, g.ctx.currentTime, 1.2);
  }
  function start(id: ModuleId, seed: number, opts: StartOptions = {}): void {
    const g = ensure(),
      token = ++startToken;
    pending = undefined;
    // The fading sources retain their buffers; free the cache slots before loading the next scene.
    if (current?.id === 'temple' && id !== 'temple')
      current.releaseHeldSamples();
    if (id !== 'sleep') return begin(id, seed, opts);
    const canFetch =
      recorded &&
      import.meta.env.MODE !== 'single' &&
      !(g.ctx instanceof OfflineAudioContext);
    const injected =
      recordings?.['sleep-sea'] && recordings['sleep-wind']
        ? { sea: recordings['sleep-sea'], wind: recordings['sleep-wind'] }
        : undefined;
    if (!canFetch || !samples) return begin(id, seed, opts, injected);
    const leases = [
      samples.acquire('sleep-sea'),
      samples.acquire('sleep-wind'),
    ];
    const [sea, wind] = leases.map((lease) => lease.buffer);
    if (sea && wind) return begin(id, seed, opts, { sea, wind }, leases);
    const phase = opts.phaseOverride
      ? phaseById(opts.phaseOverride)
      : phaseOf();
    const tempo = phase.tempo * (opts.bias ?? defaultBias()).tempo;
    pending = { id, seed, ...sleepPreview(seed, tempo) };
    const requested = version;
    void awaitRecordings(leases).then((ready) => {
      if (token !== startToken || !graph)
        return leases.forEach((lease) => lease.release());
      pending = undefined;
      // A pause during the wait wins: the module is ready, playback stays paused.
      begin(id, seed, opts, ready, leases, requested !== version);
    });
  }
  function begin(
    id: ModuleId,
    seed: number,
    opts: StartOptions,
    sleepRecordings?: SleepRecordings,
    leases?: SampleLease[],
    stayPaused = false,
  ): void {
    const g = ensure(),
      bias = opts.bias ?? defaultBias();
    const phase = opts.phaseOverride
      ? phaseById(opts.phaseOverride)
      : phaseOf();
    const adjusted = {
      ...phase,
      tempo: phase.tempo * bias.tempo,
      bright: phase.bright * bias.bright,
    };
    fading?.dispose();
    fading = current;
    current = new ModuleCtx(id, seed, {
      context: g.ctx,
      master: g.master,
      reverb: g.reverb,
      ...(id === 'sleep' ? { hall: g.hall() } : {}),
      buffers: g.buffers,
      quality: () => quality,
      events,
      phase: adjusted,
      bias,
      mix: opts.mix,
      nature:
        recorded &&
        import.meta.env.MODE !== 'single' &&
        (id === 'relax' || id === 'recovery')
          ? samples?.acquire(id === 'relax' ? 'sea-a' : 'rain-a')
          : undefined,
      onSegment,
      ...(id === 'temple'
        ? {
            temple: {
              acquire: (sample: SampleId) => samples?.acquire(sample),
              settings: opts.temple ?? TEMPLE_DEFAULTS,
            },
          }
        : {}),
      ...(sleepRecordings ? { recordings: sleepRecordings } : {}),
      ...(leases ? { leases } : {}),
      ...(import.meta.env.DEV && opts.age ? { ageOffset: opts.age } : {}),
      ...(opts.trace ? { trace: opts.trace } : {}),
      ...(opts.parts ? { parts: opts.parts } : {}),
    });
    recipes[id](current, { ...phase, tempo: adjusted.tempo }, bias);
    current.loadNature();
    fading?.stop(playing ? (opts.crossfade ?? 2.5) : 0.05);
    // From silence, sleep fades in over 5 s (DESIGN §7.1); a switch keeps the crossfade.
    current.fadeIn(
      playing ? (opts.crossfade ?? 2.5) : id === 'sleep' ? 5 : 0.3,
    );
    current.run();
    if (!playing && !stayPaused) resume();
  }
  function pause(fade = 0.5): void {
    version++;
    if (!graph || !playing) return;
    playing = false;
    const token = ++version;
    ramp(graph.master.gain, 0, graph.ctx.currentTime, fade);
    clearTimeout(pauseTimer);
    pauseTimer = setTimeout(
      () => {
        if (token === version && !playing && graph?.ctx instanceof AudioContext)
          void graph.ctx.suspend();
      },
      fade * 1000 + 150,
    );
  }
  function dispose(): void {
    version++;
    startToken++;
    pending = undefined;
    clearTimeout(pauseTimer);
    current?.dispose();
    fading?.dispose();
    graph?.dispose();
    samples?.dispose();
    if (graph?.ctx instanceof AudioContext) void graph.ctx.close();
    current = undefined;
    fading = undefined;
    graph = undefined;
    playing = false;
  }
  return {
    start,
    pause,
    resume,
    dispose,
    events,
    onState(listener: (state: string) => void) {
      stateListeners.add(listener);
      return () => stateListeners.delete(listener);
    },
    test(pan: number): void {
      const g = ensure();
      const wasPlaying = playing;
      if (g.ctx instanceof AudioContext && g.ctx.state !== 'running') {
        requireActivation('hasBeenActive');
        void g.ctx.resume();
      }
      testTone(g, pan, volume * 2);
      if (!wasPlaying) {
        const token = ++version;
        clearTimeout(pauseTimer);
        pauseTimer = setTimeout(() => {
          if (token === version && !playing && g.ctx instanceof AudioContext)
            void g.ctx.suspend();
        }, 1400);
      }
    },
    get current(): Current | null {
      if (pending) return pending;
      return current
        ? {
            id: current.id,
            seed: current.seed,
            key: current.key,
            bpm: current.bpm,
          }
        : null;
    },
    get playing(): boolean {
      return playing;
    },
    now: (): number => graph?.ctx.currentTime ?? 0,
    setVolume: (value: number): void => {
      volume = clamp(value, 0, 1);
      if (graph && playing)
        ramp(graph.master.gain, volume * 2, graph.ctx.currentTime, 0.15);
    },
    setMix: (layer: Layer, value: number): void =>
      current?.setMix(layer, value),
    /** A live switch of the playing recipe (晨钟: 'distance', 'service'). */
    control: (name: string, value: unknown): void =>
      current?.control?.(name, value),
    setQuality: (value: Quality): void => {
      quality = value;
      if (graph) {
        ramp(
          graph.verbGain.gain,
          value === 'lite' ? 0 : 0.75,
          graph.ctx.currentTime,
          0.1,
        );
        ramp(
          graph.hallGain.gain,
          value === 'lite' ? 0 : 0.7,
          graph.ctx.currentTime,
          0.1,
        );
      }
    },
    level: (): number => {
      if (!graph || !playing) return 0;
      graph.analyser.getFloatTimeDomainData(graph.data);
      let sum = 0;
      for (const value of graph.data) sum += value * value;
      return clamp(Math.sqrt(sum / graph.data.length) * 7, 0, 1);
    },
    prepareOffline: (seconds: number): void => {
      if (!(graph?.ctx instanceof OfflineAudioContext))
        throw new Error('Offline context required');
      current?.pump(seconds);
    },
    ...(import.meta.env.DEV
      ? {
          debug: () => ({ current: current?.debug(), fading: fading?.debug() }),
        }
      : {}),
  };
}
