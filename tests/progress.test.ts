import { describe, expect, it } from 'vitest';
import { palette } from '../src/cli/ansi.ts';
import { bar, progressLine } from '../src/cli/progress.ts';

const c = palette(false);

describe('progress', () => {
  it('draws a clamped bar', () => {
    expect(bar(0.5, 4)).toBe('██░░');
    expect(bar(2, 4)).toBe('████');
    expect(bar(-1, 4)).toBe('░░░░');
  });

  it('renders waiting, streaming and done states', () => {
    expect(progressLine('demo:fast', undefined, 100, 0, c)).toContain('waiting for first token');
    const live = progressLine('demo:fast', { run: 1, runs: 3, elapsedMs: 500, outputTokens: 50, liveTps: 98.76, ttftMs: 180, done: false }, 100, 0, c);
    expect(live).toContain('run 1/3');
    expect(live).toContain('████████░░░░░░░░');
    expect(live).toContain('98.8 tok/s');
    expect(live).toContain('TTFT 180ms');
    const done = progressLine('demo:fast', { run: 1, runs: 1, elapsedMs: 900, outputTokens: 80, liveTps: 120, ttftMs: 180, done: true }, 100, 0, c);
    expect(done.startsWith('✓')).toBe(true);
    expect(done).toContain('████████████████');
  });
});

describe('warmup progress', () => {
  it('labels warmup runs', () => {
    const line = progressLine('demo:fast', { run: 0, runs: 3, elapsedMs: 1, outputTokens: 1, liveTps: 1, done: true }, 10, 0, c);
    expect(line).toContain('warmup');
    expect(line.startsWith('✓')).toBe(false);
  });
});
