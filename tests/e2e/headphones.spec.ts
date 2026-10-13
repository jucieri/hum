import { expect, test } from '@playwright/test';
import type {} from './playback.spec';
interface EarResult {
  peak: number[];
  tail: number[];
}
declare global {
  interface Window {
    ears: {
      ctx?: AudioContext;
      master?: GainNode;
      outputs: AudioNode[];
      meter?: AudioWorkletNode;
      result?: Promise<EarResult>;
    };
  }
}
test('paused soundscape stays silent throughout left and right onboarding tones', async ({
  page,
}, info) => {
  await page.route('https://fonts.googleapis.com/**', (route) =>
    route.fulfill({ contentType: 'text/css', body: '' }),
  );
  await page.addInitScript(() => {
    localStorage.setItem(
      'hum:v1',
      JSON.stringify({ v: 1, prefs: { onboarded: true, motion: 'on' } }),
    );
    sessionStorage.setItem('hum:splash', '1');
    window.ears = { outputs: [] };
    const Original = window.AudioContext;
    window.AudioContext = class extends Original {
      constructor(options?: AudioContextOptions) {
        super(options);
        window.ears.ctx = this;
      }
      override createGain() {
        const gain = super.createGain();
        window.ears.master ??= gain;
        return gain;
      }
    };
    const connect = AudioNode.prototype.connect;
    // Tap destination-bound output without changing any application connection.
    AudioNode.prototype.connect = function (
      this: AudioNode,
      destination: AudioNode | AudioParam,
      output = 0,
      input = 0,
    ) {
      if (destination instanceof AudioNode) {
        const result = Reflect.apply(connect, this, [
          destination,
          output,
          input,
        ]) as AudioNode;
        if (
          destination === this.context.destination &&
          this !== window.ears.meter
        ) {
          window.ears.outputs.push(this);
          if (window.ears.meter)
            Reflect.apply(connect, this, [window.ears.meter]);
        }
        return result;
      }
      Reflect.apply(connect, this, [destination, output]);
    } as typeof AudioNode.prototype.connect;
  });
  await page.goto('/');
  await page.locator('.dial[data-id="focus"]').click();
  await page.evaluate(async () => {
    const ctx = window.ears.ctx!;
    await ctx.audioWorklet.addModule('/tests/e2e/fixtures/ear-meter.js');
    const meter = new AudioWorkletNode(ctx, 'ear-meter', {
      outputChannelCount: [2],
    });
    window.ears.meter = meter;
    for (const node of window.ears.outputs) node.connect(meter);
    meter.connect(ctx.destination);
  });
  await page.locator('#pPlay').click();
  await page.waitForFunction(() => window.ears.ctx!.state === 'suspended');
  await page.locator('#pClose').click();
  await page.locator('[data-to="settings"]:visible').click();
  await page.locator('[data-act="ob-again"]').click();
  await page.locator('[data-act="ob-next"]').click();
  const measurements: EarResult[] = [];
  for (const pan of [-1, 1]) {
    await page.evaluate(() => {
      window.ears.result = new Promise<EarResult>((resolve) => {
        window.ears.meter!.port.onmessage = (event: MessageEvent<EarResult>) =>
          resolve(event.data);
      });
      window.ears.meter!.port.postMessage('record');
    });
    await page.locator(`[data-act="ear"][data-p="${pan}"]`).click();
    expect(
      await page.evaluate(() => window.humDebug.state().enginePlaying),
    ).toBe(false);
    expect(await page.evaluate(() => window.ears.master!.gain.value)).toBe(0);
    const result = await page.evaluate(() => window.ears.result!);
    const channel = pan === -1 ? 0 : 1;
    expect(result.peak[channel]).toBeGreaterThan(0.1);
    expect(result.peak[1 - channel]).toBeLessThan(1e-7);
    expect(Math.max(...result.tail)).toBeLessThan(1e-7);
    await page.waitForFunction(() => window.ears.ctx!.state === 'suspended');
    expect(
      await page.evaluate(() => window.humDebug.state().enginePlaying),
    ).toBe(false);
    measurements.push(result);
  }
  await info.attach('headphone-isolation', {
    body: JSON.stringify(measurements),
    contentType: 'application/json',
  });
});
