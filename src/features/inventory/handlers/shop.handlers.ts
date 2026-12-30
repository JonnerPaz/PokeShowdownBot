import type { Composer } from "grammy";

import type { UserEntity } from "../../../domain/entities/index.js";
import { BALL_CONFIGS } from "../../../domain/items/ballTypes.js";
import type { AppContext } from "../../../presentation/data/types.js";
import {
  dismissMenuMessage,
  registerFeatureCommand,
  resolveLocale,
  t,
} from "../../common/index.js";
import * as inventory from "../inventory.service.js";
import { findShopItemById, MAX_SHOP_QUANTITY, type ShopItem } from "../shop.config.js";

import type { InventoryFeatureRuntime } from "./runtime.js";

export function registerShopHandlers(
  feature: Composer<AppContext>,
  rt: InventoryFeatureRuntime,
): void {
  const { deps, commandGroup, shopMenus } = rt;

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
      shopMenus.schedule(ctx.api, sent.chat.id, sent.message_id);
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
      { parse_mode: "HTML" },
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
      shopMenus.schedule(ctx.api, msgChatId, msgId);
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
      shopMenus.schedule(ctx.api, msgChatId, msgId);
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
      shopMenus.clear(msgChatId, msgId);
    }

    await ctx.answerCallbackQuery({ text: t(locale, "inventory.shopClosedAlert") });
    await dismissMenuMessage(ctx, t(locale, "inventory.shopClosedMsg"));
  });
}
