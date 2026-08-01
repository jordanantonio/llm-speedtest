import { postStream } from './http.ts';
import { parseNDJSON } from './ndjson.ts';
import { ProviderError, type ChatRequest, type Provider, type ProviderConfig, type StreamEvent } from './types.ts';

interface OllamaChunk {
  message?: { content?: string };
  done?: boolean;
  prompt_eval_count?: number;
  eval_count?: number;
  error?: string;
}

/** Local Ollama `/api/chat` NDJSON streaming. */
export function ollamaProvider(opts: ProviderConfig = {}): Provider {
  const fetchImpl = opts.fetch ?? fetch;
  const baseUrl = (opts.baseUrl ?? 'http://localhost:11434').replace(/\/$/, '');
  return {
    id: 'ollama',
    async *stream(req: ChatRequest, signal?: AbortSignal): AsyncGenerator<StreamEvent> {
      const body = await postStream(
        fetchImpl,
        `${baseUrl}/api/chat`,
        {},
        {
          model: req.model,
          stream: true,
          messages: [
            ...(req.system ? [{ role: 'system', content: req.system }] : []),
            { role: 'user', content: req.prompt },
          ],
          options: { num_predict: req.maxTokens },
        },
        signal,
      );
      for await (const chunk of parseNDJSON<OllamaChunk>(body)) {
        if (chunk.error) throw new ProviderError(chunk.error);
        if (chunk.message?.content) yield { type: 'text', text: chunk.message.content };
        if (chunk.done) {
          yield { type: 'usage', inputTokens: chunk.prompt_eval_count, outputTokens: chunk.eval_count };
          return;
        }
      }
    },
  };
}
