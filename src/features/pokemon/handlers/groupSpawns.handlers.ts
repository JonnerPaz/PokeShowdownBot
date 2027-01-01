import type { Composer } from "grammy";

import {
  GROUP_MESSAGE_SPAWN_RANGES,
  GROUP_SCHEDULED_MAX_MISSED,
} from "../../../domain/entities/groupSettings.js";
import type { BallType } from "../../../domain/items/ballTypes.js";
import type { AppContext } from "../../../presentation/data/types.js";
import {
  exitActiveConversations,
  isAllowedDeveloperUsername,
  isGroupAdmin,
  isGroupChat,
  registerFeatureCommand,
  resolveLocale,
  t,
} from "../../common/index.js";

import type { PokemonFeatureRuntime } from "./runtime.js";

const GROUP_SYNC_THROTTLE_MS = 5 * 60 * 1000;

export function registerGroupSpawnsHandlers(
  feature: Composer<AppContext>,
  rt: PokemonFeatureRuntime,
): void {
  const { deps, groupEncounterService, commandGroup, lastGroupSyncAt } = rt;

  // Group chat lifecycle sync (bot added / removed)
  feature.on("my_chat_member", async (ctx, next) => {
    if (isGroupChat(ctx) && deps.groupChatDataSource) {
      const chatId = BigInt(ctx.chat.id);
      const status = ctx.myChatMember.new_chat_member.status;
      if (status === "member" || status === "administrator") {
        const title = "title" in ctx.chat ? ctx.chat.title : undefined;
        await deps.groupChatDataSource
          .upsertGroup(chatId, { title })
          .catch((err) => console.error("groupChat.upsertGroup on join failed", { err }));
        lastGroupSyncAt.set(ctx.chat.id, Date.now());
      } else if (status === "left" || status === "kicked") {
        await deps.groupChatDataSource
          .deleteGroup(chatId)
          .catch((err) => console.error("groupChat.deleteGroup on leave failed", { err }));
        lastGroupSyncAt.delete(ctx.chat.id);
      }
    }
    await next();
  });

  // Immediately migrate GroupChat/GroupMember rows when a basic group upgrades to a supergroup.
  feature.on("message:migrate_to_chat_id", async (ctx, next) => {
    if (ctx.chat && deps.groupChatDataSource) {
      const oldChatId = BigInt(ctx.chat.id);
      const newChatId = BigInt(ctx.message.migrate_to_chat_id);
      await deps.groupChatDataSource.migrateChatId(oldChatId, newChatId).catch((err) =>
        console.error("groupChat.migrateChatId on supergroup upgrade failed", {
          oldChatId: oldChatId.toString(),
          newChatId: newChatId.toString(),
          err,
        }),
      );
      deps.groupSettingsService?.invalidate(oldChatId);
      deps.groupSettingsService?.invalidate(newChatId);
      lastGroupSyncAt.delete(ctx.chat.id);
    }
    await next();
  });

  // Group chat spontaneous spawn tracking
  feature.on("message", async (ctx, next) => {
    if (isGroupChat(ctx) && ctx.chat) {
      const chatIdNum = ctx.chat.id;
      const chatId = BigInt(chatIdNum);
      if (deps.groupChatDataSource) {
        const now = Date.now();
        const lastSync = lastGroupSyncAt.get(chatIdNum) ?? 0;
        if (now - lastSync >= GROUP_SYNC_THROTTLE_MS) {
          lastGroupSyncAt.set(chatIdNum, now);
          const title = "title" in ctx.chat ? ctx.chat.title : undefined;
          await deps.groupChatDataSource
            .upsertGroup(chatId, { title, touchMessage: true, resetMissed: true })
            .catch((err) => console.error("groupChat.upsertGroup on message failed", { err }));
        }
      }

      const groupSettings = ctx.groupSettings;
      if (groupSettings?.messageSpawnsEnabled === false) {
        await next();
        return;
      }

      const range =
        groupSettings && groupSettings.messageSpawnRate !== "normal"
          ? GROUP_MESSAGE_SPAWN_RANGES[groupSettings.messageSpawnRate]
          : undefined;
      const shouldSpawn = groupEncounterService.trackMessage(chatIdNum, ctx.from?.id, range, {
        text: ctx.message?.text,
        isBot: ctx.from?.is_bot,
        hasActiveEncounter: groupEncounterService.hasActiveEncounter(chatIdNum),
      });
      if (shouldSpawn) {
        const spawnLocale = groupSettings?.language === "es" ? "es" : "en";
        const timeoutMs = groupSettings
          ? groupSettings.encounterTimeoutMinutes * 60 * 1000
          : undefined;
        await groupEncounterService
          .spawnGroupPokemon(
            ctx.api,
            chatIdNum,
            { pokeApi: deps.pokeApi },
            { locale: spawnLocale, timeoutMs },
          )
          .then(async () => {
            deps.metrics?.recordEvent("group_spawn");
            if (deps.groupChatDataSource) {
              await deps.groupChatDataSource
                .recordSpawn(chatId, new Date())
                .catch((err) => console.error("groupChat.recordSpawn failed", { err }));
            }
          })
          .catch((err) => {
            console.error("Spontaneous group spawn failed:", err);
          });
      }
    }
    await next();
  });

  // Group catch callback query listener
  feature.callbackQuery(
    /^gcatch:([a-zA-Z0-9_-]+):(pokeball|greatball|ultraball|masterball)$/,
    async (ctx) => {
      const encounterId = ctx.match[1]!;
      const ballType = ctx.match[2]! as BallType;
      await groupEncounterService.handleGroupCatchAttempt(ctx, encounterId, ballType, deps);
    },
  );

  // Mount developer-restricted /generate_pokemon command
  registerFeatureCommand(commandGroup, "POKEMON_GENERATE", async (ctx) => {
    const locale = resolveLocale(ctx);
    if (!isAllowedDeveloperUsername(ctx.from?.username, deps.generateAllowedUsername)) {
      await ctx.reply(t(locale, "pokemon.generateRestricted"));
      return;
    }

    await exitActiveConversations(ctx, "generatePokemon");
    await ctx.conversation.enter("generatePokemon");
  });

  // Mount /spawns (/apariciones) group admin command
  registerFeatureCommand(commandGroup, "GROUP_SPAWNS", async (ctx) => {
    const locale = resolveLocale(ctx);

    if (!isGroupChat(ctx) || !ctx.chat) {
      await ctx.reply(t(locale, "pokemon.spawnsGroupOnly"));
      return;
    }

    if (!deps.groupChatDataSource) {
      await ctx.reply(t(locale, "pokemon.spawnsNotConfigured"));
      return;
    }

    const chatId = BigInt(ctx.chat.id);
    const title = "title" in ctx.chat ? ctx.chat.title : undefined;
    const rawArg = (ctx.message?.text ?? "").trim().split(/\s+/)[1]?.toLowerCase() ?? "";

    if (!rawArg || rawArg === "status" || rawArg === "estado") {
      const group = await deps.groupChatDataSource.upsertGroup(chatId, { title });
      const intervalHours = group.scheduledSpawnIntervalHours;
      const isPaused =
        group.scheduledSpawnsEnabled && group.consecutiveMissed >= GROUP_SCHEDULED_MAX_MISSED;
      const statusLabel = !group.scheduledSpawnsEnabled
        ? t(locale, "pokemon.spawnsDisabled")
        : isPaused
          ? t(locale, "pokemon.spawnsPaused")
          : t(locale, "pokemon.spawnsActive");

      await ctx.reply(
        t(locale, "pokemon.spawnsStatus", {
          statusLabel,
          hours: intervalHours,
          missed: group.consecutiveMissed,
          maxMissed: GROUP_SCHEDULED_MAX_MISSED,
        }),
        { parse_mode: "HTML" },
      );
      return;
    }

    const enable = rawArg === "on" || rawArg === "activar";
    const disable = rawArg === "off" || rawArg === "desactivar";
    if (!enable && !disable) {
      await ctx.reply(t(locale, "pokemon.spawnsUsage"), {
        parse_mode: "HTML",
      });
      return;
    }

    const userId = ctx.from?.id;
    if (!userId) return;

    if (!(await isGroupAdmin(ctx, ctx.chat.id, userId))) {
      await ctx.reply(t(locale, "pokemon.spawnsAdminOnly"));
      return;
    }

    await deps.groupChatDataSource.upsertGroup(chatId, { title });
    await deps.groupChatDataSource.setScheduledSpawnsEnabled(chatId, enable);
    deps.groupSettingsService?.invalidate(chatId);
    lastGroupSyncAt.set(ctx.chat.id, Date.now());

    if (enable) {
      await ctx.reply(t(locale, "pokemon.spawnsEnabledMsg"), {
        parse_mode: "HTML",
      });
    } else {
      await ctx.reply(t(locale, "pokemon.spawnsDisabledMsg"), {
        parse_mode: "HTML",
      });
    }
  });
}
