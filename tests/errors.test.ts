import { describe, expect, it } from 'vitest';
import { explainError } from '../src/ui/lib/errors.ts';

describe('explainError', () => {
  it('explains network and CORS failures per provider kind', () => {
    expect(explainError('TypeError: Failed to fetch', 'ollama')).toContain('OLLAMA_ORIGINS');
    expect(explainError('Load failed', 'lmstudio')).toContain('base URL');
    expect(explainError('NetworkError when attempting to fetch resource.', 'openai')).toContain('CORS');
  });

  it('explains common HTTP errors and passes others through', () => {
    expect(explainError('HTTP 401 from api.openai.com: bad key', 'openai')).toBe('OpenAI rejected the API key (HTTP 401). Check it in Settings.');
    expect(explainError('HTTP 404 from x', 'groq')).toContain('model name');
    expect(explainError('HTTP 429 from x', 'anthropic')).toContain('rate limiting');
    expect(explainError('Request timed out after 5000 ms', 'demo')).toBe('Request timed out after 5000 ms');
  });
});
