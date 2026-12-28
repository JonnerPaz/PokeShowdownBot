import {
  CALLBACK_RATE_LIMIT_MAX,
  CALLBACK_RATE_LIMIT_WINDOW_MS,
  CATCH_RATE_LIMIT_MAX,
  CATCH_RATE_LIMIT_WINDOW_MS,
  COMMAND_RATE_LIMIT_MAX,
  COMMAND_RATE_LIMIT_WINDOW_MS,
  HEAVY_COMMAND_RATE_LIMIT_MAX,
  HEAVY_COMMAND_RATE_LIMIT_WINDOW_MS,
  MEMORY_PRUNE_INTERVAL,
  RATE_LIMIT_NOTICE_MAX,
  RATE_LIMIT_NOTICE_WINDOW_MS,
  SPAWN_RATE_LIMIT_MAX,
  SPAWN_RATE_LIMIT_WINDOW_MS,
} from "../../domain/data/constants.js";

export type RateLimitAction =
  "spawn" | "catch" | "command" | "heavy_command" | "callback" | "rl_notice";

interface RateLimitRule {
  windowMs: number;
  max: number;
}

const RULES: Record<RateLimitAction, RateLimitRule> = {
  spawn: { windowMs: SPAWN_RATE_LIMIT_WINDOW_MS, max: SPAWN_RATE_LIMIT_MAX },
  catch: { windowMs: CATCH_RATE_LIMIT_WINDOW_MS, max: CATCH_RATE_LIMIT_MAX },
  command: { windowMs: COMMAND_RATE_LIMIT_WINDOW_MS, max: COMMAND_RATE_LIMIT_MAX },
  heavy_command: {
    windowMs: HEAVY_COMMAND_RATE_LIMIT_WINDOW_MS,
    max: HEAVY_COMMAND_RATE_LIMIT_MAX,
  },
  callback: { windowMs: CALLBACK_RATE_LIMIT_WINDOW_MS, max: CALLBACK_RATE_LIMIT_MAX },
  rl_notice: { windowMs: RATE_LIMIT_NOTICE_WINDOW_MS, max: RATE_LIMIT_NOTICE_MAX },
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
    const rule = RULES[action];
    const timestamps = this.getTimestamps(userId, action);
    return timestamps.filter((ts) => now - ts < rule.windowMs).length < rule.max;
  }

  public hit(userId: number, action: RateLimitAction): void {
    const now = Date.now();
    const rule = RULES[action];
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
    const rule = RULES[action];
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
        const windowMs = RULES[action].windowMs;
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
