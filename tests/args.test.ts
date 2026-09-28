import { describe, expect, it } from 'vitest';
import { parseCli } from '../src/cli/args.ts';

describe('parseCli', () => {
  it('parses run with provider, model and runs', () => {
    const o = parseCli(['run', '--provider', 'openai', '--model', 'gpt-4o', '--runs', '3']);
    expect(o).toMatchObject({ command: 'run', provider: 'openai', model: 'gpt-4o', runs: 3, suite: 'short', json: false });
  });

  it('supports short flags and --demo', () => {
    expect(parseCli(['run', '--demo', '-m', 'jittery', '-n', '2'])).toMatchObject({ provider: 'demo', model: 'jittery', runs: 2 });
    expect(parseCli(['--demo']).command).toBe('run');
  });

  it('treats --prompt as a custom suite', () => {
    expect(parseCli(['run', '--demo', '--prompt', 'hi there', '--max-tokens', '50'])).toMatchObject({ suite: 'custom', prompt: 'hi there', maxTokens: 50 });
  });

  it('parses race targets and enforces 2–4 of them', () => {
    const o = parseCli(['race', '--targets', 'openai:gpt-4o, anthropic:claude-sonnet-4-0,ollama:llama3.2:3b']);
    expect(o.targets).toEqual(['openai:gpt-4o', 'anthropic:claude-sonnet-4-0', 'ollama:llama3.2:3b']);
    expect(() => parseCli(['race', '-t', 'openai:gpt-4o'])).toThrow(/2–4/);
    expect(() => parseCli(['race', '-t', 'a:1,b:2,c:3,d:4,e:5'])).toThrow(/2–4/);
    expect(parseCli(['race', '--demo']).targets).toHaveLength(3);
  });

  it('parses badge input and output', () => {
    expect(parseCli(['badge', 'results.json', '--out', 'b.svg'])).toMatchObject({ command: 'badge', input: 'results.json', out: 'b.svg' });
    expect(() => parseCli(['badge'])).toThrow(/results file/);
  });

  it('validates numbers, formats and commands', () => {
    expect(parseCli(['run']).timeoutMs).toBe(120_000);
    expect(parseCli(['run', '--warmup', '2']).warmup).toBe(2);
    expect(parseCli(['run', '-c', '4', '-n', '8'])).toMatchObject({ concurrency: 4, runs: 8 });
    expect(() => parseCli(['run', '-c', '0'])).toThrow(/--concurrency/);
    expect(parseCli(['run', '--timeout', '5']).timeoutMs).toBe(5000);
    expect(() => parseCli(['run', '--timeout', '0'])).toThrow(/--timeout/);
    expect(() => parseCli(['run', '--runs', '0'])).toThrow(/--runs/);
    expect(() => parseCli(['run', '--runs', '1.5'])).toThrow(/--runs/);
    expect(() => parseCli(['run', '--price-in', '-1'])).toThrow(/--price-in/);
    expect(() => parseCli(['run', '--json', '--markdown'])).toThrow(/either/);
    expect(() => parseCli(['fly'])).toThrow(/Unknown command/);
    expect(() => parseCli(['run', '--bogus'])).toThrow();
  });

  it('defaults to help and handles --version / --no-color', () => {
    expect(parseCli([]).command).toBe('help');
    expect(parseCli(['-v']).command).toBe('version');
    expect(parseCli(['run', '--no-color']).color).toBe(false);
  });
});
