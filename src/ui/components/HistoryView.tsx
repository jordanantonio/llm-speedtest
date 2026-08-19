import { useMemo, useState } from 'react';
import { toCSV } from '../../export/formats.ts';
import { makeReport } from '../../export/report.ts';
import { PROVIDERS } from '../../providers/registry.ts';
import { SUITES } from '../../suites/index.ts';
import { downloadText, stamp } from '../lib/download.ts';
import { fmtCost, fmtDate, fmtMs, fmtTps } from '../lib/format.ts';
import { filterHistory, leaderboard, sortHistory, type HistoryEntry, type SortKey } from '../lib/history.ts';
import { ShareCard } from './ShareCard.tsx';

interface Props {
  history: HistoryEntry[];
  onChange: (h: HistoryEntry[]) => void;
}

const SORTS: { key: SortKey; label: string }[] = [
  { key: 'startedAt', label: 'Newest' },
  { key: 'decodeTps', label: 'Fastest decode' },
  { key: 'throughputTps', label: 'Fastest end-to-end' },
  { key: 'ttftMs', label: 'Lowest TTFT' },
  { key: 'jitterMs', label: 'Lowest jitter' },
  { key: 'itlP95Ms', label: 'Lowest p95 ITL' },
  { key: 'costUsd', label: 'Cheapest' },
];

const control = 'rounded-lg border border-ink-700 bg-ink-950 px-3 py-1.5 text-sm text-slate-200 focus:border-accent focus:outline-none';

export function HistoryView({ history, onChange }: Props) {
  const [query, setQuery] = useState('');
  const [provider, setProvider] = useState('');
  const [suite, setSuite] = useState('');
  const [sort, setSort] = useState<SortKey>('startedAt');
  const [best, setBest] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);

  const rows = useMemo(() => {
    const filtered = filterHistory(history, { query, provider, suite });
    return best ? leaderboard(filtered) : sortHistory(filtered, sort);
  }, [history, query, provider, suite, sort, best]);

  const chosen = useMemo(() => {
    const picked = history.filter((e) => selected.includes(e.id));
    return picked.length ? picked : rows.slice(0, 1);
  }, [history, selected, rows]);

  const toggle = (id: string) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id].slice(-4)));

  if (history.length === 0) {
    return <p className="py-20 text-center text-slate-500">No runs yet. Hit GO on the Speedtest tab, or start a race.</p>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2">
        <input className={`${control} min-w-48 flex-1`} placeholder="Search provider or model" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search runs" />
        <select className={control} value={provider} onChange={(e) => setProvider(e.target.value)} aria-label="Filter by provider">
          <option value="">All providers</option>
          {PROVIDERS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
        </select>
        <select className={control} value={suite} onChange={(e) => setSuite(e.target.value)} aria-label="Filter by suite">
          <option value="">All suites</option>
          {[...SUITES.map((s) => s.id), 'custom'].map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <select className={control} value={sort} disabled={best} onChange={(e) => setSort(e.target.value as SortKey)} aria-label="Sort by">
          {SORTS.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
        </select>
        <label className="flex items-center gap-2 text-sm text-slate-300">
          <input type="checkbox" className="accent-cyan-400" checked={best} onChange={(e) => setBest(e.target.checked)} />
          Leaderboard
        </label>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-ink-700">
        <table className="w-full text-sm">
          <thead className="bg-ink-900 text-left text-[11px] uppercase tracking-wider text-slate-500">
            <tr>
              <th className="px-3 py-2"><span className="sr-only">Select for share card</span></th>
              {['When', 'Target', 'Suite', 'Decode', 'E2E', 'TTFT', 'p95 ITL', 'Jitter', 'Cost'].map((h) => (
                <th key={h} className="px-3 py-2 font-medium">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="font-mono tabular-nums">
            {rows.map((e) => (
              <tr key={e.id} className={`border-t border-ink-800 ${selected.includes(e.id) ? 'bg-accent/5' : ''}`}>
                <td className="px-3 py-2">
                  <input type="checkbox" className="accent-cyan-400" checked={selected.includes(e.id)} onChange={() => toggle(e.id)} aria-label={`Select ${e.provider}:${e.model}`} />
                </td>
                <td className="whitespace-nowrap px-3 py-2 font-sans text-slate-400">{fmtDate(e.startedAt)}</td>
                <td className="px-3 py-2 text-slate-100">{e.provider}:{e.model}</td>
                <td className="px-3 py-2 text-slate-400">{e.suite}{e.runs > 1 && ` ×${e.runs}`}</td>
                <td className="px-3 py-2 text-accent">{fmtTps(e.metrics.decodeTps)}</td>
                <td className="px-3 py-2">{fmtTps(e.metrics.throughputTps)}</td>
                <td className="px-3 py-2">{fmtMs(e.metrics.ttftMs)}</td>
                <td className="px-3 py-2">{fmtMs(e.metrics.itlP95Ms)}</td>
                <td className="px-3 py-2">{fmtMs(e.metrics.jitterMs)}</td>
                <td className="px-3 py-2">{fmtCost(e.metrics.costUsd)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 && <p className="px-3 py-6 text-center text-slate-500">No runs match these filters.</p>}
      </div>

      <div className="flex flex-wrap gap-2 text-sm">
        <button type="button" onClick={() => downloadText(`llm-speedtest-${stamp()}.json`, JSON.stringify(makeReport(rows), null, 2), 'application/json')} className="rounded-full border border-ink-700 px-4 py-1.5 hover:border-accent">
          Export JSON
        </button>
        <button type="button" onClick={() => downloadText(`llm-speedtest-${stamp()}.csv`, toCSV(rows), 'text/csv')} className="rounded-full border border-ink-700 px-4 py-1.5 hover:border-accent">
          Export CSV
        </button>
        <span className="flex-1" />
        <button
          type="button"
          onClick={() => confirm(`Delete all ${history.length} saved runs?`) && (onChange([]), setSelected([]))}
          className="rounded-full px-4 py-1.5 text-red-300 hover:bg-red-500/10"
        >
          Clear history
        </button>
      </div>

      <ShareCard results={chosen} />
    </div>
  );
}
