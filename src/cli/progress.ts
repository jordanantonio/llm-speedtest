import type { LiveUpdate } from '../engine/runner.ts';
import { pad, type Palette } from './ansi.ts';

const FRAMES = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'];

export function bar(fraction: number, width = 16): string {
  const f = Math.min(1, Math.max(0, fraction));
  const full = Math.round(f * width);
  return '█'.repeat(full) + '░'.repeat(width - full);
}

export function progressLine(label: string, u: LiveUpdate | undefined, maxTokens: number, frame: number, c: Palette, labelWidth = label.length): string {
  const name = pad(c.cyan(label), labelWidth);
  if (!u) return `${c.dim(FRAMES[frame % FRAMES.length])} ${name}  ${c.dim('waiting for first token…')}`;
  const icon = u.done && u.run === u.runs && u.run > 0 ? c.green('✓') : c.magenta(FRAMES[frame % FRAMES.length]);
  const runs = u.run === 0 ? c.yellow('warmup  ') : u.runs > 1 ? c.dim(`run ${u.run}/${u.runs}  `) : '';
  const tps = `${u.liveTps.toFixed(1).padStart(6)} tok/s`;
  const ttft = u.ttftMs !== undefined ? c.dim(`  TTFT ${Math.round(u.ttftMs)}ms`) : '';
  return `${icon} ${name}  ${runs}${c.cyan(bar(u.done ? 1 : u.outputTokens / maxTokens))} ${String(u.outputTokens).padStart(4)} tok  ${c.bold(tps)}${ttft}`;
}

/** Redraws one status line per target on stderr. Silent when stderr is not a TTY. */
export class LiveProgress {
  private state = new Map<string, LiveUpdate | undefined>();
  private drawn = 0;
  private frame = 0;
  private timer?: ReturnType<typeof setInterval>;
  private readonly out: NodeJS.WriteStream;
  private readonly c: Palette;
  private readonly maxTokens: number;

  constructor(labels: string[], maxTokens: number, c: Palette, out: NodeJS.WriteStream = process.stderr) {
    this.out = out;
    this.c = c;
    this.maxTokens = maxTokens;
    for (const l of labels) this.state.set(l, undefined);
    if (out.isTTY) this.timer = setInterval(() => this.render(), 80);
  }

  update(label: string, u: LiveUpdate): void {
    this.state.set(label, u);
  }

  private render(): void {
    this.frame++;
    const width = Math.max(...[...this.state.keys()].map((k) => k.length));
    const lines = [...this.state].map(([label, u]) => progressLine(label, u, this.maxTokens, this.frame, this.c, width));
    const up = this.drawn ? `\x1b[${this.drawn}A` : '';
    this.out.write(up + lines.map((l) => `\x1b[2K${l}\n`).join(''));
    this.drawn = lines.length;
  }

  stop(): void {
    if (!this.timer) return;
    clearInterval(this.timer);
    this.render();
    this.out.write('\n');
  }
}
