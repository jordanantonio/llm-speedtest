import { describe, expect, it } from 'vitest';
import { toCSV, toMarkdown } from '../src/export/formats.ts';
import { makeReport, readResults } from '../src/export/report.ts';
import { sampleResult } from './fixtures.ts';

describe('report', () => {
  it('round-trips through JSON', () => {
    const report = makeReport([sampleResult()], '2026-08-01T00:00:00.000Z');
    expect(readResults(JSON.parse(JSON.stringify(report)))).toEqual([sampleResult()]);
  });

  it('accepts bare results and arrays, filling optional fields', () => {
    const { provider, model, metrics } = sampleResult();
    const [r] = readResults({ provider, model, metrics });
    expect(r.timeline).toEqual([]);
    expect(r.runs).toBe(1);
    expect(readResults([sampleResult(), sampleResult()])).toHaveLength(2);
  });

  it('rejects unrelated JSON', () => {
    expect(() => readResults({ hello: 'world' })).toThrow(/Not an llm-speedtest/);
    expect(() => readResults([])).toThrow();
    expect(() => readResults(null)).toThrow();
  });
});

describe('formats', () => {
  it('writes CSV with a header and escapes awkward cells', () => {
    const csv = toCSV([sampleResult({ model: 'weird,"model"' })]);
    const [head, row] = csv.trim().split('\n');
    expect(head.split(',')).toContain('decode_tps');
    expect(row).toContain('"weird,""model"""');
    expect(row).toContain('139.7');
  });

  it('writes a Markdown table', () => {
    const md = toMarkdown([sampleResult(), sampleResult({ provider: 'openai', model: 'gpt-4o', metrics: { ...sampleResult().metrics, costUsd: 0.00123 } })]);
    const lines = md.trim().split('\n');
    expect(lines).toHaveLength(4);
    expect(lines[2]).toBe('| 1 | `demo:fast` | short | 182 | 139.7 | 121.2 | 8.9 | 1.1 | 1.32 | — |');
    expect(lines[3]).toContain('$0.00123');
  });
});
