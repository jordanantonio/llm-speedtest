import { getProviderInfo } from '../../providers/registry.ts';
import { loadJSON, saveJSON, type KV } from './storage.ts';

export interface Settings {
  provider: string;
  model: string;
  suite: string;
  customPrompt: string;
  runs: number;
  warmup: number;
  concurrency: number;
  timeoutSec: number;
  /** Empty means the suite default. */
  maxTokens?: number;
  /** BYOK keys by provider id. Kept in this browser's localStorage only. */
  keys: Record<string, string>;
  baseUrls: Record<string, string>;
  /** Up to 4 provider:model targets for race mode. */
  raceTargets: string[];
}

export const SETTINGS_KEY = 'llm-speedtest:settings';

export const DEFAULT_SETTINGS: Settings = {
  provider: 'demo',
  model: 'fast',
  suite: 'short',
  customPrompt: '',
  runs: 1,
  warmup: 0,
  concurrency: 1,
  timeoutSec: 120,
  keys: {},
  baseUrls: {},
  raceTargets: ['demo:fast', 'demo:medium', 'demo:jittery'],
};

export function loadSettings(kv?: KV): Settings {
  const s = { ...DEFAULT_SETTINGS, ...loadJSON<Partial<Settings>>(SETTINGS_KEY, {}, kv) };
  // A stored provider that no longer exists would break every run; reset it.
  try {
    getProviderInfo(s.provider);
  } catch {
    return { ...s, provider: DEFAULT_SETTINGS.provider, model: DEFAULT_SETTINGS.model };
  }
  const clamp = (v: number, lo: number, hi: number, d: number) => Math.min(hi, Math.max(lo, Math.floor(v) || d));
  return {
    ...s,
    runs: clamp(s.runs, 1, 10, 1),
    warmup: clamp(s.warmup, 0, 5, 0),
    concurrency: clamp(s.concurrency, 1, 10, 1),
    timeoutSec: clamp(s.timeoutSec, 5, 600, 120),
  };
}

export function saveSettings(s: Settings, kv?: KV): boolean {
  return saveJSON(SETTINGS_KEY, s, kv);
}

/** What a provider still needs before it can run, or undefined when ready. */
export function missingConfig(s: Settings, provider = s.provider): string | undefined {
  const info = getProviderInfo(provider);
  if (info.envKey && provider !== 'custom' && !s.keys[provider]) return `Add your ${info.label} API key in Settings`;
  if (provider === 'custom' && !s.baseUrls.custom) return 'Set a base URL for the custom endpoint in Settings';
  return undefined;
}
