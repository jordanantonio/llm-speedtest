# Changelog

## 1.1.0

- `--warmup` runs before measuring, to take connection setup and cold starts out of the numbers.
- `--concurrency` sends runs in parallel waves, to see how an endpoint holds up under load.
- `--timeout` (default 120 s) stops a hung stream with a clear error.
- `--suite all` benchmarks every prompt suite in one go.
- Mistral, DeepSeek and xAI presets.
- The demo simulator models prefill, so long prompts get slower first tokens.
- Web: warmup, concurrency and timeout settings; permalinks that open a shared result; clearer CORS, auth and rate-limit errors; results announced to screen readers.
- Badges: race bars no longer overlap their labels; smoother sparklines.

## 1.0.0

- Streaming profiler: TTFT, TPOT, decode and end-to-end tokens/sec, ITL p50/p95/p99, jitter, total latency and cost.
- Adapters: OpenAI-compatible (OpenAI, OpenRouter, Groq, Together, Fireworks, vLLM, LM Studio, custom), Anthropic, Gemini, Ollama and a seeded demo simulator.
- Prompt suites: short, medium, ~4K-token long context, structured JSON, plus custom prompts.
- CLI: `run`, `race`, `badge`, live progress, ANSI tables, `--json` and `--markdown`.
- Web app: speedometer gauge, live token chart, race mode with a podium, history and leaderboard, SVG share cards, JSON/CSV export.
