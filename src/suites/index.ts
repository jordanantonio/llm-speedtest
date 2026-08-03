import { buildLongContext } from './longContext.ts';

export interface PromptSuite {
  id: string;
  label: string;
  description: string;
  system?: string;
  prompt: string;
  maxTokens: number;
}

export const SUITES: PromptSuite[] = [
  {
    id: 'short',
    label: 'Short burst',
    description: 'Small code snippet. Mostly measures TTFT and peak decode speed.',
    prompt: 'Write a TypeScript function `debounce(fn, ms)` with generics and a one-line JSDoc. Code only.',
    maxTokens: 256,
  },
  {
    id: 'medium',
    label: 'Medium reasoning',
    description: 'Multi-step explanation of a few hundred tokens. Measures sustained decode.',
    prompt:
      'A train leaves at 09:40 travelling 84 km/h; a second leaves the same station at 10:05 travelling 112 km/h on ' +
      'the same track. When and where does the second catch the first? Reason step by step, then give the answer.',
    maxTokens: 768,
  },
  {
    id: 'long',
    label: 'Long context (~4K)',
    description: '~4K-token prompt. Stresses prefill, so TTFT dominates.',
    prompt: buildLongContext(),
    maxTokens: 384,
  },
  {
    id: 'json',
    label: 'Structured JSON',
    description: 'Strict JSON output. Shows the cost of constrained/structured generation.',
    system: 'You output only valid minified JSON. No prose, no code fences.',
    prompt:
      'Return {"cities":[...]} with 8 objects for the largest cities in Europe, each with keys ' +
      'name, country, population (integer), lat, lon, and a 12-word "fact" string.',
    maxTokens: 640,
  },
];

export const DEFAULT_SUITE = 'short';

export function getSuite(id: string): PromptSuite {
  const s = SUITES.find((x) => x.id === id);
  if (!s) throw new Error(`Unknown suite "${id}". Known: ${SUITES.map((x) => x.id).join(', ')}`);
  return s;
}

/** A one-off suite for a user-supplied prompt. */
export function customSuite(prompt: string, maxTokens = 512): PromptSuite {
  return { id: 'custom', label: 'Custom prompt', description: 'User-supplied prompt.', prompt, maxTokens };
}
