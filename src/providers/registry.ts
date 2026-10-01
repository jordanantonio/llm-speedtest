import type { Clock } from '../engine/clock.ts';
import { anthropicProvider } from './anthropic.ts';
import { geminiProvider } from './gemini.ts';
import { mockProvider } from './mockProvider.ts';
import { ollamaProvider } from './ollama.ts';
import { openaiProvider } from './openai.ts';
import type { Provider, ProviderConfig } from './types.ts';

export interface ProviderInfo {
  id: string;
  label: string;
  defaultModel: string;
  /** Suggested models for pickers. */
  models: string[];
  /** Env var the CLI reads the key from; absent means no key needed. */
  envKey?: string;
  /** OpenAI-compatible base URL, when the provider speaks chat/completions. */
  baseUrl?: string;
  /** Whether the server accepts stream_options.include_usage. */
  includeUsage?: boolean;
}

export const PROVIDERS: ProviderInfo[] = [
  { id: 'demo', label: 'Demo (simulated)', defaultModel: 'fast', models: ['fast', 'medium', 'slow', 'jittery'] },
  { id: 'openai', label: 'OpenAI', defaultModel: 'gpt-4o-mini', models: ['gpt-4o-mini', 'gpt-4o', 'gpt-4.1', 'gpt-4.1-mini'], envKey: 'OPENAI_API_KEY', baseUrl: 'https://api.openai.com/v1', includeUsage: true },
  { id: 'anthropic', label: 'Anthropic', defaultModel: 'claude-sonnet-4-0', models: ['claude-sonnet-4-0', 'claude-opus-4-0', 'claude-3-5-haiku-latest'], envKey: 'ANTHROPIC_API_KEY' },
  { id: 'gemini', label: 'Google Gemini', defaultModel: 'gemini-2.5-flash', models: ['gemini-2.5-flash', 'gemini-2.5-pro', 'gemini-2.0-flash'], envKey: 'GEMINI_API_KEY' },
  { id: 'openrouter', label: 'OpenRouter', defaultModel: 'openai/gpt-4o-mini', models: ['openai/gpt-4o-mini', 'anthropic/claude-sonnet-4', 'meta-llama/llama-3.3-70b-instruct'], envKey: 'OPENROUTER_API_KEY', baseUrl: 'https://openrouter.ai/api/v1', includeUsage: true },
  { id: 'groq', label: 'Groq', defaultModel: 'llama-3.3-70b-versatile', models: ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant'], envKey: 'GROQ_API_KEY', baseUrl: 'https://api.groq.com/openai/v1', includeUsage: true },
  { id: 'together', label: 'Together AI', defaultModel: 'meta-llama/Llama-3.3-70B-Instruct-Turbo', models: ['meta-llama/Llama-3.3-70B-Instruct-Turbo'], envKey: 'TOGETHER_API_KEY', baseUrl: 'https://api.together.xyz/v1', includeUsage: true },
  { id: 'fireworks', label: 'Fireworks AI', defaultModel: 'accounts/fireworks/models/llama-v3p3-70b-instruct', models: ['accounts/fireworks/models/llama-v3p3-70b-instruct'], envKey: 'FIREWORKS_API_KEY', baseUrl: 'https://api.fireworks.ai/inference/v1', includeUsage: true },
  { id: 'mistral', label: 'Mistral', defaultModel: 'mistral-small-latest', models: ['mistral-small-latest', 'mistral-large-latest', 'codestral-latest'], envKey: 'MISTRAL_API_KEY', baseUrl: 'https://api.mistral.ai/v1' },
  { id: 'deepseek', label: 'DeepSeek', defaultModel: 'deepseek-chat', models: ['deepseek-chat', 'deepseek-reasoner'], envKey: 'DEEPSEEK_API_KEY', baseUrl: 'https://api.deepseek.com/v1', includeUsage: true },
  { id: 'xai', label: 'xAI', defaultModel: 'grok-3-mini', models: ['grok-3-mini', 'grok-3'], envKey: 'XAI_API_KEY', baseUrl: 'https://api.x.ai/v1' },
  { id: 'vllm', label: 'vLLM (local)', defaultModel: 'default', models: [], baseUrl: 'http://localhost:8000/v1', includeUsage: true },
  { id: 'lmstudio', label: 'LM Studio (local)', defaultModel: 'local-model', models: [], baseUrl: 'http://localhost:1234/v1' },
  { id: 'ollama', label: 'Ollama (local)', defaultModel: 'llama3.2', models: ['llama3.2', 'qwen2.5', 'mistral'] },
  { id: 'custom', label: 'Custom OpenAI-compatible', defaultModel: 'default', models: [], envKey: 'CUSTOM_API_KEY' },
];

export function getProviderInfo(id: string): ProviderInfo {
  const info = PROVIDERS.find((p) => p.id === id);
  if (!info) throw new Error(`Unknown provider "${id}". Known: ${PROVIDERS.map((p) => p.id).join(', ')}`);
  return info;
}

export interface CreateOptions extends ProviderConfig {
  /** Demo provider only. */
  clock?: Clock;
  seed?: number;
}

export function createProvider(id: string, opts: CreateOptions = {}): Provider {
  const info = getProviderInfo(id);
  switch (id) {
    case 'demo':
      return mockProvider({ clock: opts.clock, seed: opts.seed });
    case 'anthropic':
      return anthropicProvider(opts);
    case 'gemini':
      return geminiProvider(opts);
    case 'ollama':
      return ollamaProvider(opts);
    default: {
      const baseUrl = opts.baseUrl ?? info.baseUrl;
      if (!baseUrl) throw new Error(`Provider "${id}" needs a base URL`);
      return openaiProvider(id, { ...opts, baseUrl, includeUsage: info.includeUsage });
    }
  }
}

/** Parse "provider:model". Only the first colon splits, so "ollama:llama3.2:3b" works. */
export function parseTarget(spec: string): { provider: string; model: string } {
  const i = spec.indexOf(':');
  const provider = (i < 0 ? spec : spec.slice(0, i)).trim();
  const model = i < 0 ? getProviderInfo(provider).defaultModel : spec.slice(i + 1).trim();
  getProviderInfo(provider);
  if (!model) throw new Error(`Missing model in target "${spec}"`);
  return { provider, model };
}
