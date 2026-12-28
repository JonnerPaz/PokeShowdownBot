import { InlineKeyboard, type Composer } from "grammy";

import type { UserEntity } from "../../domain/entities/users.entity.js";
import type { AppContext } from "../../presentation/data/types.js";
import { maxTeamSizeForFormat } from "../arena/arena.service.js";
import { isGroupChat } from "../common/chatHelper.js";
import { resolveLocale, t, type BotLocale, type MessageKey } from "../common/i18n.js";
import { escapeMarkdown } from "../common/stringHelper.js";
import type { TournamentFeatureDeps } from "./tournament.feature.js";
import { formatDmCustomTeamPrompt, formatDmTeamDeclarationPrompt } from "./tournament.format.js";
import { createDmCustomTeamKeyboard, createDmTeamPickerKeyboard } from "./tournament.keyboards.js";
import type { Tournament } from "./tournament.types.js";

export interface TournamentDmHandlerHelpers {
  translateTournamentError: (err: unknown, locale: BotLocale, fallbackKey: MessageKey) => string;
  refreshGroupLobbyMessage: (ctx: AppContext, tournament: Tournament) => Promise<void>;
}

const CUSTOM_DRAFT_TTL_MS = 30 * 60_000;

/**
 * Registers all private-chat (DM) tournament team declaration handlers:
 * `/start tourney_<id>` deep-link entry, party/preset/custom team locking,
 * and custom team picker pagination/toggle callbacks.
 */
export function registerTournamentDmHandlers(
  feature: Composer<AppContext>,
  deps: TournamentFeatureDeps,
  helpers: TournamentDmHandlerHelpers,
): void {
  const { translateTournamentError, refreshGroupLobbyMessage } = helpers;

  // TTL-bounded custom team drafts keyed by `${tournamentId}:${userId}` so
  // abandoned DM pickers cannot accumulate indefinitely in memory.
  const customDrafts = new Map<string, { ids: number[]; updatedAt: number }>();

  const pruneCustomDrafts = (now: number): void => {
    for (const [key, draft] of customDrafts) {
      if (now - draft.updatedAt >= CUSTOM_DRAFT_TTL_MS) {
        customDrafts.delete(key);
      }
    }
  };

  /**
   * Shared team-lock commit path used by party, preset, and custom DM flows.
   */
  async function commitTeamLock(params: {
    ctx: AppContext;
    tournament: Tournament;
    user: UserEntity;
    pokemonIds: number[];
    teamLabel: string;
    fallbackLabel?: string;
    successAlert: string;
    errorFallbackKey: MessageKey;
    onSuccess?: () => void;
    locale: BotLocale;
  }): Promise<void> {
    const {
      ctx,
      tournament,
      user,
      pokemonIds,
      teamLabel,
      fallbackLabel,
      successAlert,
      errorFallbackKey,
      onSuccess,
      locale,
    } = params;

    try {
      const player = await deps.tournamentService!.lockPlayerTeam(
        tournament.id,
        user,
        pokemonIds,
        teamLabel,
      );
      onSuccess?.();
      await ctx.answerCallbackQuery({ text: successAlert });
      await ctx
        .editMessageText(
          t(locale, "tournament.teamLockedMessage", {
            label: escapeMarkdown(player.teamLabel ?? fallbackLabel ?? teamLabel),
            count: pokemonIds.length,
            id: tournament.id,
          }),
          { parse_mode: "Markdown", reply_markup: new InlineKeyboard() },
        )
        .catch(() => {});
      await refreshGroupLobbyMessage(ctx, tournament);
    } catch (err) {
      await ctx.answerCallbackQuery({
        text: translateTournamentError(err, locale, errorFallbackKey),
        show_alert: true,
      });
    }
  }

  // Intercept `/start tourney_<id>` deep links in DM before authFeature's `/start`
  feature.command("start", async (ctx, next) => {
    const payload = ctx.match?.trim() ?? "";
    if (!payload.startsWith("tourney_") || isGroupChat(ctx)) {
      await next();
      return;
    }

    const tournamentId = payload.slice("tourney_".length).trim();
    const userId = ctx.from?.id;
    if (!userId || !deps.tournamentService) return;
    const locale = resolveLocale(ctx);

    const tournament = deps.tournamentService.getTournament(tournamentId);
    if (!tournament || tournament.status !== "registration") {
      await ctx.reply(t(locale, "tournament.noLongerAccepting"));
      return;
    }

    const user = await deps.userDataSource.findUserByTelegramId(userId);
    if (!user) {
      await ctx.reply(t(locale, "battle.notRegistered"));
      return;
    }

    const isJoined = tournament.players.some((p) => p.telegramId === userId);
    if (!isJoined) {
      try {
        deps.tournamentService.joinTournament(tournament.id, user, locale);
        await refreshGroupLobbyMessage(ctx, tournament);
      } catch (err) {
        await ctx.reply(translateTournamentError(err, locale, "tournament.joinFailed"));
        return;
      }
    } else {
      deps.tournamentService.setPlayerLocale(tournament.id, userId, locale);
    }

    const presets =
      deps.teamPresetDataSource && user.id !== null
        ? await deps.teamPresetDataSource.findByUserId(user.id)
        : [];

    await ctx.reply(formatDmTeamDeclarationPrompt(tournament, user, presets, locale), {
      parse_mode: "Markdown",
      reply_markup: createDmTeamPickerKeyboard(tournament.id, presets, locale),
    });
  });

  // DM: Lock Current Active Party
  feature.callbackQuery(/^tny:dm:party:([a-zA-Z0-9_-]+)$/, async (ctx) => {
    const tournamentId = ctx.match[1]!;
    const userId = ctx.from?.id;
    if (!userId || !deps.tournamentService) return;
    const locale = resolveLocale(ctx);

    const tournament = deps.tournamentService.getTournament(tournamentId);
    if (!tournament) {
      await ctx.answerCallbackQuery({
        text: t(locale, "tournament.notFoundOrExpired"),
        show_alert: true,
      });
      return;
    }

    const user = await deps.userDataSource.findUserByTelegramId(userId);
    if (!user) {
      await ctx.answerCallbackQuery({
        text: t(locale, "tournament.notRegisteredAlert"),
        show_alert: true,
      });
      return;
    }

    deps.tournamentService.setPlayerLocale(tournamentId, userId, locale);

    const maxSize = maxTeamSizeForFormat(tournament.format);
    const pokemonIds = user.party
      .map((p) => p.id)
      .filter((id): id is number => id !== null)
      .slice(0, maxSize);

    await commitTeamLock({
      ctx,
      tournament,
      user,
      pokemonIds,
      teamLabel: t(locale, "tournament.labelActiveParty"),
      successAlert: t(locale, "tournament.teamLockedAlert"),
      errorFallbackKey: "tournament.lockFailed",
      locale,
    });
  });

  // DM: Lock Saved Team Preset
  feature.callbackQuery(/^tny:dm:preset:([a-zA-Z0-9_-]+):(\d+)$/, async (ctx) => {
    const tournamentId = ctx.match[1]!;
    const presetId = Number(ctx.match[2]);
    const userId = ctx.from?.id;
    if (!userId || !deps.tournamentService || !deps.teamPresetDataSource) return;
    const locale = resolveLocale(ctx);

    const tournament = deps.tournamentService.getTournament(tournamentId);
    if (!tournament) {
      await ctx.answerCallbackQuery({
        text: t(locale, "tournament.notFoundOrExpired"),
        show_alert: true,
      });
      return;
    }

    const user = await deps.userDataSource.findUserByTelegramId(userId);
    if (!user || user.id === null) {
      await ctx.answerCallbackQuery({
        text: t(locale, "tournament.notRegisteredAlert"),
        show_alert: true,
      });
      return;
    }

    deps.tournamentService.setPlayerLocale(tournamentId, userId, locale);

    const preset = await deps.teamPresetDataSource.findById(presetId, user.id);
    if (!preset) {
      await ctx.answerCallbackQuery({
        text: t(locale, "tournament.presetNotFound"),
        show_alert: true,
      });
      return;
    }

    const maxSize = maxTeamSizeForFormat(tournament.format);
    const pokemonIds = preset.pokemonIds.slice(0, maxSize);

    await commitTeamLock({
      ctx,
      tournament,
      user,
      pokemonIds,
      teamLabel: t(locale, "tournament.labelPreset", { name: preset.name }),
      fallbackLabel: preset.name,
      successAlert: t(locale, "tournament.presetLockedAlert", { name: preset.name }),
      errorFallbackKey: "tournament.lockPresetFailed",
      locale,
    });
  });

  // DM: Open custom team picker
  feature.callbackQuery(/^tny:dm:pick:([a-zA-Z0-9_-]+)$/, async (ctx) => {
    const tournamentId = ctx.match[1]!;
    const userId = ctx.from?.id;
    if (!userId || !deps.tournamentService) return;
    const locale = resolveLocale(ctx);

    const tournament = deps.tournamentService.getTournament(tournamentId);
    customDrafts.delete(`${tournamentId}:${userId}`);
    if (!tournament || tournament.status !== "registration") {
      await ctx.answerCallbackQuery({
        text: t(locale, "tournament.declarationClosed"),
        show_alert: true,
      });
      return;
    }

    const user = await deps.userDataSource.findUserByTelegramId(userId);
    if (!user || user.party.length === 0) {
      await ctx.answerCallbackQuery({
        text: t(locale, "tournament.activePartyEmpty"),
        show_alert: true,
      });
      return;
    }

    deps.tournamentService.setPlayerLocale(tournamentId, userId, locale);

    const draftKey = `${tournamentId}:${userId}`;
    const selectedIds = customDrafts.get(draftKey)?.ids ?? [];
    const maxSize = maxTeamSizeForFormat(tournament.format);

    await ctx.answerCallbackQuery();
    await ctx
      .editMessageText(formatDmCustomTeamPrompt(tournament, user, selectedIds, maxSize, locale), {
        parse_mode: "Markdown",
        reply_markup: createDmCustomTeamKeyboard(
          tournamentId,
          user.party,
          selectedIds,
          maxSize,
          locale,
        ),
      })
      .catch(() => {});
  });

  // DM: Toggle a Pokémon in the custom team picker
  feature.callbackQuery(/^tny:dm:tog:([a-zA-Z0-9_-]+):(\d+)$/, async (ctx) => {
    const tournamentId = ctx.match[1]!;
    const pokemonId = Number(ctx.match[2]);
    const userId = ctx.from?.id;
    if (!userId || !deps.tournamentService) return;
    const locale = resolveLocale(ctx);

    const tournament = deps.tournamentService.getTournament(tournamentId);
    if (!tournament || tournament.status !== "registration") {
      await ctx.answerCallbackQuery({
        text: t(locale, "tournament.declarationClosed"),
        show_alert: true,
      });
      return;
    }

    const user = await deps.userDataSource.findUserByTelegramId(userId);
    if (!user) return;

    const maxSize = maxTeamSizeForFormat(tournament.format);
    const draftKey = `${tournamentId}:${userId}`;
    const current = [...(customDrafts.get(draftKey)?.ids ?? [])];
    const existingIdx = current.indexOf(pokemonId);

    if (existingIdx !== -1) {
      current.splice(existingIdx, 1);
    } else if (current.length < maxSize) {
      current.push(pokemonId);
    } else {
      await ctx.answerCallbackQuery({
        text: t(locale, "tournament.maxPickAlert", {
          maxSize,
          format: tournament.format.toUpperCase(),
        }),
        show_alert: true,
      });
      return;
    }

    const now = Date.now();
    pruneCustomDrafts(now);
    customDrafts.set(draftKey, { ids: current, updatedAt: now });
    await ctx.answerCallbackQuery();
    await ctx
      .editMessageText(formatDmCustomTeamPrompt(tournament, user, current, maxSize, locale), {
        parse_mode: "Markdown",
        reply_markup: createDmCustomTeamKeyboard(
          tournamentId,
          user.party,
          current,
          maxSize,
          locale,
        ),
      })
      .catch(() => {});
  });

  // DM: Confirm & lock custom team selection
  feature.callbackQuery(/^tny:dm:confirm:([a-zA-Z0-9_-]+)$/, async (ctx) => {
    const tournamentId = ctx.match[1]!;
    const userId = ctx.from?.id;
    if (!userId || !deps.tournamentService) return;
    const locale = resolveLocale(ctx);

    const tournament = deps.tournamentService.getTournament(tournamentId);
    if (!tournament) {
      await ctx.answerCallbackQuery({
        text: t(locale, "tournament.notFoundOrExpired"),
        show_alert: true,
      });
      return;
    }

    const user = await deps.userDataSource.findUserByTelegramId(userId);
    if (!user) return;

    deps.tournamentService.setPlayerLocale(tournamentId, userId, locale);

    const draftKey = `${tournamentId}:${userId}`;
    const selectedIds = customDrafts.get(draftKey)?.ids ?? [];
    if (selectedIds.length === 0) {
      await ctx.answerCallbackQuery({
        text: t(locale, "tournament.pickAtLeastOne"),
        show_alert: true,
      });
      return;
    }

    await commitTeamLock({
      ctx,
      tournament,
      user,
      pokemonIds: selectedIds,
      teamLabel: t(locale, "tournament.labelCustomSelection"),
      successAlert: t(locale, "tournament.customTeamLockedAlert"),
      errorFallbackKey: "tournament.lockCustomFailed",
      onSuccess: () => customDrafts.delete(draftKey),
      locale,
    });
  });

  // DM: Back from custom team picker to main declaration menu
  feature.callbackQuery(/^tny:dm:back:([a-zA-Z0-9_-]+)$/, async (ctx) => {
    const tournamentId = ctx.match[1]!;
    const userId = ctx.from?.id;
    if (!userId || !deps.tournamentService) return;
    const locale = resolveLocale(ctx);

    const tournament = deps.tournamentService.getTournament(tournamentId);
    customDrafts.delete(`${tournamentId}:${userId}`);
    if (!tournament || tournament.status !== "registration") {
      await ctx.answerCallbackQuery({
        text: t(locale, "tournament.declarationClosed"),
        show_alert: true,
      });
      return;
    }

    const user = await deps.userDataSource.findUserByTelegramId(userId);
    if (!user) return;

    const presets =
      deps.teamPresetDataSource && user.id !== null
        ? await deps.teamPresetDataSource.findByUserId(user.id)
        : [];

    await ctx.answerCallbackQuery();
    await ctx
      .editMessageText(formatDmTeamDeclarationPrompt(tournament, user, presets, locale), {
        parse_mode: "Markdown",
        reply_markup: createDmTeamPickerKeyboard(tournament.id, presets, locale),
      })
      .catch(() => {});
  });
}
