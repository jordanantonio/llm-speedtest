import { useMemo, useState } from 'react';
import { renderBadge } from '../../badge/badge.ts';
import type { BenchmarkResult } from '../../engine/types.ts';
import { downloadText, stamp } from '../lib/download.ts';

interface Props {
  results: BenchmarkResult[];
}

/** Preview + download of the SVG result card (same renderer as `llm-speedtest badge`). */
export function ShareCard({ results }: Props) {
  const svg = useMemo(() => (results.length ? renderBadge(results) : ''), [results]);
  const [copied, setCopied] = useState(false);
  if (!svg) return null;

  const copy = async () => {
    await navigator.clipboard.writeText(svg);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <section className="space-y-3 rounded-2xl border border-ink-700 bg-ink-900 p-4">
      <h2 className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
        Share card {results.length > 1 && `· ${results.length} results`}
      </h2>
      {/* renderBadge escapes every user-controlled string, so inlining is safe. */}
      <div className="overflow-x-auto [&_svg]:mx-auto [&_svg]:h-auto [&_svg]:max-w-full" dangerouslySetInnerHTML={{ __html: svg }} />
      <div className="flex flex-wrap justify-center gap-2 text-sm">
        <button type="button" onClick={() => downloadText(`speedtest-badge-${stamp()}.svg`, svg, 'image/svg+xml')} className="rounded-full bg-accent px-4 py-1.5 font-semibold text-ink-950 hover:brightness-110">
          Download SVG
        </button>
        <button type="button" onClick={copy} className="rounded-full border border-ink-700 px-4 py-1.5 text-slate-300 hover:border-accent">
          {copied ? 'Copied!' : 'Copy SVG'}
        </button>
      </div>
    </section>
  );
}
