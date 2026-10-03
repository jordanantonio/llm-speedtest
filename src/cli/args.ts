import { parseArgs } from 'node:util';

export type CommandName = 'run' | 'race' | 'badge' | 'suites' | 'providers' | 'help' | 'version';

export interface CliOptions {
  command: CommandName;
  provider: string;
  model?: string;
  targets: string[];
  suite: string;
  prompt?: string;
  runs: number;
  warmup: number;
  concurrency: number;
  maxTokens?: number;
  /** Per-request timeout, ms. */
  timeoutMs: number;
  baseUrl?: string;
  apiKey?: string;
  seed?: number;
  priceIn?: number;
  priceOut?: number;
  json: boolean;
  markdown: boolean;
  out?: string;
  input?: string;
  color: boolean;
}

const COMMANDS: CommandName[] = ['run', 'race', 'badge', 'suites', 'providers', 'help', 'version'];

export class UsageError extends Error {}

function int(name: string, v: string | undefined, min: number): number | undefined {
  if (v === undefined) return undefined;
  const n = Number(v);
  if (!Number.isInteger(n) || n < min) throw new UsageError(`--${name} must be an integer >= ${min}, got "${v}"`);
  return n;
}

function price(name: string, v: string | undefined): number | undefined {
  if (v === undefined) return undefined;
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0) throw new UsageError(`--${name} must be a non-negative number, got "${v}"`);
  return n;
}

export function parseCli(argv: string[]): CliOptions {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    strict: true,
    options: {
      provider: { type: 'string', short: 'p' },
      model: { type: 'string', short: 'm' },
      targets: { type: 'string', short: 't' },
      suite: { type: 'string', short: 's' },
      prompt: { type: 'string' },
      runs: { type: 'string', short: 'n' },
      warmup: { type: 'string' },
      concurrency: { type: 'string', short: 'c' },
      'max-tokens': { type: 'string' },
      timeout: { type: 'string' },
      'base-url': { type: 'string' },
      'api-key': { type: 'string' },
      seed: { type: 'string' },
      'price-in': { type: 'string' },
      'price-out': { type: 'string' },
      demo: { type: 'boolean' },
      json: { type: 'boolean' },
      markdown: { type: 'boolean' },
      out: { type: 'string', short: 'o' },
      'no-color': { type: 'boolean' },
      help: { type: 'boolean', short: 'h' },
      version: { type: 'boolean', short: 'v' },
    },
  });

  let command: CommandName = 'help';
  if (values.version) command = 'version';
  else if (values.help) command = 'help';
  else if (positionals[0]) {
    if (!COMMANDS.includes(positionals[0] as CommandName)) throw new UsageError(`Unknown command "${positionals[0]}"`);
    command = positionals[0] as CommandName;
  } else if (values.demo) command = 'run';

  if (values.json && values.markdown) throw new UsageError('Use either --json or --markdown, not both');

  const targets = (values.targets ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  if (command === 'race' && values.demo && targets.length === 0) targets.push('demo:fast', 'demo:medium', 'demo:jittery');
  if (command === 'race' && (targets.length < 2 || targets.length > 4)) {
    throw new UsageError('race needs 2–4 comma-separated --targets, e.g. openai:gpt-4o,anthropic:claude-sonnet-4-0');
  }
  if (command === 'race' && values.suite === 'all') throw new UsageError('--suite all works with run, not race');
  if (command === 'badge' && !positionals[1]) throw new UsageError('badge needs a results file: llm-speedtest badge results.json');

  return {
    command,
    provider: values.demo ? 'demo' : (values.provider ?? 'demo'),
    model: values.model,
    targets,
    suite: values.prompt ? 'custom' : (values.suite ?? 'short'),
    prompt: values.prompt,
    runs: int('runs', values.runs, 1) ?? 1,
    warmup: int('warmup', values.warmup, 0) ?? 0,
    concurrency: int('concurrency', values.concurrency, 1) ?? 1,
    maxTokens: int('max-tokens', values['max-tokens'], 1),
    timeoutMs: (int('timeout', values.timeout, 1) ?? 120) * 1000,
    baseUrl: values['base-url'],
    apiKey: values['api-key'],
    seed: int('seed', values.seed, 0),
    priceIn: price('price-in', values['price-in']),
    priceOut: price('price-out', values['price-out']),
    json: values.json ?? false,
    markdown: values.markdown ?? false,
    out: values.out,
    input: positionals[1],
    color: !values['no-color'],
  };
}
