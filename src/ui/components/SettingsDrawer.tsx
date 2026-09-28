import { useEffect, useId, useRef } from 'react';
import { getProviderInfo, PROVIDERS } from '../../providers/registry.ts';
import { SUITES } from '../../suites/index.ts';
import type { Settings } from '../lib/settings.ts';

interface Props {
  open: boolean;
  onClose: () => void;
  settings: Settings;
  onChange: (s: Settings) => void;
}

const URL_PROVIDERS = ['custom', 'vllm', 'lmstudio', 'ollama'];

const input =
  'w-full rounded-lg border border-ink-700 bg-ink-950 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-600 focus:border-accent focus:outline-none';

export function SettingsDrawer({ open, onClose, settings: s, onChange }: Props) {
  const id = useId();
  const panel = useRef<HTMLDivElement>(null);
  const set = (patch: Partial<Settings>) => onChange({ ...s, ...patch });
  const info = getProviderInfo(s.provider);

  useEffect(() => {
    if (!open) return;
    panel.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-40 flex justify-end">
      <button type="button" aria-label="Close settings" className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div
        ref={panel}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${id}t`}
        className="relative flex h-full w-full max-w-md flex-col gap-6 overflow-y-auto border-l border-ink-700 bg-ink-900 p-6 shadow-2xl focus:outline-none"
      >
        <header className="flex items-center justify-between">
          <h2 id={`${id}t`} className="text-lg font-semibold">Settings</h2>
          <button type="button" onClick={onClose} className="rounded-md px-2 py-1 text-slate-400 hover:bg-ink-800 hover:text-white">
            Close
          </button>
        </header>

        <section className="space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">Target</h3>
          <label className="block space-y-1">
            <span className="text-sm text-slate-300">Provider</span>
            <select
              className={input}
              value={s.provider}
              onChange={(e) => set({ provider: e.target.value, model: getProviderInfo(e.target.value).defaultModel })}
            >
              {PROVIDERS.map((p) => (
                <option key={p.id} value={p.id}>{p.label}</option>
              ))}
            </select>
          </label>
          <label className="block space-y-1">
            <span className="text-sm text-slate-300">Model</span>
            <input className={input} list={`${id}models`} value={s.model} onChange={(e) => set({ model: e.target.value })} spellCheck={false} />
            <datalist id={`${id}models`}>
              {info.models.map((m) => <option key={m} value={m} />)}
            </datalist>
          </label>
        </section>

        <section className="space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">Prompt suite</h3>
          <div className="grid gap-2">
            {[...SUITES, { id: 'custom', label: 'Custom prompt', description: 'Benchmark your own prompt.' }].map((suite) => (
              <label
                key={suite.id}
                className={`flex cursor-pointer gap-3 rounded-lg border p-3 text-sm ${s.suite === suite.id ? 'border-accent bg-accent/5' : 'border-ink-700 hover:border-slate-600'}`}
              >
                <input type="radio" name={`${id}suite`} className="mt-1 accent-cyan-400" checked={s.suite === suite.id} onChange={() => set({ suite: suite.id })} />
                <span>
                  <span className="block font-medium text-slate-100">{suite.label}</span>
                  <span className="block text-slate-400">{suite.description}</span>
                </span>
              </label>
            ))}
          </div>
          {s.suite === 'custom' && (
            <textarea className={`${input} h-28 font-mono`} placeholder="Your prompt…" value={s.customPrompt} onChange={(e) => set({ customPrompt: e.target.value })} />
          )}
          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-sm text-slate-300">Runs (averaged)</span>
              <input type="number" min={1} max={10} className={input} value={s.runs} onChange={(e) => set({ runs: Math.min(10, Math.max(1, Number(e.target.value) || 1)) })} />
            </label>
            <label className="block space-y-1">
              <span className="text-sm text-slate-300">Max tokens</span>
              <input
                type="number"
                min={1}
                className={input}
                placeholder="suite default"
                value={s.maxTokens ?? ''}
                onChange={(e) => set({ maxTokens: e.target.value ? Math.max(1, Number(e.target.value)) : undefined })}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-sm text-slate-300">Warmup runs</span>
              <input type="number" min={0} max={5} className={input} value={s.warmup} onChange={(e) => set({ warmup: Math.min(5, Math.max(0, Number(e.target.value) || 0)) })} />
            </label>
            <label className="block space-y-1">
              <span className="text-sm text-slate-300">Concurrency</span>
              <input type="number" min={1} max={10} className={input} value={s.concurrency} onChange={(e) => set({ concurrency: Math.min(10, Math.max(1, Number(e.target.value) || 1)) })} />
            </label>
            <label className="col-span-2 block space-y-1">
              <span className="text-sm text-slate-300">Request timeout (seconds)</span>
              <input type="number" min={5} max={600} className={input} value={s.timeoutSec} onChange={(e) => set({ timeoutSec: Math.min(600, Math.max(5, Number(e.target.value) || 120)) })} />
            </label>
          </div>
        </section>

        <section className="space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">API keys</h3>
          <p className="text-xs text-slate-400">
            Keys stay in this browser's localStorage and go straight to the provider. Nothing is sent anywhere else.
          </p>
          {PROVIDERS.filter((p) => p.envKey).map((p) => (
            <label key={p.id} className="block space-y-1">
              <span className="text-sm text-slate-300">{p.label}</span>
              <input
                type="password"
                autoComplete="off"
                spellCheck={false}
                className={`${input} font-mono`}
                placeholder={p.envKey}
                value={s.keys[p.id] ?? ''}
                onChange={(e) => set({ keys: { ...s.keys, [p.id]: e.target.value } })}
              />
            </label>
          ))}
          {URL_PROVIDERS.map((pid) => (
            <label key={pid} className="block space-y-1">
              <span className="text-sm text-slate-300">{getProviderInfo(pid).label} base URL</span>
              <input
                className={`${input} font-mono`}
                placeholder={getProviderInfo(pid).baseUrl ?? (pid === 'ollama' ? 'http://localhost:11434' : 'https://host/v1')}
                value={s.baseUrls[pid] ?? ''}
                onChange={(e) => set({ baseUrls: { ...s.baseUrls, [pid]: e.target.value.trim() } })}
              />
            </label>
          ))}
          <button type="button" onClick={() => set({ keys: {} })} className="text-sm text-red-300 hover:text-red-200">
            Forget all keys
          </button>
        </section>
      </div>
    </div>
  );
}
