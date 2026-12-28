import { InlineKeyboard, type Composer } from "grammy";

import { GIFT_DAILY_LIMIT, MAX_USER_POKEMONS } from "../../../domain/data/constants.js";
import type { PokemonEntity } from "../../../domain/entities/pokemon.entity.js";
import type { UserEntity } from "../../../domain/entities/users.entity.js";
import { PokemonStorageFullError } from "../../../domain/errors/storageLimit.error.js";
import type { AppContext } from "../../../presentation/data/types.js";
import { isGroupChat } from "../../common/chatHelper.js";
import { registerFeatureCommand } from "../../common/commandHelper.js";
import { resolveLocale, t } from "../../common/i18n.js";
import { escapeMarkdown } from "../../common/stringHelper.js";
import { getPokemonLevel } from "../pokemon.carousel.js";
import { findTradePokemon, formatTradePokemonLabel } from "../pokemon.catch.js";
import {
  createGiftConfirmKeyboard,
  createGiftPickKeyboard,
  createTradeConfirmKeyboard,
  createTradeOfferKeyboard,
  createTradePickKeyboard,
  formatGiftConfirmMessage,
  formatGiftPickMessage,
  formatTradeConfirmMessage,
  formatTradeOfferMessage,
  formatTradePickMessage,
  parsePartnerAndPokemonArgs,
  TRADE_GIFT_PAGE_SIZE,
} from "../tradeGift.service.js";
import type { PokemonFeatureRuntime } from "./runtime.js";

export function registerTradeGiftHandlers(
  feature: Composer<AppContext>,
  rt: PokemonFeatureRuntime,
): void {
  const { deps, commandGroup, tradeSessionStore, giftSessionStore } = rt;

  // Stateless, concurrent, photo-free /trade (/intercambiar) command
  registerFeatureCommand(commandGroup, "TRADE", async (ctx) => {
    const locale = resolveLocale(ctx);
    const userId = ctx.from?.id;
    if (!userId || !ctx.chat) return;

    if (!isGroupChat(ctx)) {
      await ctx.reply(t(locale, "pokemon.tradeGroupOnly"));
      return;
    }

    const group = await rt.resolveGroup(ctx);
    if (group && !group.tradesEnabled) {
      await ctx.reply(t(locale, "settings.disabled.trades"), { parse_mode: "Markdown" });
      return;
    }

    const user = await deps.userDataSource.findUserByTelegramId(userId);
    if (!user) {
      await ctx.reply(t(locale, "pokemon.notRegisteredJourney"));
      return;
    }

    if (user.pokemons.length === 0) {
      await ctx.reply(t(locale, "pokemon.noPokemonsYet"));
      return;
    }

    const parsed = parsePartnerAndPokemonArgs(ctx.message?.text ?? "");
    const replyFrom = ctx.message?.reply_to_message?.from;
    const targetUsername =
      parsed.targetUsername ??
      (!replyFrom?.is_bot && replyFrom?.id !== userId ? replyFrom?.username : undefined);

    let initialPokemon: PokemonEntity | undefined;
    if (parsed.pokemonQuery) {
      const matched = findTradePokemon(user.pokemons, parsed.pokemonQuery);
      if (!matched || matched.id === null) {
        await ctx.reply(t(locale, "pokemon.dontHavePokemon"));
        return;
      }
      initialPokemon = matched;
    }

    const session = tradeSessionStore.create({
      chatId: ctx.chat.id,
      initiatorId: userId,
      initiatorUsername: user.username,
      locale,
      targetUsername,
      initialPokemon,
    });

    if (initialPokemon) {
      await ctx.reply(formatTradeOfferMessage(session, locale), {
        parse_mode: "Markdown",
        reply_markup: createTradeOfferKeyboard(session, locale),
      });
      return;
    }

    await ctx.reply(formatTradePickMessage(session, user, locale), {
      parse_mode: "Markdown",
      reply_markup: createTradePickKeyboard(session, user, locale),
    });
  });

  // Stateless /trade callbacks (tr:*)
  feature.callbackQuery(/^tr:(pk|pg|ac|cf|cx|noop):([a-f0-9]+)(?::(\d+))?$/, async (ctx) => {
    const action = ctx.match[1] as "pk" | "pg" | "ac" | "cf" | "cx" | "noop";
    const tradeId = ctx.match[2]!;
    const arg = ctx.match[3] ? Number(ctx.match[3]) : undefined;
    const callerId = ctx.from?.id;
    const fallbackLocale = resolveLocale(ctx);
    if (!callerId) return;

    if (action === "noop") {
      await ctx.answerCallbackQuery();
      return;
    }

    const session = tradeSessionStore.get(tradeId);
    if (!session) {
      await ctx.answerCallbackQuery({
        text: t(fallbackLocale, "trade.expiredAlert"),
        show_alert: true,
      });
      await ctx.editMessageReplyMarkup({ reply_markup: new InlineKeyboard() }).catch(() => {});
      return;
    }

    const locale = session.locale;

    if (action === "cx") {
      const allowed = callerId === session.initiatorId || callerId === session.partnerId;
      if (!allowed) {
        await ctx.answerCallbackQuery({
          text: t(locale, "trade.notYoursAlert"),
          show_alert: true,
        });
        return;
      }
      if (session.isExecuting) {
        await ctx.answerCallbackQuery({
          text: t(locale, "trade.alreadyBusyAlert"),
          show_alert: false,
        });
        return;
      }
      tradeSessionStore.delete(tradeId);
      await ctx.answerCallbackQuery({ text: t(locale, "trade.cancelledAlert") });
      await ctx
        .editMessageText(t(locale, "trade.cancelledMsg"), {
          parse_mode: "Markdown",
          reply_markup: new InlineKeyboard(),
        })
        .catch(() => {});
      return;
    }

    if (action === "ac") {
      if (session.status !== "open_offer") {
        await ctx.answerCallbackQuery({ text: t(locale, "trade.expiredAlert"), show_alert: true });
        return;
      }
      if (callerId === session.initiatorId) {
        await ctx.answerCallbackQuery({
          text: t(locale, "trade.selfErrorAlert"),
          show_alert: true,
        });
        return;
      }
      const partner = await deps.userDataSource.findUserByTelegramId(callerId);
      if (!partner) {
        await ctx.answerCallbackQuery({
          text: t(locale, "pokemon.userNotRegisteredAlert"),
          show_alert: true,
        });
        return;
      }
      if (
        session.targetUsername &&
        partner.username.toLowerCase() !== session.targetUsername.toLowerCase()
      ) {
        await ctx.answerCallbackQuery({
          text: t(locale, "trade.reservedAlert", { target: session.targetUsername }),
          show_alert: true,
        });
        return;
      }
      if (partner.pokemons.length === 0) {
        await ctx.answerCallbackQuery({
          text: t(locale, "pokemon.noPokemonsYet"),
          show_alert: true,
        });
        return;
      }
      // Re-check status after awaiting DB lookup to prevent two trainers from
      // concurrently claiming the same open trade offer.
      if (session.status !== "open_offer") {
        await ctx.answerCallbackQuery({ text: t(locale, "trade.expiredAlert"), show_alert: true });
        return;
      }

      session.partnerId = callerId;
      session.partnerUsername = partner.username;
      session.status = "pick_partner";
      session.page = 0;
      tradeSessionStore.touch(session);

      await ctx.answerCallbackQuery();
      await ctx
        .editMessageText(formatTradePickMessage(session, partner, locale), {
          parse_mode: "Markdown",
          reply_markup: createTradePickKeyboard(session, partner, locale),
        })
        .catch(() => {});
      return;
    }

    if (action === "pg" || action === "pk") {
      const isInitPick = session.status === "pick_initiator";
      const isPartnerPick = session.status === "pick_partner";
      if (!isInitPick && !isPartnerPick) {
        await ctx.answerCallbackQuery({ text: t(locale, "trade.expiredAlert"), show_alert: true });
        return;
      }
      const expectedUserId = isInitPick ? session.initiatorId : session.partnerId;
      if (callerId !== expectedUserId) {
        await ctx.answerCallbackQuery({ text: t(locale, "trade.notYoursAlert"), show_alert: true });
        return;
      }

      const user = await deps.userDataSource.findUserByTelegramId(callerId);
      if (!user) return;

      if (action === "pg") {
        const totalPages = Math.max(1, Math.ceil(user.pokemons.length / TRADE_GIFT_PAGE_SIZE));
        const targetPage = arg ?? 0;
        session.page = ((targetPage % totalPages) + totalPages) % totalPages;
        tradeSessionStore.touch(session);
        await ctx.answerCallbackQuery();
        await ctx
          .editMessageText(formatTradePickMessage(session, user, locale), {
            parse_mode: "Markdown",
            reply_markup: createTradePickKeyboard(session, user, locale),
          })
          .catch(() => {});
        return;
      }

      const chosen = user.pokemons.find((p) => p.id === arg);
      if (!chosen || chosen.id === null) {
        await ctx.answerCallbackQuery({
          text: t(locale, "pokemon.notInCollectionAlert"),
          show_alert: true,
        });
        return;
      }

      if (isInitPick) {
        session.initiatorPokemonId = chosen.id;
        session.initiatorPokemonLabel = formatTradePokemonLabel(chosen);
        session.initiatorPokemonLevel = getPokemonLevel(chosen.timesCaught);
        session.status = "open_offer";
        session.page = 0;
        tradeSessionStore.touch(session);
        await ctx.answerCallbackQuery();
        await ctx
          .editMessageText(formatTradeOfferMessage(session, locale), {
            parse_mode: "Markdown",
            reply_markup: createTradeOfferKeyboard(session, locale),
          })
          .catch(() => {});
        return;
      }

      session.partnerPokemonId = chosen.id;
      session.partnerPokemonLabel = formatTradePokemonLabel(chosen);
      session.partnerPokemonLevel = getPokemonLevel(chosen.timesCaught);
      session.status = "confirm";
      session.initiatorConfirmed = false;
      session.partnerConfirmed = false;
      tradeSessionStore.touch(session);
      await ctx.answerCallbackQuery();
      await ctx
        .editMessageText(formatTradeConfirmMessage(session, locale), {
          parse_mode: "Markdown",
          reply_markup: createTradeConfirmKeyboard(session, locale),
        })
        .catch(() => {});
      return;
    }

    // action === "cf"
    if (session.status !== "confirm") {
      await ctx.answerCallbackQuery({ text: t(locale, "trade.expiredAlert"), show_alert: true });
      return;
    }
    if (callerId !== arg || (callerId !== session.initiatorId && callerId !== session.partnerId)) {
      await ctx.answerCallbackQuery({ text: t(locale, "trade.notYoursAlert"), show_alert: true });
      return;
    }
    if (session.isExecuting) {
      await ctx.answerCallbackQuery({
        text: t(locale, "trade.alreadyBusyAlert"),
        show_alert: false,
      });
      return;
    }

    if (callerId === session.initiatorId) {
      session.initiatorConfirmed = true;
    } else {
      session.partnerConfirmed = true;
    }
    tradeSessionStore.touch(session);

    if (!session.initiatorConfirmed || !session.partnerConfirmed) {
      await ctx.answerCallbackQuery();
      await ctx
        .editMessageText(formatTradeConfirmMessage(session, locale), {
          parse_mode: "Markdown",
          reply_markup: createTradeConfirmKeyboard(session, locale),
        })
        .catch(() => {});
      return;
    }

    session.isExecuting = true;
    try {
      const [userA, userB] = await Promise.all([
        deps.userDataSource.findUserByTelegramId(session.initiatorId),
        deps.userDataSource.findUserByTelegramId(session.partnerId!),
      ]);
      const pkmnA = userA?.pokemons.find((p) => p.id === session.initiatorPokemonId);
      const pkmnB = userB?.pokemons.find((p) => p.id === session.partnerPokemonId);

      if (!userA || !userB || !pkmnA || !pkmnB) {
        tradeSessionStore.delete(tradeId);
        await ctx.answerCallbackQuery({
          text: t(locale, "trade.failedMsg"),
          show_alert: true,
        });
        await ctx
          .editMessageText(t(locale, "trade.failedMsg"), {
            parse_mode: "Markdown",
            reply_markup: new InlineKeyboard(),
          })
          .catch(() => {});
        return;
      }

      await deps.pokemonDataSource.tradePokemon(userA, pkmnA, userB, pkmnB);
      tradeSessionStore.delete(tradeId);
      deps.metrics?.recordEvent("trade.completed");

      await ctx.answerCallbackQuery({ text: t(locale, "pokemon.tradeSuccess") });
      await ctx
        .editMessageText(
          t(locale, "trade.completedMsg", {
            reqUser: escapeMarkdown(session.initiatorUsername),
            reqLabel: escapeMarkdown(session.initiatorPokemonLabel ?? ""),
            resUser: escapeMarkdown(session.partnerUsername ?? ""),
            resLabel: escapeMarkdown(session.partnerPokemonLabel ?? ""),
          }),
          { parse_mode: "Markdown", reply_markup: new InlineKeyboard() },
        )
        .catch(() => {});
    } catch {
      tradeSessionStore.delete(tradeId);
      await ctx.answerCallbackQuery({ text: t(locale, "trade.failedMsg"), show_alert: true });
      await ctx
        .editMessageText(t(locale, "trade.failedMsg"), {
          parse_mode: "Markdown",
          reply_markup: new InlineKeyboard(),
        })
        .catch(() => {});
    }
  });

  // Stateless /gift (/regalar) command (dual confirmation, 5 gifts / 24h)
  registerFeatureCommand(commandGroup, "GIFT", async (ctx) => {
    const locale = resolveLocale(ctx);
    const donorId = ctx.from?.id;
    if (!donorId || !ctx.chat) return;

    if (!isGroupChat(ctx)) {
      await ctx.reply(t(locale, "gift.groupOnly"), { parse_mode: "Markdown" });
      return;
    }

    const group = await rt.resolveGroup(ctx);
    if (group && !group.tradesEnabled) {
      await ctx.reply(t(locale, "settings.disabled.trades"), { parse_mode: "Markdown" });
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
      await ctx.reply(t(locale, "gift.dailyLimitReached", { limit: GIFT_DAILY_LIMIT }));
      return;
    }

    const parsed = parsePartnerAndPokemonArgs(ctx.message?.text ?? "");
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
          t(locale, "gift.recipientNotRegistered", { username: escapeMarkdown(display) }),
          { parse_mode: "Markdown" },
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
            username: escapeMarkdown(parsed.targetUsername),
          }),
          { parse_mode: "Markdown" },
        );
        return;
      }
    } else {
      await ctx.reply(t(locale, "gift.usage"), { parse_mode: "Markdown" });
      return;
    }

    if (!recipient.telegramId) {
      await ctx.reply(
        t(locale, "gift.recipientNotRegistered", { username: escapeMarkdown(recipient.username) }),
        { parse_mode: "Markdown" },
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
      await ctx.reply(formatGiftConfirmMessage(session, locale), {
        parse_mode: "Markdown",
        reply_markup: createGiftConfirmKeyboard(session, locale),
      });
      return;
    }

    await ctx.reply(formatGiftPickMessage(session, donor, remainingDaily, locale), {
      parse_mode: "Markdown",
      reply_markup: createGiftPickKeyboard(session, donor, locale),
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
          parse_mode: "Markdown",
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
        const totalPages = Math.max(1, Math.ceil(donor.pokemons.length / TRADE_GIFT_PAGE_SIZE));
        const targetPage = arg ?? 0;
        session.page = ((targetPage % totalPages) + totalPages) % totalPages;
        giftSessionStore.touch(session);
        const remainingDaily = giftSessionStore.getRemainingDailyGifts(callerId);
        await ctx.answerCallbackQuery();
        await ctx
          .editMessageText(formatGiftPickMessage(session, donor, remainingDaily, locale), {
            parse_mode: "Markdown",
            reply_markup: createGiftPickKeyboard(session, donor, locale),
          })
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
        .editMessageText(formatGiftConfirmMessage(session, locale), {
          parse_mode: "Markdown",
          reply_markup: createGiftConfirmKeyboard(session, locale),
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
        .editMessageText(formatGiftConfirmMessage(session, locale), {
          parse_mode: "Markdown",
          reply_markup: createGiftConfirmKeyboard(session, locale),
        })
        .catch(() => {});
      return;
    }

    session.isExecuting = true;
    try {
      if (giftSessionStore.getRemainingDailyGifts(session.donorId) <= 0) {
        giftSessionStore.delete(giftId);
        const msg = t(locale, "gift.dailyLimitReached", { limit: GIFT_DAILY_LIMIT });
        await ctx.answerCallbackQuery({ text: msg, show_alert: true });
        await ctx
          .editMessageText(msg, { parse_mode: "Markdown", reply_markup: new InlineKeyboard() })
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
            parse_mode: "Markdown",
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
          .editMessageText(msg, { parse_mode: "Markdown", reply_markup: new InlineKeyboard() })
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
            donor: escapeMarkdown(session.donorUsername),
            recipient: escapeMarkdown(session.recipientUsername),
            label: escapeMarkdown(session.pokemonLabel ?? ""),
            note,
          }),
          { parse_mode: "Markdown", reply_markup: new InlineKeyboard() },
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
        .editMessageText(msg, { parse_mode: "Markdown", reply_markup: new InlineKeyboard() })
        .catch(() => {});
    }
  });
}
