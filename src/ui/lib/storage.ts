/** The subset of Storage we use, so tests can pass a Map-backed fake. */
export type KV = Pick<Storage, 'getItem' | 'setItem'>;

const defaultKV = (): KV | undefined => (typeof localStorage === 'undefined' ? undefined : localStorage);

/** Read JSON from storage, falling back on missing or corrupt data instead of crashing the app. */
export function loadJSON<T>(key: string, fallback: T, kv: KV | undefined = defaultKV()): T {
  try {
    const raw = kv?.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

/** Write JSON; returns false when storage is full or unavailable (private mode). */
export function saveJSON(key: string, value: unknown, kv: KV | undefined = defaultKV()): boolean {
  try {
    kv?.setItem(key, JSON.stringify(value));
    return !!kv;
  } catch {
    return false;
  }
}

export function memoryKV(): KV {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) };
}
