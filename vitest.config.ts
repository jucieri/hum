import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/unit/**/*.test.ts'],
    environment: 'node',
    coverage: {
      provider: 'v8',
      include: [
        'src/audio/{rng,theory,phase,bias,lullaby}.ts',
        'src/app/{intent,store,store-validate,import,timer,scenes,player,mix}.ts',
      ],
      reporter: ['text', 'json-summary'],
      thresholds: { perFile: true, lines: 90 },
    },
  },
});
