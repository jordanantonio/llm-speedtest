import type { BenchmarkResult } from '../engine/types.ts';

export const REPORT_VERSION = 1;

/** File format written by `--json` and read by `badge`. */
export interface SpeedtestReport {
  tool: 'llm-speedtest';
  version: number;
  createdAt: string;
  results: BenchmarkResult[];
}

export function makeReport(results: BenchmarkResult[], createdAt = new Date().toISOString()): SpeedtestReport {
  return { tool: 'llm-speedtest', version: REPORT_VERSION, createdAt, results };
}

type PartialResult = Pick<BenchmarkResult, 'provider' | 'model' | 'metrics'> & Partial<BenchmarkResult>;

function isResult(x: unknown): x is PartialResult {
  const r = x as PartialResult;
  return (
    typeof r === 'object' && r !== null &&
    typeof r.provider === 'string' && typeof r.model === 'string' &&
    typeof r.metrics === 'object' && r.metrics !== null && typeof r.metrics.decodeTps === 'number'
  );
}

/** Accept a report, a bare result, or an array of results (e.g. from the web UI export). */
export function readResults(json: unknown): BenchmarkResult[] {
  const list = Array.isArray(json)
    ? json
    : (json as SpeedtestReport)?.tool === 'llm-speedtest'
      ? (json as SpeedtestReport).results
      : [json];
  if (list.length === 0 || !list.every(isResult)) {
    throw new Error('Not an llm-speedtest result file (expected a report, a result, or an array of results)');
  }
  return list.map((r) => ({ timeline: [], text: '', stdev: { ttftMs: 0, decodeTps: 0 }, runs: 1, suite: 'custom', startedAt: '', ...r }));
}
