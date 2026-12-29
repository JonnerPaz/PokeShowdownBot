import { InlineKeyboard } from "grammy";

import type { BattleFormat } from "../../domain/battle/types.js";
import { MAX_PKMN_PARTY } from "../../domain/data/constants.js";
import type { PokemonEntity } from "../../domain/entities/pokemon.entity.js";
import {
  MAX_PRESET_NAME_LENGTH,
  MAX_TEAM_PRESETS,
  type TeamPresetEntity,
} from "../../domain/entities/teamPreset.entity.js";
import type { UserEntity } from "../../domain/entities/users.entity.js";
import { type BotLocale, t } from "../common/i18n.js";
import { escapeHtml } from "../common/stringHelper.js";

import { getPokemonLevel } from "./pokemon.service.js";

export const TEAM_BUILDER_PAGE_SIZE = 6;
export const TEAM_DRAFT_TTL_MS = 15 * 60 * 1000;
export const DEFAULT_NEW_TEAM_FORMAT: BattleFormat = "6v6";

export type TeamCollectionFilter = "all" | "party" | "box" | "shiny";

export type TeamBuilderTarget =
  { kind: "party" } | { kind: "preset"; presetId: number | null; name: string };

export interface TeamDraftSession {
  telegramId: number;
  target: TeamBuilderTarget;
  format: BattleFormat;
  selectedIds: number[];
  page: number;
  filter: TeamCollectionFilter;
  awaitingRename: boolean;
  editorMessageId?: number | undefined;
  updatedAt: number;
}

export interface TeamToggleResult {
  draft: TeamDraftSession;
  outcome: "added" | "removed" | "full" | "invalid";
}

/**
 * Per-trainer in-memory draft store for the private-chat `/team` builder.
 *
 * Keyed by `telegramId` rather than `chatId` because `/team` redirects group
 * invocations to private chat (preventing opponents from scouting party or
 * preset edits in public groups). Drafts expire lazily after `TEAM_DRAFT_TTL_MS`.
 */
export class TeamDraftStore {
  private readonly drafts = new Map<number, TeamDraftSession>();
  private readonly ttlMs: number;
  private readonly now: () => number;

  constructor(options?: { ttlMs?: number; now?: () => number }) {
    this.ttlMs = options?.ttlMs ?? TEAM_DRAFT_TTL_MS;
    this.now = options?.now ?? (() => Date.now());
  }

  public get(telegramId: number): TeamDraftSession | null {
    this.pruneExpired();
    const draft = this.drafts.get(telegramId);
    if (!draft) return null;
    if (this.now() - draft.updatedAt > this.ttlMs) {
      this.drafts.delete(telegramId);
      return null;
    }
    return draft;
  }

  public clear(telegramId: number): void {
    this.drafts.delete(telegramId);
  }

  public startPartyEdit(telegramId: number, user: UserEntity): TeamDraftSession {
    this.pruneExpired();
    const activeParty = user.party.length > 0 ? user.party : user.pokemons.slice(0, MAX_PKMN_PARTY);
    const selectedIds = activeParty
      .map((p) => p.id)
      .filter((id): id is number => id !== null)
      .slice(0, MAX_PKMN_PARTY);

    const draft: TeamDraftSession = {
      telegramId,
      target: { kind: "party" },
      format: DEFAULT_NEW_TEAM_FORMAT,
      selectedIds,
      page: 0,
      filter: "all",
      awaitingRename: false,
      updatedAt: this.now(),
    };
    this.drafts.set(telegramId, draft);
    return draft;
  }

  public startPresetEdit(
    telegramId: number,
    user: UserEntity,
    preset: TeamPresetEntity,
  ): TeamDraftSession {
    this.pruneExpired();
    const ownedIds = new Set(
      user.pokemons.map((p) => p.id).filter((id): id is number => id !== null),
    );
    const seen = new Set<number>();
    const selectedIds: number[] = [];
    for (const id of preset.pokemonIds) {
      if (ownedIds.has(id) && !seen.has(id) && selectedIds.length < MAX_PKMN_PARTY) {
        seen.add(id);
        selectedIds.push(id);
      }
    }

    const draft: TeamDraftSession = {
      telegramId,
      target: { kind: "preset", presetId: preset.id, name: preset.name },
      format: DEFAULT_NEW_TEAM_FORMAT,
      selectedIds,
      page: 0,
      filter: "all",
      awaitingRename: false,
      updatedAt: this.now(),
    };
    this.drafts.set(telegramId, draft);
    return draft;
  }

  public startNewPreset(telegramId: number, existingPresets: TeamPresetEntity[]): TeamDraftSession {
    this.pruneExpired();
    const takenNames = new Set(existingPresets.map((p) => p.name.trim().toLowerCase()));
    let slot = 1;
    while (takenNames.has(`team ${slot}`)) {
      slot += 1;
    }

    const draft: TeamDraftSession = {
      telegramId,
      target: { kind: "preset", presetId: null, name: `Team ${slot}` },
      format: DEFAULT_NEW_TEAM_FORMAT,
      selectedIds: [],
      page: 0,
      filter: "all",
      awaitingRename: false,
      updatedAt: this.now(),
    };
    this.drafts.set(telegramId, draft);
    return draft;
  }

  public togglePokemon(
    telegramId: number,
    pokemonId: number,
    ownedIds: ReadonlySet<number>,
  ): TeamToggleResult | null {
    const draft = this.get(telegramId);
    if (!draft) return null;

    draft.awaitingRename = false;
    draft.updatedAt = this.now();

    const existingIndex = draft.selectedIds.indexOf(pokemonId);
    if (existingIndex !== -1) {
      draft.selectedIds.splice(existingIndex, 1);
      return { draft, outcome: "removed" };
    }

    if (!ownedIds.has(pokemonId)) {
      return { draft, outcome: "invalid" };
    }

    if (draft.selectedIds.length >= MAX_PKMN_PARTY) {
      return { draft, outcome: "full" };
    }

    draft.selectedIds.push(pokemonId);
    return { draft, outcome: "added" };
  }

  public setPage(telegramId: number, page: number, totalPages: number): TeamDraftSession | null {
    const draft = this.get(telegramId);
    if (!draft) return null;

    const safeTotal = Math.max(1, totalPages);
    draft.page = ((page % safeTotal) + safeTotal) % safeTotal;
    draft.awaitingRename = false;
    draft.updatedAt = this.now();
    return draft;
  }

  public setFilter(telegramId: number, filter: TeamCollectionFilter): TeamDraftSession | null {
    const draft = this.get(telegramId);
    if (!draft) return null;

    draft.filter = filter;
    draft.page = 0;
    draft.awaitingRename = false;
    draft.updatedAt = this.now();
    return draft;
  }

  public clearSelection(telegramId: number): TeamDraftSession | null {
    const draft = this.get(telegramId);
    if (!draft) return null;

    draft.selectedIds = [];
    draft.awaitingRename = false;
    draft.updatedAt = this.now();
    return draft;
  }

  public setAwaitingRename(
    telegramId: number,
    awaiting: boolean,
    editorMessageId?: number,
  ): TeamDraftSession | null {
    const draft = this.get(telegramId);
    if (!draft || draft.target.kind !== "preset") return null;

    draft.awaitingRename = awaiting;
    if (editorMessageId !== undefined) {
      draft.editorMessageId = editorMessageId;
    }
    draft.updatedAt = this.now();
    return draft;
  }

  public applyRename(telegramId: number, newName: string): TeamDraftSession | null {
    const draft = this.get(telegramId);
    if (!draft || draft.target.kind !== "preset") return null;

    draft.target = { ...draft.target, name: newName.trim() };
    draft.awaitingRename = false;
    draft.updatedAt = this.now();
    return draft;
  }

  private pruneExpired(): void {
    const cutoff = this.now() - this.ttlMs;
    for (const [key, session] of this.drafts.entries()) {
      if (session.updatedAt < cutoff) {
        this.drafts.delete(key);
      }
    }
  }
}

function formatPokemonBaseName(pokemon: PokemonEntity): string {
  const capitalized = pokemon.name.charAt(0).toUpperCase() + pokemon.name.slice(1);
  return pokemon.nickname ?? capitalized;
}

export function filterCollectionForTeamBuilder(
  user: UserEntity,
  filter: TeamCollectionFilter,
): PokemonEntity[] {
  const ordered = [
    ...user.pokemons.filter((p) => p.id !== null && p.isInParty),
    ...user.pokemons.filter((p) => p.id !== null && !p.isInParty),
  ];

  if (filter === "party") {
    return ordered.filter((p) => p.isInParty);
  }
  if (filter === "box") {
    return ordered.filter((p) => !p.isInParty);
  }
  if (filter === "shiny") {
    return ordered.filter((p) => p.isShiny);
  }
  return ordered;
}

function filterDisplayLabel(filter: TeamCollectionFilter, locale: BotLocale): string {
  switch (filter) {
    case "party":
      return t(locale, "team.filterParty");
    case "box":
      return t(locale, "team.filterBox");
    case "shiny":
      return t(locale, "team.filterShiny");
    case "all":
    default:
      return t(locale, "team.filterAll");
  }
}

export function formatTeamHubMessage(
  user: UserEntity,
  presets: TeamPresetEntity[],
  statusLine?: string,
  locale: BotLocale = "en",
): string {
  const lvLabel = locale === "es" ? "Nv." : "Lv.";
  const party = user.party.length > 0 ? user.party : user.pokemons.slice(0, MAX_PKMN_PARTY);
  const partyLines =
    party.length > 0
      ? party
          .map((p, idx) => {
            const name = escapeHtml(formatPokemonBaseName(p));
            const shiny = p.isShiny ? " ✨" : "";
            const level = getPokemonLevel(p.timesCaught);
            return `${idx + 1}. ${name}${shiny} (${lvLabel} ${level})`;
          })
          .join("\n")
      : `<i>${t(locale, "team.empty")}</i>`;

  const pokemonById = new Map(user.pokemons.map((p) => [p.id, p]));
  const teamLines: string[] = [];
  for (let i = 0; i < MAX_TEAM_PRESETS; i++) {
    const preset = presets[i];
    if (!preset) {
      teamLines.push(`${i + 1}. ${t(locale, "team.emptySlot")}`);
      continue;
    }
    const members = preset.pokemonIds
      .map((id) => pokemonById.get(id))
      .filter((p): p is PokemonEntity => Boolean(p))
      .map((p) => `${escapeHtml(formatPokemonBaseName(p))}${p.isShiny ? " ✨" : ""}`);
    const memberStr =
      members.length > 0 ? members.join(", ") : t(locale, "team.noAvailablePokemon");
    teamLines.push(`${i + 1}. <b>${escapeHtml(preset.name)}</b> — ${memberStr}`);
  }

  const statusBlock = statusLine ? `\n${statusLine}\n` : "";

  return t(locale, "team.hubMessage", {
    username: escapeHtml(user.username),
    partyCount: party.length,
    maxParty: MAX_PKMN_PARTY,
    partyLines,
    count: presets.length,
    maxPresets: MAX_TEAM_PRESETS,
    teamLines: teamLines.join("\n"),
    statusBlock,
  });
}

export function createTeamHubKeyboard(
  user: UserEntity,
  presets: TeamPresetEntity[],
  locale: BotLocale = "en",
): InlineKeyboard {
  const kb = new InlineKeyboard();
  const partyCount =
    user.party.length > 0 ? user.party.length : Math.min(user.pokemons.length, MAX_PKMN_PARTY);

  kb.text(
    t(locale, "team.btnEditParty", { count: partyCount, max: MAX_PKMN_PARTY }),
    "tm:edit:party",
  ).row();

  for (const preset of presets) {
    if (preset.id === null) continue;
    kb.text(`✏️ ${preset.name}`, `tm:edit:${preset.id}`)
      .text(t(locale, "team.btnUse"), `tm:load:${preset.id}`)
      .text("🗑️", `tm:del:${preset.id}`)
      .row();
  }

  if (presets.length < MAX_TEAM_PRESETS) {
    kb.text(t(locale, "team.btnNewTeam"), "tm:new").row();
  }

  kb.text(t(locale, "team.btnClose"), "tm:close");
  return kb;
}

export function formatTeamEditorMessage(
  user: UserEntity,
  draft: TeamDraftSession,
  statusLine?: string,
  locale: BotLocale = "en",
): string {
  const lvLabel = locale === "es" ? "Nv." : "Lv.";
  const title =
    draft.target.kind === "party"
      ? t(locale, "team.activePartyTitle")
      : escapeHtml(draft.target.name);

  const pokemonById = new Map(user.pokemons.map((p) => [p.id, p]));
  const selectedLines =
    draft.selectedIds.length > 0
      ? draft.selectedIds
          .map((id, idx) => {
            const p = pokemonById.get(id);
            if (!p) return null;
            const name = escapeHtml(formatPokemonBaseName(p));
            const shiny = p.isShiny ? " ✨" : "";
            const level = getPokemonLevel(p.timesCaught);
            return `${idx + 1}. ${name}${shiny} (${lvLabel} ${level})`;
          })
          .filter((line): line is string => Boolean(line))
          .join("\n")
      : t(locale, "team.editorEmptySelection");

  const filtered = filterCollectionForTeamBuilder(user, draft.filter);
  const totalPages = Math.max(1, Math.ceil(filtered.length / TEAM_BUILDER_PAGE_SIZE));
  const safePage = Math.max(0, Math.min(draft.page, totalPages - 1));

  const renameNotice = draft.awaitingRename
    ? `\n\n${t(locale, "team.renamePrompt", { max: MAX_PRESET_NAME_LENGTH })}`
    : "";
  const statusBlock = statusLine ? `\n${statusLine}` : "";

  return t(locale, "team.editorMessage", {
    title,
    selected: draft.selectedIds.length,
    max: MAX_PKMN_PARTY,
    selectedLines,
    filterLabel: filterDisplayLabel(draft.filter, locale),
    page: safePage + 1,
    totalPages,
    renameNotice,
    statusBlock,
  });
}

export function createTeamEditorKeyboard(
  user: UserEntity,
  draft: TeamDraftSession,
  locale: BotLocale = "en",
): InlineKeyboard {
  const kb = new InlineKeyboard();
  const filtered = filterCollectionForTeamBuilder(user, draft.filter);
  const totalPages = Math.max(1, Math.ceil(filtered.length / TEAM_BUILDER_PAGE_SIZE));
  const safePage = Math.max(0, Math.min(draft.page, totalPages - 1));
  const slice = filtered.slice(
    safePage * TEAM_BUILDER_PAGE_SIZE,
    (safePage + 1) * TEAM_BUILDER_PAGE_SIZE,
  );

  slice.forEach((p, idx) => {
    if (p.id === null) return;
    const order = draft.selectedIds.indexOf(p.id);
    const shiny = p.isShiny ? " ✨" : "";
    const baseName = formatPokemonBaseName(p);
    const shortName = baseName.length > 14 ? `${baseName.slice(0, 13)}…` : baseName;
    const label =
      order !== -1
        ? `✅#${order + 1} ${shortName}${shiny}`
        : `${p.isInParty ? "🎒" : "📦"} ${shortName}${shiny}`;
    kb.text(label, `tm:tog:${p.id}`);
    if (idx % 2 === 1) {
      kb.row();
    }
  });

  if (slice.length % 2 !== 0) {
    kb.row();
  }

  if (totalPages > 1) {
    const prevPage = (safePage - 1 + totalPages) % totalPages;
    const nextPage = (safePage + 1) % totalPages;
    kb.text(t(locale, "pokemon.btnPrev"), `tm:pg:${prevPage}`)
      .text(`${safePage + 1}/${totalPages}`, "tm:noop")
      .text(t(locale, "pokemon.btnNext"), `tm:pg:${nextPage}`)
      .row();
  }

  const fltBtn = (filter: TeamCollectionFilter, text: string) =>
    `${draft.filter === filter ? "🔘 " : ""}${text}`;
  kb.text(fltBtn("all", t(locale, "team.filterAll")), "tm:flt:all")
    .text(fltBtn("party", `🎒 ${t(locale, "team.filterParty")}`), "tm:flt:party")
    .text(fltBtn("box", `📦 ${t(locale, "team.filterBox")}`), "tm:flt:box")
    .text(fltBtn("shiny", `✨ ${t(locale, "team.filterShiny")}`), "tm:flt:shiny")
    .row();

  if (draft.target.kind === "preset") {
    kb.text(t(locale, "team.btnRename"), "tm:ren").text(t(locale, "team.btnClear"), "tm:clr").row();
  } else {
    kb.text(t(locale, "team.btnClear"), "tm:clr").row();
  }

  kb.text(t(locale, "team.btnSave"), "tm:save").row();
  kb.text(t(locale, "team.btnBack"), "tm:hub").text(t(locale, "team.btnClose"), "tm:close");

  return kb;
}

export function formatTeamGroupDmSentMessage(locale: BotLocale, username?: string): string {
  const mention = username ? `@${escapeHtml(username)}` : t(locale, "team.trainerFallback");
  return t(locale, "team.groupDmSent", { mention });
}

export function formatTeamGroupDmFailedMessage(locale: BotLocale, username?: string): string {
  const mention = username ? `@${escapeHtml(username)}` : t(locale, "team.trainerFallback");
  return t(locale, "team.groupDmFailed", { mention });
}

export function createTeamOpenDmKeyboard(locale: BotLocale, botUsername: string): InlineKeyboard {
  return new InlineKeyboard().url(
    t(locale, "team.btnOpenDm"),
    `https://t.me/${botUsername}?start=team`,
  );
}
