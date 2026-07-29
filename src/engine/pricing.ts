import type { Pricing } from './profiler.ts';

/**
 * Public list prices in USD per 1M tokens, matched by model-name prefix (longest wins).
 * shortcut: static table that drifts over time; pass --price-in/--price-out for exact numbers.
 */
const PRICES: Record<string, Pricing> = {
  'gpt-4o-mini': { inputPer1M: 0.15, outputPer1M: 0.6 },
  'gpt-4o': { inputPer1M: 2.5, outputPer1M: 10 },
  'gpt-4.1-nano': { inputPer1M: 0.1, outputPer1M: 0.4 },
  'gpt-4.1-mini': { inputPer1M: 0.4, outputPer1M: 1.6 },
  'gpt-4.1': { inputPer1M: 2, outputPer1M: 8 },
  'o4-mini': { inputPer1M: 1.1, outputPer1M: 4.4 },
  'claude-opus-4': { inputPer1M: 15, outputPer1M: 75 },
  'claude-sonnet-4': { inputPer1M: 3, outputPer1M: 15 },
  'claude-3-7-sonnet': { inputPer1M: 3, outputPer1M: 15 },
  'claude-3-5-haiku': { inputPer1M: 0.8, outputPer1M: 4 },
  'gemini-2.5-pro': { inputPer1M: 1.25, outputPer1M: 10 },
  'gemini-2.5-flash': { inputPer1M: 0.3, outputPer1M: 2.5 },
  'gemini-2.0-flash': { inputPer1M: 0.1, outputPer1M: 0.4 },
};

/** Providers that run on your own hardware cost nothing per token. */
const FREE_PROVIDERS = new Set(['ollama', 'lmstudio', 'vllm', 'demo']);

export function lookupPricing(provider: string, model: string): Pricing | undefined {
  if (FREE_PROVIDERS.has(provider)) return { inputPer1M: 0, outputPer1M: 0 };
  // OpenRouter-style ids carry a vendor prefix: "openai/gpt-4o".
  const name = model.toLowerCase().split('/').pop() ?? '';
  let best: string | undefined;
  for (const key of Object.keys(PRICES)) {
    if (name.startsWith(key) && (!best || key.length > best.length)) best = key;
  }
  return best ? PRICES[best] : undefined;
}
