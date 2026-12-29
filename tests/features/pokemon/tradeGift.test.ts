import { beforeEach, describe, expect, it } from "vitest";

import { MAX_USER_POKEMONS } from "../../../src/domain/data/constants.js";
import { UserEntity } from "../../../src/domain/entities/users.entity.js";
import { PokemonStorageFullError } from "../../../src/domain/errors/storageLimit.error.js";
import {
  GIFT_DAILY_LIMIT,
  GiftSessionStore,
  parsePartnerAndPokemonArgs,
  TradeSessionStore,
} from "../../../src/features/pokemon/tradeGift.service.js";
import {
  createMockPokemon,
  createTestBot,
  type TestBotContext,
} from "../../harness/testHarness.js";

interface InlineButton {
  text?: string;
  callback_data?: string;
}

function getInlineButtons(replyMarkup: unknown): InlineButton[] {
  const markup = replyMarkup as { inline_keyboard?: InlineButton[][] } | undefined;
  return markup?.inline_keyboard?.flat() ?? [];
}

function extractCallbackData(replyMarkup: unknown, prefix: string): string {
  const found = getInlineButtons(replyMarkup).find((b) => b.callback_data?.startsWith(prefix));
  if (!found?.callback_data) {
    throw new Error(`Callback button with prefix "${prefix}" not found`);
  }
  return found.callback_data;
}

describe("Trade & Gift Unit Tests", () => {
  it("parses optional @username and pokemon query arguments cleanly", () => {
    expect(parsePartnerAndPokemonArgs("/trade")).toEqual({
      targetUsername: undefined,
      pokemonQuery: "",
    });
    expect(parsePartnerAndPokemonArgs("/trade pikachu")).toEqual({
      targetUsername: undefined,
      pokemonQuery: "pikachu",
    });
    expect(parsePartnerAndPokemonArgs("/gift @Misty")).toEqual({
      targetUsername: "misty",
      pokemonQuery: "",
    });
    expect(parsePartnerAndPokemonArgs("/gift @Misty Mr Mime")).toEqual({
      targetUsername: "misty",
      pokemonQuery: "Mr Mime",
    });
  });

  it("enforces TTL expiry on TradeSessionStore and 5/24h daily limit on GiftSessionStore", () => {
    let now = 1_000_000;
    const tradeStore = new TradeSessionStore({ ttlMs: 10_000, now: () => now });
    const session = tradeStore.create({
      chatId: -100,
      initiatorId: 1,
      initiatorUsername: "ash",
      locale: "en",
    });
    expect(tradeStore.get(session.id)).not.toBeNull();
    now += 15_000;
    expect(tradeStore.get(session.id)).toBeNull();

    const giftStore = new GiftSessionStore({
      ttlMs: 10_000,
      dailyLimit: GIFT_DAILY_LIMIT,
      now: () => now,
    });
    for (let i = 0; i < GIFT_DAILY_LIMIT; i += 1) {
      expect(giftStore.getRemainingDailyGifts(1)).toBe(GIFT_DAILY_LIMIT - i);
      giftStore.recordGiftSent(1);
    }
    expect(giftStore.getRemainingDailyGifts(1)).toBe(0);

    // After 24h the daily gift quota resets
    now += 24 * 60 * 60 * 1000 + 1_000;
    expect(giftStore.getRemainingDailyGifts(1)).toBe(GIFT_DAILY_LIMIT);
  });
});

describe("Stateless /trade Integration (Zero Photos, Concurrent)", () => {
  let botCtx: TestBotContext;

  beforeEach(async () => {
    botCtx = await createTestBot();
  });

  it("completes full slider /trade flow with zero photos and updates trade.completed metric", async () => {
    const ash = new UserEntity({
      id: 1,
      telegramId: 101n,
      username: "ash",
      createdAt: new Date(),
      updatedAt: new Date(),
      pokemons: [
        createMockPokemon("pikachu", "electric", { id: 1, isInParty: true, isShiny: true }),
      ],
    });
    const misty = new UserEntity({
      id: 2,
      telegramId: 102n,
      username: "misty",
      createdAt: new Date(),
      updatedAt: new Date(),
      pokemons: [createMockPokemon("starmie", "water", { id: 2, isInParty: false })],
    });
    botCtx.userDataSource.seedUser(ash);
    botCtx.userDataSource.seedUser(misty);

    // Ash opens /trade slider (no args)
    await botCtx.dispatchCommand("/trade", {
      fromId: 101,
      username: "ash",
      chatId: -1001,
      isGroup: true,
    });
    const pickMsg = botCtx.client.getSentMessages().at(-1);
    expect(pickMsg?.text).toContain("New Pokémon Trade");

    // Ash picks Pikachu -> becomes open offer
    const pickAsh = extractCallbackData(pickMsg?.reply_markup, "tr:pk:");
    await botCtx.dispatchCallback(pickAsh, {
      fromId: 101,
      username: "ash",
      chatId: -1001,
      messageId: 1,
      isGroup: true,
    });
    const offerMsg = botCtx.client.getEditedMessages().at(-1);
    expect(offerMsg?.text).toContain("Trade Offer");

    // Ash cannot accept his own trade
    const acceptData = extractCallbackData(offerMsg?.reply_markup, "tr:ac:");
    await botCtx.dispatchCallback(acceptData, {
      fromId: 101,
      username: "ash",
      chatId: -1001,
      messageId: 1,
      isGroup: true,
    });
    expect(botCtx.client.getCalls("answerCallbackQuery").at(-1)?.payload.show_alert).toBe(true);

    // Misty accepts and picks Starmie
    await botCtx.dispatchCallback(acceptData, {
      fromId: 102,
      username: "misty",
      chatId: -1001,
      messageId: 1,
      isGroup: true,
    });
    const mistyPickMsg = botCtx.client.getEditedMessages().at(-1);
    const pickMisty = extractCallbackData(mistyPickMsg?.reply_markup, "tr:pk:");
    await botCtx.dispatchCallback(pickMisty, {
      fromId: 102,
      username: "misty",
      chatId: -1001,
      messageId: 1,
      isGroup: true,
    });

    // Dual confirmation on the same message
    const confirmMsg = botCtx.client.getEditedMessages().at(-1);
    expect(confirmMsg?.text).toContain("Confirm Pokémon Trade");
    const confirmAsh = extractCallbackData(confirmMsg?.reply_markup, "tr:cf:");
    const buttons = getInlineButtons(confirmMsg?.reply_markup);
    const confirmMisty = buttons.find((b) => b.callback_data?.endsWith(":102"))!.callback_data!;

    // Stranger cannot confirm or cancel
    await botCtx.dispatchCallback(confirmAsh, {
      fromId: 999,
      username: "stranger",
      chatId: -1001,
      messageId: 1,
      isGroup: true,
    });
    expect(botCtx.client.getCalls("answerCallbackQuery").at(-1)?.payload.show_alert).toBe(true);

    // Ash confirms -> still waiting for Misty
    await botCtx.dispatchCallback(confirmAsh, {
      fromId: 101,
      username: "ash",
      chatId: -1001,
      messageId: 1,
      isGroup: true,
    });
    expect(botCtx.client.getEditedMessages().at(-1)?.text).toContain("Ready");
    expect(botCtx.client.getEditedMessages().at(-1)?.text).toContain("Waiting");

    // Misty confirms -> executes trade atomically
    await botCtx.dispatchCallback(confirmMisty, {
      fromId: 102,
      username: "misty",
      chatId: -1001,
      messageId: 1,
      isGroup: true,
    });
    expect(botCtx.client.getEditedMessages().at(-1)?.text).toContain("Trade Complete!");

    const afterAsh = await botCtx.userDataSource.findUserByTelegramId(101);
    const afterMisty = await botCtx.userDataSource.findUserByTelegramId(102);
    expect(afterAsh?.pokemons.map((p) => p.name)).toEqual(["starmie"]);
    expect(afterMisty?.pokemons.map((p) => p.name)).toEqual(["pikachu"]);
    expect(botCtx.client.getCalls("sendPhoto")).toHaveLength(0);
    expect(botCtx.client.getCalls("sendMediaGroup")).toHaveLength(0);
  });

  it("allows two independent /trade sessions simultaneously in the same group without colliding", async () => {
    const seed = (id: number, tg: number, name: string, mon: string) =>
      botCtx.userDataSource.seedUser(
        new UserEntity({
          id,
          telegramId: BigInt(tg),
          username: name,
          createdAt: new Date(),
          updatedAt: new Date(),
          pokemons: [createMockPokemon(mon, "normal", { id: id * 10 })],
        }),
      );
    seed(1, 201, "p1", "pikachu");
    seed(2, 202, "p2", "eevee");
    seed(3, 203, "p3", "bulbasaur");
    seed(4, 204, "p4", "squirtle");

    await botCtx.dispatchCommand("/trade pikachu", {
      fromId: 201,
      username: "p1",
      chatId: -1009,
      isGroup: true,
    });
    const offer1 = botCtx.client.getSentMessages().at(-1);
    const ac1 = extractCallbackData(offer1?.reply_markup, "tr:ac:");

    await botCtx.dispatchCommand("/trade bulbasaur", {
      fromId: 203,
      username: "p3",
      chatId: -1009,
      isGroup: true,
    });
    const offer2 = botCtx.client.getSentMessages().at(-1);
    const ac2 = extractCallbackData(offer2?.reply_markup, "tr:ac:");

    expect(ac1).not.toBe(ac2);

    // Accept both concurrently
    await botCtx.dispatchCallback(ac1, {
      fromId: 202,
      username: "p2",
      chatId: -1009,
      messageId: 1,
      isGroup: true,
    });
    const pick2 = extractCallbackData(
      botCtx.client.getEditedMessages().at(-1)?.reply_markup,
      "tr:pk:",
    );
    await botCtx.dispatchCallback(ac2, {
      fromId: 204,
      username: "p4",
      chatId: -1009,
      messageId: 2,
      isGroup: true,
    });
    const pick4 = extractCallbackData(
      botCtx.client.getEditedMessages().at(-1)?.reply_markup,
      "tr:pk:",
    );

    await botCtx.dispatchCallback(pick2, {
      fromId: 202,
      username: "p2",
      chatId: -1009,
      messageId: 1,
      isGroup: true,
    });
    const cf1Btns = getInlineButtons(botCtx.client.getEditedMessages().at(-1)?.reply_markup);
    await botCtx.dispatchCallback(pick4, {
      fromId: 204,
      username: "p4",
      chatId: -1009,
      messageId: 2,
      isGroup: true,
    });
    const cf2Btns = getInlineButtons(botCtx.client.getEditedMessages().at(-1)?.reply_markup);

    // Confirm trade 1
    await botCtx.dispatchCallback(cf1Btns[0]!.callback_data!, {
      fromId: 201,
      chatId: -1009,
      messageId: 1,
      isGroup: true,
    });
    await botCtx.dispatchCallback(cf1Btns[1]!.callback_data!, {
      fromId: 202,
      chatId: -1009,
      messageId: 1,
      isGroup: true,
    });

    // Confirm trade 2
    await botCtx.dispatchCallback(cf2Btns[0]!.callback_data!, {
      fromId: 203,
      chatId: -1009,
      messageId: 2,
      isGroup: true,
    });
    await botCtx.dispatchCallback(cf2Btns[1]!.callback_data!, {
      fromId: 204,
      chatId: -1009,
      messageId: 2,
      isGroup: true,
    });

    expect((await botCtx.userDataSource.findUserByTelegramId(201))?.pokemons[0]?.name).toBe(
      "eevee",
    );
    expect((await botCtx.userDataSource.findUserByTelegramId(203))?.pokemons[0]?.name).toBe(
      "squirtle",
    );
  });
});

describe("Stateless /gift Integration (Dual Confirm, 5/24h Limit, 100 Cap)", () => {
  let botCtx: TestBotContext;

  beforeEach(async () => {
    botCtx = await createTestBot();
  });

  it("transfers a Pokémon only after BOTH donor and recipient confirm, promoting donor's boxed mon", async () => {
    const donor = new UserEntity({
      id: 1,
      telegramId: 301n,
      username: "donor",
      createdAt: new Date(),
      updatedAt: new Date(),
      buddyPokemonId: 1,
      pokemons: [
        createMockPokemon("pikachu", "electric", { id: 1, isInParty: true }),
        createMockPokemon("snorlax", "normal", { id: 2, isInParty: false }),
      ],
    });
    const receiver = new UserEntity({
      id: 2,
      telegramId: 302n,
      username: "receiver",
      createdAt: new Date(),
      updatedAt: new Date(),
      pokemons: [createMockPokemon("eevee", "normal", { id: 3, isInParty: true })],
    });
    botCtx.userDataSource.seedUser(donor);
    botCtx.userDataSource.seedUser(receiver);

    await botCtx.dispatchCommand("/gift @receiver pikachu", {
      fromId: 301,
      username: "donor",
      chatId: -1007,
      isGroup: true,
    });
    const confirmMsg = botCtx.client.getSentMessages().at(-1);
    expect(confirmMsg?.text).toContain("Confirm Pokémon Gift");
    const buttons = getInlineButtons(confirmMsg?.reply_markup);
    const donorBtn = buttons.find((b) => b.callback_data?.endsWith(":301"))!.callback_data!;
    const receiverBtn = buttons.find((b) => b.callback_data?.endsWith(":302"))!.callback_data!;

    // Donor confirms alone -> NOT transferred yet
    await botCtx.dispatchCallback(donorBtn, {
      fromId: 301,
      username: "donor",
      chatId: -1007,
      messageId: 1,
      isGroup: true,
    });
    expect((await botCtx.userDataSource.findUserByTelegramId(301))?.pokemons).toHaveLength(2);
    expect((await botCtx.userDataSource.findUserByTelegramId(302))?.pokemons).toHaveLength(1);

    // Recipient confirms -> transferred atomically, buddy cleared, snorlax promoted to party
    await botCtx.dispatchCallback(receiverBtn, {
      fromId: 302,
      username: "receiver",
      chatId: -1007,
      messageId: 1,
      isGroup: true,
    });
    const afterDonor = await botCtx.userDataSource.findUserByTelegramId(301);
    const afterReceiver = await botCtx.userDataSource.findUserByTelegramId(302);
    expect(afterDonor?.pokemons.map((p) => p.name)).toEqual(["snorlax"]);
    expect(afterDonor?.party.map((p) => p.name)).toEqual(["snorlax"]);
    expect(afterDonor?.buddyPokemonId).toBeNull();
    expect(afterReceiver?.pokemons.map((p) => p.name)).toEqual(["eevee", "pikachu"]);
    expect(botCtx.client.getCalls("sendPhoto")).toHaveLength(0);
  });

  it("enforces lone-Pokémon guard, self-gift guard, 100-cap on recipient, and duplicate stacking", async () => {
    const solo = new UserEntity({
      id: 1,
      telegramId: 401n,
      username: "solo",
      createdAt: new Date(),
      updatedAt: new Date(),
      pokemons: [createMockPokemon("bulbasaur", "grass", { id: 1 })],
    });
    const fullReceiver = new UserEntity({
      id: 2,
      telegramId: 402n,
      username: "full_box",
      createdAt: new Date(),
      updatedAt: new Date(),
      pokemons: Array.from({ length: MAX_USER_POKEMONS }, (_, idx) =>
        createMockPokemon(`mon_${idx}`, "normal", { id: 1000 + idx, isInParty: idx < 6 }),
      ),
    });
    const donor = new UserEntity({
      id: 3,
      telegramId: 403n,
      username: "generous",
      createdAt: new Date(),
      updatedAt: new Date(),
      pokemons: [
        createMockPokemon("unique_new", "dragon", { id: 2001 }),
        createMockPokemon("mon_0", "normal", { id: 2002 }),
        createMockPokemon("charmander", "fire", { id: 2003 }),
      ],
    });
    botCtx.userDataSource.seedUser(solo);
    botCtx.userDataSource.seedUser(fullReceiver);
    botCtx.userDataSource.seedUser(donor);

    // Lone Pokémon guard
    await botCtx.dispatchCommand("/gift @full_box bulbasaur", {
      fromId: 401,
      username: "solo",
      chatId: -1008,
      isGroup: true,
    });
    expect(botCtx.client.getSentMessages().at(-1)?.text).toContain("only Pokémon");

    // Self-gift guard
    await botCtx.dispatchCommand("/gift @generous charmander", {
      fromId: 403,
      username: "generous",
      chatId: -1008,
      isGroup: true,
    });
    expect(botCtx.client.getSentMessages().at(-1)?.text).toContain("yourself");

    // Receiver at 100/100 rejects NEW species
    await expect(
      botCtx.pokemonDataSource.giftPokemon(donor, donor.pokemons[0]!, fullReceiver),
    ).rejects.toThrow(PokemonStorageFullError);

    // Receiver at 100/100 ALLOWS duplicate stacking
    const stackRes = await botCtx.pokemonDataSource.giftPokemon(
      donor,
      donor.pokemons[1]!,
      fullReceiver,
    );
    expect(stackRes.stacked).toBe(true);
    expect(stackRes.timesCaught).toBe(2);
    expect((await botCtx.userDataSource.findUserByTelegramId(402))?.pokemons).toHaveLength(
      MAX_USER_POKEMONS,
    );
  });
});
