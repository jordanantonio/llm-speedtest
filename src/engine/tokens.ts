/**
 * Rough token estimate for streamed text when the provider gives no per-chunk counts.
 * shortcut: ~4 chars/token heuristic, swap for a real tokenizer if exact per-chunk counts matter.
 */
export function estimateTokens(text: string): number {
  if (!text) return 0;
  return Math.max(1, Math.round(text.length / 4));
}
