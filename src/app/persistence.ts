import { save, capLists, pruneStats } from './store';
import type { Store, StoragePort } from './store-types';
export const storage: StoragePort = {
  getItem: (key) => localStorage.getItem(key),
  setItem: (key, value) => localStorage.setItem(key, value),
};
export function persistence(current: () => Store) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  function flush() {
    clearTimeout(timer);
    const store = current();
    capLists(store);
    pruneStats(store);
    save(storage, store);
  }
  window.addEventListener('pagehide', flush);
  return {
    flush,
    save() {
      clearTimeout(timer);
      timer = setTimeout(flush, 400);
    },
  };
}
