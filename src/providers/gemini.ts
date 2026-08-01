import { postStream } from './http.ts';
import { parseSSE } from './sse.ts';
import { ProviderError, type ChatRequest, type Provider, type ProviderConfig, type StreamEvent } from './types.ts';

interface GeminiChunk {
  candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] } }[];
  usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
  error?: { message?: string };
}

/** Google Gemini `streamGenerateContent?alt=sse`. */
export function geminiProvider(opts: ProviderConfig = {}): Provider {
  const fetchImpl = opts.fetch ?? fetch;
  const baseUrl = (opts.baseUrl ?? 'https://generativelanguage.googleapis.com/v1beta').replace(/\/$/, '');
  return {
    id: 'gemini',
    async *stream(req: ChatRequest, signal?: AbortSignal): AsyncGenerator<StreamEvent> {
      const body = await postStream(
        fetchImpl,
        `${baseUrl}/models/${encodeURIComponent(req.model)}:streamGenerateContent?alt=sse`,
        { 'x-goog-api-key': opts.apiKey ?? '' },
        {
          contents: [{ role: 'user', parts: [{ text: req.prompt }] }],
          ...(req.system ? { systemInstruction: { parts: [{ text: req.system }] } } : {}),
          generationConfig: { maxOutputTokens: req.maxTokens },
        },
        signal,
      );
      let usage: StreamEvent | undefined;
      for await (const msg of parseSSE(body)) {
        const chunk = JSON.parse(msg.data) as GeminiChunk;
        if (chunk.error) throw new ProviderError(chunk.error.message ?? 'stream error');
        const text = (chunk.candidates?.[0]?.content?.parts ?? [])
          .filter((p) => !p.thought)
          .map((p) => p.text ?? '')
          .join('');
        if (text) yield { type: 'text', text };
        // usageMetadata repeats on every chunk with running totals; only the last one matters.
        if (chunk.usageMetadata) {
          usage = {
            type: 'usage',
            inputTokens: chunk.usageMetadata.promptTokenCount,
            outputTokens: chunk.usageMetadata.candidatesTokenCount,
          };
        }
      }
      if (usage) yield usage;
    },
  };
}
