import { CommandGroup } from "@grammyjs/commands";
import { Composer, InlineKeyboard } from "grammy";

import type { BattleFormat } from "../../domain/battle/types.js";
import type { TeamPresetDataSource } from "../../domain/datasource/teamPreset.datasource.js";
import type { UserDataSource } from "../../domain/datasource/user.datasource.js";
import type { UserEntity } from "../../domain/entities/users.entity.js";
import type { AppContext } from "../../presentation/data/types.js";
import { isGroupChat } from "../common/chatHelper.js";
import { registerFeatureCommand } from "../common/commandHelper.js";
import { isGroupAdmin } from "../common/guards.js";
import { resolveLocale, t, type BotLocale, type MessageKey } from "../common/i18n.js";
import { registerTournamentDmHandlers } from "./tournament.dm.handlers.js";
import {
  formatDmTeamDeclarationPrompt,
  formatTournamentBracket,
  formatTournamentLobby,
} from "./tournament.format.js";
import {
  createDmTeamPickerKeyboard,
  createTournamentLobbyKeyboard,
  createTournamentSetupKeyboard,
} from "./tournament.keyboards.js";
import type { TournamentService } from "./tournament.service.js";
import { TournamentError, type Tournament } from "./tournament.types.js";

export interface TournamentFeatureDeps {
  userDataSource: UserDataSource;
  teamPresetDataSource?: TeamPresetDataSource | undefined;
  tournamentService?: TournamentService | null | undefined;
  webAppUrl?: string | undefined;
}

function translateTournamentError(
  err: unknown,
  locale: BotLocale,
  fallbackKey: MessageKey,
): string {
  if (err instanceof TournamentError) {
    if (locale === "en") return err.message;
    const key = `tournament.err.${err.code}` as MessageKey;
    return t(locale, key);
  }
  return t(locale, fallbackKey);
}

function parseCreateArgs(args: string[]): { maxPlayers?: number; format?: BattleFormat } | null {
  let maxPlayers: number | undefined;
  let format: BattleFormat | undefined;

  for (const token of args) {
    const lower = token.toLowerCase();
    if (lower === "4" || lower === "8") {
      maxPlayers = Number(lower);
    } else if (lower === "3v3" || lower === "6v6") {
      format = lower;
    } else {
      return null;
    }
  }

  return {
    ...(maxPlayers !== undefined ? { maxPlayers } : {}),
    ...(format !== undefined ? { format } : {}),
  };
}

async function sendDmTeamDeclaration(
  ctx: AppContext,
  deps: TournamentFeatureDeps,
  tournament: Tournament,
  user: UserEntity,
  userId: number,
  locale: BotLocale,
): Promise<boolean> {
  const presets =
    deps.teamPresetDataSource && user.id !== null
      ? await deps.teamPresetDataSource.findByUserId(user.id)
      : [];
  const text = formatDmTeamDeclarationPrompt(tournament, user, presets, locale);
  const reply_markup = createDmTeamPickerKeyboard(tournament.id, presets, locale);

  try {
    await ctx.api.sendMessage(userId, text, {
      parse_mode: "Markdown",
      reply_markup,
    });
    return true;
  } catch {
    return false;
  }
}

async function refreshGroupLobbyMessage(ctx: AppContext, tournament: Tournament): Promise<void> {
  if (!tournament.messageId) return;
  const text = formatTournamentLobby(tournament);
  const reply_markup = createTournamentLobbyKeyboard(tournament, ctx.me.username);
  await ctx.api
    .editMessageText(tournament.chatId, tournament.messageId, text, {
      parse_mode: "Markdown",
      reply_markup,
    })
    .catch(() => {});
}

export function createTournamentFeature(deps: TournamentFeatureDeps): Composer<AppContext> {
  const feature = new Composer<AppContext>();
  const commandGroup = new CommandGroup<AppContext>();

  // DM deep-link & team declaration flows
  registerTournamentDmHandlers(feature, deps, {
    translateTournamentError,
    refreshGroupLobbyMessage,
  });

  // Main /tournament (/torneo) command
  registerFeatureCommand(commandGroup, "TOURNAMENT", async (ctx) => {
    const locale = resolveLocale(ctx);

    if (!deps.tournamentService || !deps.webAppUrl) {
      await ctx.reply(t(locale, "tournament.requiresMiniApp"));
      return;
    }

    const userId = ctx.from?.id;
    if (!userId) return;

    if (!isGroupChat(ctx)) {
      await ctx.reply(t(locale, "tournament.groupOnly"), { parse_mode: "Markdown" });
      return;
    }

    if (ctx.groupSettings?.tournamentsEnabled === false) {
      await ctx.reply(t(locale, "settings.disabled.tournaments"), { parse_mode: "Markdown" });
      return;
    }

    const chatId = ctx.chat!.id;
    const args = (ctx.message?.text ?? "").trim().split(/\s+/).slice(1);
    const sub = args[0]?.toLowerCase() ?? "";
    const active = deps.tournamentService.getActiveForChat(chatId);

    if (sub === "status" || sub === "estado") {
      if (!active) {
        await ctx.reply(t(locale, "tournament.noActiveStatus"));
        return;
      }
      if (active.status === "registration") {
        await ctx.reply(formatTournamentLobby(active), {
          parse_mode: "Markdown",
          reply_markup: createTournamentLobbyKeyboard(active, ctx.me.username),
        });
      } else {
        await ctx.reply(formatTournamentBracket(active), { parse_mode: "Markdown" });
      }
      return;
    }

    if (sub === "cancel" || sub === "cancelar") {
      if (!(await isGroupAdmin(ctx, chatId, userId))) {
        await ctx.reply(t(locale, "tournament.adminOnly"));
        return;
      }
      if (!active) {
        await ctx.reply(t(locale, "tournament.noActiveCancel"));
        return;
      }
      await deps.tournamentService.cancelTournament(active.id);
      await ctx.reply(t(active.locale, "tournament.cancelledByAdmin", { id: active.id }), {
        parse_mode: "Markdown",
      });
      return;
    }

    if (sub === "start" || sub === "iniciar") {
      if (!(await isGroupAdmin(ctx, chatId, userId))) {
        await ctx.reply(t(locale, "tournament.adminOnly"));
        return;
      }
      if (!active) {
        await ctx.reply(t(locale, "tournament.noActiveStart"));
        return;
      }
      if (active.creatorTelegramId !== userId) {
        await ctx.reply(t(locale, "tournament.creatorOnlyStart"));
        return;
      }
      try {
        const started = await deps.tournamentService.startTournament(active.id);
        await ctx.reply(formatTournamentBracket(started), { parse_mode: "Markdown" });
      } catch (err) {
        await ctx.reply(translateTournamentError(err, locale, "tournament.startFailed"));
      }
      return;
    }

    if (active) {
      if (active.status === "registration") {
        await ctx.reply(formatTournamentLobby(active), {
          parse_mode: "Markdown",
          reply_markup: createTournamentLobbyKeyboard(active, ctx.me.username),
        });
      } else {
        await ctx.reply(formatTournamentBracket(active), { parse_mode: "Markdown" });
      }
      return;
    }

    if (!(await isGroupAdmin(ctx, chatId, userId))) {
      await ctx.reply(t(locale, "tournament.adminOnly"));
      return;
    }

    if (args.length === 0) {
      await ctx.reply(t(locale, "tournament.hostPrompt"), {
        parse_mode: "Markdown",
        reply_markup: createTournamentSetupKeyboard(userId, locale),
      });
      return;
    }

    const parsedArgs = parseCreateArgs(args);
    if (!parsedArgs) {
      await ctx.reply(t(locale, "tournament.usage"), {
        parse_mode: "Markdown",
      });
      return;
    }

    try {
      const chatTitle = "title" in ctx.chat! ? ctx.chat.title : null;
      const defaultFormat = ctx.groupSettings?.defaultTournamentFormat ?? "3v3";
      const rewardTier = ctx.groupSettings?.tournamentRewardTier ?? "standard";
      const tournament = deps.tournamentService.createTournament({
        chatId,
        chatTitle,
        creatorTelegramId: userId,
        maxPlayers: parsedArgs.maxPlayers ?? 4,
        format: parsedArgs.format ?? defaultFormat,
        locale,
        rewardTier,
      });
      const sent = await ctx.reply(formatTournamentLobby(tournament), {
        parse_mode: "Markdown",
        reply_markup: createTournamentLobbyKeyboard(tournament, ctx.me.username),
      });
      deps.tournamentService.setLobbyMessageId(tournament.id, sent.message_id);
    } catch (err) {
      await ctx.reply(translateTournamentError(err, locale, "tournament.createFailed"));
    }
  });

  // Admin setup picker callback
  feature.callbackQuery(/^tny:create:(4|8):(3v3|6v6):(\d+)$/, async (ctx) => {
    const size = Number(ctx.match[1]) as 4 | 8;
    const format = ctx.match[2] as BattleFormat;
    const callerId = ctx.from?.id;
    const chatId = ctx.chat?.id;
    if (!callerId || !chatId || !deps.tournamentService) return;
    const locale = resolveLocale(ctx);

    if (!(await isGroupAdmin(ctx, chatId, callerId))) {
      await ctx.answerCallbackQuery({ text: t(locale, "tournament.adminOnly"), show_alert: true });
      return;
    }

    if (ctx.groupSettings?.tournamentsEnabled === false) {
      await ctx.answerCallbackQuery({
        text: t(locale, "settings.disabled.tournaments"),
        show_alert: true,
      });
      return;
    }

    try {
      const chatTitle = ctx.chat && "title" in ctx.chat ? ctx.chat.title : null;
      const rewardTier = ctx.groupSettings?.tournamentRewardTier ?? "standard";
      const tournament = deps.tournamentService.createTournament({
        chatId,
        chatTitle,
        creatorTelegramId: callerId,
        maxPlayers: size,
        format,
        locale,
        rewardTier,
      });
      await ctx.answerCallbackQuery({ text: t(locale, "tournament.createdAlert") });
      const msg = await ctx.editMessageText(formatTournamentLobby(tournament), {
        parse_mode: "Markdown",
        reply_markup: createTournamentLobbyKeyboard(tournament, ctx.me.username),
      });
      if (typeof msg === "object" && msg && "message_id" in msg) {
        deps.tournamentService.setLobbyMessageId(tournament.id, msg.message_id);
      } else if (ctx.callbackQuery.message?.message_id) {
        deps.tournamentService.setLobbyMessageId(
          tournament.id,
          ctx.callbackQuery.message.message_id,
        );
      }
    } catch (err) {
      await ctx.answerCallbackQuery({
        text: translateTournamentError(err, locale, "tournament.createFailed"),
        show_alert: true,
      });
    }
  });

  // Join tournament callback
  feature.callbackQuery(/^tny:join:([a-zA-Z0-9_-]+)$/, async (ctx) => {
    const tournamentId = ctx.match[1]!;
    const userId = ctx.from?.id;
    if (!userId || !deps.tournamentService) return;
    const locale = resolveLocale(ctx);

    const user = await deps.userDataSource.findUserByTelegramId(userId);
    if (!user) {
      await ctx.answerCallbackQuery({
        text: t(locale, "tournament.registerInDmAlert"),
        show_alert: true,
      });
      return;
    }

    try {
      deps.tournamentService.joinTournament(tournamentId, user, locale);
      const tournament = deps.tournamentService.getTournament(tournamentId)!;
      const dmSent = await sendDmTeamDeclaration(ctx, deps, tournament, user, userId, locale);

      await ctx.answerCallbackQuery({
        text: dmSent
          ? t(locale, "tournament.joinedDmSentAlert")
          : t(locale, "tournament.joinedDmFallbackAlert"),
        show_alert: true,
      });
      await refreshGroupLobbyMessage(ctx, tournament);
    } catch (err) {
      await ctx.answerCallbackQuery({
        text: translateTournamentError(err, locale, "tournament.joinFailed"),
        show_alert: true,
      });
    }
  });

  // Leave tournament callback
  feature.callbackQuery(/^tny:leave:([a-zA-Z0-9_-]+)$/, async (ctx) => {
    const tournamentId = ctx.match[1]!;
    const userId = ctx.from?.id;
    if (!userId || !deps.tournamentService) return;
    const locale = resolveLocale(ctx);

    try {
      const tournament = deps.tournamentService.leaveTournament(tournamentId, userId);
      await ctx.answerCallbackQuery({ text: t(locale, "tournament.leftAlert") });
      await refreshGroupLobbyMessage(ctx, tournament);
    } catch (err) {
      await ctx.answerCallbackQuery({
        text: translateTournamentError(err, locale, "tournament.leaveFailed"),
        show_alert: true,
      });
    }
  });

  // Admin start tournament callback
  feature.callbackQuery(/^tny:start:([a-zA-Z0-9_-]+)$/, async (ctx) => {
    const tournamentId = ctx.match[1]!;
    const userId = ctx.from?.id;
    const chatId = ctx.chat?.id;
    if (!userId || !chatId || !deps.tournamentService) return;
    const locale = resolveLocale(ctx);

    if (!(await isGroupAdmin(ctx, chatId, userId))) {
      await ctx.answerCallbackQuery({ text: t(locale, "tournament.adminOnly"), show_alert: true });
      return;
    }

    const existing = deps.tournamentService.getTournament(tournamentId);
    if (existing && existing.creatorTelegramId !== userId) {
      await ctx.answerCallbackQuery({
        text: t(locale, "tournament.creatorOnlyStart"),
        show_alert: true,
      });
      return;
    }

    try {
      const started = await deps.tournamentService.startTournament(tournamentId);
      await ctx.answerCallbackQuery({ text: t(locale, "tournament.startedAlert") });
      await ctx
        .editMessageText(formatTournamentBracket(started), {
          parse_mode: "Markdown",
          reply_markup: new InlineKeyboard(),
        })
        .catch(() => {});
    } catch (err) {
      await ctx.answerCallbackQuery({
        text: translateTournamentError(err, locale, "tournament.startAlertFailed"),
        show_alert: true,
      });
    }
  });

  // Admin cancel tournament callback
  feature.callbackQuery(/^tny:cancel:([a-zA-Z0-9_-]+)$/, async (ctx) => {
    const tournamentId = ctx.match[1]!;
    const userId = ctx.from?.id;
    const chatId = ctx.chat?.id;
    if (!userId || !chatId || !deps.tournamentService) return;
    const locale = resolveLocale(ctx);

    if (!(await isGroupAdmin(ctx, chatId, userId))) {
      await ctx.answerCallbackQuery({ text: t(locale, "tournament.adminOnly"), show_alert: true });
      return;
    }

    try {
      const cancelled = await deps.tournamentService.cancelTournament(tournamentId);
      await ctx.answerCallbackQuery({ text: t(locale, "tournament.cancelledAlert") });
      await ctx
        .editMessageText(t(cancelled.locale, "tournament.cancelledByAdmin", { id: cancelled.id }), {
          parse_mode: "Markdown",
          reply_markup: new InlineKeyboard(),
        })
        .catch(() => {});
    } catch (err) {
      await ctx.answerCallbackQuery({
        text: translateTournamentError(err, locale, "tournament.cancelFailed"),
        show_alert: true,
      });
    }
  });

  // Group Admin: Walkover override for a stuck/no-show match
  feature.callbackQuery(/^tny:wo:([a-zA-Z0-9_-]+):([^:]+):(\d+)$/, async (ctx) => {
    const tournamentId = ctx.match[1]!;
    const matchId = ctx.match[2]!;
    const winnerId = Number(ctx.match[3]);
    const callerId = ctx.from?.id;
    const chatId = ctx.chat?.id;
    if (!callerId || !chatId || !deps.tournamentService) return;
    const locale = resolveLocale(ctx);

    if (!(await isGroupAdmin(ctx, chatId, callerId))) {
      await ctx.answerCallbackQuery({ text: t(locale, "tournament.adminOnly"), show_alert: true });
      return;
    }

    try {
      await deps.tournamentService.adminWalkover(tournamentId, matchId, winnerId);
      await ctx.answerCallbackQuery({ text: t(locale, "tournament.walkoverRecorded") });
      await ctx.editMessageReplyMarkup({ reply_markup: new InlineKeyboard() }).catch(() => {});
    } catch (err) {
      await ctx.answerCallbackQuery({
        text: translateTournamentError(err, locale, "tournament.walkoverFailed"),
        show_alert: true,
      });
    }
  });

  feature.use(commandGroup.middleware());
  return feature;
}
