import { useId } from 'react';
import { arcPath, gaugeFraction, polar, START_DEG, SWEEP_DEG, ticks } from '../lib/gauge.ts';

export type GaugeState = 'idle' | 'running' | 'done' | 'error';

interface Props {
  value: number;
  max: number;
  state: GaugeState;
  /** Small caption under the number, e.g. "run 2/3". */
  caption?: string;
  onGo: () => void;
  onCancel: () => void;
  disabled?: boolean;
}

const CX = 150;
const CY = 150;
const R = 118;

export function SpeedGauge({ value, max, state, caption, onGo, onCancel, disabled }: Props) {
  const id = useId();
  const f = gaugeFraction(value, max);
  const needleDeg = START_DEG + SWEEP_DEG * f;
  const running = state === 'running';

  return (
    <div className="relative mx-auto aspect-[300/270] w-full max-w-md select-none">
      <svg viewBox="0 0 300 270" className="absolute inset-0 h-full w-full" aria-hidden="true">
        <defs>
          <linearGradient id={`${id}g`} x1="0" x2="1">
            <stop offset="0" stopColor="var(--color-accent)" />
            <stop offset="1" stopColor="var(--color-accent-2)" />
          </linearGradient>
          <filter id={`${id}glow`} x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="4" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        <path d={arcPath(CX, CY, R, 0, 1)} fill="none" stroke="var(--color-ink-700)" strokeWidth="14" strokeLinecap="round" />
        {f > 0.001 && (
          <path
            d={arcPath(CX, CY, R, 0, f)}
            fill="none"
            stroke={`url(#${id}g)`}
            strokeWidth="14"
            strokeLinecap="round"
            filter={`url(#${id}glow)`}
          />
        )}

        {ticks(max).map((t) => {
          const deg = START_DEG + SWEEP_DEG * gaugeFraction(t, max);
          const [x, y] = polar(CX, CY, R - 30, deg);
          const [x1, y1] = polar(CX, CY, R - 14, deg);
          const [x2, y2] = polar(CX, CY, R - 20, deg);
          return (
            <g key={t}>
              <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#475569" strokeWidth="2" />
              <text x={x} y={y} fill="#64748b" fontSize="10" textAnchor="middle" dominantBaseline="middle" className="font-mono">
                {t}
              </text>
            </g>
          );
        })}

        {state !== 'idle' && (
          <g style={{ transform: `rotate(${needleDeg}deg)`, transformOrigin: `${CX}px ${CY}px`, transition: 'transform 180ms ease-out' }}>
            <path d={`M ${CX} ${CY - 4} L ${CX + R - 26} ${CY} L ${CX} ${CY + 4} Z`} fill="#e2e8f0" />
          </g>
        )}
      </svg>

      <div className="absolute inset-x-0 top-[38%] flex -translate-y-1/2 flex-col items-center">
        {state === 'idle' ? (
          <button
            type="button"
            onClick={onGo}
            disabled={disabled}
            className="go-glow grid size-32 place-items-center rounded-full border-2 border-accent bg-ink-900/80 text-4xl font-black tracking-widest text-white transition hover:scale-105 hover:bg-ink-800 focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-40 disabled:[animation:none]"
            aria-label="Start speed test"
          >
            GO
          </button>
        ) : (
          <>
            <output className="font-mono text-6xl font-bold tabular-nums text-white" aria-live="off">
              {value >= 100 ? Math.round(value) : value.toFixed(1)}
            </output>
            <span className="mt-1 text-xs uppercase tracking-[0.3em] text-slate-400">tokens / sec</span>
            {caption && <span className="mt-1 text-xs text-slate-500">{caption}</span>}
          </>
        )}
      </div>

      <div className="absolute inset-x-0 bottom-0 flex justify-center">
        {running ? (
          <button type="button" onClick={onCancel} className="rounded-full border border-ink-700 px-4 py-1.5 text-sm text-slate-300 hover:border-red-400 hover:text-red-300">
            Stop
          </button>
        ) : state !== 'idle' ? (
          <button type="button" onClick={onGo} disabled={disabled} className="rounded-full bg-accent px-5 py-1.5 text-sm font-semibold text-ink-950 hover:brightness-110 disabled:opacity-40">
            Test again
          </button>
        ) : null}
      </div>
    </div>
  );
}
