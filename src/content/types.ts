export type ModuleId =
  | 'focus'
  | 'deep'
  | 'relax'
  | 'sleep'
  | 'recovery'
  | 'temple'
  | 'cradle'
  | 'wobble';
export type Layer = 'amb' | 'harm' | 'mel' | 'bass';
export type SceneId = 'nap' | 'pomo' | 'bed' | 'baby' | 'calm';
export type PhaseId = 'morning' | 'afternoon' | 'evening' | 'night';
export interface Feedback {
  id: ModuleId;
  seed: number | null;
  kind: 'like' | 'meh' | 'dislike';
  reasons: string[];
  at: number;
}
export interface Scene {
  id: SceneId;
  zh: string;
  min: number;
  steps: { id: ModuleId; min: number }[];
}
export interface Soundscape {
  id: ModuleId;
  zh: string;
  en: string;
  cat: string[];
  span: string;
  short: string;
  desc: string;
  special?: boolean;
  tag?: string;
}
