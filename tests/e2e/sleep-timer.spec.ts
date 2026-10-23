import { expect, test } from '@playwright/test';
import { defaults } from '../../src/app/store';
import type {} from './playback.spec';

declare global {
  interface Window {
    timerGainProbe: {
      master?: GainNode;
      fadeAt: number;
      fadeEnd: number;
      startGain: number;
    };
  }
}

for (const [name, seconds] of [
  ['睡眠', 20],
  ['专注', 8],
] as const)
  test(`${name}: ten-minute timer renders its ${seconds} s fade on the real audio clock`, async ({
    page,
  }, info) => {
    test.setTimeout(50000);
    await page.route('https://fonts.googleapis.com/**', (route) =>
      route.fulfill({ contentType: 'text/css', body: '' }),
    );
    const data = defaults();
    data.prefs.onboarded = true;
    await page.addInitScript((data) => {
      localStorage.setItem('hum:v1', JSON.stringify(data));
      sessionStorage.setItem('hum:splash', '1');
      window.timerGainProbe = { fadeAt: -1, fadeEnd: -1, startGain: -1 };
      const createGain = BaseAudioContext.prototype.createGain;
      BaseAudioContext.prototype.createGain = function () {
        const node = createGain.call(this);
        // createGraph creates the master first; keep the actual AudioParam observable.
        if (this instanceof AudioContext) window.timerGainProbe.master ??= node;
        return node;
      };
      const ramp = AudioParam.prototype.linearRampToValueAtTime;
      AudioParam.prototype.linearRampToValueAtTime = function (value, end) {
        const probe = window.timerGainProbe;
        if (
          this === probe.master?.gain &&
          value === 0 &&
          end - probe.master.context.currentTime > 1
        ) {
          probe.fadeAt = probe.master.context.currentTime;
          probe.fadeEnd = end;
          probe.startGain = this.value;
        }
        return ramp.call(this, value, end);
      };
    }, data);
    // Accelerate only the app countdown: the AudioContext and gain ramp run at real speed.
    await page.goto('/?speed=60');
    await page.locator('#ask').fill(`${name} 10 分钟`);
    await page.locator('#ask').press('Enter');
    await page.waitForFunction(() => window.timerGainProbe.fadeAt >= 0);
    const read = () =>
      page.evaluate(() => {
        const p = window.timerGainProbe;
        return {
          duration: p.fadeEnd - p.fadeAt,
          elapsed: p.master!.context.currentTime - p.fadeAt,
          gain: p.master!.gain.value,
          startGain: p.startGain,
          playback: window.humDebug.state().playback,
        };
      });
    expect((await read()).duration).toBeCloseTo(seconds, 1);
    await page.waitForFunction((half) => {
      const p = window.timerGainProbe;
      return p.master!.context.currentTime - p.fadeAt >= half;
    }, seconds / 2);
    const halfway = await read();
    expect(halfway.gain, JSON.stringify(halfway)).toBeCloseTo(0.8, 1);
    expect(halfway.playback).toBe('fading');
    await page.waitForFunction(
      () => window.humDebug.state().playback === 'paused',
    );
    const end = await read();
    expect(end.gain).toBeLessThan(0.01);
    expect(end.elapsed).toBeGreaterThanOrEqual(seconds - 0.5);
    expect(end.elapsed).toBeLessThan(seconds + 0.5);
    await info.attach('real-timer-gain', {
      body: JSON.stringify({ halfway, end }),
      contentType: 'application/json',
    });
  });
