import { describe, expect, it } from 'vitest';
import { openaiProvider } from '../src/providers/openai.ts';
import type { StreamEvent } from '../src/providers/types.ts';
import { fakeFetch } from './helpers.ts';

async function collect(it: AsyncIterable<StreamEvent>) {
  const out: StreamEvent[] = [];
  for await (const e of it) out.push(e);
  return out;
}

const sse = (o: unknown) => `data: ${JSON.stringify(o)}\n\n`;

describe('openaiProvider', () => {
  it('streams deltas and the trailing usage chunk', async () => {
    const { impl, calls } = fakeFetch([
      sse({ choices: [{ delta: { role: 'assistant' } }] }),
      sse({ choices: [{ delta: { content: 'Hel' } }] }),
      sse({ choices: [{ delta: { content: 'lo' } }] }),
      sse({ choices: [], usage: { prompt_tokens: 12, completion_tokens: 2 } }),
      'data: [DONE]\n\n',
    ]);
    const p = openaiProvider('openai', { baseUrl: 'https://api.example.com/v1/', apiKey: 'sk-test', includeUsage: true, fetch: impl });
    const events = await collect(p.stream({ model: 'gpt-4o', prompt: 'hi', system: 'be brief', maxTokens: 64 }));

    expect(events).toEqual([
      { type: 'text', text: 'Hel' },
      { type: 'text', text: 'lo' },
      { type: 'usage', inputTokens: 12, outputTokens: 2 },
    ]);
    expect(calls[0].url).toBe('https://api.example.com/v1/chat/completions');
    const headers = calls[0].init.headers as Record<string, string>;
    expect(headers.authorization).toBe('Bearer sk-test');
    const body = JSON.parse(String(calls[0].init.body));
    expect(body).toMatchObject({ model: 'gpt-4o', stream: true, max_tokens: 64, stream_options: { include_usage: true } });
    expect(body.messages[0]).toEqual({ role: 'system', content: 'be brief' });
  });

  it('omits auth and stream_options for bare local servers', async () => {
    const { impl, calls } = fakeFetch(['data: [DONE]\n\n']);
    await collect(openaiProvider('vllm', { baseUrl: 'http://localhost:8000/v1', fetch: impl }).stream({ model: 'm', prompt: 'p', maxTokens: 1 }));
    expect((calls[0].init.headers as Record<string, string>).authorization).toBeUndefined();
    expect(JSON.parse(String(calls[0].init.body)).stream_options).toBeUndefined();
  });

  it('surfaces HTTP and in-stream errors', async () => {
    const bad = fakeFetch(['{"error":"nope"}'], 401);
    await expect(collect(openaiProvider('openai', { baseUrl: 'https://x.test/v1', fetch: bad.impl }).stream({ model: 'm', prompt: 'p', maxTokens: 1 })))
      .rejects.toThrow(/HTTP 401/);
    const midstream = fakeFetch([sse({ error: { message: 'overloaded' } })]);
    await expect(collect(openaiProvider('openai', { baseUrl: 'https://x.test/v1', fetch: midstream.impl }).stream({ model: 'm', prompt: 'p', maxTokens: 1 })))
      .rejects.toThrow('overloaded');
  });
});
