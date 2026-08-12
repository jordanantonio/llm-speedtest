export interface ChatRequest {
  model: string;
  prompt: string;
  system?: string;
  maxTokens: number;
}

export type StreamEvent =
  /** tokens: exact count for this delta when the provider knows it; otherwise estimated from text. */
  | { type: 'text'; text: string; tokens?: number }
  | { type: 'usage'; inputTokens?: number; outputTokens?: number };

export interface Provider {
  /** Provider id, e.g. "openai", "anthropic", "demo". */
  readonly id: string;
  stream(req: ChatRequest, signal?: AbortSignal): AsyncIterable<StreamEvent>;
}

export interface ProviderConfig {
  apiKey?: string;
  baseUrl?: string;
  /** Injected for tests; defaults to global fetch. */
  fetch?: typeof fetch;
}

export class ProviderError extends Error {
  readonly status?: number;
  constructor(message: string, status?: number) {
    super(message);
    this.name = 'ProviderError';
    this.status = status;
  }
}
