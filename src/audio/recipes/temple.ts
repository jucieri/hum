import type { ModuleCtx } from '../module';
import type { Phase } from '../phase';
import type { Bias } from '../bias';
import type { SampleLease } from '../samples';
import type { TempleDistance, TempleSettings } from '../types';
import { AUDIO_META } from '../../content/audio-copy';
import { rng } from '../rng';
import { ramp } from '../automation';
import { playSegments } from '../segment-player';
import {
  DISTANCES,
  BELL_LIMIT,
  LEVEL,
  TEMPLE_DEFAULTS,
  TEXTS,
  TRIM,
  isDistance,
  isService,
  templeSpace,
} from './temple-space';
export { TEMPLE_DEFAULTS } from './temple-space';

/*
 * 晨钟 (DESIGN §8.15): a temple courtyard at dawn. Birds and, in gusts, the eave bells; the big
 * bell now and then; and, from across the courtyard, the 早课 (心经 or 念佛 with a small 木鱼),
 * first about a minute in, then every 8–15 minutes. When the bell strikes the birds fall quiet and
 * the eave bells stop for a while; during the 早课 the bell and the eave bells keep silent and the
 * birds stay light; a strong bell calls the 早课 about 22 s before it starts.
 *
 * Every sound is a recording (public/audio/temple-*.m4a); the 早课 is rendered offline by our own
 * chant synthesizer (no human voice). The balance is the one the user approved on the listening
 * page (2026-11-29), converted to the hum files and lifted by TRIM to sit with the other modules.
 */

export function temple(M: ModuleCtx, _ph: Phase, _bias: Bias): void {
  const { ctx, pool } = M;
  M.key = 'F' + AUDIO_META.temple;
  M.bpm = 66;
  const settings: TempleSettings = {
    ...(M.options.temple?.settings ?? TEMPLE_DEFAULTS),
  };
  const { gain, pan, filter, glide, group, chain, lease, whenReady, wave } =
    templeSpace(M, settings);
  const birds = group(-0.15, 0.15),
    eave = group(-0.4, 0.3);

  /* ---- the bird bed: random 30–50 s stretches of the recording, crossfaded ---- */
  const bed = gain(LEVEL.birds * TRIM);
  bed.connect(birds.input);
  whenReady('temple-birds', (buffer) =>
    playSegments({
      context: ctx,
      pool,
      buffer,
      destination: bed,
      random: rng(M.seed + 71000),
      schedule: (step, duration) =>
        M.seq(step, duration, Math.max(M.t0 + 0.15, ctx.currentTime + 0.15)),
      minimum: 30,
      maximum: 50,
      crossfade: 6,
      initialFade: 5,
      points: 48,
    }),
  );

  /* ---- layers that come and go: a second, distant bird group and the eave bells in gusts ---- */
  wave(
    'temple-birds-b',
    birds.input,
    LEVEL.birdsB * TRIM,
    [18, 35],
    [25, 60],
    [12, 25],
  );
  wave(
    'temple-eave',
    eave.input,
    LEVEL.eave * TRIM,
    [10, 18],
    [45, 110],
    [28, 45],
  );

  /* ---- the bell ---- */
  let bellBuffer: AudioBuffer | undefined;
  whenReady('temple-bell', (buffer) => (bellBuffer = buffer));
  // Every strike goes through one fast limiter, so a full strike keeps its weight without
  // clipping, even at full volume (DESIGN §8.15).
  // The node adds its own make-up gain, 0.6 × the curve's loss at 0 dBFS; the gain after it
  // takes that back out, so below the threshold the bell passes at unity.
  const { threshold, ratio } = BELL_LIMIT,
    bellBus = gain(1),
    limiter = pool.track(ctx.createDynamicsCompressor()),
    unity = gain(Math.pow(10, (0.6 * threshold * (1 - 1 / ratio)) / 20));
  limiter.threshold.value = threshold;
  limiter.knee.value = 0;
  limiter.ratio.value = ratio;
  limiter.attack.value = 0.002;
  limiter.release.value = 0.35;
  bellBus.connect(limiter);
  limiter.connect(unity);
  M.out(unity, 0.45, 'harm');
  function strike(when: number, strength: number) {
    // The ripple starts at the striking seat, which the scene draws at the stage centre.
    M.options.events.push({
      at: when,
      x: 0.5,
      y: 0.5,
      s: 1.6 + 0.8 * strength,
    });
    const side = M.r(-0.12, 0.12); // drawn even before the recording arrives, for determinism
    if (!bellBuffer) return;
    pool.group(() => {
      const source = pool.source(ctx.createBufferSource());
      source.buffer = bellBuffer!;
      const lp = filter('lowpass', 2200 + 5000 * strength);
      const body = filter('lowshelf', 180);
      body.gain.value = 5;
      const level = gain(LEVEL.bell * TRIM * (0.55 + 0.45 * strength));
      source.connect(lp);
      lp.connect(body);
      body.connect(level);
      pan(level, side).connect(bellBus);
      source.start(when);
    });
    // the birds are startled quiet within a second and come back slowly; the eave bells stop
    glide(birds.bell, 0.25, when + 0.05, 0.8);
    glide(birds.bell, 1, when + M.r(9, 12), M.r(12, 18));
    glide(eave.bell, 0, when, 1.2);
    glide(eave.bell, 1, when + 16, 10);
  }

  /* ---- the 早课 ---- */
  const service = {
    next: M.t0 + 60,
    count: 0,
    turn: Math.floor(M.rand() * TEXTS.length),
    called: false,
    lease: undefined as SampleLease | undefined,
    text: undefined as (typeof TEXTS)[number] | undefined,
    cur: undefined as
      | {
          source: AudioBufferSourceNode;
          gain: GainNode;
          end: number;
          chains: Record<TempleDistance, GainNode>;
          lease: SampleLease;
        }
      | undefined,
  };
  const gap = () => M.r(480, 900);
  const allowed = () =>
    settings.service === 'often' ||
    (settings.service === 'once' && service.count === 0);
  const playing = (t: number) =>
    Boolean(service.cur && t < service.cur.end + 12);
  const soon = (t: number) =>
    allowed() &&
    !service.cur &&
    t > service.next - 45 &&
    t < service.next + 175;
  function begin(when: number, buffer: AudioBuffer, taken: SampleLease) {
    pool.group(() => {
      const source = pool.source(ctx.createBufferSource());
      source.buffer = buffer;
      const g = gain(0);
      g.gain.setValueAtTime(0, when);
      g.gain.linearRampToValueAtTime(1, when + 0.3);
      source.connect(g);
      const chains = Object.fromEntries(
        DISTANCES.map((name) => [name, chain(g, name)]),
      ) as Record<TempleDistance, GainNode>;
      source.start(when);
      const end = when + buffer.duration;
      service.cur = { source, gain: g, end, chains, lease: taken };
    });
    const end = service.cur!.end;
    // nothing may disturb the 早课: light birds only, no eave bells
    glide(birds.service, 0.4, when - 1, 6);
    glide(eave.service, 0, when - 1, 5);
    glide(birds.service, 1, end + 4, 15);
    glide(eave.service, 1, end + 8, 12);
    service.count++;
    service.next = end + gap();
    service.called = false;
  }
  function finish() {
    const cur = service.cur!;
    service.cur = undefined;
    cur.lease.release();
  }
  M.control = (name, value) => {
    const now = ctx.currentTime;
    if (name === 'distance' && isDistance(value)) {
      settings.distance = value;
      if (service.cur && service.cur.end > now)
        for (const d of DISTANCES)
          ramp(service.cur.chains[d].gain, d === value ? 1 : 0, now, 0.4);
    }
    if (name === 'service' && isService(value)) {
      settings.service = value;
      const cur = service.cur;
      if (value === 'off' && cur && cur.end > now) {
        // 不要 while it is on: the 早课 fades out in 4 s and the courtyard comes back
        ramp(cur.gain.gain, 0, now, 4);
        cur.source.stop(now + 4.2);
        cur.end = now + 4;
        glide(birds.service, 1, now + 4, 12);
        glide(eave.service, 1, now + 6, 10);
        service.next = now + gap();
      }
      if (value === 'off' && service.lease && !cur) {
        service.lease.release();
        service.lease = undefined;
      }
      // turned back on: the next 早课 comes after a short while, called by the bell
      if (allowed() && !service.cur && service.next < now + 40) {
        service.next = now + 40;
        service.called = false;
      }
    }
  };

  /* ---- the conductor: bells and 早课, a step every half second, scheduled 1.2 s ahead ---- */
  let nextBell = M.t0 + 10,
    bells = 0;
  M.seq(
    (t) => {
      const horizon = t + 0.5;
      if (service.cur && t > service.cur.end + 12) finish();
      if (allowed() && !service.cur) {
        // fetch the next text about 45 s before it is due
        if (!service.lease && t > service.next - 45) {
          service.text = TEXTS[service.turn % TEXTS.length]!;
          service.lease = M.hold(lease(`temple-${service.text}`));
        }
        if (!service.called && service.next - 22 < horizon) {
          strike(Math.max(service.next - 22, t), 1); // the bell that calls the 早课
          bells++;
          service.called = true;
        }
        if (service.next < horizon && service.lease) {
          const buffer = service.lease.buffer;
          if (buffer) {
            const held = service.lease;
            service.lease = undefined;
            service.turn++;
            begin(Math.max(service.next, t), buffer, held);
          } else service.next = t + 5; // still loading: try again shortly
        }
      }
      while (nextBell < horizon) {
        if (playing(nextBell)) {
          nextBell = service.cur!.end + M.r(25, 45);
          continue;
        }
        if (soon(nextBell)) {
          nextBell = service.next + 175 + M.r(25, 45);
          continue;
        }
        strike(nextBell, bells === 0 ? 1 : M.r(0.68, 0.95));
        bells++;
        if (bells > 2 && M.rand() < 0.25) {
          const again = nextBell + M.r(22, 30);
          if (!playing(again) && !soon(again)) strike(again, M.r(0.6, 0.8));
        }
        nextBell += bells === 1 ? M.r(45, 75) : M.r(95, 170);
      }
    },
    () => 0.5,
  );
}
