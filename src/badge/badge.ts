import { autoBuckets, throughputSeries } from '../engine/series.ts';
import type { BenchmarkResult } from '../engine/types.ts';

const FONT = `font-family="ui-sans-serif,system-ui,-apple-system,Segoe UI,Roboto,sans-serif"`;
const MONO = `font-family="ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"`;
const C = { bg: '#0b1020', border: '#1e293b', dim: '#64748b', text: '#e2e8f0', accent: '#22d3ee', accent2: '#a78bfa' };

export function escapeXml(s: string): string {
  return s.replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' })[c]!);
}

function truncate(s: string, max: number): string {
  return s.length > max ? s.slice(0, max - 1) + '…' : s;
}

const num = (n: number, d = 0) => (Number.isFinite(n) ? n.toFixed(d) : '—');

function sparkline(r: BenchmarkResult, x: number, y: number, w: number, h: number): string {
  const s = throughputSeries(r.timeline, autoBuckets(r.timeline));
  if (s.length < 2) return '';
  const max = Math.max(...s.map((p) => p.tps)) || 1;
  const pts = s.map((p, i) => `${(x + (i / (s.length - 1)) * w).toFixed(1)},${(y + h - (p.tps / max) * h).toFixed(1)}`);
  return (
    `<polygon points="${x},${y + h} ${pts.join(' ')} ${x + w},${y + h}" fill="url(#fill)" opacity="0.35"/>` +
    `<polyline points="${pts.join(' ')}" fill="none" stroke="${C.accent}" stroke-width="1.5" stroke-linejoin="round"/>`
  );
}

function defs(): string {
  return (
    `<defs><linearGradient id="g" x1="0" x2="1"><stop offset="0" stop-color="${C.accent}"/><stop offset="1" stop-color="${C.accent2}"/></linearGradient>` +
    `<linearGradient id="fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${C.accent}"/><stop offset="1" stop-color="${C.accent}" stop-opacity="0"/></linearGradient></defs>`
  );
}

function stat(x: number, y: number, label: string, value: string): string {
  return (
    `<text x="${x}" y="${y}" ${FONT} font-size="10" fill="${C.dim}" letter-spacing="1">${label}</text>` +
    `<text x="${x}" y="${y + 20}" ${MONO} font-size="16" fill="${C.text}">${escapeXml(value)}</text>`
  );
}

function singleCard(r: BenchmarkResult): string {
  const W = 560, H = 240;
  const m = r.metrics;
  const date = r.startedAt ? r.startedAt.slice(0, 10) : '';
  const footer = [r.suite && `suite: ${r.suite}`, r.runs > 1 && `${r.runs} runs avg`, date].filter(Boolean).join('  ·  ');
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="LLM Speedtest: ${escapeXml(`${r.provider}:${r.model}`)} ${num(m.decodeTps, 1)} tokens per second">` +
    defs() +
    `<rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="14" fill="${C.bg}" stroke="${C.border}"/>` +
    `<text x="24" y="34" ${FONT} font-size="11" font-weight="700" fill="${C.accent}" letter-spacing="2">LLM SPEEDTEST</text>` +
    `<text x="24" y="58" ${FONT} font-size="16" font-weight="600" fill="${C.text}">${escapeXml(truncate(`${r.provider}:${r.model}`, 44))}</text>` +
    `<text x="24" y="128" ${MONO} font-size="56" font-weight="700" fill="url(#g)">${num(m.decodeTps, m.decodeTps < 100 ? 1 : 0)}</text>` +
    `<text x="26" y="150" ${FONT} font-size="12" fill="${C.dim}">tokens/sec decode</text>` +
    stat(300, 40, 'TTFT', `${num(m.ttftMs)} ms`) +
    stat(430, 40, 'E2E', `${num(m.throughputTps, 1)} tok/s`) +
    stat(300, 88, 'P95 ITL', `${num(m.itlP95Ms, 1)} ms`) +
    stat(430, 88, 'JITTER', `${num(m.jitterMs, 1)} ms`) +
    stat(300, 136, 'TOTAL', `${num(m.totalMs / 1000, 2)} s`) +
    stat(430, 136, 'COST', m.costUsd > 0 ? `$${m.costUsd.toFixed(4)}` : 'free') +
    sparkline(r, 24, 172, W - 48, 32) +
    `<text x="24" y="226" ${FONT} font-size="10" fill="${C.dim}">${escapeXml(footer)}</text>` +
    `</svg>`
  );
}

function leaderboardCard(results: BenchmarkResult[]): string {
  const W = 560, rowH = 40, top = 64;
  const H = top + results.length * rowH + 20;
  const sorted = [...results].sort((a, b) => b.metrics.throughputTps - a.metrics.throughputTps);
  const max = Math.max(...sorted.map((r) => r.metrics.throughputTps)) || 1;
  const rows = sorted.map((r, i) => {
    const y = top + i * rowH;
    const barW = Math.max(2, (r.metrics.throughputTps / max) * 120);
    const medal = ['#fbbf24', '#cbd5e1', '#d97706'][i] ?? C.dim;
    return (
      `<text x="24" y="${y + 22}" ${MONO} font-size="14" font-weight="700" fill="${medal}">${i + 1}</text>` +
      `<text x="48" y="${y + 22}" ${FONT} font-size="13" fill="${C.text}">${escapeXml(truncate(`${r.provider}:${r.model}`, 26))}</text>` +
      `<rect x="256" y="${y + 10}" width="${barW.toFixed(1)}" height="16" rx="4" fill="url(#g)"/>` +
      `<text x="536" y="${y + 22}" ${MONO} font-size="12" fill="${C.text}" text-anchor="end">${num(r.metrics.throughputTps, 1)} tok/s · ${num(r.metrics.ttftMs)}ms</text>`
    );
  });
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="LLM Speedtest race results">` +
    defs() +
    `<rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="14" fill="${C.bg}" stroke="${C.border}"/>` +
    `<text x="24" y="34" ${FONT} font-size="11" font-weight="700" fill="${C.accent}" letter-spacing="2">LLM SPEEDTEST · RACE</text>` +
    `<text x="536" y="34" ${FONT} font-size="10" fill="${C.dim}" text-anchor="end">end-to-end tok/s · TTFT</text>` +
    rows.join('') +
    `</svg>`
  );
}

/** Dark-mode SVG result card: a hero card for one result, a leaderboard for several. */
export function renderBadge(results: readonly BenchmarkResult[]): string {
  if (results.length === 0) throw new Error('renderBadge needs at least one result');
  return results.length === 1 ? singleCard(results[0]) : leaderboardCard([...results]);
}
