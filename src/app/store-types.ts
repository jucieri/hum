import type { Feedback, Layer, ModuleId } from '../content/types';
import type { TempleDistance, TempleService } from '../audio/types';

export interface Song {
  id: ModuleId;
  seed: number;
  key: string;
  bpm: number;
  at: number;
}
export interface Store {
  v: 1;
  prefs: {
    onboarded: boolean;
    goals: ModuleId[];
    vol: number;
    motion: 'system' | 'on' | 'off';
    defTimer: 0 | 15 | 30 | 60;
    timerEnd: 'fade' | 'wake';
    quality: 'standard' | 'lite';
    haptics: boolean;
    templeDistance: TempleDistance;
    templeService: TempleService;
  };
  last: ModuleId;
  mix: Partial<Record<ModuleId, Partial<Record<Layer, number>>>>;
  fav: { songs: Song[]; wisdom: number[] };
  stats: Record<string, Partial<Record<ModuleId, number>>>;
  feedback: Feedback[];
  seedPrefs: Partial<Record<ModuleId, { liked: number[]; avoided: number[] }>>;
}
export interface StoragePort {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}
