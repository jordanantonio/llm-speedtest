import type { BenchmarkResult } from '../../engine/types.ts';
import { loadJSON, saveJSON, type KV } from './storage.ts';

export interface HistoryEntry extends BenchmarkResult {
  id: string;
}

export const HISTORY_KEY = 'llm-speedtest:history';
export const HISTORY_LIMIT = 200;

export type SortKey = 'startedAt' | 'decodeTps' | 'throughputTps' | 'ttftMs' | 'jitterMs' | 'itlP95Ms' | 'costUsd';

export interface HistoryFilter {
  query?: string;
  provider?: string;
  suite?: string;
}

export function loadHistory(kv?: KV): HistoryEntry[] {
  const list = loadJSON<HistoryEntry[]>(HISTORY_KEY, [], kv);
  return Array.isArray(list) ? list : [];
}

export function saveHistory(list: HistoryEntry[], kv?: KV): boolean {
  return saveJSON(HISTORY_KEY, list, kv);
}

/** Newest first, capped. Timelines are thinned so 200 runs stay well under localStorage limits. */
export function addToHistory(list: HistoryEntry[], result: BenchmarkResult, id: string = crypto.randomUUID()): HistoryEntry[] {
  const entry: HistoryEntry = { ...result, id, text: result.text.slice(0, 2000), timeline: thin(result.timeline, 120) };
  return [entry, ...list].slice(0, HISTORY_LIMIT);
}

export function thin<T>(xs: readonly T[], max: number): T[] {
  if (xs.length <= max) return [...xs];
  const step = (xs.length - 1) / (max - 1);
  return Array.from({ length: max }, (_, i) => xs[Math.round(i * step)]);
}

export function filterHistory(list: readonly HistoryEntry[], f: HistoryFilter): HistoryEntry[] {
  const q = f.query?.trim().toLowerCase();
  return list.filter(
    (e) =>
      (!f.provider || e.provider === f.provider) &&
      (!f.suite || e.suite === f.suite) &&
      (!q || `${e.provider}:${e.model}`.toLowerCase().includes(q)),
  );
}

const LOWER_IS_BETTER = new Set<SortKey>(['ttftMs', 'jitterMs', 'itlP95Ms', 'costUsd']);

/** Sort with "best first" as the default direction for each metric. */
export function sortHistory(list: readonly HistoryEntry[], key: SortKey, reverse = false): HistoryEntry[] {
  const value = (e: HistoryEntry) => (key === 'startedAt' ? Date.parse(e.startedAt) || 0 : e.metrics[key]);
  const dir = (LOWER_IS_BETTER.has(key) ? 1 : -1) * (reverse ? -1 : 1);
  return [...list].sort((a, b) => (value(a) - value(b)) * dir);
}

/** Best result per provider:model by decode speed: the leaderboard. */
export function leaderboard(list: readonly HistoryEntry[]): HistoryEntry[] {
  const best = new Map<string, HistoryEntry>();
  for (const e of list) {
    const k = `${e.provider}:${e.model}`;
    const cur = best.get(k);
    if (!cur || e.metrics.decodeTps > cur.metrics.decodeTps) best.set(k, e);
  }
  return sortHistory([...best.values()], 'decodeTps');
}
