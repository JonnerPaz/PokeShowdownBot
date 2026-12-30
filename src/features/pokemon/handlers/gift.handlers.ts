import { type Composer, InlineKeyboard } from "grammy";

import { MAX_USER_POKEMONS } from "../../../domain/data/constants.js";
import type { PokemonEntity, UserEntity } from "../../../domain/entities/index.js";
import { PokemonStorageFullError } from "../../../domain/errors/storageLimit.error.js";
import { getPokemonLevel } from "../../../domain/pokemon/helpers.js";
import type { AppContext } from "../../../presentation/data/types.js";
import {
  escapeHtml,
  isGroupChat,
  registerFeatureCommand,
  resolveLocale,
  t,
} from "../../common/index.js";
import { findTradePokemon, formatTradePokemonLabel } from "../pokemon.catch.js";
import * as tradeGift from "../tradeGift.service.js";

import type { PokemonFeatureRuntime } from "./runtime.js";

export function registerGiftHandlers(
  feature: Composer<AppContext>,
  rt: PokemonFeatureRuntime,
): void {
  const { deps, commandGroup, giftSessionStore } = rt;

  // Stateless /gift (/regalar) command (dual confirmation, 5 gifts / 24h)
  registerFeatureCommand(commandGroup, "GIFT", async (ctx) => {
    const locale = resolveLocale(ctx);
    const donorId = ctx.from?.id;
    if (!donorId || !ctx.chat) return;

    if (!isGroupChat(ctx)) {
      await ctx.reply(t(locale, "gift.groupOnly"), { parse_mode: "HTML" });
      return;
    }

    const group = await rt.resolveGroup(ctx);
    if (group && !group.tradesEnabled) {
      await ctx.reply(t(locale, "settings.disabled.trades"), { parse_mode: "HTML" });
      return;
    }

    const donor = await deps.userDataSource.findUserByTelegramId(donorId);
    if (!donor) {
      await ctx.reply(t(locale, "pokemon.notRegisteredJourney"));
      return;
    }

    if (donor.pokemons.length <= 1) {
      await ctx.reply(t(locale, "gift.lonePokemonGuard"));
      return;
    }

    const remainingDaily = giftSessionStore.getRemainingDailyGifts(donorId);
    if (remainingDaily <= 0) {
      await ctx.reply(t(locale, "gift.dailyLimitReached", { limit: tradeGift.GIFT_DAILY_LIMIT }));
      return;
    }

    const parsed = tradeGift.parsePartnerAndPokemonArgs(ctx.message?.text ?? "");
    const replyFrom = ctx.message?.reply_to_message?.from;
    let recipient: UserEntity | null;

    if (replyFrom && !parsed.targetUsername) {
      if (replyFrom.is_bot) {
        await ctx.reply(t(locale, "gift.cannotBot"));
        return;
      }
      if (replyFrom.id === donorId) {
        await ctx.reply(t(locale, "gift.cannotSelf"));
        return;
      }
      recipient = await deps.userDataSource.findUserByTelegramId(replyFrom.id);
      if (!recipient) {
        const display = replyFrom.username ?? replyFrom.first_name ?? "trainer";
        await ctx.reply(
          t(locale, "gift.recipientNotRegistered", { username: escapeHtml(display) }),
          { parse_mode: "HTML" },
        );
        return;
      }
    } else if (parsed.targetUsername) {
      if (parsed.targetUsername === donor.username.toLowerCase()) {
        await ctx.reply(t(locale, "gift.cannotSelf"));
        return;
      }
      recipient = await deps.userDataSource.findUserByUsername(parsed.targetUsername);
      if (!recipient) {
        await ctx.reply(
          t(locale, "gift.recipientNotRegistered", {
            username: escapeHtml(parsed.targetUsername),
          }),
          { parse_mode: "HTML" },
        );
        return;
      }
    } else {
      await ctx.reply(t(locale, "gift.usage"), { parse_mode: "HTML" });
      return;
    }

    if (!recipient.telegramId) {
      await ctx.reply(
        t(locale, "gift.recipientNotRegistered", { username: escapeHtml(recipient.username) }),
        { parse_mode: "HTML" },
      );
      return;
    }

    let initialPokemon: PokemonEntity | undefined;
    if (parsed.pokemonQuery) {
      const matched = findTradePokemon(donor.pokemons, parsed.pokemonQuery);
      if (!matched || matched.id === null) {
        await ctx.reply(t(locale, "pokemon.dontHavePokemon"));
        return;
      }
      initialPokemon = matched;
    }

    const session = giftSessionStore.create({
      chatId: ctx.chat.id,
      donorId,
      donorUsername: donor.username,
      recipientId: Number(recipient.telegramId),
      recipientUsername: recipient.username,
      locale,
      initialPokemon,
    });

    if (initialPokemon) {
      await ctx.reply(tradeGift.formatGiftConfirmMessage(session, locale), {
        parse_mode: "HTML",
        reply_markup: tradeGift.createGiftConfirmKeyboard(session, locale),
      });
      return;
    }

    await ctx.reply(tradeGift.formatGiftPickMessage(session, donor, remainingDaily, locale), {
      parse_mode: "HTML",
      reply_markup: tradeGift.createGiftPickKeyboard(session, donor, locale),
    });
  });

  // Stateless /gift callbacks (gf:*)
  feature.callbackQuery(/^gf:(pk|pg|cf|cx|noop):([a-f0-9]+)(?::(\d+))?$/, async (ctx) => {
    const action = ctx.match[1] as "pk" | "pg" | "cf" | "cx" | "noop";
    const giftId = ctx.match[2]!;
    const arg = ctx.match[3] ? Number(ctx.match[3]) : undefined;
    const callerId = ctx.from?.id;
    const fallbackLocale = resolveLocale(ctx);
    if (!callerId) return;

    if (action === "noop") {
      await ctx.answerCallbackQuery();
      return;
    }

    const session = giftSessionStore.get(giftId);
    if (!session) {
      await ctx.answerCallbackQuery({
        text: t(fallbackLocale, "gift.expiredAlert"),
        show_alert: true,
      });
      await ctx.editMessageReplyMarkup({ reply_markup: new InlineKeyboard() }).catch(() => {});
      return;
    }

    const locale = session.locale;

    if (action === "cx") {
      if (callerId !== session.donorId && callerId !== session.recipientId) {
        await ctx.answerCallbackQuery({ text: t(locale, "gift.notYoursAlert"), show_alert: true });
        return;
      }
      if (session.isExecuting) {
        await ctx.answerCallbackQuery({
          text: t(locale, "gift.alreadyBusyAlert"),
          show_alert: false,
        });
        return;
      }
      giftSessionStore.delete(giftId);
      await ctx.answerCallbackQuery({ text: t(locale, "gift.cancelledAlert") });
      await ctx
        .editMessageText(t(locale, "gift.cancelledMsg"), {
          parse_mode: "HTML",
          reply_markup: new InlineKeyboard(),
        })
        .catch(() => {});
      return;
    }

    if (action === "pg" || action === "pk") {
      if (session.status !== "pick_pokemon") {
        await ctx.answerCallbackQuery({ text: t(locale, "gift.expiredAlert"), show_alert: true });
        return;
      }
      if (callerId !== session.donorId) {
        await ctx.answerCallbackQuery({ text: t(locale, "gift.notYoursAlert"), show_alert: true });
        return;
      }

      const donor = await deps.userDataSource.findUserByTelegramId(callerId);
      if (!donor) return;

      if (action === "pg") {
        const totalPages = Math.max(
          1,
          Math.ceil(donor.pokemons.length / tradeGift.TRADE_GIFT_PAGE_SIZE),
        );
        const targetPage = arg ?? 0;
        session.page = ((targetPage % totalPages) + totalPages) % totalPages;
        giftSessionStore.touch(session);
        const remainingDaily = giftSessionStore.getRemainingDailyGifts(callerId);
        await ctx.answerCallbackQuery();
        await ctx
          .editMessageText(
            tradeGift.formatGiftPickMessage(session, donor, remainingDaily, locale),
            {
              parse_mode: "HTML",
              reply_markup: tradeGift.createGiftPickKeyboard(session, donor, locale),
            },
          )
          .catch(() => {});
        return;
      }

      const chosen = donor.pokemons.find((p) => p.id === arg);
      if (!chosen || chosen.id === null) {
        await ctx.answerCallbackQuery({
          text: t(locale, "pokemon.notInCollectionAlert"),
          show_alert: true,
        });
        return;
      }

      session.pokemonId = chosen.id;
      session.pokemonLabel = formatTradePokemonLabel(chosen);
      session.pokemonLevel = getPokemonLevel(chosen.timesCaught);
      session.status = "confirm";
      session.donorConfirmed = false;
      session.recipientConfirmed = false;
      giftSessionStore.touch(session);

      await ctx.answerCallbackQuery();
      await ctx
        .editMessageText(tradeGift.formatGiftConfirmMessage(session, locale), {
          parse_mode: "HTML",
          reply_markup: tradeGift.createGiftConfirmKeyboard(session, locale),
        })
        .catch(() => {});
      return;
    }

    // action === "cf"
    if (session.status !== "confirm") {
      await ctx.answerCallbackQuery({ text: t(locale, "gift.expiredAlert"), show_alert: true });
      return;
    }
    if (callerId !== arg || (callerId !== session.donorId && callerId !== session.recipientId)) {
      await ctx.answerCallbackQuery({ text: t(locale, "gift.notYoursAlert"), show_alert: true });
      return;
    }
    if (session.isExecuting) {
      await ctx.answerCallbackQuery({
        text: t(locale, "gift.alreadyBusyAlert"),
        show_alert: false,
      });
      return;
    }

    if (callerId === session.donorId) {
      session.donorConfirmed = true;
    } else {
      session.recipientConfirmed = true;
    }
    giftSessionStore.touch(session);

    if (!session.donorConfirmed || !session.recipientConfirmed) {
      await ctx.answerCallbackQuery();
      await ctx
        .editMessageText(tradeGift.formatGiftConfirmMessage(session, locale), {
          parse_mode: "HTML",
          reply_markup: tradeGift.createGiftConfirmKeyboard(session, locale),
        })
        .catch(() => {});
      return;
    }

    session.isExecuting = true;
    try {
      if (giftSessionStore.getRemainingDailyGifts(session.donorId) <= 0) {
        giftSessionStore.delete(giftId);
        const msg = t(locale, "gift.dailyLimitReached", { limit: tradeGift.GIFT_DAILY_LIMIT });
        await ctx.answerCallbackQuery({ text: msg, show_alert: true });
        await ctx
          .editMessageText(msg, { parse_mode: "HTML", reply_markup: new InlineKeyboard() })
          .catch(() => {});
        return;
      }

      const [donor, recipient] = await Promise.all([
        deps.userDataSource.findUserByTelegramId(session.donorId),
        deps.userDataSource.findUserByTelegramId(session.recipientId),
      ]);
      const pkmn = donor?.pokemons.find((p) => p.id === session.pokemonId);

      if (!donor || !recipient || !pkmn) {
        giftSessionStore.delete(giftId);
        await ctx.answerCallbackQuery({ text: t(locale, "gift.failedMsg"), show_alert: true });
        await ctx
          .editMessageText(t(locale, "gift.failedMsg"), {
            parse_mode: "HTML",
            reply_markup: new InlineKeyboard(),
          })
          .catch(() => {});
        return;
      }

      if (donor.pokemons.length <= 1) {
        giftSessionStore.delete(giftId);
        const msg = t(locale, "gift.lonePokemonGuard");
        await ctx.answerCallbackQuery({ text: msg, show_alert: true });
        await ctx
          .editMessageText(msg, { parse_mode: "HTML", reply_markup: new InlineKeyboard() })
          .catch(() => {});
        return;
      }

      const giftResult = await deps.pokemonDataSource.giftPokemon(donor, pkmn, recipient);
      giftSessionStore.recordGiftSent(session.donorId);
      giftSessionStore.delete(giftId);
      deps.metrics?.recordEvent("gift.completed");

      const note = giftResult.stacked
        ? t(locale, "gift.stackedNote", { count: giftResult.timesCaught })
        : "";
      await ctx.answerCallbackQuery({ text: "🎁" });
      await ctx
        .editMessageText(
          t(locale, "gift.completedMsg", {
            donor: escapeHtml(session.donorUsername),
            recipient: escapeHtml(session.recipientUsername),
            label: escapeHtml(session.pokemonLabel ?? ""),
            note,
          }),
          { parse_mode: "HTML", reply_markup: new InlineKeyboard() },
        )
        .catch(() => {});
    } catch (error) {
      giftSessionStore.delete(giftId);
      const msg =
        error instanceof PokemonStorageFullError
          ? t(locale, "pokemon.storageFullAlert", { max: MAX_USER_POKEMONS })
          : t(locale, "gift.failedMsg");
      await ctx.answerCallbackQuery({ text: msg, show_alert: true });
      await ctx
        .editMessageText(msg, { parse_mode: "HTML", reply_markup: new InlineKeyboard() })
        .catch(() => {});
    }
  });
}
