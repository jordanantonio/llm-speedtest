import { describe, expect, it } from 'vitest';
import { ollamaProvider } from '../src/providers/ollama.ts';
import type { StreamEvent } from '../src/providers/types.ts';
import { fakeFetch } from './helpers.ts';

const line = (o: unknown) => JSON.stringify(o) + '\n';

describe('ollamaProvider', () => {
  it('streams NDJSON message chunks and final eval counts', async () => {
    const { impl, calls } = fakeFetch([
      line({ model: 'llama3.2', message: { role: 'assistant', content: 'The' }, done: false }),
      line({ model: 'llama3.2', message: { role: 'assistant', content: ' sky' }, done: false }),
      line({ model: 'llama3.2', message: { role: 'assistant', content: '' }, done: true, prompt_eval_count: 26, eval_count: 2 }),
    ]);
    const events: StreamEvent[] = [];
    for await (const e of ollamaProvider({ fetch: impl }).stream({ model: 'llama3.2', prompt: 'why blue', maxTokens: 50 })) events.push(e);
    expect(events).toEqual([
      { type: 'text', text: 'The' },
      { type: 'text', text: ' sky' },
      { type: 'usage', inputTokens: 26, outputTokens: 2 },
    ]);
    expect(calls[0].url).toBe('http://localhost:11434/api/chat');
    expect(JSON.parse(String(calls[0].init.body)).options.num_predict).toBe(50);
  });

  it('throws on error lines', async () => {
    const { impl } = fakeFetch([line({ error: 'model "nope" not found' })]);
    const run = async () => {
      for await (const _ of ollamaProvider({ fetch: impl }).stream({ model: 'nope', prompt: 'p', maxTokens: 1 })) void _;
    };
    await expect(run()).rejects.toThrow('not found');
  });
});
