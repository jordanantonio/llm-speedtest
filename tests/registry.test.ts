import { describe, expect, it } from 'vitest';
import { createProvider, parseTarget, PROVIDERS } from '../src/providers/registry.ts';
import { fakeFetch } from './helpers.ts';

describe('registry', () => {
  it('parses provider:model targets, splitting on the first colon only', () => {
    expect(parseTarget('openai:gpt-4o')).toEqual({ provider: 'openai', model: 'gpt-4o' });
    expect(parseTarget('ollama:llama3.2:3b')).toEqual({ provider: 'ollama', model: 'llama3.2:3b' });
    expect(parseTarget('demo')).toEqual({ provider: 'demo', model: 'fast' });
    expect(() => parseTarget('nope:x')).toThrow(/Unknown provider/);
    expect(() => parseTarget('openai:')).toThrow(/Missing model/);
  });

  it('creates every registered provider', () => {
    for (const p of PROVIDERS) {
      const opts = p.id === 'custom' ? { baseUrl: 'http://localhost:9999/v1' } : {};
      expect(createProvider(p.id, opts).id).toBe(p.id);
    }
  });

  it('routes OpenAI-compatible presets to their base URL', async () => {
    const { impl, calls } = fakeFetch(['data: [DONE]\n\n']);
    for await (const _ of createProvider('groq', { apiKey: 'k', fetch: impl }).stream({ model: 'm', prompt: 'p', maxTokens: 1 })) void _;
    expect(calls[0].url).toBe('https://api.groq.com/openai/v1/chat/completions');
    const ds = fakeFetch(['data: [DONE]\n\n']);
    for await (const _ of createProvider('deepseek', { apiKey: 'k', fetch: ds.impl }).stream({ model: 'deepseek-chat', prompt: 'p', maxTokens: 1 })) void _;
    expect(ds.calls[0].url).toBe('https://api.deepseek.com/v1/chat/completions');
  });

  it('requires a base URL for custom endpoints', () => {
    expect(() => createProvider('custom')).toThrow(/base URL/);
  });
});
