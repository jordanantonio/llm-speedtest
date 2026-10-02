import { getProviderInfo } from '../../providers/registry.ts';

const LOCAL = new Set(['ollama', 'lmstudio', 'vllm', 'custom']);

/** Turn raw fetch/HTTP errors into something a user can act on. */
export function explainError(message: string, provider: string): string {
  const label = getProviderInfo(provider).label;
  if (/failed to fetch|networkerror|load failed/i.test(message)) {
    if (provider === 'ollama') return `Couldn't reach Ollama. Is it running, and started with OLLAMA_ORIGINS=* so the browser may call it?`;
    if (LOCAL.has(provider)) return `Couldn't reach ${label}. Check the base URL in Settings and that the server allows CORS from this page.`;
    return `Couldn't reach ${label}. The network failed or the browser blocked the request (CORS). The CLI avoids CORS entirely.`;
  }
  if (/HTTP 401|HTTP 403/.test(message)) return `${label} rejected the API key (${message.match(/HTTP \d+/)![0]}). Check it in Settings.`;
  if (/HTTP 404/.test(message)) return `${label} returned 404. Check the model name and base URL.`;
  if (/HTTP 429/.test(message)) return `${label} is rate limiting you (HTTP 429). Wait a moment or lower concurrency.`;
  return message;
}
