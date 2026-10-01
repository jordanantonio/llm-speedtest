import { useCallback, useEffect, useState } from 'react';
import type { BenchmarkResult } from '../engine/types.ts';
import { HistoryView } from './components/HistoryView.tsx';
import { SharedResult } from './components/SharedResult.tsx';
import { RaceView } from './components/RaceView.tsx';
import { SettingsDrawer } from './components/SettingsDrawer.tsx';
import { SpeedtestView } from './components/SpeedtestView.tsx';
import { addToHistory, loadHistory, saveHistory, type HistoryEntry } from './lib/history.ts';
import { decodePermalink } from './lib/permalink.ts';
import { loadSettings, saveSettings, type Settings } from './lib/settings.ts';

type Tab = 'speedtest' | 'race' | 'history';

const TABS: { id: Tab; label: string }[] = [
  { id: 'speedtest', label: 'Speedtest' },
  { id: 'race', label: 'Race' },
  { id: 'history', label: 'History' },
];

export function App() {
  const [tab, setTab] = useState<Tab>('speedtest');
  const [settings, setSettings] = useState<Settings>(() => loadSettings());
  const [history, setHistory] = useState<HistoryEntry[]>(() => loadHistory());
  const [drawer, setDrawer] = useState(false);
  const [shared, setShared] = useState(() => (typeof location === 'undefined' ? undefined : decodePermalink(location.hash)));

  useEffect(() => {
    const onHash = () => setShared(decodePermalink(location.hash));
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const closeShared = () => {
    window.history.replaceState(null, '', location.pathname + location.search);
    setShared(undefined);
  };

  useEffect(() => void saveSettings(settings), [settings]);
  useEffect(() => void saveHistory(history), [history]);

  const record = useCallback((r: BenchmarkResult) => setHistory((h) => addToHistory(h, r)), []);
  const closeDrawer = useCallback(() => setDrawer(false), []);

  return (
    <div className="mx-auto flex min-h-screen max-w-5xl flex-col px-4">
      <header className="flex items-center justify-between py-5">
        <a href="./" className="flex items-center gap-2">
          <img src="favicon.svg" alt="" className="size-7" />
          <span className="text-sm font-bold tracking-[0.25em] text-white">
            LLM <span className="text-accent">SPEEDTEST</span>
          </span>
        </a>
        <nav className="flex gap-1 rounded-full border border-ink-700 bg-ink-900 p-1 text-sm" aria-label="Views">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              aria-current={tab === t.id ? 'page' : undefined}
              className={`rounded-full px-4 py-1.5 transition ${tab === t.id ? 'bg-accent font-semibold text-ink-950' : 'text-slate-400 hover:text-white'}`}
            >
              {t.label}
            </button>
          ))}
        </nav>
        <button type="button" onClick={() => setDrawer(true)} className="rounded-full border border-ink-700 px-4 py-1.5 text-sm text-slate-300 hover:border-accent hover:text-white">
          Settings
        </button>
      </header>

      <main className="flex-1 pb-12">
        {tab === 'speedtest' && shared && <SharedResult result={shared} onClose={closeShared} />}
        {tab === 'speedtest' && !shared && <SpeedtestView settings={settings} onComplete={record} onOpenSettings={() => setDrawer(true)} />}
        {tab === 'race' && <RaceView settings={settings} onSettings={setSettings} onComplete={record} />}
        {tab === 'history' && <HistoryView history={history} onChange={setHistory} />}
      </main>

      <footer className="border-t border-ink-800 py-6 text-center text-xs text-slate-500">
        Runs in your browser. Keys never leave it except to call the provider you pick.{' '}
        <a className="underline underline-offset-2 hover:text-slate-300" href="https://github.com/jordanantonio/llm-speedtest">
          Source &amp; CLI on GitHub
        </a>
      </footer>

      <SettingsDrawer open={drawer} onClose={closeDrawer} settings={settings} onChange={setSettings} />
    </div>
  );
}
