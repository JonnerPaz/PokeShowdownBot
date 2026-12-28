import { randomUUID } from "node:crypto";
import type { Api } from "grammy";
import type { AppContext } from "../../presentation/data/types.js";
import type { PokemonEntity } from "../../domain/entities/pokemon.entity.js";
import type { PokeApiService } from "../../presentation/services/pokeapi.service.js";
import type { UserDataSource } from "../../domain/datasource/user.datasource.js";
import type { PokemonDataSource } from "../../domain/datasource/pokemon.datasource.js";
import type { RateLimiterService } from "../../presentation/services/rateLimiter.service.js";
import { type BallType, BALL_CONFIGS } from "../../domain/items/ballTypes.js";
import {
  GROUP_CATCH_FLEE_CHANCE,
  GROUP_CHAT_ACTIVITY_TTL_MS,
  GROUP_ENCOUNTER_TIMEOUT_MS,
  GROUP_SENDER_GLOBAL_COOLDOWN_MS,
  GROUP_SPAWN_COOLDOWN_MS,
  GROUP_SPAWN_MESSAGE_MAX,
  GROUP_SPAWN_MESSAGE_MIN,
  GROUP_SPAWN_MIN_MESSAGE_LENGTH,
  GROUP_SPAWN_MIN_UNIQUE_SENDERS,
  MAX_PKMN_PARTY,
  MEMORY_PRUNE_INTERVAL,
} from "../../domain/data/constants.js";
import type { MetricsService } from "../../presentation/services/metrics.service.js";
import { resolveLocale, t, type BotLocale } from "../common/i18n.js";
import { logInfo } from "../common/logger.js";
import { escapeMarkdown } from "../common/stringHelper.js";
import { executeCatchAttempt, getPokemonFrontSprite } from "./pokemon.service.js";
import { createGroupCatchKeyboard } from "./pokemon.keyboards.js";

export type GroupEncounterSource = "message" | "scheduled" | "incense";

export const INCENSE_COOLDOWN_MS = 15 * 60 * 1000;

export interface SpawnGroupPokemonOptions {
  timeoutMs?: number | undefined;
  source?: GroupEncounterSource | undefined;
  locale?: BotLocale | undefined;
  triggeredByUsername?: string | undefined;
  onUnattendedFlee?: (() => Promise<void> | void) | undefined;
  onInteraction?: (() => Promise<void> | void) | undefined;
}

export interface GroupEncounter {
  id: string;
  chatId: number;
  messageId: number;
  pokemon: PokemonEntity;
  captureRate: number;
  isResolved: boolean;
  /** Set synchronously while an attempt is in flight to serialize concurrent throws. */
  isBusy: boolean;
  expiresAt: number;
  hadInteraction: boolean;
  source: GroupEncounterSource;
  locale: BotLocale;
  onInteraction?: (() => Promise<void> | void) | undefined;
}

export interface GroupEncounterServiceOptions {
  spawnMessageMin?: number;
  spawnMessageMax?: number;
  spawnCooldownMs?: number;
  encounterTimeoutMs?: number;
  fleeChance?: number;
  minUniqueSenders?: number;
  senderGlobalCooldownMs?: number;
  minMessageLength?: number;
}

export interface TrackMessageOptions {
  text?: string | undefined;
  isBot?: boolean | undefined;
  hasActiveEncounter?: boolean | undefined;
}

interface ChatActivity {
  count: number;
  threshold: number;
  lastSpawnTime: number;
  lastSeenAt: number;
  uniqueSenders: Set<string>;
  lastTextBySender: Map<string, string>;
}

export class GroupEncounterService {
  private readonly spawnMessageMin: number;
  private readonly spawnMessageMax: number;
  private readonly spawnCooldownMs: number;
  private readonly encounterTimeoutMs: number;
  private readonly fleeChance: number;
  private readonly minUniqueSenders: number;
  private readonly senderGlobalCooldownMs: number;
  private readonly minMessageLength: number;

  private readonly chatActivity = new Map<string, ChatActivity>();
  private readonly senderLastCountedAt = new Map<string, number>();
  private readonly activeEncounters = new Map<string, GroupEncounter>();
  /**
   * Secondary index mapping `chatId -> encounterId` so `hasActiveEncounter()`
   * runs in O(1) on every incoming group message instead of scanning all active
   * encounters linearly.
   */
  private readonly activeEncounterByChat = new Map<number, string>();
  private readonly encounterTimers = new Map<string, NodeJS.Timeout>();
  private readonly pendingSpawns = new Map<number, Promise<GroupEncounter>>();
  private readonly incenseCooldowns = new Map<number, number>();
  private messageCount = 0;

  /** Number of chats currently tracked. Exposed for diagnostics/tests. */
  public get trackedChatCount(): number {
    return this.chatActivity.size;
  }

  /** Number of currently active wild group encounters. */
  public get activeEncounterCount(): number {
    return this.activeEncounters.size;
  }

  constructor(options: GroupEncounterServiceOptions = {}) {
    this.spawnMessageMin = options.spawnMessageMin ?? GROUP_SPAWN_MESSAGE_MIN;
    this.spawnMessageMax = options.spawnMessageMax ?? GROUP_SPAWN_MESSAGE_MAX;
    this.spawnCooldownMs = options.spawnCooldownMs ?? GROUP_SPAWN_COOLDOWN_MS;
    this.encounterTimeoutMs = options.encounterTimeoutMs ?? GROUP_ENCOUNTER_TIMEOUT_MS;
    this.fleeChance = options.fleeChance ?? GROUP_CATCH_FLEE_CHANCE;
    this.minUniqueSenders = options.minUniqueSenders ?? GROUP_SPAWN_MIN_UNIQUE_SENDERS;
    this.senderGlobalCooldownMs = options.senderGlobalCooldownMs ?? GROUP_SENDER_GLOBAL_COOLDOWN_MS;
    this.minMessageLength = options.minMessageLength ?? GROUP_SPAWN_MIN_MESSAGE_LENGTH;
  }

  private randomThreshold(min = this.spawnMessageMin, max = this.spawnMessageMax): number {
    return Math.floor(Math.random() * (max - min + 1) + min);
  }

  /**
   * Drops chats that have been silent for longer than the activity TTL so the
   * activity map does not retain every group the bot has ever seen.
   */
  private pruneChatActivity(now: number): void {
    for (const [key, activity] of this.chatActivity) {
      if (now - activity.lastSeenAt > GROUP_CHAT_ACTIVITY_TTL_MS) {
        this.chatActivity.delete(key);
      }
    }
    for (const [senderKey, lastAt] of this.senderLastCountedAt) {
      if (now - lastAt > GROUP_CHAT_ACTIVITY_TTL_MS) {
        this.senderLastCountedAt.delete(senderKey);
      }
    }
    for (const [chatId, usedAt] of this.incenseCooldowns) {
      if (now - usedAt >= INCENSE_COOLDOWN_MS) {
        this.incenseCooldowns.delete(chatId);
      }
    }
  }

  public trackMessage(
    chatId: number | bigint,
    senderId?: number | bigint,
    range?: { min: number; max: number },
    options?: TrackMessageOptions,
  ): boolean {
    const key = String(chatId);
    let activity = this.chatActivity.get(key);
    const now = Date.now();
    const min = range?.min ?? this.spawnMessageMin;
    const max = range?.max ?? this.spawnMessageMax;

    if (!activity) {
      activity = {
        count: 0,
        threshold: this.randomThreshold(min, max),
        lastSpawnTime: 0,
        lastSeenAt: now,
        uniqueSenders: new Set(),
        lastTextBySender: new Map(),
      };
      this.chatActivity.set(key, activity);
    } else if (activity.threshold < min || activity.threshold > max) {
      activity.threshold = this.randomThreshold(min, max);
    }

    activity.lastSeenAt = now;

    this.messageCount += 1;
    if (this.messageCount >= MEMORY_PRUNE_INTERVAL) {
      this.messageCount = 0;
      this.pruneChatActivity(now);
    }

    // Ignore bots and messages sent while a wild encounter is already active
    if (options?.isBot || options?.hasActiveEncounter) {
      return false;
    }

    const sId = senderId !== undefined ? String(senderId) : undefined;
    if (options?.text !== undefined) {
      const normalized = options.text.trim().toLowerCase().replace(/\s+/g, " ");
      if (!normalized || normalized.startsWith("/") || normalized.length < this.minMessageLength) {
        return false;
      }
      if (sId && activity.lastTextBySender.get(sId) === normalized) {
        return false;
      }
      if (sId) {
        activity.lastTextBySender.set(sId, normalized);
      }
    }

    // Global per-sender cooldown across all groups (prevents multi-group farming)
    if (sId) {
      const lastGlobal = this.senderLastCountedAt.get(sId) ?? 0;
      if (now - lastGlobal < this.senderGlobalCooldownMs) {
        return false;
      }
      this.senderLastCountedAt.set(sId, now);
      activity.uniqueSenders.add(sId);
    }

    activity.count += 1;

    if (
      activity.count >= activity.threshold &&
      activity.uniqueSenders.size >= this.minUniqueSenders &&
      now - activity.lastSpawnTime >= this.spawnCooldownMs
    ) {
      activity.count = 0;
      activity.threshold = this.randomThreshold(min, max);
      activity.lastSpawnTime = now;
      activity.uniqueSenders.clear();
      activity.lastTextBySender.clear();
      return true;
    }

    return false;
  }

  private removeActiveEncounter(encounterId: string, chatId?: number): void {
    const existing = this.activeEncounters.get(encounterId);
    this.activeEncounters.delete(encounterId);
    const resolvedChatId = chatId ?? existing?.chatId;
    if (
      resolvedChatId !== undefined &&
      this.activeEncounterByChat.get(resolvedChatId) === encounterId
    ) {
      this.activeEncounterByChat.delete(resolvedChatId);
    }
  }

  public hasActiveEncounter(chatId: number | bigint): boolean {
    const numericChatId = Number(chatId);
    if (this.pendingSpawns.has(numericChatId)) {
      return true;
    }
    const encounterId = this.activeEncounterByChat.get(numericChatId);
    if (!encounterId) {
      return false;
    }
    const encounter = this.activeEncounters.get(encounterId);
    if (!encounter || encounter.isResolved) {
      this.activeEncounterByChat.delete(numericChatId);
      return false;
    }
    return true;
  }

  public spawnGroupPokemon(
    api: Api,
    chatId: number | bigint,
    deps: { pokeApi: PokeApiService },
    options: SpawnGroupPokemonOptions = {},
  ): Promise<GroupEncounter> {
    const numericChatId = Number(chatId);
    const inFlight = this.pendingSpawns.get(numericChatId);
    if (inFlight) {
      return inFlight;
    }

    const spawnPromise = this.executeGroupSpawn(api, numericChatId, deps, options).finally(() => {
      this.pendingSpawns.delete(numericChatId);
    });
    this.pendingSpawns.set(numericChatId, spawnPromise);
    return spawnPromise;
  }

  private expireChatEncounters(numericChatId: number): void {
    const encounterId = this.activeEncounterByChat.get(numericChatId);
    if (!encounterId) return;
    const encounter = this.activeEncounters.get(encounterId);
    if (encounter && !encounter.isResolved) {
      encounter.isResolved = true;
      this.clearTimer(encounter.id);
    }
    this.removeActiveEncounter(encounterId, numericChatId);
  }

  private async executeGroupSpawn(
    api: Api,
    numericChatId: number,
    deps: { pokeApi: PokeApiService },
    options: SpawnGroupPokemonOptions = {},
  ): Promise<GroupEncounter> {
    this.expireChatEncounters(numericChatId);

    const source: GroupEncounterSource = options.source ?? "message";
    const timeoutMs = options.timeoutMs ?? this.encounterTimeoutMs;
    const encounterLocale: BotLocale = options.locale ?? "en";

    const pokemon = await deps.pokeApi.createPokemon();
    const captureRate = await deps.pokeApi.getPokemonCaptureRate(pokemon.name);
    const encounterId = randomUUID().slice(0, 8);

    const escapedName = escapeMarkdown(pokemon.name);
    const shinyMark = pokemon.isShiny ? " ✨" : "";
    const headline =
      source === "scheduled"
        ? t(encounterLocale, "settings.spawn.scheduledHeadline")
        : source === "incense"
          ? t(encounterLocale, "settings.spawn.incenseHeadline", {
              username: escapeMarkdown(options.triggeredByUsername ?? "Trainer"),
            })
          : t(encounterLocale, "settings.spawn.messageHeadline");
    const caption = t(encounterLocale, "settings.spawn.body", {
      headline,
      name: escapedName,
      shinyMark,
    });

    const keyboard = createGroupCatchKeyboard(encounterId);
    const spriteUrl = getPokemonFrontSprite(pokemon);

    let sentMsg: { message_id: number };
    try {
      sentMsg = await api.sendPhoto(numericChatId, spriteUrl, {
        caption,
        reply_markup: keyboard,
        parse_mode: "Markdown",
      });
    } catch {
      sentMsg = await api.sendMessage(numericChatId, caption, {
        reply_markup: keyboard,
        parse_mode: "Markdown",
      });
    }

    const encounter: GroupEncounter = {
      id: encounterId,
      chatId: numericChatId,
      messageId: sentMsg.message_id,
      pokemon,
      captureRate,
      isResolved: false,
      isBusy: false,
      expiresAt: Date.now() + timeoutMs,
      hadInteraction: false,
      source,
      locale: encounterLocale,
      onInteraction: options.onInteraction,
    };

    logInfo("group_spawn", {
      chatId: numericChatId,
      source,
      pokemon: pokemon.name,
      isShiny: pokemon.isShiny,
      triggeredByUsername: options.triggeredByUsername,
    });

    const timer = setTimeout(async () => {
      if (!encounter.isResolved) {
        encounter.isResolved = true;
        this.removeActiveEncounter(encounterId, numericChatId);
        this.encounterTimers.delete(encounterId);
        if (!encounter.hadInteraction && options.onUnattendedFlee) {
          await Promise.resolve(options.onUnattendedFlee()).catch((error) => {
            console.error("groupEncounter.onUnattendedFlee failed", {
              chatId: numericChatId,
              encounterId,
              error,
            });
          });
        }
        const fleeText = t(encounterLocale, "settings.spawn.unattendedFlee", {
          name: escapedName,
          shinyMark,
        });
        await api
          .editMessageCaption(numericChatId, sentMsg.message_id, {
            caption: fleeText,
            parse_mode: "Markdown",
          })
          .catch(async () => {
            await api
              .editMessageText(numericChatId, sentMsg.message_id, fleeText, {
                parse_mode: "Markdown",
              })
              .catch(() => {});
          });
      }
    }, timeoutMs);
    if (typeof timer.unref === "function") {
      timer.unref();
    }

    this.expireChatEncounters(numericChatId);
    this.encounterTimers.set(encounterId, timer);
    this.activeEncounters.set(encounterId, encounter);
    this.activeEncounterByChat.set(numericChatId, encounterId);
    return encounter;
  }

  /**
   * Handles a multiplayer group catch attempt.
   *
   * Concurrency Safety (Synchronous Reservation Mutex):
   * When multiple group members tap catch buttons at the same millisecond, Node.js pauses
   * during asynchronous database I/O (user lookup, party size, inventory checks). To prevent
   * race conditions where multiple trainers deduct balls and claim the same single Pokémon:
   * 1. Fast-fail: instant check whether the encounter is already resolved.
   * 2. Reservation: `encounter.isBusy` is claimed **synchronously**, before any `await`, so a
   *    second tap observes the lock and aborts immediately (no overlapping critical section).
   * 3. Re-check: after the awaits, `isResolved` is re-checked in case the encounter was caught,
   *    spooked, or timed out while this attempt's lookups were in flight.
   * 4. Resolution/release: catch/flee set `isResolved` and remove the encounter from the active
   *    pool synchronously; a harmless "broke free" releases the reservation so others can retry.
   */
  public async handleGroupCatchAttempt(
    ctx: AppContext,
    encounterId: string,
    ballType: BallType,
    deps: {
      userDataSource: UserDataSource;
      pokemonDataSource: PokemonDataSource;
      rateLimiter?: RateLimiterService | undefined;
      metrics?: MetricsService | undefined;
    },
  ): Promise<void> {
    const userId = ctx.from?.id;
    if (!userId) return;
    const locale = resolveLocale(ctx);

    if (deps.rateLimiter && !deps.rateLimiter.isAllowed(userId, "catch")) {
      await ctx.answerCallbackQuery({
        text: t(locale, "pokemon.catchRateLimitedAlert"),
        show_alert: true,
      });
      return;
    }

    const encounter = this.activeEncounters.get(encounterId);
    if (!encounter || encounter.isResolved) {
      await ctx.answerCallbackQuery({
        text: t(locale, "pokemon.groupAlreadyCaughtAlert"),
        show_alert: true,
      });
      return;
    }

    // Synchronous reservation: claim the encounter before the first `await` so that
    // concurrent taps can never both enter the critical section.
    if (encounter.isBusy) {
      await ctx.answerCallbackQuery({
        text: t(locale, "pokemon.groupBusyAlert"),
        show_alert: true,
      });
      return;
    }
    encounter.isBusy = true;

    try {
      const user = await deps.userDataSource.findUserByTelegramId(userId);
      if (!user) {
        await ctx.answerCallbackQuery({
          text: t(locale, "pokemon.groupRegisterFirstAlert"),
          show_alert: true,
        });
        return;
      }

      const ballConfig = BALL_CONFIGS[ballType];
      const result = await executeCatchAttempt({
        user,
        userId,
        pokemon: encounter.pokemon,
        captureRate: encounter.captureRate,
        ballType,
        fleeChance: this.fleeChance,
        userDataSource: deps.userDataSource,
        pokemonDataSource: deps.pokemonDataSource,
        rateLimiter: deps.rateLimiter,
        metrics: deps.metrics,
        beforeDeduct: () => !encounter.isResolved,
        onBeforeDeductSuccess: () => {
          if (!encounter.hadInteraction) {
            encounter.hadInteraction = true;
            if (encounter.onInteraction) {
              void Promise.resolve(encounter.onInteraction()).catch((error) => {
                console.error("groupEncounter.onInteraction failed", {
                  chatId: encounter.chatId,
                  encounterId,
                  error,
                });
              });
            }
          }
        },
        onCaught: () => {
          encounter.isResolved = true;
          this.clearTimer(encounterId);
          this.removeActiveEncounter(encounterId, encounter.chatId);
        },
        onFled: () => {
          encounter.isResolved = true;
          this.clearTimer(encounterId);
          this.removeActiveEncounter(encounterId, encounter.chatId);
        },
      });

      if (result.status === "rate_limited") {
        await ctx.answerCallbackQuery({
          text: t(locale, "pokemon.catchRateLimitedAlert"),
          show_alert: true,
        });
        return;
      }

      if (result.status === "storage_full") {
        await ctx.answerCallbackQuery({
          text: t(locale, "pokemon.storageFullAlert", { max: result.maxPokemons }),
          show_alert: true,
        });
        return;
      }

      if (result.status === "resolved") {
        await ctx.answerCallbackQuery({
          text: t(locale, "pokemon.groupTooLateAlert"),
          show_alert: true,
        });
        return;
      }

      if (result.status === "no_balls") {
        await ctx.answerCallbackQuery({
          text: t(locale, "pokemon.groupNoBallsAlert", { ballName: ballConfig.name }),
          show_alert: true,
        });
        return;
      }

      if (result.status === "caught") {
        const encDestination = result.stacked
          ? ""
          : result.isInParty
            ? t(encounter.locale, "pokemon.groupDestParty", {
                partySize: result.partySize ?? 1,
                maxParty: MAX_PKMN_PARTY,
              })
            : t(encounter.locale, "pokemon.groupDestBox");
        const localizedDestination = result.stacked
          ? ""
          : result.isInParty
            ? t(locale, "pokemon.groupDestParty", {
                partySize: result.partySize ?? 1,
                maxParty: MAX_PKMN_PARTY,
              })
            : t(locale, "pokemon.groupDestBox");

        await ctx.answerCallbackQuery({
          text: t(locale, "pokemon.groupCaughtAlert", {
            name: encounter.pokemon.name,
            destination: localizedDestination,
          }),
        });

        const username = escapeMarkdown(user.username);
        const pokemonName = escapeMarkdown(encounter.pokemon.name);
        const shinyStr = encounter.pokemon.isShiny ? " ✨" : "";
        const victoryText = t(encounter.locale, "settings.spawn.victory", {
          username,
          name: pokemonName,
          shinyMark: shinyStr,
          ballName: ballConfig.name,
          destination: encDestination ? `\n_${encDestination.trim()}_` : "",
        });

        await ctx.api
          .editMessageCaption(encounter.chatId, encounter.messageId, {
            caption: victoryText,
            parse_mode: "Markdown",
          })
          .catch(async () => {
            await ctx.api
              .editMessageText(encounter.chatId, encounter.messageId, victoryText, {
                parse_mode: "Markdown",
              })
              .catch(() => {});
          });
        return;
      }

      if (result.status === "fled") {
        await ctx.answerCallbackQuery({
          text: t(locale, "pokemon.groupFledAlert"),
          show_alert: true,
        });

        const username = escapeMarkdown(user.username);
        const pokemonName = escapeMarkdown(encounter.pokemon.name);
        const fledText = t(encounter.locale, "settings.spawn.fled", {
          name: pokemonName,
          username,
        });

        await ctx.api
          .editMessageCaption(encounter.chatId, encounter.messageId, {
            caption: fledText,
            parse_mode: "Markdown",
          })
          .catch(async () => {
            await ctx.api
              .editMessageText(encounter.chatId, encounter.messageId, fledText, {
                parse_mode: "Markdown",
              })
              .catch(() => {});
          });
        return;
      }

      await ctx.answerCallbackQuery({
        text: t(locale, "pokemon.groupMissedAlert", {
          name: encounter.pokemon.name,
          ballName: ballConfig.name,
        }),
      });
    } finally {
      if (!encounter.isResolved) {
        encounter.isBusy = false;
      }
    }
  }

  private clearTimer(encounterId: string): void {
    const timer = this.encounterTimers.get(encounterId);
    if (timer) {
      clearTimeout(timer);
      this.encounterTimers.delete(encounterId);
    }
  }

  public getActiveEncounter(encounterId: string): GroupEncounter | undefined {
    return this.activeEncounters.get(encounterId);
  }

  public getIncenseCooldownRemainingMs(chatId: number | bigint, now: number = Date.now()): number {
    const lastUsed = this.incenseCooldowns.get(Number(chatId));
    if (lastUsed === undefined) return 0;
    return Math.max(0, INCENSE_COOLDOWN_MS - (now - lastUsed));
  }

  public recordIncenseUse(chatId: number | bigint, now: number = Date.now()): void {
    this.incenseCooldowns.set(Number(chatId), now);
  }

  public clearActiveEncounters(): void {
    for (const timer of this.encounterTimers.values()) {
      clearTimeout(timer);
    }
    this.encounterTimers.clear();
    this.activeEncounters.clear();
    this.activeEncounterByChat.clear();
    this.incenseCooldowns.clear();
  }
}
