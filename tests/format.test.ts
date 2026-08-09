import { describe, expect, it } from 'vitest';
import { pad, palette, stripAnsi } from '../src/cli/ansi.ts';
import { formatRace, formatSummary, table } from '../src/cli/format.ts';
import { sampleResult } from './fixtures.ts';

const plain = palette(false);

describe('ansi helpers', () => {
  it('pads by visible width, ignoring escape codes', () => {
    const c = palette(true);
    expect(stripAnsi(c.red('hi'))).toBe('hi');
    expect(stripAnsi(pad(c.red('hi'), 5, 'right'))).toBe('   hi');
  });
});

describe('formatters', () => {
  it('aligns table columns', () => {
    const out = table(['Name', 'Val'], [['a', '1'], ['long-name', '100']], plain).split('\n');
    expect(out[0]).toBe('Name       Val');
    expect(out[2]).toBe('a            1');
    expect(out[3]).toBe('long-name  100');
  });

  it('summarizes a result with spread for multi-run averages', () => {
    const s = formatSummary(sampleResult(), plain);
    expect(s).toContain('demo:fast · suite short · 3 runs');
    expect(s).toContain('139.7 tok/s');
    expect(s).toContain('182 ms TTFT');
    expect(s).toContain('± 12.3');
    expect(s).toContain('7.1 / 8.9 / 9.4 ms');
    expect(s).toContain('free');
  });

  it('formats a race leaderboard with failures', () => {
    const out = formatRace(
      [
        { target: 'demo:fast', place: 1, result: sampleResult() },
        { target: 'openai:gpt-4o', error: 'HTTP 401' },
      ],
      plain,
    );
    expect(out).toContain('🥇 demo:fast');
    expect(out).toContain('✗ openai:gpt-4o');
    expect(out).toContain('HTTP 401');
  });
});
