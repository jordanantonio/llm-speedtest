import { describe, expect, it } from 'vitest';
import { lookupPricing } from '../src/engine/pricing.ts';

describe('lookupPricing', () => {
  it('prefers the longest matching prefix', () => {
    expect(lookupPricing('openai', 'gpt-4o-mini-2024-07-18')?.outputPer1M).toBe(0.6);
    expect(lookupPricing('openai', 'gpt-4o')?.outputPer1M).toBe(10);
  });

  it('strips OpenRouter vendor prefixes', () => {
    expect(lookupPricing('openrouter', 'anthropic/claude-sonnet-4')?.inputPer1M).toBe(3);
  });

  it('treats local providers as free and unknown models as unpriced', () => {
    expect(lookupPricing('ollama', 'llama3.2')).toEqual({ inputPer1M: 0, outputPer1M: 0 });
    expect(lookupPricing('groq', 'mystery-model')).toBeUndefined();
  });
});
