import { CommandGroup } from "@grammyjs/commands";
import { Composer, InlineKeyboard } from "grammy";

import { EVOLVE_CAP } from "../../domain/data/constants.js";
import type { PokemonDataSource, UserDataSource } from "../../domain/datasource/index.js";
import type { PokemonEntity, UserEntity } from "../../domain/entities/index.js";
import { BALL_CONFIGS } from "../../domain/items/ballTypes.js";
import { getPokemonLevel } from "../../domain/pokemon/helpers.js";
import type { AppContext } from "../../presentation/data/types.js";
import type { PokeApiService } from "../../presentation/services/pokeapi.service.js";
import {
  type BotLocale,
  dismissMenuMessage,
  escapeHtml,
  isGroupChat,
  MenuAutoDeleteManager,
  registerFeatureCommand,
  resolveLocale,
  t,
} from "../common/index.js";
import type { GroupEncounterService } from "../pokemon/groupEncounter.service.js";

import * as inventory from "./inventory.service.js";
import {
  findShopItemById,
  MAX_SHOP_QUANTITY,
  SHOP_MENU_TIMEOUT_MS,
  type ShopItem,
} from "./shop.config.js";

export interface InventoryFeatureDeps {
  userDataSource: UserDataSource;
  pokemonDataSource?: PokemonDataSource | undefined;
  pokeApi?: PokeApiService | undefined;
  groupEncounterService?: GroupEncounterService | undefined;
  shopMenuTimeoutMs?: number | undefined;
}

export function createInventoryFeature(deps: InventoryFeatureDeps): Composer<AppContext> {
  const feature = new Composer<AppContext>();
  const commandGroup = new CommandGroup<AppContext>();
  // In-flight mutexes: `dailyInFlight` and `candyInFlight` are keyed by userId
  // to absorb rapid double-taps before the DB guard runs; `incenseInFlight` is
  // keyed by chatId so two trainers in the same group cannot pop two Incenses
  // simultaneously into one wild encounter slot.
  const dailyInFlight = new Set<number>();
  const incenseInFlight = new Set<number>();
  const candyInFlight = new Set<number>();
  const shopMenus = new MenuAutoDeleteManager(deps.shopMenuTimeoutMs ?? SHOP_MENU_TIMEOUT_MS);

  const clearShopAutoDelete = (chatId: number, messageId: number): void => {
    shopMenus.clear(chatId, messageId);
  };

  const scheduleShopAutoDelete = (
    api: AppContext["api"],
    chatId: number,
    messageId: number,
  ): void => {
    shopMenus.schedule(api, chatId, messageId);
  };

  /**
   * Executes a shop purchase with one optimistic retry: if a concurrent catch
   * or tap changed the user's ball counts between planning and the atomic DB
   * update, re-read the user once and recompute the payment plan.
   */
  async function executeShopPurchase(
    userId: number,
    initialUser: UserEntity,
    item: ShopItem,
    quantity: number,
  ): Promise<
    | { ok: true; user: UserEntity; plan: inventory.ShopPaymentPlan }
    | { ok: false; user: UserEntity }
  > {
    const rewardField = inventory.getShopRewardField(item);
    const rewardAmount = item.reward.amount * quantity;
    let candidate = initialUser;

    for (let attempt = 0; attempt < 2; attempt++) {
      const plan = inventory.computeShopPaymentPlan(candidate, item, quantity);
      if (!plan) {
        return { ok: false, user: candidate };
      }
      const updated = await deps.userDataSource.purchaseShopItem(userId, {
        spend: plan.spend,
        change: plan.change,
        rewardField,
        rewardAmount,
      });
      if (updated) {
        return { ok: true, user: updated, plan };
      }
      const latest = await deps.userDataSource.findUserByTelegramId(userId);
      if (!latest) {
        return { ok: false, user: candidate };
      }
      candidate = latest;
    }

    return { ok: false, user: candidate };
  }

  registerFeatureCommand(commandGroup, "BAG", async (ctx) => {
    if (!ctx.from) return;
    const locale = resolveLocale(ctx);
    const user = await deps.userDataSource.findUserByTelegramId(ctx.from.id);
    if (!user) {
      await ctx.reply(t(locale, "common.notRegistered"));
      return;
    }

    const message = inventory.formatBagMessage(user, new Date(), locale);
    const reply_markup = inventory.buildBagKeyboard(user, ctx.from.id, locale);
    await ctx.reply(message, {
      parse_mode: "HTML",
      ...(reply_markup ? { reply_markup } : {}),
    });
  });

  registerFeatureCommand(commandGroup, "DAILY", async (ctx) => {
    const userId = ctx.from?.id;
    if (!userId) return;
    const locale = resolveLocale(ctx);

    if (dailyInFlight.has(userId)) {
      await ctx.reply(t(locale, "inventory.dailyInFlight"));
      return;
    }

    dailyInFlight.add(userId);
    try {
      const user = await deps.userDataSource.findUserByTelegramId(userId);
      if (!user) {
        await ctx.reply(t(locale, "common.notRegistered"));
        return;
      }

      const now = new Date();
      const result = inventory.processDailyClaim(user, now);
      if (!result.claimed) {
        await ctx.reply(
          t(locale, "inventory.dailyAlreadyClaimedMsg", {
            remaining: result.formattedRemaining,
          }),
        );
        return;
      }

      const claimed = await deps.userDataSource.claimDaily(userId, {
        now,
        cooldownMs: inventory.DAILY_COOLDOWN_MS,
        newStreak: result.newStreak,
        rewards: result.rewards,
      });
      if (!claimed) {
        const latest = await deps.userDataSource.findUserByTelegramId(userId);
        const latestResult = latest ? inventory.processDailyClaim(latest, now) : null;
        const remaining =
          latestResult && !latestResult.claimed
            ? latestResult.formattedRemaining
            : t(locale, "common.later");
        await ctx.reply(t(locale, "inventory.dailyAlreadyClaimedMsg", { remaining }));
        return;
      }

      const { rewards, newStreak } = result;
      const bonusLines: string[] = [];
      if (rewards.ultraballs > 0) {
        bonusLines.push(t(locale, "inventory.dailyUltraBonus", { count: rewards.ultraballs }));
      }
      if (rewards.masterballs > 0) {
        bonusLines.push(t(locale, "inventory.dailyMasterBonus", { count: rewards.masterballs }));
      }

      const bonusText = bonusLines.length > 0 ? `\n${bonusLines.join("\n")}` : "";

      await ctx.reply(
        t(locale, "inventory.dailyClaimedMessage", {
          streak: newStreak,
          pokeballs: rewards.pokeballs,
          greatballs: rewards.greatballs,
          bonusText,
        }),
        { parse_mode: "HTML" },
      );
    } finally {
      dailyInFlight.delete(userId);
    }
  });

  // Quick-start buttons owned by inventory (`/start` → Bag / Daily)
  feature.callbackQuery("start:bag", async (ctx) => {
    const userId = ctx.from?.id;
    if (!userId) return;
    const locale = resolveLocale(ctx);
    const user = await deps.userDataSource.findUserByTelegramId(userId);
    if (!user) {
      await ctx.answerCallbackQuery({
        text: t(locale, "common.notRegistered"),
        show_alert: true,
      });
      return;
    }
    await ctx.answerCallbackQuery();
    await ctx.reply(inventory.formatBagMessage(user, new Date(), locale), { parse_mode: "HTML" });
  });

  feature.callbackQuery("start:daily", async (ctx) => {
    const userId = ctx.from?.id;
    if (!userId) return;
    const locale = resolveLocale(ctx);
    const user = await deps.userDataSource.findUserByTelegramId(userId);
    if (!user) {
      await ctx.answerCallbackQuery({
        text: t(locale, "common.notRegistered"),
        show_alert: true,
      });
      return;
    }

    const now = new Date();
    const result = inventory.processDailyClaim(user, now);
    if (!result.claimed) {
      await ctx.answerCallbackQuery({
        text: t(locale, "inventory.dailyCooldownAlert", { remaining: result.formattedRemaining }),
        show_alert: true,
      });
      return;
    }

    const claimed = await deps.userDataSource.claimDaily(userId, {
      now,
      cooldownMs: inventory.DAILY_COOLDOWN_MS,
      newStreak: result.newStreak,
      rewards: result.rewards,
    });
    if (!claimed) {
      await ctx.answerCallbackQuery({
        text: t(locale, "inventory.dailyAlreadyClaimedAlert"),
        show_alert: true,
      });
      return;
    }

    await ctx.answerCallbackQuery({ text: t(locale, "inventory.dailyClaimedAlert") });
    const { rewards, newStreak } = result;
    const bonusLines: string[] = [];
    if (rewards.ultraballs > 0) {
      bonusLines.push(t(locale, "inventory.dailyUltraBonus", { count: rewards.ultraballs }));
    }
    if (rewards.masterballs > 0) {
      bonusLines.push(t(locale, "inventory.dailyMasterBonus", { count: rewards.masterballs }));
    }
    const bonusText = bonusLines.length > 0 ? `\n${bonusLines.join("\n")}` : "";

    await ctx.reply(
      t(locale, "inventory.dailyClaimedMessage", {
        streak: newStreak,
        pokeballs: rewards.pokeballs,
        greatballs: rewards.greatballs,
        bonusText,
      }),
      { parse_mode: "HTML" },
    );
  });

  registerFeatureCommand(commandGroup, "SHOP", async (ctx) => {
    if (!ctx.from) return;
    const locale = resolveLocale(ctx);
    const user = await deps.userDataSource.findUserByTelegramId(ctx.from.id);
    if (!user) {
      await ctx.reply(t(locale, "common.notRegistered"));
      return;
    }

    const parsed = inventory.parseShopPurchaseArgs(ctx.message?.text ?? "", locale);
    if (parsed.kind === "menu") {
      const sent = await ctx.reply(inventory.formatShopMessage(user, undefined, locale), {
        parse_mode: "HTML",
        reply_markup: inventory.buildShopKeyboard(ctx.from.id, user, locale),
      });
      scheduleShopAutoDelete(ctx.api, sent.chat.id, sent.message_id);
      return;
    }

    if (parsed.kind === "error") {
      await ctx.reply(parsed.message);
      return;
    }

    const { item, quantity } = parsed;
    const costAmount = item.cost.amount * quantity;
    const costConfig = BALL_CONFIGS[item.cost.ballType];
    const purchase = await executeShopPurchase(ctx.from.id, user, item, quantity);

    if (!purchase.ok) {
      const current = inventory.getShopPurchasingPower(purchase.user, item);
      if (item.allowHigherTierBalls && item.cost.ballType === "pokeball") {
        await ctx.reply(
          t(locale, "inventory.shopNotEnoughEquivCmd", {
            costAmount,
            current,
          }),
        );
      } else {
        await ctx.reply(
          t(locale, "inventory.shopNotEnoughCmd", {
            emoji: costConfig.emoji,
            name: costConfig.name,
            costAmount,
            current,
          }),
        );
      }
      return;
    }

    const paymentText = inventory.formatPaymentSummary(purchase.plan, locale);
    await ctx.reply(
      inventory.formatShopPurchaseReceipt(purchase.user, item, quantity, locale, paymentText),
      {
        parse_mode: "HTML",
      },
    );
  });

  feature.callbackQuery(/^shop:buy:([^:]+):(?:(\d+):)?(\d+)$/, async (ctx) => {
    const itemId = ctx.match[1];
    const quantityRaw = ctx.match[2] ? Number(ctx.match[2]) : 1;
    const callerId = Number(ctx.match[3]);
    if (!ctx.from || !itemId) return;
    const locale = resolveLocale(ctx);

    if (ctx.from.id !== callerId) {
      await ctx.answerCallbackQuery({
        text: t(locale, "inventory.shopNotYoursAlert"),
        show_alert: true,
      });
      return;
    }

    const item = findShopItemById(itemId);
    if (!item) {
      await ctx.answerCallbackQuery({
        text: t(locale, "inventory.shopUnknownItemAlert"),
        show_alert: true,
      });
      return;
    }

    if (!Number.isInteger(quantityRaw) || quantityRaw < 1 || quantityRaw > MAX_SHOP_QUANTITY) {
      await ctx.answerCallbackQuery({
        text: t(locale, "inventory.shopInvalidQtyAlert"),
        show_alert: true,
      });
      return;
    }

    const user = await deps.userDataSource.findUserByTelegramId(ctx.from.id);
    if (!user) {
      await ctx.answerCallbackQuery({
        text: t(locale, "common.notRegistered"),
        show_alert: true,
      });
      return;
    }

    const costAmount = item.cost.amount * quantityRaw;
    const rewardAmount = item.reward.amount * quantityRaw;
    const costConfig = BALL_CONFIGS[item.cost.ballType];
    const purchase = await executeShopPurchase(ctx.from.id, user, item, quantityRaw);

    if (!purchase.ok) {
      if (item.allowHigherTierBalls && item.cost.ballType === "pokeball") {
        await ctx.answerCallbackQuery({
          text: t(locale, "inventory.shopNotEnoughEquivAlert", {
            costAmount,
            current: inventory.getShopPurchasingPower(purchase.user, item),
          }),
          show_alert: true,
        });
      } else {
        await ctx.answerCallbackQuery({
          text: t(locale, "inventory.shopNotEnoughAlert", {
            name: costConfig.name,
            costAmount,
            emoji: costConfig.emoji,
          }),
          show_alert: true,
        });
      }
      return;
    }

    const updated = purchase.user;
    const paymentText = inventory.formatPaymentSummary(purchase.plan, locale);

    await ctx.answerCallbackQuery({
      text: t(locale, "inventory.shopPurchasedAlert", {
        rewardAmount,
        itemName: item.name,
      }),
    });

    const msgChatId = ctx.callbackQuery.message?.chat.id;
    const msgId = ctx.callbackQuery.message?.message_id;
    if (msgChatId !== undefined && msgId !== undefined) {
      scheduleShopAutoDelete(ctx.api, msgChatId, msgId);
    }

    const itemLabel =
      rewardAmount > 1 ? (item.id === "rare_candy" ? "Rare Candies" : `${item.name}s`) : item.name;
    await ctx
      .editMessageText(
        inventory.formatShopMessage(
          updated,
          t(locale, "inventory.shopExchangedStatus", {
            paymentText,
            rewardAmount,
            rewardEmoji: item.emoji,
            itemLabel,
          }),
          locale,
          item.category,
        ),
        {
          parse_mode: "HTML",
          reply_markup: inventory.buildShopKeyboard(ctx.from.id, updated, locale, item.category),
        },
      )
      .catch(() => {});
  });

  feature.callbackQuery(/^shop:tab:(ball|item):(\d+)$/, async (ctx) => {
    const category = ctx.match[1] as "ball" | "item";
    const callerId = Number(ctx.match[2]);
    if (!ctx.from) return;
    const locale = resolveLocale(ctx);

    if (ctx.from.id !== callerId) {
      await ctx.answerCallbackQuery({
        text: t(locale, "inventory.shopNotYoursAlert"),
        show_alert: true,
      });
      return;
    }

    const user = await deps.userDataSource.findUserByTelegramId(ctx.from.id);
    if (!user) {
      await ctx.answerCallbackQuery({
        text: t(locale, "common.notRegisteredShort"),
        show_alert: true,
      });
      return;
    }

    const msgChatId = ctx.callbackQuery.message?.chat.id;
    const msgId = ctx.callbackQuery.message?.message_id;
    if (msgChatId !== undefined && msgId !== undefined) {
      scheduleShopAutoDelete(ctx.api, msgChatId, msgId);
    }

    await ctx.answerCallbackQuery();
    await ctx
      .editMessageText(inventory.formatShopMessage(user, undefined, locale, category), {
        parse_mode: "HTML",
        reply_markup: inventory.buildShopKeyboard(ctx.from.id, user, locale, category),
      })
      .catch(() => {});
  });

  feature.callbackQuery(/^shop:close:(\d+)$/, async (ctx) => {
    const callerId = Number(ctx.match[1]);
    if (!ctx.from) return;
    const locale = resolveLocale(ctx);

    if (ctx.from.id !== callerId) {
      await ctx.answerCallbackQuery({
        text: t(locale, "inventory.shopNotYoursAlert"),
        show_alert: true,
      });
      return;
    }

    const msgChatId = ctx.callbackQuery.message?.chat.id;
    const msgId = ctx.callbackQuery.message?.message_id;
    if (msgChatId !== undefined && msgId !== undefined) {
      clearShopAutoDelete(msgChatId, msgId);
    }

    await ctx.answerCallbackQuery({ text: t(locale, "inventory.shopClosedAlert") });
    await dismissMenuMessage(ctx, t(locale, "inventory.shopClosedMsg"));
  });

  async function applyRareCandyToPokemon(
    userId: number,
    pokemon: PokemonEntity,
    locale: BotLocale,
  ): Promise<{ text: string }> {
    if (!deps.pokemonDataSource) {
      return { text: t(locale, "common.genericError") };
    }
    if (candyInFlight.has(userId)) {
      return { text: t(locale, "common.genericError") };
    }

    candyInFlight.add(userId);
    try {
      const consumed = await deps.userDataSource.consumeItem(userId, "rareCandies");
      if (!consumed) {
        return { text: t(locale, "inventory.useNoCandy") };
      }

      const nextCaught = pokemon.timesCaught + 1;
      await deps.pokemonDataSource.updatePokemon(pokemon, { timesCaught: nextCaught });
      const displayName = escapeHtml(
        pokemon.nickname
          ? `${pokemon.nickname} (${pokemon.name.charAt(0).toUpperCase() + pokemon.name.slice(1)})`
          : pokemon.name.charAt(0).toUpperCase() + pokemon.name.slice(1),
      );
      const evolveNote = nextCaught >= EVOLVE_CAP ? t(locale, "inventory.useCandyEvolveNote") : "";
      return {
        text: t(locale, "inventory.useCandySuccess", {
          name: displayName,
          level: getPokemonLevel(nextCaught),
          timesCaught: nextCaught,
          evolveNote,
        }),
      };
    } finally {
      candyInFlight.delete(userId);
    }
  }

  async function triggerIncenseInGroup(
    ctx: AppContext,
    userId: number,
    username: string,
    locale: BotLocale,
  ): Promise<{ ok: boolean; message: string }> {
    if (!isGroupChat(ctx) || !ctx.chat) {
      return { ok: false, message: t(locale, "inventory.useIncenseGroupOnly") };
    }
    if (!deps.groupEncounterService || !deps.pokeApi) {
      return { ok: false, message: t(locale, "common.genericError") };
    }

    const chatId = ctx.chat.id;
    if (incenseInFlight.has(chatId) || deps.groupEncounterService.hasActiveEncounter(chatId)) {
      return { ok: false, message: t(locale, "inventory.useIncenseActiveEncounter") };
    }

    const remainingMs = deps.groupEncounterService.getIncenseCooldownRemainingMs(chatId);
    if (remainingMs > 0) {
      return {
        ok: false,
        message: t(locale, "inventory.useIncenseCooldown", {
          remaining: inventory.formatShortDuration(remainingMs),
        }),
      };
    }

    incenseInFlight.add(chatId);
    try {
      const consumed = await deps.userDataSource.consumeItem(userId, "incenses");
      if (!consumed) {
        return { ok: false, message: t(locale, "inventory.useNoIncense") };
      }

      const spawnLocale =
        ctx.groupSettings?.language === "es" || ctx.groupSettings?.language === "en"
          ? ctx.groupSettings.language
          : locale;
      const timeoutMs = ctx.groupSettings
        ? ctx.groupSettings.encounterTimeoutMinutes * 60 * 1000
        : undefined;

      try {
        await deps.groupEncounterService.spawnGroupPokemon(
          ctx.api,
          chatId,
          { pokeApi: deps.pokeApi },
          {
            source: "incense",
            locale: spawnLocale,
            timeoutMs,
            triggeredByUsername: username,
          },
        );
      } catch (error) {
        // Refund the consumed Incense if spawning fails so trainers never lose paid items.
        await deps.userDataSource
          .updateUser(consumed, { incenses: consumed.incenses + 1 })
          .catch(() => {});
        throw error;
      }

      deps.groupEncounterService.recordIncenseUse(chatId);
      return { ok: true, message: t(locale, "inventory.useIncenseSuccess") };
    } finally {
      incenseInFlight.delete(chatId);
    }
  }

  // /use (/usar) command for Rare Candy & Incense
  registerFeatureCommand(commandGroup, "USE_ITEM", async (ctx) => {
    const userId = ctx.from?.id;
    if (!userId) return;
    const locale = resolveLocale(ctx);

    const user = await deps.userDataSource.findUserByTelegramId(userId);
    if (!user) {
      await ctx.reply(t(locale, "common.notRegistered"));
      return;
    }

    const tokens = (ctx.message?.text ?? "").trim().split(/\s+/).slice(1);
    const sub = tokens[0]?.toLowerCase() ?? "";
    const argRest = tokens.slice(1).join(" ").trim();

    if (sub === "incense" || sub === "lure" || sub === "incienso") {
      if (user.incenses <= 0) {
        await ctx.reply(t(locale, "inventory.useNoIncense"));
        return;
      }
      const res = await triggerIncenseInGroup(ctx, userId, user.username, locale);
      if (!res.ok) {
        await ctx.reply(res.message, { parse_mode: "HTML" });
      }
      return;
    }

    if (sub === "candy" || sub === "rarecandy" || sub === "caramelo") {
      if (user.rareCandies <= 0) {
        await ctx.reply(t(locale, "inventory.useNoCandy"));
        return;
      }
      if (user.pokemons.length === 0) {
        await ctx.reply(t(locale, "inventory.useCandyNoPokemon"));
        return;
      }

      if (!argRest) {
        await ctx.reply(t(locale, "inventory.useCandyPickPrompt", { count: user.rareCandies }), {
          parse_mode: "HTML",
          reply_markup: inventory.buildCandyPokemonKeyboard(user, userId, 0, locale),
        });
        return;
      }

      const lower = argRest.toLowerCase();
      const targetPokemon = user.pokemons.find(
        (p) => p.name.toLowerCase() === lower || p.nickname?.toLowerCase() === lower,
      );
      if (!targetPokemon) {
        await ctx.reply(t(locale, "inventory.useCandyNotFound", { query: argRest }));
        return;
      }

      const res = await applyRareCandyToPokemon(userId, targetPokemon, locale);
      await ctx.reply(res.text, { parse_mode: "HTML" });
      return;
    }

    await ctx.reply(t(locale, "inventory.useUsage"), { parse_mode: "HTML" });
  });

  // Quick-use buttons from /bag
  feature.callbackQuery(/^inv:use:(candy|incense):(\d+)$/, async (ctx) => {
    const kind = ctx.match[1] as "candy" | "incense";
    const callerId = Number(ctx.match[2]);
    if (!ctx.from) return;
    const locale = resolveLocale(ctx);

    if (ctx.from.id !== callerId) {
      await ctx.answerCallbackQuery({
        text: t(locale, "inventory.useNotYoursAlert"),
        show_alert: true,
      });
      return;
    }

    const user = await deps.userDataSource.findUserByTelegramId(ctx.from.id);
    if (!user) return;

    if (kind === "incense") {
      if (user.incenses <= 0) {
        await ctx.answerCallbackQuery({
          text: t(locale, "inventory.useNoIncense"),
          show_alert: true,
        });
        return;
      }
      const res = await triggerIncenseInGroup(ctx, ctx.from.id, user.username, locale);
      await ctx.answerCallbackQuery({
        text: res.message.replace(/[*_`]/g, ""),
        show_alert: !res.ok,
      });
      return;
    }

    if (user.rareCandies <= 0) {
      await ctx.answerCallbackQuery({ text: t(locale, "inventory.useNoCandy"), show_alert: true });
      return;
    }
    if (user.pokemons.length === 0) {
      await ctx.answerCallbackQuery({
        text: t(locale, "inventory.useCandyNoPokemon"),
        show_alert: true,
      });
      return;
    }

    await ctx.answerCallbackQuery();
    await ctx.reply(t(locale, "inventory.useCandyPickPrompt", { count: user.rareCandies }), {
      parse_mode: "HTML",
      reply_markup: inventory.buildCandyPokemonKeyboard(user, ctx.from.id, 0, locale),
    });
  });

  feature.callbackQuery(/^inv:candy:page:(\d+):(\d+)$/, async (ctx) => {
    const page = Number(ctx.match[1]);
    const callerId = Number(ctx.match[2]);
    if (!ctx.from) return;
    const locale = resolveLocale(ctx);

    if (ctx.from.id !== callerId) {
      await ctx.answerCallbackQuery({
        text: t(locale, "inventory.useNotYoursAlert"),
        show_alert: true,
      });
      return;
    }

    const user = await deps.userDataSource.findUserByTelegramId(ctx.from.id);
    if (!user) return;

    await ctx.answerCallbackQuery();
    await ctx
      .editMessageReplyMarkup({
        reply_markup: inventory.buildCandyPokemonKeyboard(user, ctx.from.id, page, locale),
      })
      .catch(() => {});
  });

  feature.callbackQuery(/^inv:candy:pick:(\d+):(\d+)$/, async (ctx) => {
    const pokemonId = Number(ctx.match[1]);
    const callerId = Number(ctx.match[2]);
    if (!ctx.from) return;
    const locale = resolveLocale(ctx);

    if (ctx.from.id !== callerId) {
      await ctx.answerCallbackQuery({
        text: t(locale, "inventory.useNotYoursAlert"),
        show_alert: true,
      });
      return;
    }

    const user = await deps.userDataSource.findUserByTelegramId(ctx.from.id);
    if (!user) return;

    const pokemon = user.pokemons.find((p) => p.id === pokemonId);
    if (!pokemon) {
      await ctx.answerCallbackQuery({
        text: t(locale, "pokemon.notInCollectionAlert"),
        show_alert: true,
      });
      return;
    }

    const res = await applyRareCandyToPokemon(ctx.from.id, pokemon, locale);
    await ctx.answerCallbackQuery();
    await ctx
      .editMessageText(res.text, {
        parse_mode: "HTML",
        reply_markup: new InlineKeyboard(),
      })
      .catch(() => {});
  });

  feature.callbackQuery(/^inv:candy:cancel:(\d+)$/, async (ctx) => {
    const callerId = Number(ctx.match[1]);
    if (!ctx.from) return;
    const locale = resolveLocale(ctx);

    if (ctx.from.id !== callerId) {
      await ctx.answerCallbackQuery({
        text: t(locale, "inventory.useNotYoursAlert"),
        show_alert: true,
      });
      return;
    }

    await ctx.answerCallbackQuery();
    await ctx
      .editMessageText(t(locale, "inventory.useCandyCancelled"), {
        reply_markup: new InlineKeyboard(),
      })
      .catch(() => {});
  });

  feature.use(commandGroup.middleware());
  return feature;
}
