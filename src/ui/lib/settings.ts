import { getProviderInfo } from '../../providers/registry.ts';
import { loadJSON, saveJSON, type KV } from './storage.ts';

export interface Settings {
  provider: string;
  model: string;
  suite: string;
  customPrompt: string;
  runs: number;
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
  return { ...s, runs: Math.min(10, Math.max(1, Math.floor(s.runs) || 1)) };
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
