import { postStream } from './http.ts';
import { parseSSE } from './sse.ts';
import { ProviderError, type ChatRequest, type Provider, type ProviderConfig, type StreamEvent } from './types.ts';

interface AnthropicEvent {
  type: string;
  message?: { usage?: { input_tokens?: number; output_tokens?: number } };
  delta?: { type?: string; text?: string };
  usage?: { output_tokens?: number };
  error?: { message?: string };
}

/** Anthropic Messages API (`/v1/messages`) SSE streaming. */
export function anthropicProvider(opts: ProviderConfig = {}): Provider {
  const fetchImpl = opts.fetch ?? fetch;
  const baseUrl = (opts.baseUrl ?? 'https://api.anthropic.com').replace(/\/$/, '');
  return {
    id: 'anthropic',
    async *stream(req: ChatRequest, signal?: AbortSignal): AsyncGenerator<StreamEvent> {
      const body = await postStream(
        fetchImpl,
        `${baseUrl}/v1/messages`,
        {
          'x-api-key': opts.apiKey ?? '',
          'anthropic-version': '2023-06-01',
          // Keys never leave the user's browser; this opts in to CORS for BYOK use.
          'anthropic-dangerous-direct-browser-access': 'true',
        },
        {
          model: req.model,
          max_tokens: req.maxTokens,
          stream: true,
          ...(req.system ? { system: req.system } : {}),
          messages: [{ role: 'user', content: req.prompt }],
        },
        signal,
      );
      let inputTokens: number | undefined;
      for await (const msg of parseSSE(body)) {
        const ev = JSON.parse(msg.data) as AnthropicEvent;
        switch (ev.type) {
          case 'message_start':
            inputTokens = ev.message?.usage?.input_tokens;
            break;
          case 'content_block_delta':
            if (ev.delta?.type === 'text_delta' && ev.delta.text) yield { type: 'text', text: ev.delta.text };
            break;
          case 'message_delta':
            if (ev.usage?.output_tokens !== undefined) {
              yield { type: 'usage', inputTokens, outputTokens: ev.usage.output_tokens };
            }
            break;
          case 'error':
            throw new ProviderError(ev.error?.message ?? 'stream error');
          case 'message_stop':
            return;
        }
      }
    },
  };
}
