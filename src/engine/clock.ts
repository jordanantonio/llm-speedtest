/** Time source + sleeper. Injected so benchmarks and tests share one code path. */
export interface Clock {
  now(): number;
  sleep(ms: number, signal?: AbortSignal): Promise<void>;
}

export const realClock: Clock = {
  now: () => performance.now(),
  sleep: (ms, signal) =>
    new Promise((resolve, reject) => {
      if (signal?.aborted) return reject(signal.reason);
      const id = setTimeout(resolve, ms);
      signal?.addEventListener(
        'abort',
        () => {
          clearTimeout(id);
          reject(signal.reason);
        },
        { once: true },
      );
    }),
};

/**
 * Deterministic clock: virtual time jumps straight to the next pending timer.
 * Timers fire one at a time in time order, so concurrent sleepers (race mode) interleave correctly.
 */
export class VirtualClock implements Clock {
  private t = 0;
  private timers: { at: number; seq: number; resolve: () => void }[] = [];
  private seq = 0;
  private scheduled = false;

  now(): number {
    return this.t;
  }

  sleep(ms: number, signal?: AbortSignal): Promise<void> {
    if (signal?.aborted) return Promise.reject(signal.reason);
    return new Promise((resolve) => {
      this.timers.push({ at: this.t + Math.max(0, ms), seq: this.seq++, resolve });
      this.schedule();
    });
  }

  // Wait a macrotask so every runnable task has registered its next timer before time advances.
  private schedule(): void {
    if (this.scheduled) return;
    this.scheduled = true;
    const defer = globalThis.setImmediate ?? ((fn: () => void) => setTimeout(fn, 0));
    defer(() => {
      this.scheduled = false;
      this.timers.sort((a, b) => a.at - b.at || a.seq - b.seq);
      const next = this.timers.shift();
      if (!next) return;
      this.t = next.at;
      next.resolve();
      if (this.timers.length) this.schedule();
    });
  }
}
