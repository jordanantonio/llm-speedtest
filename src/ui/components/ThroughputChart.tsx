import { useId, useMemo } from 'react';
import { itlSeries, throughputSeries } from '../../engine/series.ts';
import type { TimelinePoint } from '../../engine/types.ts';

interface Props {
  timeline: readonly TimelinePoint[];
  /** Total x-range in ms; defaults to the last arrival. */
  durationMs?: number;
}

const W = 640;
const H = 180;
const PAD = { l: 36, r: 8, t: 10, b: 22 };
const ITL_H = 40;

export function ThroughputChart({ timeline, durationMs }: Props) {
  const id = useId();
  const { tps, itl, maxTps, maxItl, end } = useMemo(() => {
    const buckets = Math.max(2, Math.min(60, timeline.length - 1));
    const tps = throughputSeries(timeline, buckets);
    const itl = itlSeries(timeline);
    return {
      tps,
      itl,
      maxTps: Math.max(10, ...tps.map((p) => p.tps)) * 1.15,
      maxItl: Math.max(1, ...itl.map((p) => p.tps)),
      end: Math.max(durationMs ?? 0, timeline.at(-1)?.t ?? 0, 1),
    };
  }, [timeline, durationMs]);

  const x = (t: number) => PAD.l + (t / end) * (W - PAD.l - PAD.r);
  const plotBottom = H - PAD.b;
  const y = (v: number) => plotBottom - (v / maxTps) * (plotBottom - PAD.t);
  const line = tps.map((p) => `${x(p.t).toFixed(1)},${y(p.tps).toFixed(1)}`).join(' ');
  const firstT = timeline[0]?.t;
  const xTicks = niceTicks(end);

  return (
    <figure className="rounded-2xl border border-ink-700 bg-ink-900 p-3">
      <figcaption className="mb-1 flex items-center justify-between px-1 text-[11px] uppercase tracking-[0.2em] text-slate-500">
        <span>Token arrival</span>
        <span className="flex gap-3 normal-case tracking-normal">
          <span className="flex items-center gap-1"><i className="inline-block h-0.5 w-3 bg-accent" /> tok/s</span>
          <span className="flex items-center gap-1"><i className="inline-block size-2 bg-accent-2/60" /> inter-token ms</span>
        </span>
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Tokens per second over time">
        <defs>
          <linearGradient id={`${id}f`} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="var(--color-accent)" stopOpacity="0.35" />
            <stop offset="1" stopColor="var(--color-accent)" stopOpacity="0" />
          </linearGradient>
        </defs>

        {[0.25, 0.5, 0.75, 1].map((f) => (
          <g key={f}>
            <line x1={PAD.l} x2={W - PAD.r} y1={y(maxTps * f)} y2={y(maxTps * f)} stroke="var(--color-ink-700)" strokeDasharray="2 4" />
            <text x={PAD.l - 6} y={y(maxTps * f)} fill="#64748b" fontSize="10" textAnchor="end" dominantBaseline="middle" className="font-mono">
              {Math.round(maxTps * f)}
            </text>
          </g>
        ))}
        {xTicks.map((t) => (
          <text key={t} x={x(t)} y={H - 6} fill="#64748b" fontSize="10" textAnchor="middle" className="font-mono">
            {(t / 1000).toFixed(end < 3000 ? 1 : 0)}s
          </text>
        ))}

        {firstT !== undefined && (
          <g>
            <rect x={PAD.l} y={PAD.t} width={Math.max(0, x(firstT) - PAD.l)} height={plotBottom - PAD.t} fill="#fbbf24" opacity="0.06" />
            <line x1={x(firstT)} x2={x(firstT)} y1={PAD.t} y2={plotBottom} stroke="#fbbf24" strokeOpacity="0.6" strokeDasharray="3 3" />
            <text x={x(firstT) + 4} y={PAD.t + 10} fill="#fbbf24" fontSize="10" opacity="0.8">TTFT</text>
          </g>
        )}

        {itl.map((p, i) => {
          const h = Math.max(1, (p.tps / maxItl) * ITL_H);
          return <rect key={i} x={x(p.t) - 0.75} y={plotBottom - h} width="1.5" height={h} fill="var(--color-accent-2)" opacity="0.5" />;
        })}

        {tps.length > 1 && (
          <>
            <polygon points={`${x(tps[0].t)},${plotBottom} ${line} ${x(tps.at(-1)!.t)},${plotBottom}`} fill={`url(#${id}f)`} />
            <polyline points={line} fill="none" stroke="var(--color-accent)" strokeWidth="2" strokeLinejoin="round" />
          </>
        )}

        {timeline.length === 0 && (
          <text x={W / 2} y={H / 2} fill="#475569" fontSize="12" textAnchor="middle">
            Waiting for tokens…
          </text>
        )}
      </svg>
    </figure>
  );
}

function niceTicks(endMs: number): number[] {
  const step = [250, 500, 1000, 2000, 5000, 10000, 30000].find((s) => endMs / s <= 8) ?? 60000;
  const out: number[] = [];
  for (let t = 0; t <= endMs; t += step) out.push(t);
  return out;
}
