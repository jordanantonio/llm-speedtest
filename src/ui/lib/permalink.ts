import type { BenchmarkResult } from '../../engine/types.ts';
import { readResults } from '../../export/report.ts';
import { thin } from './history.ts';

const PREFIX = '#r=';

function toBase64Url(text: string): string {
  let bin = '';
  for (const b of new TextEncoder().encode(text)) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(s: string): string {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}

/** URL hash that carries one result (without the model output), so a link can show it. */
export function encodePermalink(r: BenchmarkResult): string {
  const compact = { ...r, text: '', timeline: thin(r.timeline, 60).map((p) => ({ t: Math.round(p.t), tokens: Math.round(p.tokens) })) };
  return PREFIX + toBase64Url(JSON.stringify(compact));
}

/** Parse a permalink hash; undefined for anything that is not a valid result. */
export function decodePermalink(hash: string): BenchmarkResult | undefined {
  if (!hash.startsWith(PREFIX)) return undefined;
  try {
    return readResults(JSON.parse(fromBase64Url(hash.slice(PREFIX.length))))[0];
  } catch {
    return undefined;
  }
}
