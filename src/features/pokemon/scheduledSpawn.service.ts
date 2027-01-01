import type { Api } from "grammy";

import type { GroupChatDataSource } from "../../domain/datasource/groupChat.datasource.js";
import {
  DEFAULT_ENCOUNTER_TIMEOUT_MINUTES,
  DEFAULT_GROUP_SPAWN_INTERVAL_HOURS,
  GROUP_SCHEDULED_MAX_MISSED,
  MIN_GROUP_SPAWN_INTERVAL_HOURS,
} from "../../domain/entities/groupSettings.js";
import type { PokeApiService } from "../../infrastructure/pokeapi/pokeapi.service.js";
import { logWarn } from "../common/logger.js";

import type { GroupEncounterService } from "./groupEncounter.service.js";

/** Default tuning parameters for periodic scheduled group spawns. */
export const SCHEDULED_SPAWN_DEFAULTS = {
  intervalMs: DEFAULT_GROUP_SPAWN_INTERVAL_HOURS * 60 * 60 * 1000,
  encounterTimeoutMs: 20 * 60 * 1000,
  sweepIntervalMs: 5 * 60 * 1000,
  maxConsecutiveMissed: GROUP_SCHEDULED_MAX_MISSED,
  minGroupMembers: 3, // >= 2 humans + the bot
  memberCountCacheTtlMs: 6 * 60 * 60 * 1000,
} as const;

export interface ScheduledGroupSpawnServiceOptions {
  api: Api;
  groupChatDataSource: GroupChatDataSource;
  groupEncounterService: GroupEncounterService;
  pokeApi: PokeApiService;
  intervalMs?: number | undefined;
  encounterTimeoutMs?: number | undefined;
  sweepIntervalMs?: number | undefined;
  maxConsecutiveMissed?: number | undefined;
  minGroupMembers?: number | undefined;
  staggerMs?: number | undefined;
  now?: (() => number) | undefined;
}

interface TelegramLikeError {
  error_code?: number;
  description?: string;
  parameters?: {
    migrate_to_chat_id?: number;
  };
}

function asTelegramError(error: unknown): TelegramLikeError | null {
  if (!error || typeof error !== "object") return null;
  return error as TelegramLikeError;
}

function isPermanentChatGoneError(error: TelegramLikeError): boolean {
  if (error.error_code === 403) return true;
  if (error.error_code === 400) {
    const desc = (error.description ?? "").toLowerCase();
    return (
      desc.includes("chat not found") ||
      desc.includes("group chat was deactivated") ||
      desc.includes("not enough rights to send")
    );
  }
  return false;
}

function delay(ms: number): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve) => {
    const t = setTimeout(resolve, ms);
    if (typeof t.unref === "function") {
      t.unref();
    }
  });
}

/**
 * Periodic group-spawn scheduler.
 *
 * Sweeps eligible groups on a fixed tick, enforces an anti-farm minimum member
 * threshold (`>= 3` members = at least 2 humans + the bot), staggers Telegram
 * sends to respect global flood limits, and auto-pauses quiet groups after
 * `maxConsecutiveMissed` unattended spawns (resuming on any catch/interaction).
 */
export class ScheduledGroupSpawnService {
  private readonly api: Api;
  private readonly groupChatDataSource: GroupChatDataSource;
  private readonly groupEncounterService: GroupEncounterService;
  private readonly pokeApi: PokeApiService;
  private readonly intervalMs: number;
  private readonly customGlobalInterval: boolean;
  private readonly encounterTimeoutMs: number;
  private readonly sweepIntervalMs: number;
  private readonly maxConsecutiveMissed: number;
  private readonly minGroupMembers: number;
  private readonly staggerMs: number;
  private readonly now: () => number;
  private readonly memberCountCache = new Map<string, { count: number; checkedAt: number }>();

  private timer: NodeJS.Timeout | null = null;
  private initialTimer: NodeJS.Timeout | null = null;
  private isRunning = false;

  constructor(options: ScheduledGroupSpawnServiceOptions) {
    this.api = options.api;
    this.groupChatDataSource = options.groupChatDataSource;
    this.groupEncounterService = options.groupEncounterService;
    this.pokeApi = options.pokeApi;
    this.intervalMs = options.intervalMs ?? SCHEDULED_SPAWN_DEFAULTS.intervalMs;
    this.customGlobalInterval = options.intervalMs !== undefined;
    this.encounterTimeoutMs =
      options.encounterTimeoutMs ?? SCHEDULED_SPAWN_DEFAULTS.encounterTimeoutMs;
    this.sweepIntervalMs = options.sweepIntervalMs ?? SCHEDULED_SPAWN_DEFAULTS.sweepIntervalMs;
    this.maxConsecutiveMissed =
      options.maxConsecutiveMissed ?? SCHEDULED_SPAWN_DEFAULTS.maxConsecutiveMissed;
    this.minGroupMembers = options.minGroupMembers ?? SCHEDULED_SPAWN_DEFAULTS.minGroupMembers;
    this.staggerMs = options.staggerMs ?? 500;
    this.now = options.now ?? (() => Date.now());
  }

  /**
   * Anti-farm guard: requires at least `minGroupMembers` (default 3 = 2 humans
   * + the bot) before spawning so 1-person private farm groups don't trigger
   * free periodic spawns. Results are cached to avoid hitting Telegram's
   * `getChatMemberCount` rate limit on every sweep tick.
   */
  private async hasEnoughMembers(chatId: bigint, currentNow: number): Promise<boolean> {
    if (this.minGroupMembers <= 0 || typeof this.api.getChatMemberCount !== "function") {
      return true;
    }

    const key = chatId.toString();
    const cached = this.memberCountCache.get(key);
    if (cached && currentNow - cached.checkedAt < SCHEDULED_SPAWN_DEFAULTS.memberCountCacheTtlMs) {
      return cached.count >= this.minGroupMembers;
    }

    try {
      const count = await this.api.getChatMemberCount(Number(chatId));
      if (typeof count !== "number") return false;
      this.memberCountCache.set(key, { count, checkedAt: currentNow });
      return count >= this.minGroupMembers;
    } catch (error) {
      const tgError = asTelegramError(error);
      if (
        tgError?.parameters?.migrate_to_chat_id ||
        (tgError && isPermanentChatGoneError(tgError))
      ) {
        this.memberCountCache.delete(key);
        logWarn("scheduled_spawn.dead_group_cleaned", { chatId, error });
        await this.handleSpawnError(chatId, error);
        return false;
      }
      logWarn("scheduled_spawn.member_count_failed", { chatId, error });
      return false;
    }
  }

  public start(): void {
    if (this.intervalMs <= 0 || this.timer) {
      return;
    }

    // Run an initial sweep shortly after boot so eligible groups don't wait a
    // full sweep interval after a deploy or Render cold-start.
    const initialDelayMs = Math.min(30_000, this.sweepIntervalMs);
    this.initialTimer = setTimeout(() => {
      this.initialTimer = null;
      void this.runTick().catch((error) => {
        console.error("scheduledGroupSpawn.initialTick failed", { error });
      });
    }, initialDelayMs);
    if (typeof this.initialTimer.unref === "function") {
      this.initialTimer.unref();
    }

    this.timer = setInterval(() => {
      void this.runTick().catch((error) => {
        console.error("scheduledGroupSpawn.runTick failed", { error });
      });
    }, this.sweepIntervalMs);

    if (typeof this.timer.unref === "function") {
      this.timer.unref();
    }
  }

  public stop(): void {
    if (this.initialTimer) {
      clearTimeout(this.initialTimer);
      this.initialTimer = null;
    }
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  /**
   * Runs one sweep pass. Guarded by `isRunning` so slow PokéAPI/Telegram calls
   * or stagger delays never cause overlapping ticks to double-spawn a group.
   */
  public async runTick(): Promise<number> {
    if (this.intervalMs <= 0 || this.isRunning) {
      return 0;
    }

    this.isRunning = true;
    let spawnedCount = 0;

    try {
      const currentNow = this.now();
      const minIntervalMs = MIN_GROUP_SPAWN_INTERVAL_HOURS * 60 * 60 * 1000;
      const queryWindowMs = this.customGlobalInterval
        ? Math.min(this.intervalMs, minIntervalMs)
        : minIntervalMs;
      const cutoff = new Date(currentNow - queryWindowMs);
      const candidates = await this.groupChatDataSource.listEligibleForScheduledSpawn(
        cutoff,
        this.maxConsecutiveMissed,
      );

      for (let i = 0; i < candidates.length; i += 1) {
        const group = candidates[i];
        if (!group) continue;

        const groupIntervalMs =
          this.customGlobalInterval &&
          group.scheduledSpawnIntervalHours === DEFAULT_GROUP_SPAWN_INTERVAL_HOURS
            ? this.intervalMs
            : Math.max(MIN_GROUP_SPAWN_INTERVAL_HOURS, group.scheduledSpawnIntervalHours) *
              60 *
              60 *
              1000;
        const lastRefMs = (group.lastSpawnAt ?? group.createdAt).getTime();
        if (currentNow - lastRefMs < groupIntervalMs) {
          continue;
        }

        if (this.groupEncounterService.hasActiveEncounter(group.chatId)) {
          continue;
        }

        if (!(await this.hasEnoughMembers(group.chatId, currentNow))) {
          continue;
        }

        if (spawnedCount > 0 && this.staggerMs > 0) {
          await delay(this.staggerMs);
        }

        const chatId = group.chatId;
        const groupLocale = group.language === "es" ? "es" : "en";
        const timeoutMs =
          group.encounterTimeoutMinutes !== DEFAULT_ENCOUNTER_TIMEOUT_MINUTES
            ? group.encounterTimeoutMinutes * 60 * 1000
            : this.encounterTimeoutMs;
        // Auto-pause / auto-resume feedback loop: unattended flees increment
        // `consecutiveMissedSpawns` until the group falls out of
        // `listEligibleForScheduledSpawn`; any ball throw resets it to 0.
        try {
          await this.groupEncounterService.spawnGroupPokemon(
            this.api,
            chatId,
            { pokeApi: this.pokeApi },
            {
              source: "scheduled",
              locale: groupLocale,
              timeoutMs,
              onUnattendedFlee: async () => {
                await this.groupChatDataSource.incrementMissedSpawns(chatId);
              },
              onInteraction: async () => {
                await this.groupChatDataSource.resetMissedSpawns(chatId);
              },
            },
          );
          await this.groupChatDataSource.recordSpawn(chatId, new Date(this.now()));
          spawnedCount += 1;
        } catch (error) {
          await this.handleSpawnError(chatId, error);
        }
      }
    } finally {
      this.isRunning = false;
    }

    return spawnedCount;
  }

  private async handleSpawnError(chatId: bigint, error: unknown): Promise<void> {
    const tgError = asTelegramError(error);
    if (tgError?.parameters?.migrate_to_chat_id) {
      const newChatId = BigInt(tgError.parameters.migrate_to_chat_id);
      await this.groupChatDataSource.migrateChatId(chatId, newChatId).catch((migrateError) => {
        console.error("scheduledGroupSpawn.migrateChatId failed", {
          oldChatId: chatId.toString(),
          newChatId: newChatId.toString(),
          error: migrateError,
        });
      });
      return;
    }

    if (tgError && isPermanentChatGoneError(tgError)) {
      await this.groupChatDataSource.deleteGroup(chatId).catch((deleteError) => {
        console.error("scheduledGroupSpawn.deleteGroup failed", {
          chatId: chatId.toString(),
          error: deleteError,
        });
      });
      return;
    }

    console.error("scheduledGroupSpawn.spawn failed", {
      chatId: chatId.toString(),
      error,
    });
  }
}
