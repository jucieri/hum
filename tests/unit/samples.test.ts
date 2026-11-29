import { afterEach, expect, it, vi } from 'vitest';
import { sampleCache } from '../../src/audio/samples';
const buffer = { duration: 120 } as AudioBuffer;
const context = {
  decodeAudioData: vi.fn(async () => buffer),
} as unknown as BaseAudioContext;
const response = () => Promise.resolve(new Response(new ArrayBuffer(8)));
afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
});
it('loads lazily, shares decode, and releases thirty seconds after the last user stops', async () => {
  vi.useFakeTimers();
  const fetcher = vi.fn(response),
    cache = sampleCache(context, {}, true, fetcher);
  expect(fetcher).not.toHaveBeenCalled();
  const a = cache.acquire('rain-a'),
    b = cache.acquire('rain-a');
  expect(a.buffer).toBeUndefined();
  expect(await a.ready).toBe(buffer);
  expect(a.buffer).toBe(buffer);
  expect(await b.ready).toBe(buffer);
  expect(fetcher).toHaveBeenCalledTimes(1);
  expect(context.decodeAudioData).toHaveBeenCalledTimes(1);
  a.release();
  a.release();
  vi.advanceTimersByTime(30000);
  expect(cache.size()).toBe(1);
  b.release();
  vi.advanceTimersByTime(29999);
  expect(cache.size()).toBe(1);
  vi.advanceTimersByTime(1);
  expect(cache.size()).toBe(0);
  cache.dispose();
});
it('caps buffers at three and evicts an unused buffer before decoding another', async () => {
  vi.useFakeTimers();
  const fetcher = vi.fn(response),
    cache = sampleCache(context, {}, true, fetcher);
  const leases = ['rain-a', 'sea-a', 'sleep-sea'].map((id) =>
    cache.acquire(id as 'rain-a' | 'sea-a' | 'sleep-sea'),
  );
  await Promise.all(leases.map((lease) => lease.ready));
  expect(await cache.acquire('sleep-wind').ready).toBeUndefined();
  expect(fetcher).toHaveBeenCalledTimes(3);
  leases[0]!.release();
  expect(await cache.acquire('sleep-wind').ready).toBe(buffer);
  expect(cache.size()).toBe(3);
  cache.dispose();
});
it('lets 晨钟 hold five recordings and frees them for the next module', async () => {
  vi.useFakeTimers();
  const fetcher = vi.fn(response),
    cache = sampleCache(context, {}, true, fetcher);
  const ids = [
    'temple-birds',
    'temple-birds-b',
    'temple-eave',
    'temple-bell',
    'temple-xinjing',
  ] as const;
  const leases = ids.map((id) => cache.acquire(id));
  for (const lease of leases) expect(await lease.ready).toBe(buffer);
  expect(cache.size()).toBe(5);
  // another module's recording waits while 晨钟 still holds all five
  expect(await cache.acquire('rain-a').ready).toBeUndefined();
  leases.forEach((lease) => lease.release());
  const rain = cache.acquire('rain-a');
  expect(await rain.ready).toBe(buffer);
  // back under the usual three at once; the rest of 晨钟's go when their 30 s run out
  expect(cache.size()).toBe(3);
  vi.advanceTimersByTime(30000);
  expect(cache.size()).toBe(1);
  cache.dispose();
});
it('fails silently and bypasses requests when disabled or injected', async () => {
  const fetcher = vi.fn(async () => {
    throw new Error('offline');
  });
  const cache = sampleCache(context, {}, true, fetcher);
  expect(await cache.acquire('rain-a').ready).toBeUndefined();
  cache.dispose();
  const disabled = sampleCache(context, {}, false, fetcher);
  expect(await disabled.acquire('rain-a').ready).toBeUndefined();
  const injected = sampleCache(context, { 'rain-a': buffer }, false, fetcher);
  expect(injected.acquire('rain-a').buffer).toBe(buffer);
  expect(fetcher).toHaveBeenCalledTimes(1);
  disabled.dispose();
  injected.dispose();
});
