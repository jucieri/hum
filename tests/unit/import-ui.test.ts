import { describe, expect, it } from 'vitest';
import { defaults } from '../../src/app/store';
import { importData } from '../../src/app/import';
import { escapeHtml } from '../../src/ui/dom';
import { formatCopy } from '../../src/content/copy';
describe('import and presentation helpers', () => {
  it('rejects malformed and unknown schemas without changing the original', () => {
    const store = defaults();
    for (const input of [
      '{',
      'null',
      '[]',
      '{"v":0}',
      '{"v":1}',
      '{"v":1,"fav":{}}',
    ])
      expect(importData(store, input)).toBeNull();
    expect(store).toEqual(defaults());
  });
  it('merges backups idempotently while retaining local preferences', () => {
    const store = defaults(),
      incoming = defaults();
    store.prefs.vol = 0.35;
    store.stats['2026-10-13'] = { focus: 80 };
    incoming.fav.songs.push({
      id: 'focus',
      seed: 427,
      key: '<img src=x>',
      bpm: 80,
      at: 100,
    });
    incoming.fav.wisdom.push(0);
    incoming.stats['2026-10-13'] = { focus: 30, deep: 90 };
    incoming.stats['2026-10-12'] = { relax: 60 };
    const merged = importData(store, JSON.stringify(incoming))!;
    expect(merged.stats).toEqual({
      '2026-10-13': { focus: 80, deep: 90 },
      '2026-10-12': { relax: 60 },
    });
    expect(merged.prefs).toEqual(store.prefs);
    expect(merged.fav.songs).toHaveLength(1);
    expect(importData(merged, JSON.stringify(incoming))).toEqual(merged);
    expect(store.fav.songs).toEqual([]);
  });
  it('escapes untrusted values and substitutes only named copy fields', () => {
    expect(escapeHtml('<img title="a&b">\'')).toBe(
      '&lt;img title=&quot;a&amp;b&quot;&gt;&#39;',
    );
    expect(escapeHtml(427)).toBe('427');
    expect(formatCopy('{n} {missing}', { n: 0 })).toBe('0 {missing}');
  });
});
