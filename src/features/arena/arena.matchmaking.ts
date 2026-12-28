import type { BattleFormat } from "../../domain/battle/types.js";
import type { UserEntity } from "../../domain/entities/users.entity.js";

export interface QuickMatchEntry {
  telegramId: number;
  user: UserEntity;
  queuedAt: number;
}

/**
 * In-memory FIFO matchmaking queue grouped by `BattleFormat` (`3v3` / `6v6`).
 *
 * Keeps queued entries bounded by `ttlMs` and lets `ArenaService` pair waiting
 * trainers without mixing queue housekeeping into room/turn orchestration.
 */
export class QuickMatchQueue {
  private readonly queues = new Map<BattleFormat, QuickMatchEntry[]>();
  private readonly ttlMs: number;
  private readonly now: () => number;

  constructor(options: { ttlMs: number; now: () => number }) {
    this.ttlMs = options.ttlMs;
    this.now = options.now;
  }

  /** Removes `telegramId` from every format queue. */
  public remove(telegramId: number): void {
    for (const [format, queue] of this.queues) {
      const filtered = queue.filter((entry) => entry.telegramId !== telegramId);
      if (filtered.length === 0) this.queues.delete(format);
      else this.queues.set(format, filtered);
    }
  }

  /**
   * Attempts to pop an eligible waiting rival for `format`. Skips expired
   * entries, self-matches, and trainers who already joined another room.
   */
  public popEligibleRival(
    format: BattleFormat,
    selfTelegramId: number,
    hasActiveRoom: (telegramId: number) => boolean,
  ): QuickMatchEntry | null {
    const queue = this.queues.get(format);
    if (!queue || queue.length === 0) return null;

    const now = this.now();
    while (queue.length > 0) {
      const rival = queue.shift()!;
      if (rival.telegramId === selfTelegramId) continue;
      if (hasActiveRoom(rival.telegramId)) continue;
      if (now - rival.queuedAt >= this.ttlMs) continue;

      if (queue.length === 0) this.queues.delete(format);
      else this.queues.set(format, queue);
      return rival;
    }

    this.queues.delete(format);
    return null;
  }

  /** Appends a trainer to the waiting queue for `format`. */
  public enqueue(format: BattleFormat, telegramId: number, user: UserEntity): void {
    const queue = this.queues.get(format) ?? [];
    queue.push({ telegramId, user, queuedAt: this.now() });
    this.queues.set(format, queue);
  }

  /** Returns the format a trainer is queued in, or `null` if not queued. */
  public findQueuedFormat(telegramId: number): BattleFormat | null {
    for (const [format, queue] of this.queues) {
      if (queue.some((entry) => entry.telegramId === telegramId)) {
        return format;
      }
    }
    return null;
  }

  /** Prunes stale queue entries older than `ttlMs`. */
  public sweep(now: number = this.now()): void {
    for (const [format, queue] of this.queues) {
      const fresh = queue.filter((entry) => now - entry.queuedAt < this.ttlMs);
      if (fresh.length === 0) this.queues.delete(format);
      else this.queues.set(format, fresh);
    }
  }

  public clear(): void {
    this.queues.clear();
  }
}
