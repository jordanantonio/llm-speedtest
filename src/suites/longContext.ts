const SERVICES = ['api-gateway', 'auth', 'billing', 'search', 'ingest', 'notifier', 'scheduler', 'cdn-edge'];
const LEVELS = ['INFO', 'WARN', 'ERROR', 'INFO', 'INFO', 'DEBUG'];
const EVENTS = [
  'request latency p95 rose above SLO threshold',
  'connection pool exhausted, queueing new requests',
  'deploy completed, health checks passing',
  'cache hit ratio dropped after config reload',
  'retrying upstream call after timeout',
  'certificate renewal scheduled for next maintenance window',
  'background job finished with partial failures',
  'autoscaler added two replicas due to CPU pressure',
];

/**
 * Deterministic ~4K-token incident log (≈16K chars) generated instead of stored,
 * so every run and every user sends the identical prompt.
 */
export function buildLongContext(entries = 172): string {
  const lines: string[] = [];
  for (let i = 0; i < entries; i++) {
    const min = String(Math.floor(i / 6)).padStart(2, '0');
    const sec = String((i * 7) % 60).padStart(2, '0');
    const svc = SERVICES[(i * 3) % SERVICES.length];
    const lvl = LEVELS[(i * 5) % LEVELS.length];
    const evt = EVENTS[(i * 11) % EVENTS.length];
    lines.push(`2026-03-14T02:${min}:${sec}Z ${lvl} [${svc}] req=${(i * 7919) % 100000} ${evt}`);
  }
  return (
    'Below is an incident log from a production system.\n\n' +
    lines.join('\n') +
    '\n\nSummarize the incident in 5 bullet points: which services were affected, the likely root cause, ' +
    'and what to fix first.'
  );
}
