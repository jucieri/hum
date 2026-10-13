import type { ModuleId, SceneId } from '../content/types';
export type PlayerState =
  | 'idle'
  | 'playing'
  | 'paused'
  | 'fading'
  | 'interrupted';
export type PlayerEvent = 'PLAY' | 'PAUSE' | 'END' | 'FADE_DONE' | 'INTERRUPT';
export function transition(
  state: PlayerState,
  event: PlayerEvent,
): PlayerState {
  if (event === 'PLAY') return 'playing';
  if (event === 'PAUSE') return state === 'idle' ? 'idle' : 'paused';
  if (event === 'END' && state === 'playing') return 'fading';
  if (event === 'FADE_DONE' && state === 'fading') return 'paused';
  if (event === 'INTERRUPT' && (state === 'playing' || state === 'fading'))
    return 'interrupted';
  return state;
}
export function shouldWakeLock(
  state: PlayerState,
  id: ModuleId,
  scene: SceneId | undefined,
  visible: boolean,
): boolean {
  return (
    (state === 'playing' || state === 'fading') &&
    visible &&
    id !== 'sleep' &&
    id !== 'cradle' &&
    scene !== 'nap' &&
    scene !== 'baby' &&
    scene !== 'bed'
  );
}
