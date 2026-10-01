import { describe, expect, it } from 'vitest';
import { decodePermalink, encodePermalink } from '../src/ui/lib/permalink.ts';
import { sampleResult } from './fixtures.ts';

describe('permalink', () => {
  it('round-trips a result without its output text, in a URL-safe hash', () => {
    const r = sampleResult({ model: 'modèle/ünïcode' });
    const hash = encodePermalink(r);
    expect(hash).toMatch(/^#r=[A-Za-z0-9_-]+$/);
    const back = decodePermalink(hash)!;
    expect(back.model).toBe('modèle/ünïcode');
    expect(back.metrics).toEqual(r.metrics);
    expect(back.text).toBe('');
    expect(back.timeline.length).toBeLessThanOrEqual(60);
  });

  it('ignores foreign or corrupt hashes', () => {
    expect(decodePermalink('')).toBeUndefined();
    expect(decodePermalink('#about')).toBeUndefined();
    expect(decodePermalink('#r=%%%')).toBeUndefined();
    expect(decodePermalink('#r=' + btoa('{"hello":1}'))).toBeUndefined();
  });
});
