import { describe, expect, it } from 'vitest';
import { geminiProvider } from '../src/providers/gemini.ts';
import type { StreamEvent } from '../src/providers/types.ts';
import { fakeFetch } from './helpers.ts';

const sse = (o: unknown) => `data: ${JSON.stringify(o)}\r\n\r\n`;
const chunk = (text: string, out: number) => ({
  candidates: [{ content: { role: 'model', parts: [{ text }] } }],
  usageMetadata: { promptTokenCount: 9, candidatesTokenCount: out },
});

describe('geminiProvider', () => {
  it('streams parts and emits the final usage once', async () => {
    const { impl, calls } = fakeFetch([sse(chunk('One', 1)), sse(chunk(' two', 2)), sse(chunk(' three', 4))]);
    const events: StreamEvent[] = [];
    for await (const e of geminiProvider({ apiKey: 'g-key', fetch: impl }).stream({ model: 'gemini-2.5-flash', prompt: 'count', maxTokens: 32 })) {
      events.push(e);
    }
    expect(events).toEqual([
      { type: 'text', text: 'One' },
      { type: 'text', text: ' two' },
      { type: 'text', text: ' three' },
      { type: 'usage', inputTokens: 9, outputTokens: 4 },
    ]);
    expect(calls[0].url).toBe(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:streamGenerateContent?alt=sse',
    );
    expect((calls[0].init.headers as Record<string, string>)['x-goog-api-key']).toBe('g-key');
    expect(JSON.parse(String(calls[0].init.body)).generationConfig.maxOutputTokens).toBe(32);
  });

  it('skips thought parts', async () => {
    const { impl } = fakeFetch([sse({ candidates: [{ content: { parts: [{ text: 'hmm', thought: true }, { text: 'ok' }] } }] })]);
    const events: StreamEvent[] = [];
    for await (const e of geminiProvider({ fetch: impl }).stream({ model: 'm', prompt: 'p', maxTokens: 1 })) events.push(e);
    expect(events).toEqual([{ type: 'text', text: 'ok' }]);
  });
});
