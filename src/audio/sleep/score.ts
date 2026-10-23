// Sleep v10 constants (DESIGN §8.11). Values are copied from the `candidate` recipe of
// dev/sleep-reference/sleep-engine.js; change them only together with the reference.

/** Stage of the night: 1 before 20 minutes, 2 before 40 minutes, 3 after. */
export type Stage = 1 | 2 | 3;
export const stageOf = (age: number): Stage =>
  age < 1200 ? 1 : age < 2400 ? 2 : 3;

/** Just intonation of the major pentatonic, relative to the pad root. */
export const JUST: Readonly<Record<number, number>> = {
  0: 1,
  2: 9 / 8,
  4: 5 / 4,
  7: 3 / 2,
  9: 5 / 3,
};
export const ROOTS = [50, 51, 53, 48] as const;

/** Pad sets per stage: [semitone above the root, relative level] per tone. */
export interface PadStage {
  level: number;
  ens: number;
  det: readonly [number, number, number, number];
  color: number;
  A: number;
  variants: readonly (readonly (readonly [number, number])[])[];
}
export const PADS: Readonly<Record<Stage, PadStage>> = {
  1: {
    level: 0.0126,
    ens: 1.4,
    det: [-12, -5, 4, 11],
    color: 14,
    A: 4,
    variants: [
      [
        [0, 1],
        [7, 0.72],
        [12, 0.55],
        [16, 0.42],
      ],
      [
        [0, 1],
        [7, 0.72],
        [16, 0.5],
        [19, 0.36],
      ],
      [
        [-5, 0.55],
        [0, 1],
        [7, 0.7],
        [16, 0.42],
      ],
    ],
  },
  2: {
    level: 0.0118,
    ens: 1.7,
    det: [-15, -6, 5, 14],
    color: 16,
    A: 10,
    variants: [
      [
        [-5, 0.7],
        [0, 1],
        [7, 0.7],
        [14, 0.4],
      ],
      [
        [0, 1],
        [7, 0.75],
        [14, 0.42],
        [19, 0.32],
      ],
      [
        [-5, 0.7],
        [7, 0.7],
        [12, 0.55],
        [14, 0.4],
      ],
    ],
  },
  3: {
    level: 0.0118,
    ens: 1.1,
    det: [-10, -4, 4, 10],
    color: 19,
    A: 45,
    variants: [
      [
        [0, 1],
        [7, 0.7],
        [12, 0.5],
      ],
      [
        [-5, 0.7],
        [0, 1],
        [7, 0.65],
      ],
      [
        [0, 1],
        [7, 0.7],
        [19, 0.32],
      ],
    ],
  },
};
/** Every voicing carries the same power, so a re-voicing changes colour, not level. */
export const PAD_POWER = 1.997;

/** The foreground conductor, per stage. */
export type ForegroundType = 'line' | 'voice' | 'flavour';
export interface ForegroundStage {
  w: Readonly<Record<ForegroundType, number>>;
  gap: readonly [number, number];
  over: number;
  flavourEvery: number;
  lv: number;
  lp: number;
  notes: readonly [number, number];
}
export const FG: Readonly<Record<Stage, ForegroundStage>> = {
  1: {
    w: { line: 0.5, voice: 0.35, flavour: 0.15 },
    gap: [8, 35],
    over: 0.4,
    flavourEvery: 180,
    lv: 1,
    lp: 3000,
    notes: [4, 6],
  },
  2: {
    w: { line: 0.35, voice: 0.45, flavour: 0.2 },
    gap: [20, 60],
    over: 0.3,
    flavourEvery: 150,
    lv: 0.85,
    lp: 2600,
    notes: [3, 5],
  },
  3: {
    w: { line: 0.3, voice: 0.45, flavour: 0.25 },
    gap: [40, 90],
    over: 0.2,
    flavourEvery: 150,
    lv: 0.7,
    lp: 2200,
    notes: [2, 4],
  },
};

/** The high line: tones above the root, the stable ones, and the third or fourth below each. */
export const LINE = [19, 24, 26, 28, 31] as const;
export const STABLE: readonly number[] = [19, 24, 28, 31];
export const BELOW: Readonly<Record<number, number | null>> = {
  19: null,
  24: 19,
  26: 19,
  28: 24,
  31: 28,
};
/** The vocal pad: two held tones and a top tone that moves slowly. */
export const VOICES: readonly {
  held: readonly number[];
  top: readonly number[];
}[] = [
  { held: [19, 24], top: [28, 26, 28] },
  { held: [19, 24], top: [26, 28] },
  { held: [19, 24], top: [31, 28] },
  { held: [24, 28], top: [31, 36, 31] },
];
/** Vowel formants of the "aah": [centre Hz, bandwidth Hz, gain]. */
export const FORMANTS = [
  [750, 110, 1],
  [1150, 140, 0.55],
  [2600, 220, 0.22],
] as const;

/** The opening motif 「星光」: semitones from the root and the gaps between its notes. */
export const MOTIF: { semis: readonly number[]; ioi: readonly number[] } = {
  semis: [-5, 0, 2, 4, 7, 4],
  ioi: [0.9, 0.9, 0.9, 1.0, 1.3],
};
export const SPAN = [6, 10, 12.5, 16.5] as const;
export const GAP = [7, 9, 11] as const;
export const PANS = [-0.35, 0.25, -0.15, 0.35, -0.25, 0.15] as const;

export const LEVEL = {
  star: 0.04,
  line: 0.013,
  voice: 0.0147,
  bloom: 0.0107,
  echo: 0.022,
} as const;
/** Recording levels, set so each matches the synthetic layer it replaces. */
export const RECORDED = { ocean: 0.414, wind: 0.123, far: 0.25, air: 0.043 };
export const OCEAN_COMPRESSOR = {
  threshold: -40,
  knee: 10,
  ratio: 3.5,
  attack: 0.25,
  // Browsers clamp a compressor's release to 1 s; the reference's 1.5 sounded as 1.
  release: 1,
};
/** 0.6 / the sea recording's envelope swing. */
export const FOLLOW_K = 118;
/** Module output trim after the tone filters. */
export const TRIM = { recorded: 0.91, synthetic: 0.925 };
