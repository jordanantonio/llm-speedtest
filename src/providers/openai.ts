import { postStream } from './http.ts';
import { parseSSE } from './sse.ts';
import { ProviderError, type ChatRequest, type Provider, type ProviderConfig, type StreamEvent } from './types.ts';

interface ChatChunk {
  choices?: { delta?: { content?: string | null } }[];
  usage?: { prompt_tokens?: number; completion_tokens?: number } | null;
  error?: { message?: string };
}

export interface OpenAIOptions extends ProviderConfig {
  /** Ask the server for a final usage chunk. Some OpenAI-compatible servers reject this. */
  includeUsage?: boolean;
  /** Extra headers, e.g. OpenRouter attribution. */
  headers?: Record<string, string>;
}

/** OpenAI `chat/completions` streaming, also used for every OpenAI-compatible endpoint. */
export function openaiProvider(id: string, opts: OpenAIOptions & { baseUrl: string }): Provider {
  const fetchImpl = opts.fetch ?? fetch;
  return {
    id,
    async *stream(req: ChatRequest, signal?: AbortSignal): AsyncGenerator<StreamEvent> {
      const messages = [
        ...(req.system ? [{ role: 'system', content: req.system }] : []),
        { role: 'user', content: req.prompt },
      ];
      const body = await postStream(
        fetchImpl,
        `${opts.baseUrl.replace(/\/$/, '')}/chat/completions`,
        { ...(opts.apiKey ? { authorization: `Bearer ${opts.apiKey}` } : {}), ...opts.headers },
        {
          model: req.model,
          messages,
          max_tokens: req.maxTokens,
          stream: true,
          ...(opts.includeUsage ? { stream_options: { include_usage: true } } : {}),
        },
        signal,
      );
      for await (const msg of parseSSE(body)) {
        if (msg.data === '[DONE]') return;
        const chunk = JSON.parse(msg.data) as ChatChunk;
        if (chunk.error) throw new ProviderError(chunk.error.message ?? 'stream error');
        const text = chunk.choices?.[0]?.delta?.content;
        if (text) yield { type: 'text', text };
        if (chunk.usage) {
          yield { type: 'usage', inputTokens: chunk.usage.prompt_tokens, outputTokens: chunk.usage.completion_tokens };
        }
      }
    },
  };
}
