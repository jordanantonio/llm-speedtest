import { describe, expect, it } from 'vitest';
import { addToHistory, filterHistory, HISTORY_LIMIT, leaderboard, loadHistory, saveHistory, sortHistory, thin, type HistoryEntry } from '../src/ui/lib/history.ts';
import { DEFAULT_SETTINGS, loadSettings, missingConfig, saveSettings, SETTINGS_KEY } from '../src/ui/lib/settings.ts';
import { loadJSON, memoryKV } from '../src/ui/lib/storage.ts';
import { sampleResult } from './fixtures.ts';

const entry = (id: string, over: Parameters<typeof sampleResult>[0] = {}, m: Partial<HistoryEntry['metrics']> = {}): HistoryEntry => {
  const r = sampleResult(over);
  return { ...r, id, metrics: { ...r.metrics, ...m } };
};

describe('storage', () => {
  it('falls back on corrupt JSON', () => {
    const kv = memoryKV();
    kv.setItem('x', '{nope');
    expect(loadJSON('x', 42, kv)).toBe(42);
  });
});

describe('settings', () => {
  it('round-trips and sanitizes', () => {
    const kv = memoryKV();
    expect(loadSettings(kv)).toEqual(DEFAULT_SETTINGS);
    saveSettings({ ...DEFAULT_SETTINGS, provider: 'openai', model: 'gpt-4o', runs: 99, keys: { openai: 'sk' } }, kv);
    expect(loadSettings(kv)).toMatchObject({ provider: 'openai', runs: 10, keys: { openai: 'sk' } });
    kv.setItem(SETTINGS_KEY, JSON.stringify({ concurrency: 0, warmup: 99, timeoutSec: 1 }));
    expect(loadSettings(kv)).toMatchObject({ concurrency: 1, warmup: 5, timeoutSec: 5 });
    kv.setItem(SETTINGS_KEY, JSON.stringify({ provider: 'gone', runs: 50 }));
    expect(loadSettings(kv)).toMatchObject({ provider: 'demo', model: 'fast', runs: 10 });
  });

  it('reports missing keys and base URLs', () => {
    expect(missingConfig(DEFAULT_SETTINGS)).toBeUndefined();
    expect(missingConfig({ ...DEFAULT_SETTINGS, provider: 'anthropic' })).toMatch(/Anthropic API key/);
    expect(missingConfig({ ...DEFAULT_SETTINGS, provider: 'anthropic', keys: { anthropic: 'k' } })).toBeUndefined();
    expect(missingConfig({ ...DEFAULT_SETTINGS, provider: 'custom' })).toMatch(/base URL/);
    expect(missingConfig(DEFAULT_SETTINGS, 'ollama')).toBeUndefined();
  });
});

describe('history', () => {
  it('adds newest first, caps length and thins timelines', () => {
    let list: HistoryEntry[] = [];
    for (let i = 0; i < HISTORY_LIMIT + 5; i++) list = addToHistory(list, sampleResult(), `id${i}`);
    expect(list).toHaveLength(HISTORY_LIMIT);
    expect(list[0].id).toBe(`id${HISTORY_LIMIT + 4}`);
    expect(list[0].timeline.length).toBeLessThanOrEqual(120);
    const kv = memoryKV();
    saveHistory(list, kv);
    expect(loadHistory(kv)).toHaveLength(HISTORY_LIMIT);
  });

  it('thin keeps endpoints', () => {
    const t = thin([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 4);
    expect(t).toHaveLength(4);
    expect(t[0]).toBe(1);
    expect(t[3]).toBe(10);
  });

  it('filters by query, provider and suite', () => {
    const list = [entry('a'), entry('b', { provider: 'openai', model: 'gpt-4o' }), entry('c', { suite: 'long' })];
    expect(filterHistory(list, { query: 'GPT' }).map((e) => e.id)).toEqual(['b']);
    expect(filterHistory(list, { provider: 'demo' }).map((e) => e.id)).toEqual(['a', 'c']);
    expect(filterHistory(list, { suite: 'long' }).map((e) => e.id)).toEqual(['c']);
  });

  it('sorts best-first per metric and builds a leaderboard', () => {
    const list = [entry('slow', {}, { decodeTps: 10, ttftMs: 900 }), entry('fast', {}, { decodeTps: 90, ttftMs: 100 }), entry('x', { model: 'other' }, { decodeTps: 50 })];
    expect(sortHistory(list, 'decodeTps').map((e) => e.id)).toEqual(['fast', 'x', 'slow']);
    expect(sortHistory(list, 'ttftMs').map((e) => e.id)[0]).toBe('fast');
    expect(sortHistory(list, 'decodeTps', true).map((e) => e.id)[0]).toBe('slow');
    expect(leaderboard(list).map((e) => e.id)).toEqual(['fast', 'x']);
  });
});
