/** Number of store operations between opportunistic expired-entry pruning passes. */
export const MEMORY_PRUNE_INTERVAL = 100;

/**
 * Bounded in-memory sliding-window timestamp store.
 *
 * Tracks per-key event timestamps within a fixed `windowMs` horizon, pruning
 * expired entries periodically so long-running processes never accumulate stale
 * user/actor buckets. When `maxKeys` is reached, the oldest inserted key (Map
 * iteration order) is evicted in O(1) time.
 */
export class SlidingWindowStore<K> {
  private readonly buckets = new Map<K, number[]>();
  private readonly windowMs: number;
  private readonly pruneInterval: number;
  private readonly maxKeys: number;
  private opsSincePrune = 0;

  constructor(options: { windowMs: number; pruneInterval?: number; maxKeys?: number }) {
    this.windowMs = options.windowMs;
    this.pruneInterval = options.pruneInterval ?? 200;
    this.maxKeys = options.maxKeys ?? 5_000;
  }

  /** Number of active keys currently held in memory. Exposed for diagnostics/tests. */
  public get size(): number {
    return this.buckets.size;
  }

  /** Returns the number of events recorded for `key` within the current window. */
  public count(key: K, now: number = Date.now()): number {
    const timestamps = this.buckets.get(key);
    if (!timestamps) return 0;
    return timestamps.filter((ts) => now - ts < this.windowMs).length;
  }

  /**
   * Appends a hit at `now` for `key` and returns the updated in-window count.
   */
  public record(key: K, now: number = Date.now()): number {
    const fresh = (this.buckets.get(key) ?? []).filter((ts) => now - ts < this.windowMs);
    fresh.push(now);

    // Refresh insertion order so LRU-style eviction drops the stalest key first.
    if (this.buckets.has(key)) {
      this.buckets.delete(key);
    } else if (this.buckets.size >= this.maxKeys) {
      const oldestKey = this.buckets.keys().next().value;
      if (oldestKey !== undefined) {
        this.buckets.delete(oldestKey);
      }
    }
    this.buckets.set(key, fresh);

    this.opsSincePrune += 1;
    if (this.opsSincePrune >= this.pruneInterval) {
      this.opsSincePrune = 0;
      this.prune(now);
    }

    return fresh.length;
  }

  /** Drops all timestamps older than `windowMs` and deletes empty buckets. */
  public prune(now: number = Date.now()): void {
    for (const [key, timestamps] of this.buckets) {
      const fresh = timestamps.filter((ts) => now - ts < this.windowMs);
      if (fresh.length === 0) {
        this.buckets.delete(key);
      } else {
        this.buckets.set(key, fresh);
      }
    }
  }
}
