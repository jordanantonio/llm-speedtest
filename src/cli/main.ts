import { PROVIDERS } from '../providers/registry.ts';
import { SUITES } from '../suites/index.ts';
import { palette, useColor } from './ansi.ts';
import { parseCli, UsageError } from './args.ts';
import { badgeCommand } from './commands/badge.ts';
import { raceCommand } from './commands/race.ts';
import { runCommand } from './commands/run.ts';
import type { IO } from './context.ts';
import { table } from './format.ts';

export const VERSION = '0.1.0';

export const HELP = `llm-speedtest — speedtest for LLM inference

Usage
  llm-speedtest run   --provider <id> --model <name> [--runs 3] [--suite short]
  llm-speedtest run   --demo                     simulated run, no API key needed
  llm-speedtest race  --targets openai:gpt-4o,anthropic:claude-sonnet-4-0,ollama:llama3.2
  llm-speedtest badge <results.json> [--out speedtest-badge.svg]
  llm-speedtest suites | providers

Options
  -p, --provider <id>     demo, openai, anthropic, gemini, openrouter, groq, together,
                          fireworks, mistral, deepseek, xai, vllm, lmstudio, ollama, custom
  -m, --model <name>      model name (demo: fast, medium, slow, jittery)
  -t, --targets <list>    2–4 comma-separated provider:model pairs (race)
  -s, --suite <id>        short, medium, long, json            (default: short)
      --prompt <text>     benchmark a custom prompt instead of a suite
  -n, --runs <n>          repeat and average                   (default: 1)
      --warmup <n>        unmeasured runs first                (default: 0)
  -c, --concurrency <n>   requests in flight at once           (default: 1)
      --max-tokens <n>    cap output tokens
      --timeout <sec>     abort a request after this long      (default: 120)
      --base-url <url>    override endpoint (custom, vllm, lmstudio, ollama)
      --api-key <key>     instead of the provider's env var
      --price-in <usd>    USD per 1M input tokens, overrides built-in pricing
      --price-out <usd>   USD per 1M output tokens
      --seed <n>          seed for the demo simulator
      --json              print a JSON report to stdout
      --markdown          print a Markdown table to stdout
  -o, --out <file>        also save the JSON report (badge: SVG path, "-" for stdout)
      --no-color          disable colors (NO_COLOR is honored too)
  -h, --help / -v, --version

API keys are read from OPENAI_API_KEY, ANTHROPIC_API_KEY, GEMINI_API_KEY, OPENROUTER_API_KEY,
GROQ_API_KEY, TOGETHER_API_KEY, FIREWORKS_API_KEY, MISTRAL_API_KEY, DEEPSEEK_API_KEY,
XAI_API_KEY, CUSTOM_API_KEY. Ollama honors OLLAMA_HOST.
`;

export async function main(argv: string[], io: IO): Promise<number> {
  const c = palette(useColor(io.stderr));
  try {
    const o = parseCli(argv);
    switch (o.command) {
      case 'run':
        return await runCommand(o, io);
      case 'race':
        return await raceCommand(o, io);
      case 'badge':
        return await badgeCommand(o, io);
      case 'suites':
        io.stdout.write(table(['Suite', 'Max tokens', 'Description'], SUITES.map((s) => [s.id, String(s.maxTokens), s.description]), palette(useColor(io.stdout, o.color))) + '\n');
        return 0;
      case 'providers':
        io.stdout.write(table(['Provider', 'Default model', 'API key env'], PROVIDERS.map((p) => [p.id, p.defaultModel, p.envKey ?? '—']), palette(useColor(io.stdout, o.color))) + '\n');
        return 0;
      case 'version':
        io.stdout.write(VERSION + '\n');
        return 0;
      case 'help':
        io.stdout.write(HELP);
        return 0;
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    io.stderr.write(`${c.red('error')} ${msg}\n`);
    if (err instanceof UsageError || (err as Error)?.name === 'TypeError' && /option/i.test(msg)) {
      io.stderr.write(c.dim('Run llm-speedtest --help for usage.\n'));
      return 2;
    }
    return 1;
  }
}
