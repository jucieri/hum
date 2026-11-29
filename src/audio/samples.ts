export type SampleId =
  | 'rain-a'
  | 'sea-a'
  | 'sleep-sea'
  | 'sleep-wind'
  | 'temple-birds'
  | 'temple-birds-b'
  | 'temple-eave'
  | 'temple-bell'
  | 'temple-xinjing'
  | 'temple-nianfo';
export type SampleBuffers = Partial<Record<SampleId, AudioBuffer>>;
export interface SampleLease {
  buffer?: AudioBuffer;
  ready: Promise<AudioBuffer | undefined>;
  release: () => void;
}
interface Entry {
  buffer?: AudioBuffer;
  ready: Promise<AudioBuffer | undefined>;
  refs: number;
  timer?: ReturnType<typeof setTimeout>;
}
export function sampleCache(
  context: BaseAudioContext,
  injected: SampleBuffers = {},
  enabled = true,
  fetcher: typeof fetch = fetch,
) {
  const entries = new Map<SampleId, Entry>();
  let disposed = false;
  function remove(id: SampleId, entry: Entry) {
    clearTimeout(entry.timer);
    if (entries.get(id) === entry) entries.delete(id);
    entry.buffer = undefined;
  }
  function acquire(id: SampleId): SampleLease {
    if (injected[id])
      return {
        buffer: injected[id],
        ready: Promise.resolve(injected[id]),
        release: () => {},
      };
    if (!enabled || disposed)
      return { ready: Promise.resolve(undefined), release: () => {} };
    let entry = entries.get(id);
    if (!entry) {
      // At most three decoded buffers, except that 晨钟 holds four beds and one 早课 at once
      // (DESIGN §8.15). Unused buffers go first, so leaving 晨钟 frees its five.
      for (const [key, value] of [...entries])
        if (entries.size >= 3 && value.refs === 0) remove(key, value);
      if (entries.size >= (id.startsWith('temple-') ? 6 : 3))
        return { ready: Promise.resolve(undefined), release: () => {} };
      entry = { ready: Promise.resolve(undefined), refs: 0 };
      const pending = entry;
      entries.set(id, entry);
      const extension = id.startsWith('sleep-') ? 'mp3' : 'm4a';
      entry.ready = fetcher(
        `${import.meta.env.BASE_URL}audio/${id}.${extension}`,
      )
        .then((response) =>
          response.ok
            ? response.arrayBuffer()
            : Promise.reject(new Error('Sample unavailable')),
        )
        .then((bytes) => {
          if (disposed || entries.get(id) !== pending) return undefined;
          return context.decodeAudioData(bytes);
        })
        .then((buffer) => {
          if (disposed || entries.get(id) !== pending) return undefined;
          pending.buffer = buffer;
          return buffer;
        })
        .catch(() => {
          remove(id, pending);
          return undefined;
        });
    }
    const held = entry;
    clearTimeout(held.timer);
    held.refs++;
    let released = false;
    return {
      get buffer() {
        return held.buffer;
      },
      ready: held.ready,
      release: () => {
        if (released) return;
        released = true;
        if (--held.refs === 0 && !disposed)
          held.timer = setTimeout(() => remove(id, held), 30000);
      },
    };
  }
  return {
    acquire,
    dispose: () => {
      disposed = true;
      for (const [id, entry] of entries) remove(id, entry);
    },
    size: () => entries.size,
  };
}
