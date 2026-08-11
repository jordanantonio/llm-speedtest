import { readFileSync, writeFileSync } from 'node:fs';
import { renderBadge } from '../../badge/badge.ts';
import { readResults } from '../../export/report.ts';
import type { CliOptions } from '../args.ts';
import type { IO } from '../context.ts';

export async function badgeCommand(o: CliOptions, io: IO): Promise<number> {
  const json = JSON.parse(readFileSync(o.input!, 'utf8'));
  const svg = renderBadge(readResults(json));
  const out = o.out ?? 'speedtest-badge.svg';
  if (out === '-') {
    io.stdout.write(svg + '\n');
  } else {
    writeFileSync(out, svg + '\n');
    io.stderr.write(`Wrote ${out}\n`);
  }
  return 0;
}
