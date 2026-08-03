import { describe, expect, it } from 'vitest';
import { estimateTokens } from '../src/engine/tokens.ts';
import { customSuite, getSuite, SUITES } from '../src/suites/index.ts';
import { buildLongContext } from '../src/suites/longContext.ts';

describe('prompt suites', () => {
  it('ships the four standard suites with unique ids', () => {
    expect(SUITES.map((s) => s.id)).toEqual(['short', 'medium', 'long', 'json']);
  });

  it('long context is roughly 4K tokens and deterministic', () => {
    const tokens = estimateTokens(getSuite('long').prompt);
    expect(tokens).toBeGreaterThan(3500);
    expect(tokens).toBeLessThan(4500);
    expect(buildLongContext()).toBe(buildLongContext());
  });

  it('rejects unknown suites and builds custom ones', () => {
    expect(() => getSuite('nope')).toThrow(/Unknown suite/);
    expect(customSuite('hi', 10)).toMatchObject({ id: 'custom', prompt: 'hi', maxTokens: 10 });
  });
});
