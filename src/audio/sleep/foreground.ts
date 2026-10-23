// Sleep v10 foreground (DESIGN §8.11): the opening stars, then the high line, the vocal pad and
// the flavours taking turns all night. Registration order and random draws follow the
// `candidate` recipe of dev/sleep-reference/sleep-engine.js.
import type { ModuleCtx } from '../module';
import type { SleepBase } from './base';
import { clamp } from './draw';
import { advance, conductor, pickType } from './conductor';
import { planLine } from './line';
import { motifShift, overture, type StarNote } from './motif';
import { planFlavour, planVoice } from './voice';
import { FG, LEVEL, MOTIF, PANS, SPAN, stageOf } from './score';
import { bell, bus, lineNote, swell, voiceNote } from './voices';

export function sleepForeground(
  M: ModuleCtx,
  root: number,
  hz: (semi: number) => number,
  base: SleepBase,
  density: number,
): void {
  const ctx = M.ctx,
    t0 = M.t0,
    a0 = M.age(t0),
    bright = M.phase.bright;
  const P = {
    upper: M.part('upper'),
    voice: M.part('voice'),
    flavour: M.part('flavour'),
    stars: M.part('stars'),
  };
  const ripple = (at: number, x: number, y: number) => {
    M.options.events.push({ at, x, y, s: 1 });
    if (M.options.events.length > 80) M.options.events.shift();
  };

  // The opening: 「星光」 four times, slower each time, first star at 4 s (the pad surfaces first).
  const T = motifShift(root);
  const stars = bus(M, 0.75, 'mel', 300, 5000 * bright);
  stars.g.gain.value = P.stars;
  for (const [delay, pan] of [
    [0.38, -0.7],
    [0.57, 0.7],
  ] as const) {
    const dl = M.pool.track(ctx.createDelay(1));
    dl.delayTime.value = delay;
    const fb = M.pool.track(ctx.createGain());
    fb.gain.value = 0.25;
    const fl = M.pool.track(ctx.createBiquadFilter());
    fl.type = 'lowpass';
    fl.frequency.value = 2200;
    const send = M.pool.track(ctx.createGain());
    send.gain.value = 0.16;
    stars.g.connect(dl);
    dl.connect(fl);
    fl.connect(fb);
    fb.connect(dl);
    fl.connect(send);
    const p = M.pool.track(ctx.createStereoPanner());
    p.pan.value = pan;
    send.connect(p);
    M.out(p, 0.4, 'mel');
  }
  const lo = Math.min(...MOTIF.semis),
    hi = Math.max(...MOTIF.semis);
  const star = (n: StarNote) => {
    const stretch = SPAN[n.pass]! / 6,
      attack = 0.006 + 0.003 * n.pass,
      level =
        LEVEL.star *
        [1, 0.86, 0.74, 0.62][n.pass]! *
        (0.88 + (0.12 * (n.semi - lo)) / (hi - lo)),
      b = [1, 0.85, 0.7, 0.55][n.pass]!,
      tau = 1.8 * Math.pow(stretch, 0.4);
    bell(
      M,
      hz(T + n.semi),
      n.t,
      attack,
      level,
      PANS[n.k]!,
      [
        [1, 1, tau],
        [2, 0.28 * b, (0.9 * tau) / 1.8],
        [3, 0.08 * b, 0.5],
        [5.4, 0.05 * b, 0.18],
      ],
      stars.input,
    );
    ripple(
      n.t,
      clamp(0.5 + PANS[n.k]! * 1.1, 0.1, 0.9),
      clamp(0.62 - (n.semi + 5) / 40, 0.15, 0.7),
    );
    M.log({
      k: 'star',
      t: n.t,
      midi: root + T + n.semi,
      pass: n.pass,
      idx: n.k,
    });
  };
  const queue = a0 < 1 ? overture(t0 + 4) : [];
  const lastStar = queue.length ? queue[queue.length - 1]!.t : null;
  if (queue.length)
    M.log({ k: 'overture', t: t0 + 4, last: lastStar, motif: '星光' });
  let qi = 0;
  M.seq(
    (t) => {
      while (qi < queue.length && queue[qi]!.t < t + 0.6) star(queue[qi++]!);
    },
    () => 0.5,
  );

  // The foreground voices.
  const upper = bus(M, 0.85, 'harm', 180, 3200 * bright);
  upper.g.gain.value = P.upper;
  const voiceBus = bus(M, 0.85, 'harm', 160, 3400 * bright);
  voiceBus.g.gain.value = P.voice;
  const bloomBus = bus(M, 0.5, 'bass', 30, 420);
  bloomBus.g.gain.value = P.flavour;
  let flavourKind: 'echo' | 'bloom' = M.rand() < 0.5 ? 'echo' : 'bloom';
  const playLine = (t: number, stage: 1 | 2 | 3, first: boolean) => {
    const phrase = planLine(M, t, stage, first);
    const lv = LEVEL.line * FG[stage].lv,
      lpf = FG[stage].lp * bright;
    for (const note of phrase.notes) {
      lineNote(
        M,
        hz(note.semi),
        note,
        note.detune,
        lv,
        [note.p0, note.p1],
        lpf,
        upper.input,
      );
      if (note.below)
        lineNote(
          M,
          hz(note.below.semi),
          { ...note, t: note.t + 0.4 },
          note.below.detune,
          lv * 0.6,
          [-note.p0 * 0.6, -note.p1 * 0.6],
          lpf * 0.9,
          upper.input,
        );
      M.log({
        k: 'unote',
        t: note.t,
        A: note.A,
        H: note.H,
        R: note.R,
        end: note.end,
        midi: root + note.semi,
        below: note.below ? root + note.below.semi : null,
        stage,
      });
    }
    ripple(t + 3, phrase.rippleX, 0.2);
    return { rel: phrase.rel, end: phrase.end, detail: { n: phrase.n } };
  };
  const playVoice = (t: number, stage: 1 | 2 | 3) => {
    const pad = base.pad();
    const avoid = pad
      ? pad.tones
          .map((x) => x.semi)
          .concat(pad.color.val > 0.001 ? [pad.color.semi] : [])
      : [];
    const plan = planVoice(M, t, stage, avoid);
    for (const note of plan.notes)
      voiceNote(M, hz(note.semi), note, voiceBus.input);
    ripple(t + plan.notes[0]!.A, 0.5, 0.35);
    return {
      rel: plan.rel,
      end: plan.end,
      detail: {
        voicing: plan.voicing,
        held: plan.held.map((s) => root + s),
        top: plan.top.map((s) => root + s),
      },
    };
  };
  const playFlavour = (t: number, stage: 1 | 2 | 3) => {
    const kind = flavourKind;
    flavourKind = kind === 'echo' ? 'bloom' : 'echo';
    const plan = planFlavour(M, t, stage, kind);
    if (plan.kind === 'echo') {
      for (const n of plan.notes) {
        bell(
          M,
          hz(T + n.semi),
          n.t,
          0.02,
          n.level,
          n.pan,
          [
            [1, 1, 2.6],
            [2, 0.18, 1.2],
            [3, 0.05, 0.4],
          ],
          stars.input,
        );
        ripple(n.t, clamp(0.5 + n.pan, 0.1, 0.9), 0.3);
      }
      return {
        rel: plan.rel,
        end: plan.end,
        detail: { kind, midis: plan.notes.map((n) => root + T + n.semi) },
      };
    }
    swell(
      M,
      hz(-12),
      plan.t,
      plan.A,
      plan.H,
      plan.R,
      plan.level,
      bloomBus.input,
    );
    return { rel: plan.rel, end: plan.end, detail: { kind, midi: root - 12 } };
  };

  // The conductor.
  const c = conductor();
  const firstAt = lastStar !== null ? lastStar + M.r(12, 16) : t0 + M.r(4, 12);
  let fgNext = 0;
  M.seq(
    (t, i) => {
      if (i === 0) {
        fgNext = firstAt - t;
        return;
      }
      const stage = stageOf(M.age(t));
      const type = i === 1 ? 'line' : pickType(M, c, t, stage);
      const it =
        type === 'line'
          ? playLine(t, stage, i === 1)
          : type === 'voice'
            ? playVoice(t, stage)
            : playFlavour(t, stage);
      const { next, over } = advance(
        M,
        c,
        { type, t, rel: it.rel, end: it.end, stage },
        density,
      );
      M.log({
        k: 'fg',
        type,
        t,
        rel: it.rel,
        end: it.end,
        stage,
        over,
        next,
        ...it.detail,
      });
      fgNext = next - t;
    },
    () => fgNext,
  );
}
