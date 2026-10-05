import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseCli } from '../src/cli/args.ts';
import { main } from '../src/cli/main.ts';
import { VirtualClock } from '../src/engine/clock.ts';

function io(env: Record<string, string> = {}) {
  const out: string[] = [];
  const err: string[] = [];
  return {
    io: { stdout: { write: (s: string) => out.push(s) }, stderr: { write: (s: string) => err.push(s) }, env, clock: new VirtualClock() },
    out: () => out.join(''),
    err: () => err.join(''),
  };
}

describe('cli main', () => {
  it('runs a demo benchmark and prints a summary', async () => {
    const t = io();
    expect(await main(['run', '--demo', '--seed', '1', '--runs', '2'], t.io)).toBe(0);
    expect(t.out()).toContain('demo:fast · suite short · 2 runs');
    expect(t.out()).toMatch(/Decode speed\s+\d+\.\d tok\/s/);
  });

  it('prints a JSON report that badge can turn into an SVG', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'llm-speedtest-'));
    const report = join(dir, 'results.json');
    const t = io();
    expect(await main(['run', '--demo', '-m', 'slow', '--seed', '2', '--max-tokens', '30', '--json', '--out', report], t.io)).toBe(0);
    const json = JSON.parse(t.out());
    expect(json.tool).toBe('llm-speedtest');
    expect(json.results[0]).toMatchObject({ provider: 'demo', model: 'slow' });
    expect(JSON.parse(readFileSync(report, 'utf8')).results).toHaveLength(1);

    const svgPath = join(dir, 'badge.svg');
    const b = io();
    expect(await main(['badge', report, '--out', svgPath], b.io)).toBe(0);
    expect(readFileSync(svgPath, 'utf8')).toContain('demo:slow');
  });

  it('races demo targets and prints a markdown leaderboard', async () => {
    const t = io();
    expect(await main(['race', '-t', 'demo:slow,demo:fast', '--max-tokens', '20', '--seed', '3', '--markdown'], t.io)).toBe(0);
    const lines = t.out().trim().split('\n');
    expect(lines[2]).toContain('demo:fast');
    expect(lines[3]).toContain('demo:slow');
  });

  it('runs every suite with --suite all', async () => {
    const t = io();
    expect(await main(['run', '--demo', '--suite', 'all', '--max-tokens', '10', '--seed', '4', '--no-color'], t.io)).toBe(0);
    expect(t.out()).toContain('all suites');
    for (const s of ['short', 'medium', 'long', 'json']) expect(t.out()).toMatch(new RegExp(`^${s}\\s`, 'm'));
    expect(() => parseCli(['race', '--demo', '--suite', 'all'])).toThrow(/run, not race/);
  });

  it('fails fast with a helpful message when an API key is missing', async () => {
    const t = io();
    expect(await main(['run', '-p', 'anthropic'], t.io)).toBe(2);
    expect(t.err()).toContain('ANTHROPIC_API_KEY');
  });

  it('reports usage errors with exit code 2 and lists suites/providers', async () => {
    const bad = io();
    expect(await main(['run', '--runs', 'x'], bad.io)).toBe(2);
    const s = io();
    expect(await main(['suites'], s.io)).toBe(0);
    expect(s.out()).toContain('long');
    const p = io();
    expect(await main(['providers'], p.io)).toBe(0);
    expect(p.out()).toContain('OPENROUTER_API_KEY');
    const h = io();
    expect(await main([], h.io)).toBe(0);
    expect(h.out()).toContain('Usage');
  });
});

describe('version', () => {
  it('matches package.json', async () => {
    const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
    const t = io();
    expect(await main(['--version'], t.io)).toBe(0);
    expect(t.out().trim()).toBe(pkg.version);
  });
});
