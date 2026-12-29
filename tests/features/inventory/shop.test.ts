import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { UserEntity } from "../../../src/domain/entities/users.entity.js";
import {
  computeShopPaymentPlan,
  formatPaymentSummary,
  formatShopMessage,
  formatShopPurchaseReceipt,
  parseShopPurchaseArgs,
} from "../../../src/features/inventory/inventory.service.js";
import {
  findShopItemById,
  resolveShopItem,
  SHOP_BALL_RATES,
  SHOP_ITEMS,
  SHOP_MENU_TIMEOUT_MS,
} from "../../../src/features/inventory/shop.config.js";
import { createTestBot, type TestBotContext } from "../../harness/testHarness.js";

interface InlineButton {
  text?: string;
  callback_data?: string;
}

function getInlineButtons(replyMarkup: unknown): InlineButton[] {
  const markup = replyMarkup as { inline_keyboard?: InlineButton[][] } | undefined;
  return markup?.inline_keyboard?.flat() ?? [];
}

describe("Shop Config & Service Unit Tests", () => {
  it("uses the configured ball exchange rates", () => {
    expect(SHOP_BALL_RATES.GREAT_BALL_COST_POKEBALLS).toBe(5);
    expect(SHOP_BALL_RATES.ULTRA_BALL_COST_GREATBALLS).toBe(5);
    expect(SHOP_BALL_RATES.MASTER_BALL_COST_ULTRABALLS).toBe(20);
    expect(SHOP_ITEMS.map((item) => item.id)).toEqual([
      "great_ball",
      "ultra_ball",
      "master_ball",
      "rare_candy",
      "incense",
    ]);
  });

  it("resolves shop items by id and aliases", () => {
    expect(resolveShopItem("great")?.id).toBe("great_ball");
    expect(resolveShopItem("super")?.id).toBe("great_ball");
    expect(resolveShopItem("ULTRA")?.id).toBe("ultra_ball");
    expect(resolveShopItem("masterball")?.id).toBe("master_ball");
    expect(resolveShopItem("candy")?.id).toBe("rare_candy");
    expect(resolveShopItem("incienso")?.id).toBe("incense");
    expect(resolveShopItem("potion")).toBeUndefined();
  });

  it("parses shop command arguments cleanly", () => {
    expect(parseShopPurchaseArgs("/shop")).toEqual({ kind: "menu" });
    expect(parseShopPurchaseArgs("/tienda")).toEqual({ kind: "menu" });

    const single = parseShopPurchaseArgs("/shop great");
    expect(single.kind).toBe("purchase");
    if (single.kind === "purchase") {
      expect(single.item.id).toBe("great_ball");
      expect(single.quantity).toBe(1);
    }

    const withBuy = parseShopPurchaseArgs("/shop buy ultra 3");
    expect(withBuy.kind).toBe("purchase");
    if (withBuy.kind === "purchase") {
      expect(withBuy.item.id).toBe("ultra_ball");
      expect(withBuy.quantity).toBe(3);
    }

    expect(parseShopPurchaseArgs("/shop unknown").kind).toBe("error");
    expect(parseShopPurchaseArgs("/shop great 0").kind).toBe("error");
    expect(parseShopPurchaseArgs("/shop great abc").kind).toBe("error");
    expect(parseShopPurchaseArgs("/shop great 101").kind).toBe("error");
  });

  it("formats shop message with balances and rates", () => {
    const user = new UserEntity({
      id: 1,
      telegramId: 100,
      username: "red_trainer",
      createdAt: new Date(),
      updatedAt: new Date(),
      pokemons: [],
      pokeballs: 15,
      greatballs: 5,
      ultraballs: 20,
      masterballs: 1,
    });

    const message = formatShopMessage(user, "✅ Exchanged <b>5 🔴 → 1 🔵 Great Ball</b>!");
    expect(message).toContain("Poké Mart");
    expect(message).toContain("@red_trainer");
    expect(message).toContain("🔴 <b>15</b>");
    expect(message).toContain("🔵 <b>5</b>");
    expect(message).toContain("🟡 <b>20</b>");
    expect(message).toContain("🟣 <b>1</b>");
    expect(message).toContain("(max 3)");
    expect(message).toContain("✅ Exchanged <b>5 🔴 → 1 🔵 Great Ball</b>!");
    expect(message).not.toContain("Auto-closes");
  });

  it("formats compact purchase receipt with singular/plural labels and updated balance", () => {
    const user = new UserEntity({
      id: 1,
      telegramId: 100,
      username: "red_trainer",
      createdAt: new Date(),
      updatedAt: new Date(),
      pokemons: [],
      pokeballs: 5,
      greatballs: 7,
      ultraballs: 0,
      masterballs: 1,
    });

    const greatItem = SHOP_ITEMS[0]!;
    const singleReceipt = formatShopPurchaseReceipt(user, greatItem, 1);
    expect(singleReceipt).toContain("Purchase Complete!");
    expect(singleReceipt).toContain("@red_trainer");
    expect(singleReceipt).toContain("Exchanged <b>5 🔴 → 1 🔵 Great Ball</b>");
    expect(singleReceipt).toContain("🔴 <b>5</b>");
    expect(singleReceipt).toContain("🔵 <b>7</b>");
    expect(singleReceipt).not.toContain("Poké Mart");

    const pluralReceipt = formatShopPurchaseReceipt(user, greatItem, 2);
    expect(pluralReceipt).toContain("Exchanged <b>10 🔴 → 2 🔵 Great Balls</b>");
  });
});

describe("Shop Bot Commands & Callbacks Integration", () => {
  let botCtx: TestBotContext;

  beforeEach(async () => {
    botCtx = await createTestBot();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("/shop rejects unregistered users", async () => {
    await botCtx.dispatchCommand("/shop", { fromId: 999 });
    const msgs = botCtx.client.getSentMessages();
    expect(msgs[0]?.text).toContain("You are not registered");
  });

  it("/shop opens the interactive shop menu with inline buttons", async () => {
    botCtx.userDataSource.seedUser(
      new UserEntity({
        id: 1,
        telegramId: 101,
        username: "misty",
        createdAt: new Date(),
        updatedAt: new Date(),
        pokemons: [],
        pokeballs: 12,
        greatballs: 5,
        ultraballs: 20,
        masterballs: 0,
      }),
    );

    await botCtx.dispatchCommand("/shop", { fromId: 101, username: "misty" });
    const msgs = botCtx.client.getSentMessages();
    expect(msgs.length).toBe(1);
    expect(msgs[0]?.text).toContain("Poké Mart");
    expect(msgs[0]?.text).toContain("5 🔴 → 1 🔵");
    expect(msgs[0]?.text).toContain("5 🔵 → 1 🟡");
    expect(msgs[0]?.text).toContain("20 🟡 → 1 🟣");
    expect(msgs[0]?.text).toContain("(max 2)");

    const buttons = getInlineButtons(msgs[0]?.reply_markup);
    expect(buttons.some((b) => b.callback_data === "shop:tab:ball:101")).toBe(true);
    expect(buttons.some((b) => b.callback_data === "shop:tab:item:101")).toBe(true);
    expect(buttons.some((b) => b.callback_data === "shop:buy:great_ball:1:101")).toBe(true);
    expect(buttons.some((b) => b.callback_data === "shop:buy:great_ball:2:101")).toBe(true);
    expect(buttons.some((b) => b.callback_data === "shop:close:101")).toBe(true);
  });

  it("/shop supports direct text purchases with a compact receipt (no menu buttons or auto-delete)", async () => {
    vi.useFakeTimers();
    botCtx.userDataSource.seedUser(
      new UserEntity({
        id: 1,
        telegramId: 101,
        username: "ash",
        createdAt: new Date(),
        updatedAt: new Date(),
        pokemons: [],
        pokeballs: 10,
        greatballs: 5,
        ultraballs: 20,
        masterballs: 0,
      }),
    );

    await botCtx.dispatchCommand("/shop great 2", { fromId: 101, username: "ash" });
    await botCtx.dispatchCommand("/shop ultra", { fromId: 101, username: "ash" });
    await botCtx.dispatchCommand("/shop master", { fromId: 101, username: "ash" });

    const msgs = botCtx.client.getSentMessages();
    expect(msgs).toHaveLength(3);
    expect(msgs[0]?.text).toContain("Purchase Complete!");
    expect(msgs[0]?.text).toContain("Exchanged <b>10 🔴 → 2 🔵 Great Balls</b>");
    expect(msgs[0]?.text).not.toContain("Poké Mart");
    expect(msgs[0]?.reply_markup).toBeUndefined();

    expect(msgs[1]?.text).toContain("Exchanged <b>5 🔵 → 1 🟡 Ultra Ball</b>");
    expect(msgs[1]?.reply_markup).toBeUndefined();

    expect(msgs[2]?.text).toContain("Exchanged <b>20 🟡 → 1 🟣 Master Ball</b>");
    expect(msgs[2]?.reply_markup).toBeUndefined();

    await vi.advanceTimersByTimeAsync(SHOP_MENU_TIMEOUT_MS + 10_000);
    expect(botCtx.client.getCalls("deleteMessage")).toHaveLength(0);

    const updated = await botCtx.userDataSource.findUserByTelegramId(101);
    expect(updated?.pokeballs).toBe(0);
    expect(updated?.greatballs).toBe(2); // 5 + 2 - 5
    expect(updated?.ultraballs).toBe(1); // 20 + 1 - 20
    expect(updated?.masterballs).toBe(1);
  });

  it("/shop rejects purchases with insufficient balls without going negative", async () => {
    botCtx.userDataSource.seedUser(
      new UserEntity({
        id: 1,
        telegramId: 101,
        username: "brock",
        createdAt: new Date(),
        updatedAt: new Date(),
        pokemons: [],
        pokeballs: 4,
        greatballs: 0,
        ultraballs: 0,
        masterballs: 0,
      }),
    );

    await botCtx.dispatchCommand("/shop great", { fromId: 101, username: "brock" });
    const msgs = botCtx.client.getSentMessages();
    expect(msgs[0]?.text).toContain("Not enough");
    expect(msgs[0]?.text).toContain("need 5, but you have 4");

    const unchanged = await botCtx.userDataSource.findUserByTelegramId(101);
    expect(unchanged?.pokeballs).toBe(4);
    expect(unchanged?.greatballs).toBe(0);
  });

  it("handles inline shop purchase callbacks and blocks other users from hijacking", async () => {
    botCtx.userDataSource.seedUser(
      new UserEntity({
        id: 1,
        telegramId: 101,
        username: "gary",
        createdAt: new Date(),
        updatedAt: new Date(),
        pokemons: [],
        pokeballs: 7,
        greatballs: 1,
        ultraballs: 0,
        masterballs: 0,
      }),
    );

    await botCtx.dispatchCommand("/shop", { fromId: 101, username: "gary" });
    const messageId = 1;

    // Another user tries to click Gary's shop button
    await botCtx.dispatchCallback("shop:buy:great_ball:101", {
      fromId: 202,
      username: "stranger",
      messageId,
    });
    const afterHijack = await botCtx.userDataSource.findUserByTelegramId(101);
    expect(afterHijack?.pokeballs).toBe(7);
    expect(afterHijack?.greatballs).toBe(1);
    expect(botCtx.client.getEditedMessages().length).toBe(0);

    // Owner clicks the button
    await botCtx.dispatchCallback("shop:buy:great_ball:101", {
      fromId: 101,
      username: "gary",
      messageId,
    });
    const afterBuy = await botCtx.userDataSource.findUserByTelegramId(101);
    expect(afterBuy?.pokeballs).toBe(2);
    expect(afterBuy?.greatballs).toBe(2);
    expect(botCtx.client.getEditedMessages()[0]?.text).toContain(
      "Exchanged <b>5 🔴 → 1 🔵 Great Ball</b>!",
    );
  });

  it("supports quick bulk inline purchases and closes the shop via cancel button (owner only)", async () => {
    botCtx.userDataSource.seedUser(
      new UserEntity({
        id: 1,
        telegramId: 105,
        username: "may",
        createdAt: new Date(),
        updatedAt: new Date(),
        pokemons: [],
        pokeballs: 15,
        greatballs: 0,
        ultraballs: 0,
        masterballs: 0,
      }),
    );

    await botCtx.dispatchCommand("/shop", { fromId: 105, username: "may" });
    const sentId = 1000;

    // Quick bulk purchase x3
    await botCtx.dispatchCallback("shop:buy:great_ball:3:105", {
      fromId: 105,
      username: "may",
      messageId: sentId,
    });
    const afterBulk = await botCtx.userDataSource.findUserByTelegramId(105);
    expect(afterBulk?.pokeballs).toBe(0);
    expect(afterBulk?.greatballs).toBe(3);

    // Another user cannot close May's shop
    await botCtx.dispatchCallback("shop:close:105", {
      fromId: 202,
      username: "stranger",
      messageId: sentId,
    });
    expect(botCtx.client.getCalls("deleteMessage")).toHaveLength(0);

    // Owner closes the shop -> deletes message
    await botCtx.dispatchCallback("shop:close:105", {
      fromId: 105,
      username: "may",
      messageId: sentId,
    });
    const deleteCalls = botCtx.client.getCalls("deleteMessage");
    expect(deleteCalls).toHaveLength(1);
    expect(deleteCalls[0]?.payload.message_id).toBe(sentId);
  });

  it("auto-deletes inactive shop messages after timeout and resets the timer on purchase", async () => {
    vi.useFakeTimers();
    botCtx.userDataSource.seedUser(
      new UserEntity({
        id: 1,
        telegramId: 106,
        username: "dawn",
        createdAt: new Date(),
        updatedAt: new Date(),
        pokemons: [],
        pokeballs: 10,
        greatballs: 0,
        ultraballs: 0,
        masterballs: 0,
      }),
    );

    await botCtx.dispatchCommand("/shop", { fromId: 106, username: "dawn" });
    const sentMsgId = 1000;

    // Advance partway through the timeout -> not deleted yet
    await vi.advanceTimersByTimeAsync(SHOP_MENU_TIMEOUT_MS - 10_000);
    expect(botCtx.client.getCalls("deleteMessage")).toHaveLength(0);

    // Buying resets the inactivity timer
    await botCtx.dispatchCallback("shop:buy:great_ball:1:106", {
      fromId: 106,
      username: "dawn",
      messageId: sentMsgId,
    });
    await vi.advanceTimersByTimeAsync(SHOP_MENU_TIMEOUT_MS - 10_000);
    expect(botCtx.client.getCalls("deleteMessage")).toHaveLength(0);

    // After full timeout without further interaction -> deleted automatically
    await vi.advanceTimersByTimeAsync(10_000);
    const deleteCalls = botCtx.client.getCalls("deleteMessage");
    expect(deleteCalls).toHaveLength(1);
    expect(deleteCalls[0]?.payload.chat_id).toBe(106);
    expect(deleteCalls[0]?.payload.message_id).toBe(sentMsgId);
  });

  it("computes multi-tier shop payment plans with netting, exact change, and Master Ball protection", () => {
    const candy = findShopItemById("rare_candy")!;
    const incense = findShopItemById("incense")!;
    const greatBall = findShopItemById("great_ball")!;

    const makeUser = (balls: {
      pokeballs?: number;
      greatballs?: number;
      ultraballs?: number;
      masterballs?: number;
    }) =>
      new UserEntity({
        id: 1,
        telegramId: 500,
        username: "planner",
        createdAt: new Date(),
        updatedAt: new Date(),
        pokemons: [],
        pokeballs: balls.pokeballs ?? 0,
        greatballs: balls.greatballs ?? 0,
        ultraballs: balls.ultraballs ?? 0,
        masterballs: balls.masterballs ?? 0,
      });

    // Exact higher-tier payment: 2 Great Balls for 1 Rare Candy (10 🔴)
    const exactGreat = computeShopPaymentPlan(makeUser({ greatballs: 2 }), candy, 1);
    expect(exactGreat).toEqual({ spend: { greatballs: 2 }, change: {}, totalCost: 10 });
    expect(formatPaymentSummary(exactGreat!, "en")).toBe("2 🔵");

    // Mixed-tier payment: 5 Pokéballs + 1 Great Ball = 10 🔴
    const mixed = computeShopPaymentPlan(makeUser({ pokeballs: 5, greatballs: 1 }), candy, 1);
    expect(mixed).toEqual({ spend: { pokeballs: 5, greatballs: 1 }, change: {}, totalCost: 10 });
    expect(formatPaymentSummary(mixed!, "en")).toBe("5 🔴 + 1 🔵");

    // Netting preserves lower-tier balls: 2 🔴 + 2 🔵 -> spends only 2 🔵
    const netted = computeShopPaymentPlan(makeUser({ pokeballs: 2, greatballs: 2 }), candy, 1);
    expect(netted).toEqual({ spend: { greatballs: 2 }, change: {}, totalCost: 10 });

    // Breaking Ultra Ball for Rare Candy (10 🔴): -1 🟡, +3 🔵 change
    const breakUltraCandy = computeShopPaymentPlan(makeUser({ ultraballs: 1 }), candy, 1);
    expect(breakUltraCandy).toEqual({
      spend: { ultraballs: 1 },
      change: { greatballs: 3 },
      totalCost: 10,
    });
    expect(formatPaymentSummary(breakUltraCandy!, "en")).toBe("1 🟡 (change: +3 🔵)");
    expect(formatPaymentSummary(breakUltraCandy!, "es")).toBe("1 🟡 (cambio: +3 🔵)");

    // Breaking Ultra Ball for Incense (15 🔴): -1 🟡, +2 🔵 change
    const breakUltraIncense = computeShopPaymentPlan(makeUser({ ultraballs: 1 }), incense, 1);
    expect(breakUltraIncense).toEqual({
      spend: { ultraballs: 1 },
      change: { greatballs: 2 },
      totalCost: 15,
    });

    // Master Balls are NEVER auto-spent for shop items
    expect(computeShopPaymentPlan(makeUser({ masterballs: 5 }), candy, 1)).toBeNull();

    // Higher-tier equivalence does NOT apply to ball upgrades (cannot break Ultra to buy Great)
    expect(computeShopPaymentPlan(makeUser({ ultraballs: 2 }), greatBall, 1)).toBeNull();
  });

  it("allows buying Rare Candy and Incense with Great/Ultra Balls via /shop and inline buttons", async () => {
    botCtx.userDataSource.seedUser(
      new UserEntity({
        id: 1,
        telegramId: 108,
        username: "rich_balls",
        createdAt: new Date(),
        updatedAt: new Date(),
        pokemons: [],
        pokeballs: 0,
        greatballs: 2,
        ultraballs: 1,
        masterballs: 1,
      }),
    );

    // /shop menu opens on Pokéballs tab; switching to Items tab shows Rare Candy & Incense
    await botCtx.dispatchCommand("/shop", { fromId: 108, username: "rich_balls" });
    await botCtx.dispatchCallback("shop:tab:item:108", {
      fromId: 108,
      username: "rich_balls",
      messageId: 1,
    });
    const menuMsg = botCtx.client.getEditedMessages().at(-1);
    expect(menuMsg?.text).toContain("🍬 <b>Rare Candy</b>");
    expect(menuMsg?.text).not.toContain("🔒 🍬");
    expect(menuMsg?.text).toContain("(max 3)");
    const buttons = getInlineButtons(menuMsg?.reply_markup);
    expect(buttons.some((b) => b.callback_data === "shop:buy:rare_candy:3:108")).toBe(true);

    // Direct buy Rare Candy with 0 🔴 and 2 🔵 -> spends 2 🔵
    await botCtx.dispatchCommand("/shop candy", { fromId: 108, username: "rich_balls" });
    const candyReceipt = botCtx.client.getSentMessages()[1];
    expect(candyReceipt?.text).toContain("Exchanged <b>2 🔵 → 1 🍬 Rare Candy</b>");

    let updated = await botCtx.userDataSource.findUserByTelegramId(108);
    expect(updated?.pokeballs).toBe(0);
    expect(updated?.greatballs).toBe(0);
    expect(updated?.ultraballs).toBe(1);
    expect(updated?.rareCandies).toBe(1);

    // Inline buy Incense (15 🔴) with 0 🔴, 0 🔵, 1 🟡 -> spends 1 🟡 and returns +2 🔵 change!
    await botCtx.dispatchCallback("shop:buy:incense:1:108", {
      fromId: 108,
      username: "rich_balls",
      messageId: 1,
    });
    const edited = botCtx.client.getEditedMessages().at(-1);
    expect(edited?.text).toContain("Exchanged <b>1 🟡 (change: +2 🔵) → 1 🌿 Incense</b>!");

    updated = await botCtx.userDataSource.findUserByTelegramId(108);
    expect(updated?.pokeballs).toBe(0);
    expect(updated?.greatballs).toBe(2);
    expect(updated?.ultraballs).toBe(0);
    expect(updated?.masterballs).toBe(1); // untouched!
    expect(updated?.incenses).toBe(1);

    // Trying to buy Incense again with only 2 🔵 (10 🔴 equiv) + 1 🟣 fails without touching Master Ball
    await botCtx.dispatchCommand("/shop incense", { fromId: 108, username: "rich_balls" });
    expect(botCtx.client.getSentMessages().at(-1)?.text).toContain("need 15 🔴 equiv.");
    expect(botCtx.client.getSentMessages().at(-1)?.text).toContain("have 10 🔴 equiv.");
    const finalUser = await botCtx.userDataSource.findUserByTelegramId(108);
    expect(finalUser?.masterballs).toBe(1);
    expect(finalUser?.incenses).toBe(1);
  });
});
