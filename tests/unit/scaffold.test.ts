import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { readCssRules, type CssRule } from './css-reference';

const read = (path: string): string => readFileSync(path, 'utf8');
const reference = read('prototype/hum.html');
const css = [...reference.matchAll(/<style>([\s\S]*?)<\/style>/g)]
  .map((match) => match[1])
  .join('\n');

function filesIn(folder: string): string[] {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const path = `${folder}/${entry.name}`;
    return entry.isDirectory() ? filesIn(path) : [path];
  });
}

function loadStyles(file: string): string {
  return read(file).replace(/@import\s+'([^']+)';/g, (_match, child: string) =>
    loadStyles(resolve(file, '..', child)),
  );
}

function mergeRules(rules: CssRule[]): Record<string, Record<string, string>> {
  const merged: Record<string, Record<string, string>> = {};
  for (const rule of rules) {
    merged[rule.selector] = {
      ...merged[rule.selector],
      ...rule.declarations,
    };
  }
  return merged;
}

describe('T1 design and project contract', () => {
  it('preserves the immutable prototype bytes', () => {
    expect(
      createHash('sha256')
        .update(readFileSync('prototype/hum.html'))
        .digest('hex'),
    ).toBe('b0a1b378ff17afbf5da563ea1234d6b8cba395dd9b62ca6f1f21143dd8ce8bce');
  });

  it('preserves every selector and declaration except the documented hard-rule conflicts', async () => {
    const original = mergeRules(await readCssRules(css));
    const migrated = mergeRules(
      await readCssRules(
        ['tokens', 'base', 'components', 'screens']
          .map((name) => loadStyles(`src/styles/${name}.css`))
          .join('\n'),
      ),
    );
    const exceptions = JSON.parse(read('tests/unit/style-exceptions.json')) as {
      selector: string;
      property: string;
      before: string;
      after: string;
    }[];
    for (const exception of exceptions) {
      const before = (
        await readCssRules(
          `${exception.selector}{${exception.property}:${exception.before}}`,
        )
      )[0];
      const after = (
        await readCssRules(
          `${exception.selector}{${exception.property}:${exception.after}}`,
        )
      )[0];
      if (!before || !after) throw new Error('Invalid documented exception');
      expect(original[before.selector]?.[exception.property]).toBe(
        before.declarations[exception.property],
      );
      const target = original[after.selector];
      const value = after.declarations[exception.property];
      if (!target || !value) throw new Error('Unknown exception selector');
      target[exception.property] = value;
    }
    expect(Object.keys(migrated).sort()).toEqual(Object.keys(original).sort());
    for (const [selector, declarations] of Object.entries(original)) {
      expect(migrated[selector], selector).toEqual(declarations);
    }
  });

  it('preserves every token value and prohibits component color literals', async () => {
    const original = mergeRules(await readCssRules(css))[':root'];
    const tokens = mergeRules(
      await readCssRules(read('src/styles/tokens.css')),
    )[':root'];
    expect(tokens).toEqual(
      Object.fromEntries(
        Object.entries(original ?? {}).filter(
          ([key]) => key.startsWith('--') || key === 'color-scheme',
        ),
      ),
    );
    for (const file of filesIn('src/styles').filter(
      (path) => !path.endsWith('/tokens.css'),
    )) {
      expect(read(file), file).not.toMatch(/#[\da-f]{3,8}\b|rgba?\(/i);
    }
  });

  it('pins exactly the allowed development dependencies and no runtime dependencies', () => {
    const pkg = JSON.parse(read('package.json')) as Record<string, unknown>;
    expect(pkg.dependencies).toBeUndefined();
    expect(pkg.devDependencies).toEqual({
      vite: '5.4.10',
      typescript: '5.6.3',
      vitest: '2.1.4',
      '@vitest/coverage-v8': '2.1.4',
      '@playwright/test': '1.48.2',
      '@axe-core/playwright': '4.10.0',
      'vite-plugin-singlefile': '2.0.3',
      prettier: '3.3.3',
    });
    const scripts = pkg.scripts as Record<string, string>;
    expect(Object.keys(scripts).sort()).toEqual(
      [
        'dev',
        'build',
        'build:single',
        'build:wechat',
        'test',
        'e2e',
        'typecheck',
        'format:check',
        'check',
      ].sort(),
    );
  });

  it('enables all required TypeScript strictness and keeps code files below 300 lines', () => {
    const config = JSON.parse(read('tsconfig.json')) as {
      compilerOptions: Record<string, unknown>;
    };
    for (const flag of [
      'strict',
      'noUncheckedIndexedAccess',
      'noImplicitOverride',
    ]) {
      expect(config.compilerOptions[flag]).toBe(true);
    }
    for (const file of [...filesIn('src'), ...filesIn('tests')].filter((path) =>
      /\.(css|ts|json)$/.test(path),
    )) {
      expect(
        read(file).trimEnd().split(/\r?\n/).length,
        file,
      ).toBeLessThanOrEqual(300);
    }
  });

  it('retains the original font requests, viewport and title', () => {
    const entry = read('index.html');
    for (const match of reference.matchAll(/<link[^>]+href="([^"]+)"/g)) {
      expect(entry + read('src/main.ts')).toContain(match[1]);
    }
    expect(entry).toContain('<title>hum 声景</title>');
    expect(entry).toContain('viewport-fit=cover');
  });
});
