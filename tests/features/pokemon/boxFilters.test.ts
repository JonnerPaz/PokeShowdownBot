import { beforeEach, describe, expect, it } from "vitest";

import { UserEntity } from "../../../src/domain/entities/users.entity.js";
import {
  buildBatchReleasePlan,
  decodeBoxFilter,
  encodeBoxFilter,
  filterBoxPokemons,
  formatBatchReleasePreview,
  getReleaseReward,
  parseBoxFilterArgs,
} from "../../../src/features/pokemon/pokemon.service.js";
import {
  createMockPokemon,
  createTestBot,
  type TestBotContext,
} from "../../harness/testHarness.js";

describe("PC Box Filters & Batch Release Unit Tests", () => {
  it("parses combined type, shiny, and partial query arguments", () => {
    expect(parseBoxFilterArgs("/box")).toEqual({});
    expect(parseBoxFilterArgs("/box fire")).toEqual({ type: "fire" });
    expect(parseBoxFilterArgs("/box shiny")).toEqual({ shiny: true });
    expect(parseBoxFilterArgs("/box nonshiny water")).toEqual({
      shiny: false,
      type: "water",
    });
    expect(parseBoxFilterArgs("/box fire shiny char")).toEqual({
      type: "fire",
      shiny: true,
      query: "char",
    });
    expect(parseBoxFilterArgs("/box type:normal")).toEqual({ type: "normal" });
  });

  it("filters boxed pokemon by type, shiny, and name or nickname", () => {
    const box = [
      createMockPokemon("charmander", "fire", { id: 10, isShiny: false, isInParty: false }),
      createMockPokemon("charizard", "fire", {
        id: 11,
        types: ["fire", "flying"],
        isShiny: true,
        nickname: "Blaze",
        isInParty: false,
      }),
      createMockPokemon("squirtle", "water", { id: 12, isShiny: false, isInParty: false }),
    ];

    expect(filterBoxPokemons(box, { type: "fire" }).map((p) => p.id)).toEqual([10, 11]);
    expect(filterBoxPokemons(box, { shiny: true }).map((p) => p.id)).toEqual([11]);
    expect(filterBoxPokemons(box, { query: "blaze" }).map((p) => p.id)).toEqual([11]);
    expect(filterBoxPokemons(box, { type: "fire", shiny: false }).map((p) => p.id)).toEqual([10]);
  });

  it("round-trips filter encoding within Telegram 64-byte callback limits", () => {
    const original = { type: "electric", shiny: true, query: "pika" };
    const encoded = encodeBoxFilter(original);
    expect(decodeBoxFilter(encoded)).toEqual(original);
    expect(
      Buffer.byteLength(`pkmn:b:reldo:safe:${encoded}:123456789012`, "utf8"),
    ).toBeLessThanOrEqual(64);
  });

  it("builds batch release plans respecting buddy, shiny, and last-pokemon guards", () => {
    const partyLead = createMockPokemon("pikachu", "electric", { id: 1, isInParty: true });
    const boxBuddy = createMockPokemon("eevee", "normal", { id: 2, isInParty: false });
    const boxNormal = createMockPokemon("rattata", "normal", { id: 3, isInParty: false });
    const boxShiny = createMockPokemon("zubat", "poison", {
      id: 4,
      isShiny: true,
      isInParty: false,
    });

    const user = new UserEntity({
      id: 1,
      telegramId: 101,
      username: "red",
      createdAt: new Date(),
      updatedAt: new Date(),
      pokemons: [partyLead, boxBuddy, boxNormal, boxShiny],
      buddyPokemonId: 2,
    });

    const safePlan = buildBatchReleasePlan(user, {}, false);
    expect(safePlan.releasable.map((p) => p.id)).toEqual([3]);
    expect(safePlan.skippedBuddy).toBe(true);
    expect(safePlan.skippedShinies.map((p) => p.id)).toEqual([4]);
    expect(safePlan.totalReward).toEqual({ pokeballs: 3, greatballs: 0, ultraballs: 0 });

    const allPlan = buildBatchReleasePlan(user, {}, true);
    expect(allPlan.releasable.map((p) => p.id)).toEqual([3, 4]);
    expect(allPlan.totalReward).toEqual({ pokeballs: 8, greatballs: 1, ultraballs: 0 });
  });

  it("scales release rewards by evolution stage, legendary/mythical rarity, and shiny bonus", () => {
    const rattata = createMockPokemon("rattata", "normal", { id: 1 });
    const shinyRattata = createMockPokemon("rattata", "normal", { id: 2, isShiny: true });
    const charmeleon = createMockPokemon("charmeleon", "fire", { id: 3 });
    const charizard = createMockPokemon("charizard", "fire", { id: 4 });
    const shinyCharizard = createMockPokemon("charizard", "fire", { id: 5, isShiny: true });
    const mewtwo = createMockPokemon("mewtwo", "psychic", { id: 6 });
    const shinyMew = createMockPokemon("mew", "psychic", { id: 7, isShiny: true });

    const baseReward = getReleaseReward(rattata, "en", {
      evolutionStage: 0,
      isLegendary: false,
      isMythical: false,
    });
    expect(baseReward).toMatchObject({ pokeballs: 3, greatballs: 0, ultraballs: 0 });
    expect(baseReward.text).toBe("+3 🔴 Pokéballs");

    const baseShinyReward = getReleaseReward(shinyRattata, "en", {
      evolutionStage: 0,
      isLegendary: false,
      isMythical: false,
    });
    expect(baseShinyReward).toMatchObject({ pokeballs: 5, greatballs: 1, ultraballs: 0 });
    expect(baseShinyReward.text).toBe("+5 🔴 Pokéballs & +1 🔵 Great Ball ✨");

    const stage1 = getReleaseReward(charmeleon, "en", {
      evolutionStage: 1,
      isLegendary: false,
      isMythical: false,
    });
    expect(stage1).toMatchObject({ pokeballs: 7, greatballs: 0, ultraballs: 0 });
    expect(stage1.text).toContain("+7 🔴 Pokéballs");
    expect(stage1.text).toContain("Stage 1");

    const stage2 = getReleaseReward(charizard, "en", {
      evolutionStage: 2,
      isLegendary: false,
      isMythical: false,
    });
    expect(stage2).toMatchObject({ pokeballs: 0, greatballs: 2, ultraballs: 0 });
    expect(stage2.text).toContain("+2 🔵 Great Balls");
    expect(stage2.text).not.toContain("+0 🔴");

    const stage2Shiny = getReleaseReward(shinyCharizard, "en", {
      evolutionStage: 2,
      isLegendary: false,
      isMythical: false,
    });
    expect(stage2Shiny).toMatchObject({ pokeballs: 2, greatballs: 3, ultraballs: 0 });

    const legendary = getReleaseReward(mewtwo, "en", {
      evolutionStage: 0,
      isLegendary: true,
      isMythical: false,
    });
    expect(legendary).toMatchObject({ pokeballs: 0, greatballs: 1, ultraballs: 2 });
    expect(legendary.text).toContain("+1 🔵 Great Ball & +2 🟡 Ultra Balls");
    expect(legendary.text).toContain("Legendary");

    const mythicalShiny = getReleaseReward(shinyMew, "es", {
      evolutionStage: 0,
      isLegendary: false,
      isMythical: true,
    });
    expect(mythicalShiny).toMatchObject({ pokeballs: 2, greatballs: 2, ultraballs: 2 });
    expect(mythicalShiny.text).toContain("Mítico");

    // Batch plan with metadata sums pokeballs, greatballs, and ultraballs accurately
    const user = new UserEntity({
      id: 1,
      telegramId: 201,
      username: "oak_helper",
      createdAt: new Date(),
      updatedAt: new Date(),
      pokemons: [
        createMockPokemon("pikachu", "electric", { id: 10, isInParty: true }),
        createMockPokemon("charizard", "fire", { id: 11, isInParty: false }),
        createMockPokemon("mewtwo", "psychic", { id: 12, isInParty: false }),
      ],
    });
    const metadataMap = new Map([
      ["charizard", { evolutionStage: 2 as const, isLegendary: false, isMythical: false }],
      ["mewtwo", { evolutionStage: 0 as const, isLegendary: true, isMythical: false }],
    ]);
    const plan = buildBatchReleasePlan(user, {}, false, metadataMap);
    expect(plan.totalReward).toEqual({ pokeballs: 0, greatballs: 3, ultraballs: 2 });
    const preview = formatBatchReleasePreview(plan, {}, false, "en");
    expect(preview).toContain("+3 🔵 Great Balls & +2 🟡 Ultra Balls");
    expect(preview).not.toContain("+0 🔴");
  });
});

describe("PC Box Filters & Batch Release Integration", () => {
  let botCtx: TestBotContext;

  beforeEach(async () => {
    botCtx = await createTestBot();
  });

  it("/box supports combined filters and shows a reset button when empty", async () => {
    const partyLead = createMockPokemon("pikachu", "electric", { id: 1, isInParty: true });
    const boxFire = createMockPokemon("vulpix", "fire", { id: 2, isInParty: false });
    const boxWaterShiny = createMockPokemon("magikarp", "water", {
      id: 3,
      isShiny: true,
      isInParty: false,
    });

    botCtx.userDataSource.seedUser(
      new UserEntity({
        id: 1,
        telegramId: 101,
        username: "misty",
        createdAt: new Date(),
        updatedAt: new Date(),
        pokemons: [partyLead, boxFire, boxWaterShiny],
      }),
    );

    await botCtx.dispatchCommand("/box water shiny", { fromId: 101, username: "misty" });
    const firstMsgs = botCtx.client.getSentMessages();
    expect(firstMsgs.length).toBe(1);
    expect(firstMsgs[0]?.text).toContain("Magikarp");
    expect(firstMsgs[0]?.text).toContain("Type: Water");
    expect(firstMsgs[0]?.text).toContain("✨ Shiny");

    await botCtx.dispatchCommand("/box dragon", { fromId: 101, username: "misty" });
    const allMsgs = botCtx.client.getSentMessages();
    expect(allMsgs[1]?.text).toContain("No Pokémon in your Storage Box match that filter");
  });

  it("toggles shiny filter and blocks hijackers in box callbacks", async () => {
    const partyLead = createMockPokemon("bulbasaur", "grass", { id: 1, isInParty: true });
    const boxNormal = createMockPokemon("pidgey", "flying", { id: 2, isInParty: false });
    const boxShiny = createMockPokemon("gyarados", "water", {
      id: 3,
      isShiny: true,
      isInParty: false,
    });

    botCtx.userDataSource.seedUser(
      new UserEntity({
        id: 1,
        telegramId: 101,
        username: "ash",
        createdAt: new Date(),
        updatedAt: new Date(),
        pokemons: [partyLead, boxNormal, boxShiny],
      }),
    );

    await botCtx.dispatchCommand("/box", { fromId: 101, username: "ash" });

    // Hijacker attempt
    await botCtx.dispatchCallback("pkmn:b:sh:~~:101", {
      fromId: 999,
      username: "stranger",
      messageId: 1,
    });
    expect(botCtx.client.getCalls("editMessageMedia").length).toBe(0);

    // Owner toggles shiny filter
    await botCtx.dispatchCallback("pkmn:b:sh:~~:101", {
      fromId: 101,
      username: "ash",
      messageId: 1,
    });
    const edited = botCtx.client.getCalls("editMessageMedia");
    expect(edited.length).toBe(1);
    const editedMedia = edited[0]?.payload.media as { caption?: string } | undefined;
    expect(editedMedia?.caption).toContain("Gyarados");
    expect(editedMedia?.caption).toContain("✨ Shiny");
  });

  it("/release batch previews and atomically releases eligible box pokemon with rewards", async () => {
    const partyLead = createMockPokemon("charizard", "fire", { id: 1, isInParty: true });
    const box1 = createMockPokemon("rattata", "normal", { id: 2, isInParty: false });
    const box2 = createMockPokemon("sentret", "normal", { id: 3, isInParty: false });
    const boxShiny = createMockPokemon("zigzagoon", "normal", {
      id: 4,
      isShiny: true,
      isInParty: false,
    });
    const boxBuddy = createMockPokemon("meowth", "normal", { id: 5, isInParty: false });

    botCtx.userDataSource.seedUser(
      new UserEntity({
        id: 1,
        telegramId: 101,
        username: "brock",
        createdAt: new Date(),
        updatedAt: new Date(),
        pokemons: [partyLead, box1, box2, boxShiny, boxBuddy],
        buddyPokemonId: 5,
        pokeballs: 2,
        greatballs: 0,
      }),
    );

    await botCtx.dispatchCommand("/release batch normal", { fromId: 101, username: "brock" });
    const msgs = botCtx.client.getSentMessages();
    expect(msgs[0]?.text).toContain("Batch Release Preview (2)");
    expect(msgs[0]?.text).toContain("Active Buddy protected");
    expect(msgs[0]?.text).toContain("1 Shiny Pokémon protected");

    // Confirm safe batch release (rattata + sentret = +6 pokeballs)
    await botCtx.dispatchCallback("pkmn:b:reldo:safe:normal~~:101", {
      fromId: 101,
      username: "brock",
      messageId: 1,
    });

    const updated = await botCtx.userDataSource.findUserByTelegramId(101);
    expect(updated?.pokemons.map((p) => p.id)).toEqual([1, 4, 5]);
    expect(updated?.pokeballs).toBe(8);
    expect(updated?.greatballs).toBe(0);

    // Now release the protected shiny explicitly via shiny confirmation
    await botCtx.dispatchCallback("pkmn:b:reldo:all:normal~~:101", {
      fromId: 101,
      username: "brock",
      messageId: 2,
    });

    const afterShiny = await botCtx.userDataSource.findUserByTelegramId(101);
    expect(afterShiny?.pokemons.map((p) => p.id)).toEqual([1, 5]);
    expect(afterShiny?.pokeballs).toBe(13);
    expect(afterShiny?.greatballs).toBe(1);
  });
});
