import type { createEngine } from '../audio/engine';
import type { ViewState, Screen } from '../ui/types';
import type { createLayers } from '../ui/layers';
import type { createView } from '../ui/view';
import type { createRenderer } from '../visual/renderer';
export interface AppContext {
  state: ViewState;
  engine: ReturnType<typeof createEngine>;
  visual: ReturnType<typeof createRenderer>;
  layers: ReturnType<typeof createLayers>;
  view: ReturnType<typeof createView>;
  save(): void;
  flush(): void;
  toast(message: string, undo?: () => void, seconds?: number): void;
  go(name: Screen): void;
  motion(): void;
}
