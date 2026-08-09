export interface Palette {
  bold(s: string): string;
  dim(s: string): string;
  cyan(s: string): string;
  green(s: string): string;
  yellow(s: string): string;
  red(s: string): string;
  magenta(s: string): string;
}

const wrap = (open: number, close: number) => (s: string) => `\x1b[${open}m${s}\x1b[${close}m`;

export function palette(enabled: boolean): Palette {
  if (!enabled) {
    const id = (s: string) => s;
    return { bold: id, dim: id, cyan: id, green: id, yellow: id, red: id, magenta: id };
  }
  return {
    bold: wrap(1, 22),
    dim: wrap(2, 22),
    cyan: wrap(36, 39),
    green: wrap(32, 39),
    yellow: wrap(33, 39),
    red: wrap(31, 39),
    magenta: wrap(35, 39),
  };
}

/** Colors on only for a TTY without NO_COLOR, unless --no-color. */
export function useColor(stream: { isTTY?: boolean }, flag = true): boolean {
  return flag && !!stream.isTTY && !process.env.NO_COLOR;
}

// eslint-disable-next-line no-control-regex
const ANSI_RE = /\x1b\[[0-9;]*[A-Za-z]/g;

export const stripAnsi = (s: string) => s.replace(ANSI_RE, '');

export const visibleLength = (s: string) => stripAnsi(s).length;

export function pad(s: string, width: number, align: 'left' | 'right' = 'left'): string {
  const gap = Math.max(0, width - visibleLength(s));
  return align === 'left' ? s + ' '.repeat(gap) : ' '.repeat(gap) + s;
}
