import { CommandGroup } from "@grammyjs/commands";
import { Composer } from "grammy";

import type { BattleFormat } from "../../domain/battle/types.js";
import {
  ALLOWED_ENCOUNTER_TIMEOUT_MINUTES,
  ALLOWED_SPAWN_INTERVAL_HOURS,
  EVOLVE_CAP_PRESETS,
  type GroupLanguageSetting,
  type GroupMessageSpawnRate,
  type GroupSettingsPatch,
  type GroupTournamentRewardTier,
  SHINY_CAP_PRESETS,
} from "../../domain/entities/groupSettings.js";
import type { AppContext } from "../../presentation/data/types.js";
import { isGroupChat } from "../common/chatHelper.js";
import { registerFeatureCommand } from "../common/commandHelper.js";
import { isGroupAdmin } from "../common/guards.js";
import { type BotLocale, resolveLocale, t } from "../common/i18n.js";
import { dismissMenuMessage } from "../common/menuLifecycle.js";

import type { GroupSettingsService } from "./groupSettings.service.js";
import { formatSettingsTab, type SettingsTab } from "./settings.format.js";
import { createSettingsKeyboard } from "./settings.keyboards.js";

export interface SettingsFeatureDeps {
  groupSettingsService?: GroupSettingsService | undefined;
}

const VALID_TABS = new Set<SettingsTab>([
  "home",
  "lang",
  "spawns",
  "spawn_timing",
  "rewards",
  "gameplay",
  "costs",
  "reset",
]);

function effectiveLocaleForSettings(ctx: AppContext, language: GroupLanguageSetting): BotLocale {
  if (language === "en" || language === "es") return language;
  return resolveLocale({ from: ctx.from, message: ctx.message });
}

function parseSettingUpdate(
  key: string,
  value: string,
): { patch: GroupSettingsPatch; tab: SettingsTab } | null {
  switch (key) {
    case "lang":
      if (value === "auto" || value === "en" || value === "es") {
        return { patch: { language: value }, tab: "lang" };
      }
      return null;
    case "periodic":
      if (value === "0" || value === "1") {
        return { patch: { scheduledSpawnsEnabled: value === "1" }, tab: "spawns" };
      }
      return null;
    case "int": {
      const hours = Number(value);
      if ((ALLOWED_SPAWN_INTERVAL_HOURS as readonly number[]).includes(hours)) {
        return { patch: { scheduledSpawnIntervalHours: hours }, tab: "spawn_timing" };
      }
      return null;
    }
    case "msgspawns":
      if (value === "0" || value === "1") {
        return { patch: { messageSpawnsEnabled: value === "1" }, tab: "spawns" };
      }
      return null;
    case "rate":
      if (value === "normal" || value === "relaxed" || value === "quiet") {
        return { patch: { messageSpawnRate: value as GroupMessageSpawnRate }, tab: "spawns" };
      }
      return null;
    case "timeout": {
      const mins = Number(value);
      if ((ALLOWED_ENCOUNTER_TIMEOUT_MINUTES as readonly number[]).includes(mins)) {
        return { patch: { encounterTimeoutMinutes: mins }, tab: "spawn_timing" };
      }
      return null;
    }
    case "treward":
      if (value === "off" || value === "standard" || value === "generous") {
        return {
          patch: { tournamentRewardTier: value as GroupTournamentRewardTier },
          tab: "rewards",
        };
      }
      return null;
    case "brewards":
      if (value === "0" || value === "1") {
        return { patch: { battleRewardsEnabled: value === "1" }, tab: "rewards" };
      }
      return null;
    case "tournaments":
      if (value === "0" || value === "1") {
        return { patch: { tournamentsEnabled: value === "1" }, tab: "gameplay" };
      }
      return null;
    case "tformat":
      if (value === "3v3" || value === "6v6") {
        return { patch: { defaultTournamentFormat: value as BattleFormat }, tab: "gameplay" };
      }
      return null;
    case "battles":
      if (value === "0" || value === "1") {
        return { patch: { battlesEnabled: value === "1" }, tab: "gameplay" };
      }
      return null;
    case "announce":
      if (value === "0" || value === "1") {
        return { patch: { announceBattleResults: value === "1" }, tab: "gameplay" };
      }
      return null;
    case "trades":
      if (value === "0" || value === "1") {
        return { patch: { tradesEnabled: value === "1" }, tab: "gameplay" };
      }
      return null;
    case "shinycap": {
      const cap = Number(value);
      if ((SHINY_CAP_PRESETS as readonly number[]).includes(cap)) {
        return { patch: { shinyCap: cap }, tab: "costs" };
      }
      return null;
    }
    case "evolvecap": {
      const cap = Number(value);
      if ((EVOLVE_CAP_PRESETS as readonly number[]).includes(cap)) {
        return { patch: { evolveCap: cap }, tab: "costs" };
      }
      return null;
    }
    default:
      return null;
  }
}

export function createSettingsFeature(deps: SettingsFeatureDeps): Composer<AppContext> {
  const feature = new Composer<AppContext>();
  const commandGroup = new CommandGroup<AppContext>();

  registerFeatureCommand(commandGroup, "GROUP_SETTINGS", async (ctx) => {
    const locale = resolveLocale(ctx);

    if (!deps.groupSettingsService) {
      await ctx.reply(t(locale, "settings.notConfigured"));
      return;
    }

    if (!isGroupChat(ctx) || !ctx.chat) {
      await ctx.reply(t(locale, "settings.groupOnly"), { parse_mode: "HTML" });
      return;
    }

    const userId = ctx.from?.id;
    if (!userId) return;

    if (!(await isGroupAdmin(ctx, ctx.chat.id, userId))) {
      await ctx.reply(t(locale, "settings.adminOnly"));
      return;
    }

    const title = "title" in ctx.chat ? ctx.chat.title : undefined;
    const settings = await deps.groupSettingsService.ensureSettings(BigInt(ctx.chat.id), title);
    const panelLocale = effectiveLocaleForSettings(ctx, settings.language);

    await ctx.reply(formatSettingsTab(settings, "home", panelLocale), {
      parse_mode: "HTML",
      reply_markup: createSettingsKeyboard(settings, "home", panelLocale),
    });
  });

  // Tab navigation
  feature.callbackQuery(
    /^cfg:tab:(home|lang|spawns|spawn_timing|rewards|gameplay|costs|reset)$/,
    async (ctx) => {
      const tab = ctx.match[1] as SettingsTab;
      const userId = ctx.from?.id;
      const chatId = ctx.chat?.id;
      if (!userId || !chatId || !deps.groupSettingsService || !VALID_TABS.has(tab)) return;
      const locale = resolveLocale(ctx);

      if (!isGroupChat(ctx) || !(await isGroupAdmin(ctx, chatId, userId))) {
        await ctx.answerCallbackQuery({ text: t(locale, "settings.adminOnly"), show_alert: true });
        return;
      }

      const title = ctx.chat && "title" in ctx.chat ? ctx.chat.title : undefined;
      const settings = await deps.groupSettingsService.ensureSettings(BigInt(chatId), title);
      const panelLocale = effectiveLocaleForSettings(ctx, settings.language);

      await ctx.answerCallbackQuery();
      await ctx
        .editMessageText(formatSettingsTab(settings, tab, panelLocale), {
          parse_mode: "HTML",
          reply_markup: createSettingsKeyboard(settings, tab, panelLocale),
        })
        .catch(() => {});
    },
  );

  // Setting mutation
  feature.callbackQuery(/^cfg:set:([a-z]+):([a-z0-9]+)$/, async (ctx) => {
    const key = ctx.match[1]!;
    const value = ctx.match[2]!;
    const userId = ctx.from?.id;
    const chatId = ctx.chat?.id;
    if (!userId || !chatId || !deps.groupSettingsService) return;
    const locale = resolveLocale(ctx);

    if (!isGroupChat(ctx) || !(await isGroupAdmin(ctx, chatId, userId))) {
      await ctx.answerCallbackQuery({ text: t(locale, "settings.adminOnly"), show_alert: true });
      return;
    }

    const parsed = parseSettingUpdate(key, value);
    if (!parsed) {
      await ctx.answerCallbackQuery({
        text: t(locale, "settings.invalidValueAlert"),
        show_alert: true,
      });
      return;
    }

    const title = ctx.chat && "title" in ctx.chat ? ctx.chat.title : undefined;
    const updated = await deps.groupSettingsService.updateSettings(
      BigInt(chatId),
      parsed.patch,
      title,
    );
    const panelLocale = effectiveLocaleForSettings(ctx, updated.language);

    await ctx.answerCallbackQuery({ text: t(panelLocale, "settings.savedAlert") });
    await ctx
      .editMessageText(formatSettingsTab(updated, parsed.tab, panelLocale), {
        parse_mode: "HTML",
        reply_markup: createSettingsKeyboard(updated, parsed.tab, panelLocale),
      })
      .catch(() => {});
  });

  // Reset confirmation execution
  feature.callbackQuery("cfg:reset:do", async (ctx) => {
    const userId = ctx.from?.id;
    const chatId = ctx.chat?.id;
    if (!userId || !chatId || !deps.groupSettingsService) return;
    const locale = resolveLocale(ctx);

    if (!isGroupChat(ctx) || !(await isGroupAdmin(ctx, chatId, userId))) {
      await ctx.answerCallbackQuery({ text: t(locale, "settings.adminOnly"), show_alert: true });
      return;
    }

    const title = ctx.chat && "title" in ctx.chat ? ctx.chat.title : undefined;
    const reset = await deps.groupSettingsService.resetSettings(BigInt(chatId), title);
    const panelLocale = effectiveLocaleForSettings(ctx, reset.language);

    await ctx.answerCallbackQuery({ text: t(panelLocale, "settings.resetDoneAlert") });
    await ctx
      .editMessageText(formatSettingsTab(reset, "home", panelLocale), {
        parse_mode: "HTML",
        reply_markup: createSettingsKeyboard(reset, "home", panelLocale),
      })
      .catch(() => {});
  });

  // Close panel
  feature.callbackQuery("cfg:close", async (ctx) => {
    const userId = ctx.from?.id;
    const chatId = ctx.chat?.id;
    if (!userId || !chatId) return;
    const locale = resolveLocale(ctx);

    if (isGroupChat(ctx) && !(await isGroupAdmin(ctx, chatId, userId))) {
      await ctx.answerCallbackQuery({ text: t(locale, "settings.adminOnly"), show_alert: true });
      return;
    }

    await ctx.answerCallbackQuery({ text: t(locale, "settings.closedAlert") });
    await dismissMenuMessage(ctx, t(locale, "settings.closedMsg"));
  });

  feature.use(commandGroup.middleware());
  return feature;
}
