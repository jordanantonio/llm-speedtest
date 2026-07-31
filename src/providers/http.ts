import { ProviderError } from './types.ts';

/** POST JSON and return the response body as a byte stream; throws ProviderError on HTTP errors. */
export async function postStream(
  fetchImpl: typeof fetch,
  url: string,
  headers: Record<string, string>,
  body: unknown,
  signal?: AbortSignal,
): Promise<AsyncIterable<Uint8Array>> {
  const res = await fetchImpl(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify(body),
    signal,
  });
  if (!res.ok || !res.body) {
    const text = await res.text().catch(() => '');
    throw new ProviderError(`HTTP ${res.status} from ${new URL(url).host}: ${text.slice(0, 300)}`, res.status);
  }
  return iterate(res.body);
}

// Not every browser makes ReadableStream async-iterable yet, so read it by hand.
async function* iterate(stream: ReadableStream<Uint8Array>): AsyncGenerator<Uint8Array> {
  const reader = stream.getReader();
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return;
      yield value;
    }
  } finally {
    reader.releaseLock();
  }
}
