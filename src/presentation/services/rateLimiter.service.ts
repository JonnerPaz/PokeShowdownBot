import { MEMORY_PRUNE_INTERVAL } from "./slidingWindowStore.js";

export type RateLimitAction =
  "spawn" | "catch" | "command" | "heavy_command" | "callback" | "rl_notice";

interface RateLimitRule {
  windowMs: number;
  max: number;
}

/** Sliding-window rate-limit rules per user action (window in ms + max hits). */
export const RATE_LIMITS: Readonly<Record<RateLimitAction, RateLimitRule>> = {
  spawn: { windowMs: 10_000, max: 1 },
  catch: { windowMs: 5_000, max: 1 },
  command: { windowMs: 30_000, max: 10 },
  heavy_command: { windowMs: 30_000, max: 4 },
  callback: { windowMs: 15_000, max: 20 },
  rl_notice: { windowMs: 15_000, max: 1 },
};

export interface RateLimitConsumeResult {
  allowed: boolean;
  retryAfterSec: number;
}

export class RateLimiterService {
  private readonly hits = new Map<number, Map<RateLimitAction, number[]>>();
  private operationsSincePrune = 0;

  /** Number of users currently tracked. Exposed for diagnostics/tests. */
  public get trackedUserCount(): number {
    return this.hits.size;
  }

  public isAllowed(userId: number, action: RateLimitAction): boolean {
    const now = Date.now();
    const rule = RATE_LIMITS[action];
    const timestamps = this.getTimestamps(userId, action);
    return timestamps.filter((ts) => now - ts < rule.windowMs).length < rule.max;
  }

  public hit(userId: number, action: RateLimitAction): void {
    const now = Date.now();
    const rule = RATE_LIMITS[action];
    const timestamps = this.getTimestamps(userId, action).filter((ts) => now - ts < rule.windowMs);
    timestamps.push(now);
    this.setTimestamps(userId, action, timestamps);

    this.operationsSincePrune += 1;
    if (this.operationsSincePrune >= MEMORY_PRUNE_INTERVAL) {
      this.operationsSincePrune = 0;
      this.prune(now);
    }
  }

  public consume(userId: number, action: RateLimitAction): RateLimitConsumeResult {
    const now = Date.now();
    const rule = RATE_LIMITS[action];
    const fresh = this.getTimestamps(userId, action).filter((ts) => now - ts < rule.windowMs);

    if (fresh.length >= rule.max) {
      const oldest = fresh[0] ?? now;
      const retryAfterSec = Math.max(1, Math.ceil((rule.windowMs - (now - oldest)) / 1000));
      this.setTimestamps(userId, action, fresh);
      return { allowed: false, retryAfterSec };
    }

    fresh.push(now);
    this.setTimestamps(userId, action, fresh);

    this.operationsSincePrune += 1;
    if (this.operationsSincePrune >= MEMORY_PRUNE_INTERVAL) {
      this.operationsSincePrune = 0;
      this.prune(now);
    }

    return { allowed: true, retryAfterSec: 0 };
  }

  /**
   * Drops expired timestamps per action using each rule's own `windowMs`
   * (rather than the global maximum window) so short-lived buckets like
   * `catch` or `callback` are reclaimed as soon as they expire.
   */
  private prune(now: number): void {
    for (const [userId, actions] of this.hits) {
      for (const [action, timestamps] of actions) {
        const windowMs = RATE_LIMITS[action].windowMs;
        const fresh = timestamps.filter((ts) => now - ts < windowMs);
        if (fresh.length === 0) {
          actions.delete(action);
        } else {
          actions.set(action, fresh);
        }
      }

      if (actions.size === 0) {
        this.hits.delete(userId);
      }
    }
  }

  private getTimestamps(userId: number, action: RateLimitAction): number[] {
    return this.hits.get(userId)?.get(action) ?? [];
  }

  private setTimestamps(userId: number, action: RateLimitAction, timestamps: number[]): void {
    if (!this.hits.has(userId)) {
      this.hits.set(userId, new Map());
    }
    this.hits.get(userId)!.set(action, timestamps);
  }
}
