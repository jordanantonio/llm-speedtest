# LLM Speedtest

**Speedtest.net for LLM inference.** Hit GO and watch tokens stream in on a live speedometer, then get the numbers that matter: time to first token, decode speed, inter-token latency percentiles, jitter, total latency and cost. Works with OpenAI, Anthropic, Gemini, OpenRouter, Groq, Together, Fireworks, Mistral, DeepSeek, xAI, vLLM, LM Studio, Ollama and any OpenAI-compatible endpoint.

<p align="center">
  <img src="docs/example-badge.svg" alt="Example result card: demo:fast, decode tokens per second, TTFT, jitter and a throughput sparkline" width="560">
</p>

It ships as two things that share one benchmark engine:

- **A web app**: radial gauge, live token-arrival chart, 2–4 model race mode, history and leaderboard, shareable SVG result cards. Bring your own key; it stays in your browser.
- **A CLI**: `llm-speedtest run`, `race` and `badge`, with live progress bars, ANSI tables, `--json` and `--markdown` output.

No API key? Use the **demo provider**: a seeded streaming simulator with `fast`, `medium`, `slow` and `jittery` profiles, so you can try everything right away.

## Quick start

```bash
git clone https://github.com/jordanantonio/llm-speedtest
cd llm-speedtest
npm install

npm run dev                      # web app at http://localhost:5173
npm run cli -- run --demo        # CLI, simulated (Node 23.6+ runs the TypeScript directly)

npm run build                    # web app -> dist/web, CLI -> dist/cli
node dist/cli/cli/index.js run --demo --runs 3
```

## CLI

```bash
# One target, averaged over 3 runs
export OPENAI_API_KEY=sk-...
llm-speedtest run --provider openai --model gpt-4o --runs 3

# Instant simulated run, no key needed
llm-speedtest run --demo --model jittery

# Race 2–4 targets at the same time
llm-speedtest race --targets openai:gpt-4o,anthropic:claude-sonnet-4-0,ollama:llama3.2
llm-speedtest race --demo

# Save a report, then turn it into a README badge
llm-speedtest run --demo --out results.json
llm-speedtest badge results.json --out speedtest-badge.svg

# A race report becomes a leaderboard card
llm-speedtest race --demo --json > race.json && llm-speedtest badge race.json --out race.svg

# Machine-readable output
llm-speedtest run --demo --json
llm-speedtest race --demo --markdown >> BENCHMARKS.md
```

| Option | Description |
| --- | --- |
| `-p, --provider` | `demo`, `openai`, `anthropic`, `gemini`, `openrouter`, `groq`, `together`, `fireworks`, `mistral`, `deepseek`, `xai`, `vllm`, `lmstudio`, `ollama`, `custom` |
| `-m, --model` | Model name. For `demo`: `fast`, `medium`, `slow`, `jittery` |
| `-t, --targets` | 2–4 comma-separated `provider:model` pairs (race). Only the first colon splits, so `ollama:llama3.2:3b` works |
| `-s, --suite` | `short`, `medium`, `long`, `json`, or `all` to run every suite (default `short`) |
| `--prompt` | Benchmark your own prompt instead of a suite |
| `-n, --runs` | Repeat and average (shows ± spread) |
| `-c, --concurrency` | Send runs in parallel waves of this size, to see how a server holds up under load |
| `--warmup` | Unmeasured runs first, to warm connections and cold-started servers |
| `--max-tokens` | Cap output tokens |
| `--timeout` | Abort a request after this many seconds (default 120) |
| `--base-url` | Override the endpoint (`custom`, `vllm`, `lmstudio`, `ollama`) |
| `--price-in`, `--price-out` | USD per 1M tokens, overriding the built-in price table |
| `--json`, `--markdown` | Print a report to stdout instead of the summary |
| `-o, --out` | Also save the JSON report (for `badge`: the SVG path, `-` for stdout) |
| `--seed` | Seed for the demo simulator |
| `--no-color` | Plain output (`NO_COLOR` is honored too) |

API keys come from `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `GEMINI_API_KEY`, `OPENROUTER_API_KEY`, `GROQ_API_KEY`, `TOGETHER_API_KEY`, `FIREWORKS_API_KEY`, `MISTRAL_API_KEY`, `DEEPSEEK_API_KEY`, `XAI_API_KEY` and `CUSTOM_API_KEY`. Ollama honors `OLLAMA_HOST`. Run `llm-speedtest providers` and `llm-speedtest suites` to list what's available.

<p align="center"><img src="docs/example-race.svg" alt="Example race leaderboard card" width="560"></p>

Exit codes: `0` success, `1` the run failed (or every racer failed), `2` usage error.

## Web app

- **Speedtest**: the gauge tracks rolling tokens/sec as chunks arrive. The metrics strip and the token-arrival chart (tok/s line, inter-token gaps as bars, TTFT marker) update live.
- **Race**: pick 2–4 targets. Each gets a lane with a live progress bar, then a podium and a comparison table.
- **History**: every run is saved to `localStorage` (newest 200). Filter, sort by any metric, switch to a best-per-model leaderboard, export JSON or CSV, and build a share card from up to 4 selected runs.
- **Settings**: provider, model, prompt suite, runs and max tokens, plus API keys and base URLs. Keys stay in your browser and are only sent to the provider you call. Anthropic needs its direct-browser-access header, which the adapter sets.

Calling local servers from the browser needs CORS turned on. For Ollama that means `OLLAMA_ORIGINS=*`; in LM Studio, enable CORS in the server settings.

## Metrics glossary

| Metric | Meaning |
| --- | --- |
| **TTFT** | Time to first token: request sent → first non-empty text delta. Covers network, queueing and prefill. |
| **Decode tok/s** | Output tokens after the first ÷ time from first to last token. Raw generation speed. |
| **E2E tok/s** | All output tokens ÷ total time. What a user actually waits for; races are ranked by it. |
| **TPOT** | Time per output token after the first (ms/token), the inverse of decode speed. |
| **ITL p50 / p95 / p99** | Inter-token latency percentiles: the gap between consecutive chunks, divided by the tokens in the later chunk. |
| **Jitter** | Standard deviation of inter-token latency. High jitter feels choppy even at a good average speed. |
| **Total latency** | Request sent → last token. |
| **Cost** | Estimated from provider-reported token usage and a built-in list-price table (local and demo runs are free). *Blended cost / 1M* is this run's cost spread over all its input and output tokens. |

Token counts come from the provider's usage report when there is one. Per-chunk counts fall back to a ~4 characters/token estimate, rescaled so the timeline matches the reported total.

## How it works

```
src/
  engine/     profiler (TTFT/TPOT/ITL/jitter), runner, race, aggregation, pricing, series
  providers/  SSE + NDJSON parsers, OpenAI-compatible, Anthropic, Gemini, Ollama, demo simulator
  suites/     standard prompts (short, medium, ~4K-token long context, JSON)
  badge/      SVG result card + leaderboard renderer
  export/     JSON report, CSV, Markdown
  cli/        argument parsing, progress bars, tables, commands
  ui/         React app (gauge, chart, race, history, settings)
```

Every provider is an async generator of `{ type: 'text' }` and `{ type: 'usage' }` events. The profiler timestamps each chunk with an injectable clock, so tests drive the whole pipeline (CLI included) on a virtual clock and finish instantly with deterministic numbers.

## Development

```bash
npm test            # Vitest: parsers, metrics math, providers, CLI, badge, UI smoke tests
npm run typecheck
npm run build
```

## License

[MIT](LICENSE)
