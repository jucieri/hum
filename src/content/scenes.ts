import type { Scene } from './types';
export const SCN: Scene[] = [
  {
    id: 'nap',
    zh: '午睡',
    min: 20,
    steps: [
      {
        id: 'recovery',
        min: 18,
      },
      {
        id: 'focus',
        min: 2,
      },
    ],
  },
  {
    id: 'pomo',
    zh: '番茄钟',
    min: 30,
    steps: [
      {
        id: 'deep',
        min: 25,
      },
      {
        id: 'relax',
        min: 5,
      },
    ],
  },
  {
    id: 'bed',
    zh: '睡前',
    min: 30,
    steps: [
      {
        id: 'relax',
        min: 10,
      },
      {
        id: 'sleep',
        min: 20,
      },
    ],
  },
  {
    id: 'baby',
    zh: '哄睡',
    min: 40,
    steps: [
      {
        id: 'cradle',
        min: 30,
      },
      {
        id: 'sleep',
        min: 10,
      },
    ],
  },
  {
    id: 'calm',
    zh: '冥想',
    min: 10,
    steps: [
      {
        id: 'relax',
        min: 10,
      },
    ],
  },
];
