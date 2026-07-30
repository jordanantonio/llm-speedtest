/** Turn string pieces into a byte stream, one chunk per piece. */
export async function* bytes(pieces: string[]): AsyncGenerator<Uint8Array> {
  const enc = new TextEncoder();
  for (const p of pieces) yield enc.encode(p);
}

/** A fetch stub that streams the given pieces and records the request. */
export function fakeFetch(pieces: string[], status = 200) {
  const calls: { url: string; init: RequestInit }[] = [];
  const impl = (async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), init: init ?? {} });
    const enc = new TextEncoder();
    const body = new ReadableStream<Uint8Array>({
      start(c) {
        for (const p of pieces) c.enqueue(enc.encode(p));
        c.close();
      },
    });
    return new Response(body, { status });
  }) as typeof fetch;
  return { impl, calls };
}
