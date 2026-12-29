import { beforeEach, describe, expect, it } from "vitest";

import { UserEntity } from "../../../src/domain/entities/users.entity.js";
import {
  createTeamEditorKeyboard,
  createTeamHubKeyboard,
  filterCollectionForTeamBuilder,
  formatTeamHubMessage,
  TeamDraftStore,
} from "../../../src/features/pokemon/teamBuilder.service.js";
import { parseTeamCommand } from "../../../src/features/pokemon/teamPreset.service.js";
import {
  createMockPokemon,
  createTestBot,
  type TestBotContext,
} from "../../harness/testHarness.js";

interface InlineButton {
  text?: string;
  callback_data?: string;
  url?: string;
}

function getInlineButtons(replyMarkup: unknown): InlineButton[] {
  const markup = replyMarkup as { inline_keyboard?: InlineButton[][] } | undefined;
  return markup?.inline_keyboard?.flat() ?? [];
}

function makeRichUser(telegramId = 101, count = 10): UserEntity {
  const names = [
    "pikachu",
    "charizard",
    "blastoise",
    "gengar",
    "dragonite",
    "snorlax",
    "swampert",
    "lucario",
    "garchomp",
    "mewtwo",
  ];
  const pokemons = Array.from({ length: count }, (_, idx) =>
    createMockPokemon(names[idx % names.length]!, idx % 2 === 0 ? "electric" : "fire", {
      id: idx + 1,
      isInParty: idx < 3,
      isShiny: idx === 0 || idx === 9,
      timesCaught: idx + 1,
    }),
  );

  return new UserEntity({
    id: 1,
    telegramId,
    username: "red",
    createdAt: new Date(),
    updatedAt: new Date(),
    pokemons,
  });
}

describe("Team Builder Unit Tests", () => {
  it("parses /team hub and /team rename shortcuts cleanly", () => {
    expect(parseTeamCommand("/team")).toEqual({ action: "hub" });
    expect(parseTeamCommand("/equipo")).toEqual({ action: "hub" });
    expect(parseTeamCommand("/team rename Alpha -> Beta")).toEqual({
      action: "rename",
      target: "Alpha",
      newName: "Beta",
    });
    expect(parseTeamCommand("/equipo renombrar 1 Escuadron")).toEqual({
      action: "rename",
      target: "1",
      newName: "Escuadron",
    });
    expect(parseTeamCommand("/team rename")).toMatchObject({ action: "error" });
    expect(parseTeamCommand(`/team rename 1 ${"x".repeat(30)}`)).toMatchObject({
      action: "error",
    });
  });

  it("manages drafts, enforces 6-Pokemon limit, preserves selection across filters, and expires by TTL", () => {
    let now = 1_000_000;
    const store = new TeamDraftStore({ ttlMs: 10_000, now: () => now });
    const user = makeRichUser(101, 10);
    const ownedIds = new Set(user.pokemons.map((p) => p.id!));

    const draft = store.startNewPreset(101, []);
    expect(draft.format).toBe("6v6");
    expect(draft.target).toEqual({ kind: "preset", presetId: null, name: "Team 1" });
    expect(draft.selectedIds).toEqual([]);

    // Add 6 Pokémon (from both party and box)
    for (let id = 1; id <= 6; id++) {
      const res = store.togglePokemon(101, id, ownedIds);
      expect(res?.outcome).toBe("added");
    }
    // 7th Pokémon blocked
    expect(store.togglePokemon(101, 7, ownedIds)?.outcome).toBe("full");

    // Removing one opens a slot again
    expect(store.togglePokemon(101, 2, ownedIds)?.outcome).toBe("removed");
    expect(store.get(101)?.selectedIds).toEqual([1, 3, 4, 5, 6]);

    // Switching filter resets page to 0 but keeps selection intact
    store.setPage(101, 1, 2);
    expect(store.get(101)?.page).toBe(1);
    store.setFilter(101, "box");
    expect(store.get(101)?.page).toBe(0);
    expect(store.get(101)?.selectedIds).toEqual([1, 3, 4, 5, 6]);

    // Stable filter ordering (Party first, then Box)
    const allFiltered = filterCollectionForTeamBuilder(user, "all");
    expect(allFiltered.slice(0, 3).every((p) => p.isInParty)).toBe(true);
    expect(allFiltered.slice(3).every((p) => !p.isInParty)).toBe(true);
    expect(filterCollectionForTeamBuilder(user, "shiny").map((p) => p.id)).toEqual([1, 10]);

    // TTL expiration clears draft
    now += 15_000;
    expect(store.get(101)).toBeNull();
  });

  it("renders vertical Active Party list in Hub and slider buttons without 3v3/6v6 toggle", () => {
    const user = makeRichUser(101, 10);
    const hubText = formatTeamHubMessage(user, [], undefined, "en");
    // Vertical Active Party list (each Pokémon on its own numbered line)
    expect(hubText).toContain("1. Pikachu ✨ (Lv.");
    expect(hubText).toContain("\n2. Charizard (Lv.");
    expect(hubText).toContain("\n3. Blastoise (Lv.");
    expect(hubText).not.toContain("· 2. Charizard");

    const hubButtons = getInlineButtons(createTeamHubKeyboard(user, [], "en"));
    expect(hubButtons.some((b) => b.callback_data === "tm:edit:party")).toBe(true);
    expect(hubButtons.some((b) => b.callback_data === "tm:new")).toBe(true);
    expect(hubButtons.some((b) => b.callback_data === "tm:close")).toBe(true);
    expect(hubButtons.some((b) => b.text?.includes("3v3"))).toBe(false);

    const store = new TeamDraftStore();
    const draft = store.startNewPreset(101, []);
    const editorButtons = getInlineButtons(createTeamEditorKeyboard(user, draft, "en"));
    expect(editorButtons.some((b) => b.callback_data === "tm:pg:1")).toBe(true);
    expect(editorButtons.some((b) => b.callback_data === "tm:ren")).toBe(true);
    expect(editorButtons.some((b) => b.callback_data === "tm:clr")).toBe(true);
    expect(editorButtons.some((b) => b.callback_data === "tm:save")).toBe(true);
    expect(editorButtons.some((b) => b.callback_data === "tm:hub")).toBe(true);
    expect(editorButtons.some((b) => b.callback_data === "tm:fmt")).toBe(false);
    expect(editorButtons.some((b) => b.callback_data === "tm:saveact")).toBe(false);
    for (const btn of editorButtons) {
      if (btn.callback_data) {
        expect(Buffer.byteLength(btn.callback_data, "utf8")).toBeLessThanOrEqual(64);
      }
    }
  });
});

describe("Team Builder DM & Interactive Integration Tests", () => {
  let botCtx: TestBotContext;

  beforeEach(async () => {
    botCtx = await createTestBot();
  });

  it("redirects /team from a group chat to the user's private chat (zero photos)", async () => {
    botCtx.userDataSource.seedUser(makeRichUser(101, 5));

    await botCtx.dispatchCommand("/team", {
      fromId: 101,
      username: "red",
      chatId: -100555,
      isGroup: true,
    });

    const sent = botCtx.client.getSentMessages();
    expect(sent).toHaveLength(2);
    // First message goes to DM (chat_id === userId) with Team Hub
    expect(sent[0]?.chatId).toBe(101);
    expect(sent[0]?.text).toContain("Team Builder");
    expect(getInlineButtons(sent[0]?.reply_markup).some((b) => b.callback_data === "tm:new")).toBe(
      true,
    );
    // Second message is short confirmation in the group
    expect(sent[1]?.chatId).toBe(-100555);
    expect(sent[1]?.text).toContain("private chat");
    expect(botCtx.client.getCalls("sendPhoto")).toHaveLength(0);
  });

  it("falls back to a ?start=team deep-link button when DM fails (403), and /start team opens Hub in DM", async () => {
    botCtx.userDataSource.seedUser(makeRichUser(102, 4));
    botCtx.client.blockSendMessageTo(102);

    await botCtx.dispatchCommand("/team", {
      fromId: 102,
      username: "blue",
      chatId: -100555,
      isGroup: true,
    });

    const groupMsgs = botCtx.client.getSentMessages();
    const groupReply = groupMsgs.find((m) => m.chatId === -100555);
    expect(groupReply).toBeDefined();
    const openDmBtn = getInlineButtons(groupReply?.reply_markup).find((b) =>
      b.url?.includes("?start=team"),
    );
    expect(openDmBtn).toBeDefined();

    // User clicks deep-link -> /start team in private chat opens Team Hub directly
    const dmBot = await createTestBot();
    dmBot.userDataSource.seedUser(makeRichUser(103, 4));
    await dmBot.dispatchCommand("/start team", {
      fromId: 103,
      username: "green",
      chatId: 103,
      isGroup: false,
    });
    const dmMsgs = dmBot.client.getSentMessages();
    expect(dmMsgs).toHaveLength(1);
    expect(dmMsgs[0]?.text).toContain("Team Builder");
  });

  it("builds a new team across slider pages (Party + Box), renames inline, saves without altering Active Party, then activates via Use", async () => {
    botCtx.userDataSource.seedUser(makeRichUser(101, 10));

    // Open Team Hub in DM
    await botCtx.dispatchCommand("/team", { fromId: 101, username: "red", isGroup: false });
    expect(botCtx.client.getCalls("sendPhoto")).toHaveLength(0);

    // Tap "+ New Team"
    await botCtx.dispatchCallback("tm:new", { fromId: 101, messageId: 1, isGroup: false });
    expect(botCtx.client.getEditedMessages().at(-1)?.text).toContain("Editing: Team 1");

    // Pick Pikachu (id 1, in Party) on Page 1
    await botCtx.dispatchCallback("tm:tog:1", { fromId: 101, messageId: 1, isGroup: false });
    // Page slider to Page 2 and pick Mewtwo (id 10, in Box)
    await botCtx.dispatchCallback("tm:pg:1", { fromId: 101, messageId: 1, isGroup: false });
    expect(botCtx.client.getEditedMessages().at(-1)?.text).toContain("Page 2/2");

    await botCtx.dispatchCallback("tm:tog:10", { fromId: 101, messageId: 1, isGroup: false });
    const afterPickText = botCtx.client.getEditedMessages().at(-1)?.text ?? "";
    expect(afterPickText).toContain("1. Pikachu ✨");
    expect(afterPickText).toContain("2. Mewtwo ✨");

    // Tap Rename and send new name via text in DM
    await botCtx.dispatchCallback("tm:ren", { fromId: 101, messageId: 1, isGroup: false });
    expect(botCtx.client.getEditedMessages().at(-1)?.text).toContain(
      "Send a message with the new name",
    );

    await botCtx.dispatchText("Champions", { fromId: 101, username: "red", isGroup: false });
    expect(botCtx.client.getSentMessages().at(-1)?.text).toContain("Editing: Champions");

    // Tap Save -> persists preset ("6v6", [1, 10]) WITHOUT changing Active Party ([1, 2, 3])
    await botCtx.dispatchCallback("tm:save", { fromId: 101, messageId: 2, isGroup: false });
    const savedPresets = await botCtx.teamPresetDataSource.findByUserId(1);
    expect(savedPresets).toHaveLength(1);
    expect(savedPresets[0]?.name).toBe("Champions");
    expect(savedPresets[0]?.format).toBe("6v6");
    expect(savedPresets[0]?.pokemonIds).toEqual([1, 10]);

    const beforeUse = await botCtx.userDataSource.findUserByTelegramId(101);
    expect(beforeUse?.party.map((p) => p.id)).toEqual([1, 2, 3]);

    // Activate saved team from Hub via "⚡ Use"
    await botCtx.dispatchCallback(`tm:load:${savedPresets[0]!.id}`, {
      fromId: 101,
      messageId: 2,
      isGroup: false,
    });
    const afterUse = await botCtx.userDataSource.findUserByTelegramId(101);
    expect(afterUse?.party.map((p) => p.id)).toEqual([1, 10]);

    // Zero photos were ever sent across the entire flow
    expect(botCtx.client.getCalls("sendPhoto")).toHaveLength(0);
    expect(botCtx.client.getCalls("editMessageMedia")).toHaveLength(0);
  });

  it("edits Active Party directly, enforces 3-team limit, supports /team rename, delete, and private-only callback guard", async () => {
    botCtx.userDataSource.seedUser(makeRichUser(101, 6));

    // Edit Active Party directly: clear & select id 4 (Gengar, in Box) and id 5 (Dragonite, in Box)
    await botCtx.dispatchCallback("tm:edit:party", { fromId: 101, messageId: 1, isGroup: false });
    await botCtx.dispatchCallback("tm:clr", { fromId: 101, messageId: 1, isGroup: false });
    await botCtx.dispatchCallback("tm:tog:4", { fromId: 101, messageId: 1, isGroup: false });
    await botCtx.dispatchCallback("tm:tog:5", { fromId: 101, messageId: 1, isGroup: false });
    await botCtx.dispatchCallback("tm:save", { fromId: 101, messageId: 1, isGroup: false });

    const afterPartyEdit = await botCtx.userDataSource.findUserByTelegramId(101);
    expect(afterPartyEdit?.party.map((p) => p.id)).toEqual([4, 5]);

    // Seed 3 presets and verify 4th is blocked
    const p1 = await botCtx.teamPresetDataSource.savePreset({
      userId: 1,
      name: "Alpha",
      format: "6v6",
      pokemonIds: [1],
    });
    await botCtx.teamPresetDataSource.savePreset({
      userId: 1,
      name: "Beta",
      format: "6v6",
      pokemonIds: [2],
    });
    await botCtx.teamPresetDataSource.savePreset({
      userId: 1,
      name: "Gamma",
      format: "6v6",
      pokemonIds: [3],
    });

    await botCtx.dispatchCallback("tm:new", { fromId: 101, messageId: 1, isGroup: false });
    expect(botCtx.client.getCalls("answerCallbackQuery").at(-1)?.payload.show_alert).toBe(true);

    // /team rename shortcut still works cleanly
    await botCtx.dispatchCommand("/team rename Alpha Omega", {
      fromId: 101,
      username: "red",
      isGroup: false,
    });
    const afterRename = await botCtx.teamPresetDataSource.findByUserId(1);
    expect(afterRename.some((p) => p.name === "Omega")).toBe(true);

    // Delete preset via callback
    await botCtx.dispatchCallback(`tm:del:${p1.id}`, { fromId: 101, messageId: 1, isGroup: false });
    expect(await botCtx.teamPresetDataSource.findByUserId(1)).toHaveLength(2);

    // Group callback blocked with alert
    await botCtx.dispatchCallback("tm:hub", {
      fromId: 101,
      chatId: -100999,
      messageId: 1,
      isGroup: true,
    });
    expect(botCtx.client.getCalls("answerCallbackQuery").at(-1)?.payload.show_alert).toBe(true);
  });
});
