import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createEngine } from '../../src/audio/engine';
import { createGraph } from '../../src/audio/graph';
import { testTone } from '../../src/audio/test-tone';

vi.mock('../../src/audio/graph', () => ({ createGraph: vi.fn() }));
vi.mock('../../src/audio/test-tone', () => ({ testTone: vi.fn() }));
class TestAudioContext extends EventTarget {
  state = 'suspended';
  currentTime = 0;
  resume = vi.fn(async () => {
    this.state = 'running';
  });
  suspend = vi.fn(async () => {
    this.state = 'suspended';
  });
  close = vi.fn(async () => {
    this.state = 'closed';
  });
}
const activation: { isActive?: boolean; hasBeenActive?: boolean } = {
  isActive: true,
  hasBeenActive: true,
};
let audio: TestAudioContext;
let gain: {
  cancelScheduledValues: ReturnType<typeof vi.fn>;
  setValueAtTime: ReturnType<typeof vi.fn>;
  linearRampToValueAtTime: ReturnType<typeof vi.fn>;
};
beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  activation.isActive = true;
  activation.hasBeenActive = true;
  vi.stubGlobal('navigator', { userActivation: activation });
  vi.stubGlobal('AudioContext', TestAudioContext);
  vi.stubGlobal('OfflineAudioContext', class {});
  gain = {
    cancelScheduledValues: vi.fn(),
    setValueAtTime: vi.fn(),
    linearRampToValueAtTime: vi.fn(),
  };
  vi.mocked(createGraph).mockImplementation((ctx) => {
    audio = ctx as unknown as TestAudioContext;
    return { ctx, master: { gain }, dispose: vi.fn() } as unknown as ReturnType<
      typeof createGraph
    >;
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
describe('audio activation and test-tone transport isolation', () => {
  it('resumes an existing context with sticky activation but no transient activation', () => {
    const engine = createEngine();
    engine.resume();
    engine.pause();
    vi.advanceTimersByTime(700);
    activation.isActive = false;
    expect(() => engine.resume()).not.toThrow();
    expect(audio.resume).toHaveBeenCalledTimes(2);
    expect(engine.playing).toBe(true);
    engine.dispose();
  });
  it('refuses resume when the page has never been active', () => {
    const engine = createEngine();
    engine.resume();
    engine.pause();
    vi.advanceTimersByTime(700);
    activation.hasBeenActive = false;
    expect(() => engine.resume()).toThrow();
    expect(audio.resume).toHaveBeenCalledTimes(1);
    expect(engine.playing).toBe(false);
    engine.dispose();
  });
  it('does not create an AudioContext without transient activation', () => {
    activation.isActive = false;
    expect(() => createEngine().resume()).toThrow();
    expect(createGraph).not.toHaveBeenCalled();
  });
  it('does not require activation properties on browsers that omit them', () => {
    delete activation.isActive;
    delete activation.hasBeenActive;
    const engine = createEngine();
    expect(() => engine.resume()).not.toThrow();
    engine.dispose();
  });
  it('tests headphones without changing paused master or playing, then suspends at 1.4 seconds', () => {
    const engine = createEngine();
    engine.resume();
    engine.pause();
    vi.advanceTimersByTime(700);
    gain.linearRampToValueAtTime.mockClear();
    audio.suspend.mockClear();
    engine.setVolume(0.3);
    engine.test(-1);
    expect(engine.playing).toBe(false);
    expect(gain.linearRampToValueAtTime).not.toHaveBeenCalled();
    expect(testTone).toHaveBeenLastCalledWith(expect.anything(), -1, 0.6);
    vi.advanceTimersByTime(1399);
    expect(audio.suspend).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(audio.suspend).toHaveBeenCalledTimes(1);
    engine.test(1);
    engine.resume();
    vi.advanceTimersByTime(1400);
    expect(audio.state).toBe('running');
    engine.dispose();
  });
});
