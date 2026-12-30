import type { Composer } from "grammy";

import type { AppContext } from "../../../presentation/data/types.js";
import { registerFeatureCommand, resolveLocale, t } from "../../common/index.js";
import * as inventory from "../inventory.service.js";

import type { InventoryFeatureRuntime } from "./runtime.js";

function formatDailyBonusLines(
  rewards: { ultraballs: number; masterballs: number },
  locale: ReturnType<typeof resolveLocale>,
): string {
  const bonusLines: string[] = [];
  if (rewards.ultraballs > 0) {
    bonusLines.push(t(locale, "inventory.dailyUltraBonus", { count: rewards.ultraballs }));
  }
  if (rewards.masterballs > 0) {
    bonusLines.push(t(locale, "inventory.dailyMasterBonus", { count: rewards.masterballs }));
  }
  return bonusLines.length > 0 ? `\n${bonusLines.join("\n")}` : "";
}

export function registerBagDailyHandlers(
  feature: Composer<AppContext>,
  rt: InventoryFeatureRuntime,
): void {
  const { deps, commandGroup, dailyInFlight } = rt;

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
      await ctx.reply(
        t(locale, "inventory.dailyClaimedMessage", {
          streak: newStreak,
          pokeballs: rewards.pokeballs,
          greatballs: rewards.greatballs,
          bonusText: formatDailyBonusLines(rewards, locale),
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
    await ctx.reply(
      t(locale, "inventory.dailyClaimedMessage", {
        streak: newStreak,
        pokeballs: rewards.pokeballs,
        greatballs: rewards.greatballs,
        bonusText: formatDailyBonusLines(rewards, locale),
      }),
      { parse_mode: "HTML" },
    );
  });
}
