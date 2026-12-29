import { InlineKeyboard } from "grammy";

import type { UserEntity } from "../../domain/entities/users.entity.js";
import {
  BALL_CONFIGS,
  type BallUserField,
  getBallUserField,
  getUserBallCount,
} from "../../domain/items/ballTypes.js";
import { type BotLocale, t } from "../common/i18n.js";
import { escapeHtml } from "../common/stringHelper.js";

import {
  BALL_POKEBALL_VALUE,
  getShopRewardField,
  MAX_SHOP_QUANTITY,
  resolveShopItem,
  SHOP_ITEMS,
  type ShopItem,
  type ShopItemCategory,
} from "./shop.config.js";

export interface DailyRewards {
  pokeballs: number;
  greatballs: number;
  ultraballs: number;
  masterballs: number;
}

export const DAILY_COOLDOWN_MS = 20 * 60 * 60 * 1000; // 20 hours
export const STREAK_EXPIRY_MS = 48 * 60 * 60 * 1000; // 48 hours

export function calculateDailyRewards(streak: number): DailyRewards {
  let ultraballs = 0;
  let masterballs = 0;

  if (streak % 3 === 0) ultraballs += 1;
  if (streak % 7 === 0) ultraballs += 2;
  if (streak % 14 === 0) masterballs += 1;

  return {
    pokeballs: 5,
    greatballs: 2,
    ultraballs,
    masterballs,
  };
}

export function formatTimeRemaining(ms: number): string {
  const hours = Math.floor(ms / (60 * 60 * 1000));
  const minutes = Math.floor((ms % (60 * 60 * 1000)) / (60 * 1000));
  return `${hours}h ${minutes}m`;
}

export type DailyClaimResult =
  | {
      claimed: false;
      remainingMs: number;
      formattedRemaining: string;
    }
  | {
      claimed: true;
      rewards: DailyRewards;
      newStreak: number;
      updatedFields: Partial<UserEntity>;
    };

export function processDailyClaim(user: UserEntity, now: Date = new Date()): DailyClaimResult {
  if (user.lastDailyAt) {
    const elapsedMs = now.getTime() - new Date(user.lastDailyAt).getTime();
    if (elapsedMs < DAILY_COOLDOWN_MS) {
      const remainingMs = DAILY_COOLDOWN_MS - elapsedMs;
      return {
        claimed: false,
        remainingMs,
        formattedRemaining: formatTimeRemaining(remainingMs),
      };
    }
  }

  let newStreak = 1;
  if (user.lastDailyAt) {
    const elapsedMs = now.getTime() - new Date(user.lastDailyAt).getTime();
    if (elapsedMs <= STREAK_EXPIRY_MS) {
      newStreak = user.dailyStreak + 1;
    }
  }

  const rewards = calculateDailyRewards(newStreak);
  const updatedFields: Partial<UserEntity> = {
    pokeballs: user.pokeballs + rewards.pokeballs,
    greatballs: user.greatballs + rewards.greatballs,
    ultraballs: user.ultraballs + rewards.ultraballs,
    masterballs: user.masterballs + rewards.masterballs,
    lastDailyAt: now,
    dailyStreak: newStreak,
  };

  return {
    claimed: true,
    rewards,
    newStreak,
    updatedFields,
  };
}

export function formatBagMessage(
  user: UserEntity,
  now: Date = new Date(),
  locale: BotLocale = "en",
): string {
  let dailyStatus = t(locale, "inventory.dailyReady");
  if (user.lastDailyAt) {
    const elapsedMs = now.getTime() - new Date(user.lastDailyAt).getTime();
    if (elapsedMs < DAILY_COOLDOWN_MS) {
      const remainingMs = DAILY_COOLDOWN_MS - elapsedMs;
      dailyStatus = t(locale, "inventory.dailyClaimedCooldown", {
        remaining: formatTimeRemaining(remainingMs),
      });
    }
  }

  const username = escapeHtml(user.username);

  return t(locale, "inventory.bagMessage", {
    username,
    pokeballs: user.pokeballs,
    greatballs: user.greatballs,
    ultraballs: user.ultraballs,
    masterballs: user.masterballs,
    rareCandies: user.rareCandies,
    incenses: user.incenses,
    dailyStatus,
    streak: user.dailyStreak,
  });
}

export function buildBagKeyboard(
  user: UserEntity,
  callerId: number,
  locale: BotLocale = "en",
): InlineKeyboard | undefined {
  if (user.rareCandies <= 0 && user.incenses <= 0) {
    return undefined;
  }
  const kb = new InlineKeyboard();
  if (user.rareCandies > 0) {
    kb.text(
      t(locale, "inventory.bagBtnUseCandy", { count: user.rareCandies }),
      `inv:use:candy:${callerId}`,
    );
  }
  if (user.incenses > 0) {
    kb.text(
      t(locale, "inventory.bagBtnUseIncense", { count: user.incenses }),
      `inv:use:incense:${callerId}`,
    );
  }
  return kb;
}

export function formatShortDuration(ms: number): string {
  const totalSec = Math.max(1, Math.ceil(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  if (mins > 0) return `${mins}m ${secs}s`;
  return `${secs}s`;
}

const CANDY_PAGE_SIZE = 8;

export function buildCandyPokemonKeyboard(
  user: UserEntity,
  callerId: number,
  page: number = 0,
  locale: BotLocale = "en",
): InlineKeyboard {
  const kb = new InlineKeyboard();
  const list = user.pokemons.filter((p) => p.id !== null);
  const totalPages = Math.max(1, Math.ceil(list.length / CANDY_PAGE_SIZE));
  const safePage = ((page % totalPages) + totalPages) % totalPages;
  const slice = list.slice(safePage * CANDY_PAGE_SIZE, (safePage + 1) * CANDY_PAGE_SIZE);

  slice.forEach((p, idx) => {
    const cap = p.name.charAt(0).toUpperCase() + p.name.slice(1);
    const label = p.nickname ? `${p.nickname} (${cap})` : cap;
    const shiny = p.isShiny ? " ✨" : "";
    kb.text(`${label}${shiny} (${p.timesCaught}x)`, `inv:candy:pick:${p.id}:${callerId}`);
    if (idx % 2 === 1) kb.row();
  });

  if (slice.length % 2 !== 0) kb.row();

  if (totalPages > 1) {
    const prev = (safePage - 1 + totalPages) % totalPages;
    const next = (safePage + 1) % totalPages;
    kb.text("◀", `inv:candy:page:${prev}:${callerId}`)
      .text(`${safePage + 1}/${totalPages}`, "pkmn:noop")
      .text("▶", `inv:candy:page:${next}:${callerId}`)
      .row();
  }

  kb.text(t(locale, "inventory.useCandyCancelBtn"), `inv:candy:cancel:${callerId}`);
  return kb;
}

export type ParsedShopArgs =
  | { kind: "menu" }
  | { kind: "purchase"; item: ShopItem; quantity: number }
  | { kind: "error"; message: string };

export function parseShopPurchaseArgs(rawText: string, locale: BotLocale = "en"): ParsedShopArgs {
  const parts = rawText.trim().split(/\s+/).slice(1);
  if (parts.length === 0) {
    return { kind: "menu" };
  }

  const firstLower = parts[0]?.toLowerCase() ?? "";
  const tokens = firstLower === "buy" || firstLower === "comprar" ? parts.slice(1) : parts;

  if (tokens.length === 0) {
    return { kind: "menu" };
  }

  const itemToken = tokens[0] ?? "";
  const item = resolveShopItem(itemToken);
  if (!item) {
    return {
      kind: "error",
      message: t(locale, "inventory.shopUnknownItemArg"),
    };
  }

  if (tokens.length === 1) {
    return { kind: "purchase", item, quantity: 1 };
  }

  const qtyRaw = tokens[1] ?? "";
  if (!/^\d+$/.test(qtyRaw)) {
    return {
      kind: "error",
      message: t(locale, "inventory.shopQtyNotNumber", { max: MAX_SHOP_QUANTITY }),
    };
  }

  const quantity = Number(qtyRaw);
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_SHOP_QUANTITY) {
    return {
      kind: "error",
      message: t(locale, "inventory.shopQtyOutOfRange", { max: MAX_SHOP_QUANTITY }),
    };
  }

  return { kind: "purchase", item, quantity };
}

export { getShopRewardField };

export interface ShopPaymentPlan {
  spend: Partial<Record<BallUserField, number>>;
  change: Partial<Record<BallUserField, number>>;
  totalCost: number;
}

const BALL_FIELD_EMOJIS: ReadonlyArray<{ field: BallUserField; emoji: string }> = [
  { field: "pokeballs", emoji: BALL_CONFIGS.pokeball.emoji },
  { field: "greatballs", emoji: BALL_CONFIGS.greatball.emoji },
  { field: "ultraballs", emoji: BALL_CONFIGS.ultraball.emoji },
  { field: "masterballs", emoji: BALL_CONFIGS.masterball.emoji },
];

/**
 * Computes a trainer's effective purchasing power for a shop item.
 *
 * Items with `allowHigherTierBalls` (shop `item` category priced in Pokéballs)
 * accept Great and Ultra Balls at their Pokéball-equivalent value. Master Balls
 * are intentionally excluded so players never accidentally auto-spend them.
 */
export function getShopPurchasingPower(user: UserEntity, item: ShopItem): number {
  if (item.allowHigherTierBalls && item.cost.ballType === "pokeball") {
    return (
      user.pokeballs * BALL_POKEBALL_VALUE.pokeball +
      user.greatballs * BALL_POKEBALL_VALUE.greatball +
      user.ultraballs * BALL_POKEBALL_VALUE.ultraball
    );
  }
  return getUserBallCount(user, item.cost.ballType);
}

/**
 * Builds an atomic spend + change plan for purchasing `quantity` of `item`.
 *
 * For ball upgrades (or non-Pokéball-priced items), exact currency is spent.
 * For `allowHigherTierBalls` items (Rare Candy, Incense), payment runs in 3 steps:
 *  1. Spend greedily from cheapest to priciest tier (Poké -> Great -> Ultra)
 *     so higher-tier balls are preserved whenever lower-tier stock suffices.
 *  2. Net out any overshoot caused by `Math.ceil` on Great/Ultra balls by
 *     reducing already-earmarked lower-tier spend first (avoids silly "+3 ⚪
 *     change" when we could simply spend 3 fewer Pokéballs up front).
 *  3. Return any remaining overshoot as exact change (Great Balls first, then
 *     Pokéballs) so the net value deducted equals `totalCost` to the unit.
 */
export function computeShopPaymentPlan(
  user: UserEntity,
  item: ShopItem,
  quantity: number,
): ShopPaymentPlan | null {
  if (!Number.isInteger(quantity) || quantity < 1) {
    return null;
  }

  const totalCost = item.cost.amount * quantity;
  if (!item.allowHigherTierBalls || item.cost.ballType !== "pokeball") {
    const costField = getBallUserField(item.cost.ballType);
    if (user[costField] < totalCost) {
      return null;
    }
    return {
      spend: { [costField]: totalCost },
      change: {},
      totalCost,
    };
  }

  const greatVal = BALL_POKEBALL_VALUE.greatball;
  const ultraVal = BALL_POKEBALL_VALUE.ultraball;
  const totalAvailable = getShopPurchasingPower(user, item);
  if (totalAvailable < totalCost) {
    return null;
  }

  // Step 1: Greedy spend from cheapest tier up (Poké -> Great -> Ultra).
  let remaining = totalCost;
  let spendPoke = Math.min(user.pokeballs, remaining);
  remaining -= spendPoke;

  let spendGreat = 0;
  if (remaining > 0) {
    spendGreat = Math.min(user.greatballs, Math.ceil(remaining / greatVal));
    remaining -= spendGreat * greatVal;
  }

  let spendUltra = 0;
  if (remaining > 0) {
    spendUltra = Math.min(user.ultraballs, Math.ceil(remaining / ultraVal));
    remaining -= spendUltra * ultraVal;
  }

  // Step 2: Netting pass — if rounding up a Great/Ultra Ball overshot the cost,
  // trim lower-tier spend before issuing change.
  let excess = remaining < 0 ? -remaining : 0;
  if (excess > 0 && spendPoke > 0) {
    const refundPoke = Math.min(spendPoke, excess);
    spendPoke -= refundPoke;
    excess -= refundPoke;
  }
  if (excess >= greatVal && spendGreat > 0) {
    const refundGreat = Math.min(spendGreat, Math.floor(excess / greatVal));
    spendGreat -= refundGreat;
    excess -= refundGreat * greatVal;
  }

  // Step 3: Convert any leftover overshoot into minimal exact change.
  const changeGreat = Math.floor(excess / greatVal);
  const changePoke = excess % greatVal;

  const spend: Partial<Record<BallUserField, number>> = {};
  if (spendPoke > 0) spend.pokeballs = spendPoke;
  if (spendGreat > 0) spend.greatballs = spendGreat;
  if (spendUltra > 0) spend.ultraballs = spendUltra;

  const change: Partial<Record<BallUserField, number>> = {};
  if (changePoke > 0) change.pokeballs = changePoke;
  if (changeGreat > 0) change.greatballs = changeGreat;

  return { spend, change, totalCost };
}

export function formatPaymentSummary(plan: ShopPaymentPlan, locale: BotLocale = "en"): string {
  const spendParts: string[] = [];
  const changeParts: string[] = [];

  for (const { field, emoji } of BALL_FIELD_EMOJIS) {
    const spent = plan.spend[field] ?? 0;
    if (spent > 0) {
      spendParts.push(`${spent} ${emoji}`);
    }
    const returned = plan.change[field] ?? 0;
    if (returned > 0) {
      changeParts.push(`+${returned} ${emoji}`);
    }
  }

  const spendText = spendParts.join(" + ");
  if (changeParts.length === 0) {
    return spendText;
  }
  return `${spendText}${t(locale, "inventory.shopChangeSuffix", { change: changeParts.join(" ") })}`;
}

export function formatShopMessage(
  user: UserEntity,
  statusLine?: string,
  locale: BotLocale = "en",
  category: ShopItemCategory = "ball",
): string {
  const username = escapeHtml(user.username);
  const sectionTitle =
    category === "item"
      ? t(locale, "inventory.shopSectionItems")
      : t(locale, "inventory.shopSectionBalls");
  const visibleItems = SHOP_ITEMS.filter((item) => item.category === category);
  const catalogLines = visibleItems.map((item) => {
    const costConfig = BALL_CONFIGS[item.cost.ballType];
    const rewardEmoji =
      item.reward.kind === "ball" ? BALL_CONFIGS[item.reward.ballType].emoji : item.reward.emoji;
    const available = getShopPurchasingPower(user, item);
    const maxAffordable = Math.floor(available / item.cost.amount);
    const statusBadge =
      maxAffordable > 0
        ? t(locale, "inventory.shopCanBuy", { count: maxAffordable })
        : t(locale, "inventory.shopNeedBalls", {
            amount: item.cost.amount,
            emoji: costConfig.emoji,
          });
    const prefix = maxAffordable > 0 ? item.emoji : `🔒 ${item.emoji}`;
    return `${prefix} <b>${item.name}</b> — <code>${item.cost.amount} ${costConfig.emoji} → ${item.reward.amount} ${rewardEmoji}</code> ${statusBadge}`;
  });

  const statusBlock = statusLine ? `\n\n${statusLine}\n` : "\n";

  return t(locale, "inventory.shopMessage", {
    username,
    pokeballs: user.pokeballs,
    greatballs: user.greatballs,
    ultraballs: user.ultraballs,
    masterballs: user.masterballs,
    rareCandies: user.rareCandies,
    incenses: user.incenses,
    catalogLines: `${sectionTitle}\n${catalogLines.join("\n")}`,
    statusBlock,
  });
}

export function formatShopPurchaseReceipt(
  user: UserEntity,
  item: ShopItem,
  quantity: number,
  locale: BotLocale = "en",
  paymentText?: string,
): string {
  const username = escapeHtml(user.username);
  const costAmount = item.cost.amount * quantity;
  const rewardAmount = item.reward.amount * quantity;
  const costConfig = BALL_CONFIGS[item.cost.ballType];
  const resolvedPaymentText = paymentText ?? `${costAmount} ${costConfig.emoji}`;
  const itemLabel =
    rewardAmount === 1 ? item.name : item.id === "rare_candy" ? "Rare Candies" : `${item.name}s`;

  return t(locale, "inventory.shopReceipt", {
    username,
    paymentText: resolvedPaymentText,
    rewardAmount,
    rewardEmoji: item.emoji,
    itemLabel,
    pokeballs: user.pokeballs,
    greatballs: user.greatballs,
    ultraballs: user.ultraballs,
    masterballs: user.masterballs,
    rareCandies: user.rareCandies,
    incenses: user.incenses,
  });
}

export function buildShopKeyboard(
  callerId: number,
  user?: UserEntity,
  locale: BotLocale = "en",
  category: ShopItemCategory = "ball",
): InlineKeyboard {
  const keyboard = new InlineKeyboard();
  const ballsTab =
    category === "ball"
      ? `✅ ${t(locale, "inventory.shopTabBalls")}`
      : t(locale, "inventory.shopTabBalls");
  const itemsTab =
    category === "item"
      ? `✅ ${t(locale, "inventory.shopTabItems")}`
      : t(locale, "inventory.shopTabItems");

  keyboard
    .text(ballsTab, `shop:tab:ball:${callerId}`)
    .text(itemsTab, `shop:tab:item:${callerId}`)
    .row();

  const visibleItems = SHOP_ITEMS.filter((item) => item.category === category);
  for (const item of visibleItems) {
    const costConfig = BALL_CONFIGS[item.cost.ballType];
    const singleLabel = `${item.emoji} ${item.shortName} (${item.cost.amount} ${costConfig.emoji})`;
    keyboard.text(singleLabel, `shop:buy:${item.id}:1:${callerId}`);

    if (user) {
      const available = getShopPurchasingPower(user, item);
      const maxAffordable = Math.floor(available / item.cost.amount);
      if (maxAffordable >= 2) {
        const bulkQty = Math.min(maxAffordable, 5);
        const bulkCost = bulkQty * item.cost.amount;
        keyboard.text(
          `⚡ ×${bulkQty} (${bulkCost} ${costConfig.emoji})`,
          `shop:buy:${item.id}:${bulkQty}:${callerId}`,
        );
      }
    }

    keyboard.row();
  }

  keyboard.text(t(locale, "inventory.shopCloseBtn"), `shop:close:${callerId}`);
  return keyboard;
}
