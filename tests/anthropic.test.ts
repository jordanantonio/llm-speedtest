import { describe, expect, it } from 'vitest';
import { anthropicProvider } from '../src/providers/anthropic.ts';
import type { StreamEvent } from '../src/providers/types.ts';
import { fakeFetch } from './helpers.ts';

const ev = (type: string, o: object = {}) => `event: ${type}\ndata: ${JSON.stringify({ type, ...o })}\n\n`;

async function collect(it: AsyncIterable<StreamEvent>) {
  const out: StreamEvent[] = [];
  for await (const e of it) out.push(e);
  return out;
}

describe('anthropicProvider', () => {
  it('streams text deltas and usage from message events', async () => {
    const { impl, calls } = fakeFetch([
      ev('message_start', { message: { usage: { input_tokens: 25, output_tokens: 1 } } }),
      ev('content_block_start', { index: 0, content_block: { type: 'text', text: '' } }),
      'event: ping\ndata: {"type": "ping"}\n\n',
      ev('content_block_delta', { index: 0, delta: { type: 'text_delta', text: 'Hi' } }),
      ev('content_block_delta', { index: 0, delta: { type: 'text_delta', text: ' there' } }),
      ev('content_block_stop', { index: 0 }),
      ev('message_delta', { delta: { stop_reason: 'end_turn' }, usage: { output_tokens: 3 } }),
      ev('message_stop'),
    ]);
    const p = anthropicProvider({ apiKey: 'sk-ant', fetch: impl });
    const events = await collect(p.stream({ model: 'claude-sonnet-4', prompt: 'hi', system: 'sys', maxTokens: 100 }));

    expect(events).toEqual([
      { type: 'text', text: 'Hi' },
      { type: 'text', text: ' there' },
      { type: 'usage', inputTokens: 25, outputTokens: 3 },
    ]);
    expect(calls[0].url).toBe('https://api.anthropic.com/v1/messages');
    const headers = calls[0].init.headers as Record<string, string>;
    expect(headers['x-api-key']).toBe('sk-ant');
    expect(headers['anthropic-version']).toBe('2023-06-01');
    expect(JSON.parse(String(calls[0].init.body))).toMatchObject({ system: 'sys', max_tokens: 100, stream: true });
  });

  it('throws on error events', async () => {
    const { impl } = fakeFetch([ev('error', { error: { type: 'overloaded_error', message: 'Overloaded' } })]);
    await expect(collect(anthropicProvider({ fetch: impl }).stream({ model: 'm', prompt: 'p', maxTokens: 1 }))).rejects.toThrow('Overloaded');
  });
});
