import { describe, expect, it } from 'vitest';
import { NodePool } from '../../src/audio/node-pool';
import { lineNote, padTone, voiceNote } from '../../src/audio/sleep/voices';
import { PADS } from '../../src/audio/sleep/score';
import type { ModuleCtx } from '../../src/audio/module';
import type { VoiceNote } from '../../src/audio/sleep/voice';

// A fake Web Audio graph that only records node types, settings and connections.
class Param {
  value = 0;
  setValueAtTime() {}
  linearRampToValueAtTime() {}
  setValueCurveAtTime() {}
  setTargetAtTime() {}
}
class Node {
  outputs: Node[] = [];
  onended: (() => void) | null = null;
  constructor(
    readonly kind: string,
    readonly params: Record<string, Param> = {},
  ) {}
  type = '';
  connect(target: Node) {
    this.outputs.push(target);
    return target;
  }
  disconnect() {}
  start() {}
  stop() {}
  get frequency() {
    return this.params.frequency!;
  }
  get detune() {
    return this.params.detune!;
  }
  get gain() {
    return this.params.gain!;
  }
  get pan() {
    return this.params.pan!;
  }
  get Q() {
    return this.params.Q!;
  }
}
function fakeModule(quality: 'standard' | 'lite') {
  const nodes: Node[] = [];
  const make = (kind: string, params: string[], type = '') => {
    const node = new Node(
      kind,
      Object.fromEntries(params.map((p) => [p, new Param()])),
    );
    node.type = type;
    nodes.push(node);
    return node;
  };
  const ctx = {
    createGain: () => make('gain', ['gain']),
    createOscillator: () => make('osc', ['frequency', 'detune'], 'sine'),
    createBiquadFilter: () =>
      make('biquad', ['frequency', 'Q', 'gain'], 'lowpass'),
    createStereoPanner: () => make('panner', ['pan']),
  };
  const M = {
    ctx,
    pool: new NodePool(true),
    quality: () => quality,
  } as unknown as ModuleCtx;
  return { M, nodes };
}
// Every saw must reach the voice only through two high-passes at 2.6 f (4th order).
function sawsAboveThirdHarmonic(nodes: Node[], f: number) {
  const saws = nodes.filter((n) => n.kind === 'osc' && n.type === 'sawtooth');
  for (const saw of saws) {
    const level = saw.outputs[0]!;
    const hp1 = level.outputs[0]!,
      hp2 = hp1.outputs[0]!;
    for (const hp of [hp1, hp2]) {
      expect(hp.kind).toBe('biquad');
      expect(hp.type).toBe('highpass');
      expect(hp.frequency.value).toBeCloseTo(f * 2.6, 6);
    }
    expect(hp1.outputs).toEqual([hp2]);
    expect(level.outputs).toEqual([hp1]);
  }
  return saws;
}
const sines = (nodes: Node[]) =>
  nodes.filter((n) => n.kind === 'osc' && n.type === 'sine');

describe('sleep v10 voices keep the core exact', () => {
  for (const quality of ['standard', 'lite'] as const) {
    it(`pad tone (${quality}): exact f and 2f, saws only above the third harmonic`, () => {
      const { M, nodes } = fakeModule(quality),
        f = 146.83,
        oscillators: OscillatorNode[] = [];
      const out = M.ctx.createGain();
      padTone(
        M,
        PADS[1],
        f,
        0.01,
        { pan: 0.1, detune: [-12, -5, 4, 11] },
        out,
        oscillators,
      );
      const core = sines(nodes);
      expect(core.map((o) => o.frequency.value)).toEqual([f, f * 2]);
      for (const o of core) expect(o.detune.value).toBe(0);
      const saws = sawsAboveThirdHarmonic(nodes, f);
      expect(saws.map((o) => o.detune.value)).toEqual(
        quality === 'lite' ? [-12, 11] : [-12, -5, 4, 11],
      );
      for (const saw of saws)
        expect(saw.outputs[0]!.gain.value).toBeCloseTo(
          (PADS[1].ens / 2) * (quality === 'lite' ? Math.SQRT2 : 1),
          9,
        );
      expect(oscillators).toHaveLength(quality === 'lite' ? 4 : 6);
    });
    it(`high line note (${quality}): exact harmonics, saws above the third harmonic`, () => {
      const { M, nodes } = fakeModule(quality),
        f = 440;
      lineNote(
        M,
        f,
        { t: 1, A: 4, H: 6, R: 7 },
        [0.5, -0.5],
        0.01,
        [0, 0.2],
        3000,
        M.ctx.createGain(),
      );
      expect(sines(nodes).map((o) => o.frequency.value)).toEqual([
        f,
        f * 2,
        f * 3,
      ]);
      for (const o of sines(nodes)) expect(o.detune.value).toBe(0);
      expect(sawsAboveThirdHarmonic(nodes, f)).toHaveLength(
        quality === 'lite' ? 0 : 2,
      );
    });
    it(`vocal pad note (${quality}): ${quality === 'lite' ? 5 : 8} exact partials`, () => {
      const { M, nodes } = fakeModule(quality),
        f = 330;
      const note: VoiceNote = {
        semi: 19,
        t: 1,
        A: 8,
        H: 20,
        R: 12,
        level: 0.01,
        pan: 0,
        drift: Array.from(
          { length: 8 },
          () => [[3, 1.1]] as [number, number][],
        ),
        detune: [0.3, -0.3],
      };
      voiceNote(M, f, note, M.ctx.createGain());
      const count = quality === 'lite' ? 5 : 8;
      expect(sines(nodes).map((o) => o.frequency.value)).toEqual(
        Array.from({ length: count }, (_, i) => f * (i + 1)),
      );
      for (const o of sines(nodes)) expect(o.detune.value).toBe(0);
      expect(sawsAboveThirdHarmonic(nodes, f)).toHaveLength(
        quality === 'lite' ? 0 : 2,
      );
    });
  }
});
