import type { ModuleCtx } from './module';
import type { Layer } from '../content/types';
import type { SampleLease } from './samples';
import type { NoiseKind } from './types';
import { recording } from './recording';
import { rng } from './rng';
import { ramp } from './automation';

export class NatureLayer {
  readonly dry: GainNode;
  readonly wet: GainNode;
  loaded = false;
  constructor(
    private readonly module: ModuleCtx,
    private readonly lease: SampleLease,
  ) {
    const { ctx, pool, layers } = module;
    this.dry = pool.track(ctx.createGain());
    this.wet = pool.track(ctx.createGain());
    this.dry.connect(layers.amb.dry);
    this.wet.connect(layers.amb.wet);
  }
  replaces(kind: NoiseKind) {
    return this.module.id === 'relax' ? kind === 'pink' : kind === 'white';
  }
  out = (node: AudioNode, wet: number, _layer: Layer): void => {
    node.connect(this.dry);
    if (wet > 0) {
      const send = this.module.pool.track(this.module.ctx.createGain());
      send.gain.value = wet;
      node.connect(send);
      send.connect(this.wet);
    }
  };
  begin(): void {
    if (this.lease.buffer) this.start(this.lease.buffer, true);
    else
      void this.lease.ready.then((buffer) => {
        if (buffer && this.module.alive) this.start(buffer, false);
      });
  }
  private start(buffer: AudioBuffer, immediate: boolean) {
    const m = this.module;
    const gate = m.pool.track(m.ctx.createGain());
    gate.gain.value = immediate ? 1 : 0;
    recording(
      m.ctx,
      m.pool,
      (node, wet, layer) => {
        node.connect(gate);
        m.out(gate, wet, layer);
      },
      {
        buffer,
        random: rng(m.seed + 70000),
        schedule: (step, duration) =>
          m.seq(step, duration, m.ctx.currentTime + 0.15),
        minimum: 30,
        maximum: 50,
        crossfade: 6,
        initialFade: immediate ? 6 : 0.01,
        points: 48,
        layer: 'amb',
        // Recovery's rain: 2 dB lower since 2026-10-21, as its synthetic stand-in.
        level: m.id === 'relax' ? 0.16 : 0.111,
        frequency: m.id === 'relax' ? 2400 : 6500,
        wet: m.id === 'relax' ? 0.15 : 0.25,
        onSegment: m.options.onSegment,
      },
    );
    for (const node of [this.dry, this.wet]) {
      if (immediate) node.gain.value = 0;
      else ramp(node.gain, 0, m.ctx.currentTime, 4);
    }
    if (!immediate) ramp(gate.gain, 1, m.ctx.currentTime, 4);
    this.loaded = true;
  }
  release(): void {
    this.lease.release();
  }
}
