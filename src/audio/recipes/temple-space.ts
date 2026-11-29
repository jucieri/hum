import type { ModuleCtx } from '../module';
import type { TempleDistance, TempleService, TempleSettings } from '../types';
import type { SampleId, SampleLease } from '../samples';
import { rng } from '../rng';

/* 晨钟's constants and the space around the courtyard: node helpers, the give-way groups and the
   distance chains that place the 早课 across the courtyard (DESIGN §8.15). */
export const TEMPLE_DEFAULTS: TempleSettings = {
  distance: 'farther',
  service: 'often',
};
/** Lift from the listening page's balance to the level of the other modules (measured, §8.15). */
export const TRIM = 1.04;
/** The strikes' shared limiter (dB): keeps a full strike under −1 dBFS at full volume. */
export const BELL_LIMIT = { threshold: -11, ratio: 20 };
export const LEVEL = {
  birds: 0.1515,
  birdsB: 0.2,
  eave: 0.321,
  bell: 1.48,
  chant: 0.671,
};
interface Distance {
  level: number;
  lowpass: number;
  highpass: number;
  air: number;
  pan: number;
  wet: number;
  /** [delay s, amount, pan] */
  reflections: readonly (readonly [number, number, number])[];
}
/** How far the 早课 is: level, the highs it keeps, the low body it loses, courtyard reflections. */
const DISTANCE: Record<TempleDistance, Distance> = {
  yard: {
    level: 0.85,
    lowpass: 2800,
    highpass: 0,
    air: 0,
    pan: -0.22,
    wet: 0.08,
    reflections: [
      [0.029, 0.3, 0.35],
      [0.053, 0.22, -0.5],
      [0.081, 0.15, 0.15],
    ],
  },
  far: {
    level: 0.56,
    lowpass: 2400,
    highpass: 160,
    air: 0.3,
    pan: -0.25,
    wet: 0.06,
    reflections: [
      [0.024, 0.36, 0.35],
      [0.041, 0.28, -0.5],
      [0.066, 0.22, 0.15],
      [0.097, 0.15, -0.2],
    ],
  },
  farther: {
    level: 0.39,
    lowpass: 2100,
    highpass: 200,
    air: 0.42,
    pan: -0.28,
    wet: 0.06,
    reflections: [
      [0.021, 0.42, 0.35],
      [0.036, 0.34, -0.5],
      [0.058, 0.27, 0.15],
      [0.088, 0.2, -0.2],
    ],
  },
};
export const TEXTS = ['xinjing', 'nianfo'] as const;
export const DISTANCES = Object.keys(DISTANCE) as TempleDistance[];
export const isDistance = (value: unknown): value is TempleDistance =>
  DISTANCES.includes(value as TempleDistance);
export const isService = (value: unknown): value is TempleService =>
  value === 'once' || value === 'often' || value === 'off';

export function templeSpace(M: ModuleCtx, settings: TempleSettings) {
  const { ctx, pool } = M;
  const gain = (value: number) => {
    const node = pool.track(ctx.createGain());
    node.gain.value = value;
    return node;
  };
  const pan = (node: AudioNode, value: number): AudioNode => {
    if (!value) return node;
    const panner = pool.track(ctx.createStereoPanner());
    panner.pan.value = value;
    node.connect(panner);
    return panner;
  };
  const filter = (type: BiquadFilterType, frequency: number, q = 0.5) => {
    const node = pool.track(ctx.createBiquadFilter());
    node.type = type;
    node.frequency.value = frequency;
    node.Q.value = q;
    return node;
  };

  const options = M.options.temple;
  const lease = (id: SampleId): SampleLease =>
    options?.acquire(id) ?? {
      ready: Promise.resolve(undefined),
      release: () => {},
    };
  const whenReady = (id: SampleId, use: (buffer: AudioBuffer) => void) => {
    const held = M.hold(lease(id));
    if (held.buffer) use(held.buffer);
    else
      void held.ready.then((buffer) => {
        if (buffer && M.alive) use(buffer);
      });
    return held;
  };
  /** A layer that comes and goes: a looped recording, faded up for `on` s, down for `off` s. */
  const wave = (
    id: SampleId,
    to: GainNode,
    level: number,
    on: readonly [number, number],
    off: readonly [number, number],
    first: readonly [number, number],
  ) => {
    const g = gain(0);
    g.connect(to);
    whenReady(id, (buffer) => {
      const source = pool.source(ctx.createBufferSource());
      source.buffer = buffer;
      source.loop = true;
      source.connect(g);
      source.start(Math.max(M.t0, ctx.currentTime), 0);
    });
    let up = false,
      peak = 0,
      next = 0;
    M.seq(
      (t) => {
        if (!up) {
          const rise = M.r(4, 8);
          peak = level * M.r(0.7, 1);
          g.gain.setValueAtTime(0, t);
          g.gain.linearRampToValueAtTime(peak, t + rise);
          next = rise + M.r(on[0], on[1]);
        } else {
          const fall = M.r(6, 10);
          g.gain.setValueAtTime(peak, t);
          g.gain.linearRampToValueAtTime(0, t + fall);
          next = fall + M.r(off[0], off[1]);
        }
        up = !up;
      },
      () => next,
      M.t0 + M.r(first[0], first[1]),
    );
  };
  /* Giving way: each group passes a gain for the bell and one for the 早课, in series, so the two
     never write the same automation. Levels are tracked, because events are scheduled up to 1.2 s
     ahead and the param's current value is not its value then. */
  const levels = new Map<AudioParam, number>();
  const glide = (
    param: AudioParam,
    to: number,
    at: number,
    seconds: number,
  ) => {
    const from = levels.get(param) ?? 1;
    param.cancelScheduledValues(at);
    param.setValueAtTime(from, at);
    param.linearRampToValueAtTime(to, at + Math.max(0.01, seconds));
    levels.set(param, to);
  };
  const group = (panValue: number, wet: number) => {
    const input = gain(1),
      bell = gain(1),
      service = gain(1);
    input.connect(bell);
    bell.connect(service);
    M.out(pan(service, panValue), wet, 'amb');
    return { input, bell: bell.gain, service: service.gain };
  };

  let air: GainNode | undefined; // a short open-air ambience (0.9 s), built on first use
  const airSend = () => {
    if (air) return air;
    air = gain(1);
    const conv = pool.track(ctx.createConvolver());
    const random = rng(6),
      length = Math.floor(ctx.sampleRate * 0.9),
      impulse = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let channel = 0; channel < 2; channel++) {
      const data = impulse.getChannelData(channel);
      for (let i = 0; i < length; i++)
        data[i] = (random() * 2 - 1) * Math.pow(1 - i / length, 4);
    }
    conv.buffer = impulse;
    const damp = filter('lowpass', 2500);
    air.connect(conv);
    conv.connect(damp);
    M.out(damp, 0, 'mel');
    return air;
  };
  /** One distance for the 早课; its select gain is open only for the chosen distance. */
  function chain(input: AudioNode, name: TempleDistance): GainNode {
    const d = DISTANCE[name];
    const select = gain(name === settings.distance ? 1 : 0);
    const level = gain(LEVEL.chant * TRIM * d.level);
    input.connect(level);
    level.connect(select);
    const lp = filter('lowpass', d.lowpass, 0.6);
    if (d.highpass) {
      const hp = filter('highpass', d.highpass);
      select.connect(hp);
      hp.connect(lp);
    } else select.connect(lp);
    M.out(pan(lp, d.pan), d.wet, 'mel');
    for (const [delay, amount, side] of d.reflections) {
      const echo = pool.track(ctx.createDelay(0.2));
      echo.delayTime.value = delay;
      const g = gain(amount),
        dull = filter('lowpass', 2000);
      lp.connect(echo);
      echo.connect(g);
      g.connect(dull);
      M.out(pan(dull, side), 0, 'mel');
    }
    if (d.air) {
      const send = gain(d.air);
      lp.connect(send);
      send.connect(airSend());
    }
    return select;
  }
  return { gain, pan, filter, glide, group, chain, lease, whenReady, wave };
}
