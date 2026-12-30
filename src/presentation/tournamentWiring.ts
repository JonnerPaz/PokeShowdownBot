import type { Bot } from "grammy";

import type { ArenaService } from "../features/arena/arena.service.js";
import { formatArenaBattleResult } from "../features/battle/battle.feature.js";
import { t } from "../features/common/i18n.js";
import type { GroupSettingsService } from "../features/settings/groupSettings.service.js";
import {
  formatChampionAnnouncement,
  formatMatchFinishedGroup,
  formatMatchReadyDm,
  formatMatchReadyGroup,
  formatPlayerUpNextDm,
  formatTournamentBracket,
} from "../features/tournament/tournament.format.js";
import {
  createMatchDmKeyboard,
  createMatchReadyKeyboard,
} from "../features/tournament/tournament.keyboards.js";
import type { TournamentService } from "../features/tournament/tournament.service.js";

import type { AppContext } from "./data/types.js";
import type { MetricsService } from "./services/metrics.service.js";

/**
 * Connects `ArenaService` lifecycle events to tournament progression, metrics,
 * and optional group-chat battle result announcements.
 */
export function wireArenaCallbacks(
  bot: Bot<AppContext>,
  arena: ArenaService,
  deps: {
    tournament: TournamentService | null;
    metrics: MetricsService;
    groupSettings: GroupSettingsService;
  },
): void {
  arena.setCallbacks({
    onBattleStarted: (room) => {
      if (room.tournamentId) {
        deps.tournament?.handleArenaBattleStarted(room);
      }
    },
    onFinished: async (room) => {
      deps.metrics.recordEvent("battle.finished");
      if (room.tournamentId) {
        await deps.tournament?.handleArenaRoomFinished(room);
        return;
      }
      if (room.chatId === null) return;
      const groupSettings = await deps.groupSettings
        .getSettings(BigInt(room.chatId))
        .catch(() => null);
      if (groupSettings && !groupSettings.announceBattleResults) {
        return;
      }
      const resultLocale =
        groupSettings?.language === "es" || groupSettings?.language === "en"
          ? groupSettings.language
          : (room.locale ?? "en");
      const text = formatArenaBattleResult(room, resultLocale);
      if (!text) return;
      await bot.api.sendMessage(room.chatId, text, { parse_mode: "HTML" });
    },
  });
}

/**
 * Connects `TournamentService` lifecycle events to Telegram group/DM
 * announcements and Arena deep-link buttons.
 */
export function wireTournamentCallbacks(
  bot: Bot<AppContext>,
  tournamentService: TournamentService,
): void {
  tournamentService.setCallbacks({
    onTournamentStarted: async (tournament) => {
      await bot.api
        .sendMessage(tournament.chatId, formatTournamentBracket(tournament), {
          parse_mode: "HTML",
        })
        .catch(() => {});
    },
    onRegistrationExpired: async (tournament) => {
      await bot.api
        .sendMessage(
          tournament.chatId,
          t(tournament.locale, "tournament.registrationExpired", { id: tournament.id }),
          { parse_mode: "HTML" },
        )
        .catch(() => {});
    },
    onMatchReady: async (tournament, match) => {
      if (!match.arenaRoomCode || match.playerAId === null || match.playerBId === null) return;
      const botUsername = bot.botInfo.username;
      const playerA = tournament.players.find((p) => p.telegramId === match.playerAId);
      const playerB = tournament.players.find((p) => p.telegramId === match.playerBId);
      const localeA = playerA?.locale ?? tournament.locale;
      const localeB = playerB?.locale ?? tournament.locale;
      await bot.api
        .sendMessage(tournament.chatId, formatMatchReadyGroup(tournament, match), {
          parse_mode: "HTML",
          reply_markup: createMatchReadyKeyboard(
            botUsername,
            match.arenaRoomCode,
            tournament,
            match,
          ),
        })
        .catch(() => {});
      await bot.api
        .sendMessage(
          match.playerAId,
          formatMatchReadyDm(tournament, match, match.playerBId, localeA),
          {
            parse_mode: "HTML",
            reply_markup: createMatchDmKeyboard(botUsername, match.arenaRoomCode, localeA),
          },
        )
        .catch(() => {});
      await bot.api
        .sendMessage(
          match.playerBId,
          formatMatchReadyDm(tournament, match, match.playerAId, localeB),
          {
            parse_mode: "HTML",
            reply_markup: createMatchDmKeyboard(botUsername, match.arenaRoomCode, localeB),
          },
        )
        .catch(() => {});
    },
    onMatchTimeoutNeedsAdmin: async (tournament, match) => {
      await bot.api
        .sendMessage(
          tournament.chatId,
          t(tournament.locale, "tournament.checkInTimeoutAdmin", {
            code: match.arenaRoomCode ?? match.id,
          }),
          { parse_mode: "HTML" },
        )
        .catch(() => {});
    },
    onMatchFinished: async (tournament, match) => {
      await bot.api
        .sendMessage(tournament.chatId, formatMatchFinishedGroup(tournament, match), {
          parse_mode: "HTML",
        })
        .catch(() => {});
    },
    onPlayerUpNext: async (tournament, winnerId, nextRoundIndex) => {
      const winner = tournament.players.find((p) => p.telegramId === winnerId);
      const winnerLocale = winner?.locale ?? tournament.locale;
      await bot.api
        .sendMessage(winnerId, formatPlayerUpNextDm(tournament, nextRoundIndex, winnerLocale), {
          parse_mode: "HTML",
        })
        .catch(() => {});
    },
    onChampion: async (tournament) => {
      await bot.api
        .sendMessage(tournament.chatId, formatChampionAnnouncement(tournament), {
          parse_mode: "HTML",
        })
        .catch(() => {});
    },
  });
}
