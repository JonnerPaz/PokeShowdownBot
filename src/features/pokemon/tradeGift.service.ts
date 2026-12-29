import { randomBytes } from "node:crypto";

import { InlineKeyboard } from "grammy";

import type { PokemonEntity } from "../../domain/entities/pokemon.entity.js";
import type { UserEntity } from "../../domain/entities/users.entity.js";
import { MEMORY_PRUNE_INTERVAL } from "../../presentation/services/slidingWindowStore.js";
import { type BotLocale, t } from "../common/i18n.js";
import { escapeHtml } from "../common/stringHelper.js";

import { formatTradePokemonLabel, getPokemonLevel } from "./pokemon.service.js";

export const TRADE_GIFT_PAGE_SIZE = 6;
export const TRADE_GIFT_SESSION_TTL_MS = 5 * 60 * 1000;
/** Maximum Pokémon gifts a trainer can send within `GIFT_DAILY_WINDOW_MS`. */
export const GIFT_DAILY_LIMIT = 5;
/** Sliding window (ms) for the per-trainer `/gift` send limit (24 hours). */
export const GIFT_DAILY_WINDOW_MS = 24 * 60 * 60 * 1000;

export type TradeSessionStatus = "pick_initiator" | "open_offer" | "pick_partner" | "confirm";

export interface TradeSession {
  id: string;
  chatId: number;
  initiatorId: number;
  initiatorUsername: string;
  initiatorPokemonId?: number | undefined;
  initiatorPokemonLabel?: string | undefined;
  initiatorPokemonLevel?: number | undefined;
  initiatorConfirmed: boolean;
  targetUsername?: string | undefined;
  partnerId?: number | undefined;
  partnerUsername?: string | undefined;
  partnerPokemonId?: number | undefined;
  partnerPokemonLabel?: string | undefined;
  partnerPokemonLevel?: number | undefined;
  partnerConfirmed: boolean;
  status: TradeSessionStatus;
  page: number;
  locale: BotLocale;
  isExecuting: boolean;
  createdAt: number;
  updatedAt: number;
}

export type GiftSessionStatus = "pick_pokemon" | "confirm";

export interface GiftSession {
  id: string;
  chatId: number;
  donorId: number;
  donorUsername: string;
  recipientId: number;
  recipientUsername: string;
  pokemonId?: number | undefined;
  pokemonLabel?: string | undefined;
  pokemonLevel?: number | undefined;
  donorConfirmed: boolean;
  recipientConfirmed: boolean;
  status: GiftSessionStatus;
  page: number;
  locale: BotLocale;
  isExecuting: boolean;
  createdAt: number;
  updatedAt: number;
}

function generateSessionId(): string {
  return randomBytes(4).toString("hex");
}

function getOrderedCollection(user: UserEntity): PokemonEntity[] {
  return [
    ...user.pokemons.filter((p) => p.id !== null && p.isInParty),
    ...user.pokemons.filter((p) => p.id !== null && !p.isInParty),
  ];
}

function formatShortButtonName(pokemon: PokemonEntity): string {
  const cap = pokemon.name.charAt(0).toUpperCase() + pokemon.name.slice(1);
  const raw = pokemon.nickname ?? cap;
  return raw.length > 14 ? `${raw.slice(0, 13)}…` : raw;
}

export interface ParsedPartnerAndPokemonArgs {
  targetUsername?: string | undefined;
  pokemonQuery: string;
}

export function parsePartnerAndPokemonArgs(rawText: string): ParsedPartnerAndPokemonArgs {
  const tokens = rawText.trim().split(/\s+/).slice(1);
  if (tokens.length === 0) {
    return { pokemonQuery: "" };
  }

  let targetUsername: string | undefined;
  const remaining: string[] = [];

  for (const token of tokens) {
    if (!targetUsername && token.startsWith("@") && token.length > 1) {
      targetUsername = token.slice(1).toLowerCase();
    } else {
      remaining.push(token);
    }
  }

  return {
    targetUsername,
    pokemonQuery: remaining.join(" ").trim(),
  };
}

/**
 * Stateless in-memory store for group `/trade` sessions.
 *
 * Replaced `@grammyjs/conversations` because grammY conversations lock state
 * per chat (`ctx.chatId`), which caused concurrent trades or battles in the
 * same group to collide or abort each other. Each session carries an
 * `isExecuting` mutex to block double-tap duplicate swaps.
 */
export class TradeSessionStore {
  private readonly sessions = new Map<string, TradeSession>();
  private readonly ttlMs: number;
  private readonly now: () => number;
  private ops = 0;

  constructor(options?: { ttlMs?: number; now?: () => number }) {
    this.ttlMs = options?.ttlMs ?? TRADE_GIFT_SESSION_TTL_MS;
    this.now = options?.now ?? (() => Date.now());
  }

  public create(params: {
    chatId: number;
    initiatorId: number;
    initiatorUsername: string;
    locale: BotLocale;
    targetUsername?: string | undefined;
    initialPokemon?: PokemonEntity | undefined;
  }): TradeSession {
    this.maybePrune();
    const id = generateSessionId();
    const ts = this.now();
    const session: TradeSession = {
      id,
      chatId: params.chatId,
      initiatorId: params.initiatorId,
      initiatorUsername: params.initiatorUsername,
      initiatorPokemonId: params.initialPokemon?.id ?? undefined,
      initiatorPokemonLabel: params.initialPokemon
        ? formatTradePokemonLabel(params.initialPokemon)
        : undefined,
      initiatorPokemonLevel: params.initialPokemon
        ? getPokemonLevel(params.initialPokemon.timesCaught)
        : undefined,
      initiatorConfirmed: false,
      targetUsername: params.targetUsername,
      partnerConfirmed: false,
      status: params.initialPokemon ? "open_offer" : "pick_initiator",
      page: 0,
      locale: params.locale,
      isExecuting: false,
      createdAt: ts,
      updatedAt: ts,
    };
    this.sessions.set(id, session);
    return session;
  }

  public get(id: string): TradeSession | null {
    const session = this.sessions.get(id);
    if (!session) return null;
    if (this.now() - session.updatedAt > this.ttlMs) {
      this.sessions.delete(id);
      return null;
    }
    return session;
  }

  public delete(id: string): void {
    this.sessions.delete(id);
  }

  public touch(session: TradeSession): void {
    session.updatedAt = this.now();
  }

  private maybePrune(): void {
    this.ops += 1;
    if (this.ops < MEMORY_PRUNE_INTERVAL) return;
    this.ops = 0;
    const cutoff = this.now() - this.ttlMs;
    for (const [id, session] of this.sessions) {
      if (session.updatedAt < cutoff) {
        this.sessions.delete(id);
      }
    }
  }
}

/**
 * Stateless in-memory store for `/gift` sessions and the per-donor 24h sliding
 * window cap (`dailyLimit` gifts per `dailyWindowMs`), which discourages
 * funneling Pokémon from alt accounts into a main account without requiring
 * extra database tables.
 */
export class GiftSessionStore {
  private readonly sessions = new Map<string, GiftSession>();
  private readonly dailySends = new Map<number, number[]>();
  private readonly ttlMs: number;
  private readonly dailyLimit: number;
  private readonly dailyWindowMs: number;
  private readonly now: () => number;
  private ops = 0;

  constructor(options?: {
    ttlMs?: number;
    dailyLimit?: number;
    dailyWindowMs?: number;
    now?: () => number;
  }) {
    this.ttlMs = options?.ttlMs ?? TRADE_GIFT_SESSION_TTL_MS;
    this.dailyLimit = options?.dailyLimit ?? GIFT_DAILY_LIMIT;
    this.dailyWindowMs = options?.dailyWindowMs ?? GIFT_DAILY_WINDOW_MS;
    this.now = options?.now ?? (() => Date.now());
  }

  public create(params: {
    chatId: number;
    donorId: number;
    donorUsername: string;
    recipientId: number;
    recipientUsername: string;
    locale: BotLocale;
    initialPokemon?: PokemonEntity | undefined;
  }): GiftSession {
    this.maybePrune();
    const id = generateSessionId();
    const ts = this.now();
    const session: GiftSession = {
      id,
      chatId: params.chatId,
      donorId: params.donorId,
      donorUsername: params.donorUsername,
      recipientId: params.recipientId,
      recipientUsername: params.recipientUsername,
      pokemonId: params.initialPokemon?.id ?? undefined,
      pokemonLabel: params.initialPokemon
        ? formatTradePokemonLabel(params.initialPokemon)
        : undefined,
      pokemonLevel: params.initialPokemon
        ? getPokemonLevel(params.initialPokemon.timesCaught)
        : undefined,
      donorConfirmed: false,
      recipientConfirmed: false,
      status: params.initialPokemon ? "confirm" : "pick_pokemon",
      page: 0,
      locale: params.locale,
      isExecuting: false,
      createdAt: ts,
      updatedAt: ts,
    };
    this.sessions.set(id, session);
    return session;
  }

  public get(id: string): GiftSession | null {
    const session = this.sessions.get(id);
    if (!session) return null;
    if (this.now() - session.updatedAt > this.ttlMs) {
      this.sessions.delete(id);
      return null;
    }
    return session;
  }

  public delete(id: string): void {
    this.sessions.delete(id);
  }

  public touch(session: GiftSession): void {
    session.updatedAt = this.now();
  }

  public getRemainingDailyGifts(donorId: number): number {
    const current = this.now();
    const fresh = (this.dailySends.get(donorId) ?? []).filter(
      (ts) => current - ts < this.dailyWindowMs,
    );
    if (fresh.length === 0) {
      this.dailySends.delete(donorId);
    } else {
      this.dailySends.set(donorId, fresh);
    }
    return Math.max(0, this.dailyLimit - fresh.length);
  }

  public recordGiftSent(donorId: number): void {
    const current = this.now();
    const fresh = (this.dailySends.get(donorId) ?? []).filter(
      (ts) => current - ts < this.dailyWindowMs,
    );
    fresh.push(current);
    this.dailySends.set(donorId, fresh);
  }

  private maybePrune(): void {
    this.ops += 1;
    if (this.ops < MEMORY_PRUNE_INTERVAL) return;
    this.ops = 0;
    const current = this.now();
    const cutoff = current - this.ttlMs;
    for (const [id, session] of this.sessions) {
      if (session.updatedAt < cutoff) {
        this.sessions.delete(id);
      }
    }
    for (const [userId, timestamps] of this.dailySends) {
      const fresh = timestamps.filter((ts) => current - ts < this.dailyWindowMs);
      if (fresh.length === 0) {
        this.dailySends.delete(userId);
      } else {
        this.dailySends.set(userId, fresh);
      }
    }
  }
}

export function formatTradePickMessage(
  session: TradeSession,
  user: UserEntity,
  locale: BotLocale,
): string {
  const ordered = getOrderedCollection(user);
  const totalPages = Math.max(1, Math.ceil(ordered.length / TRADE_GIFT_PAGE_SIZE));
  const safePage = Math.max(0, Math.min(session.page, totalPages - 1));
  const isPartner = session.status === "pick_partner";
  const header = isPartner
    ? t(locale, "trade.pickPartnerHeader", {
        username: escapeHtml(user.username),
        initiator: escapeHtml(session.initiatorUsername),
        initiatorPokemon: escapeHtml(session.initiatorPokemonLabel ?? ""),
      })
    : t(locale, "trade.pickInitiatorHeader", {
        username: escapeHtml(user.username),
      });

  return `${header}\n${t(locale, "trade.pageIndicator", { page: safePage + 1, totalPages })}`;
}

export function createTradePickKeyboard(
  session: TradeSession,
  user: UserEntity,
  locale: BotLocale,
): InlineKeyboard {
  const kb = new InlineKeyboard();
  const ordered = getOrderedCollection(user);
  const totalPages = Math.max(1, Math.ceil(ordered.length / TRADE_GIFT_PAGE_SIZE));
  const safePage = Math.max(0, Math.min(session.page, totalPages - 1));
  const slice = ordered.slice(
    safePage * TRADE_GIFT_PAGE_SIZE,
    (safePage + 1) * TRADE_GIFT_PAGE_SIZE,
  );

  slice.forEach((p, idx) => {
    if (p.id === null) return;
    const shiny = p.isShiny ? " ✨" : "";
    const tag = p.isInParty ? "🎒" : "📦";
    kb.text(`${tag} ${formatShortButtonName(p)}${shiny}`, `tr:pk:${session.id}:${p.id}`);
    if (idx % 2 === 1) kb.row();
  });

  if (slice.length % 2 !== 0) kb.row();

  if (totalPages > 1) {
    const prev = (safePage - 1 + totalPages) % totalPages;
    const next = (safePage + 1) % totalPages;
    kb.text(t(locale, "pokemon.btnPrev"), `tr:pg:${session.id}:${prev}`)
      .text(`${safePage + 1}/${totalPages}`, `tr:noop:${session.id}`)
      .text(t(locale, "pokemon.btnNext"), `tr:pg:${session.id}:${next}`)
      .row();
  }

  kb.text(t(locale, "pokemon.btnCancelEmoji"), `tr:cx:${session.id}`);
  return kb;
}

export function formatTradeOfferMessage(session: TradeSession, locale: BotLocale): string {
  const targetLine = session.targetUsername
    ? t(locale, "trade.offerTargetLine", { target: escapeHtml(session.targetUsername) })
    : "";
  return t(locale, "trade.offerMessage", {
    username: escapeHtml(session.initiatorUsername),
    label: escapeHtml(session.initiatorPokemonLabel ?? ""),
    level: session.initiatorPokemonLevel ?? 25,
    lvLabel: locale === "es" ? "Nv." : "Lv.",
    targetLine,
  });
}

export function createTradeOfferKeyboard(session: TradeSession, locale: BotLocale): InlineKeyboard {
  return new InlineKeyboard()
    .text(t(locale, "trade.btnAcceptOffer"), `tr:ac:${session.id}`)
    .text(t(locale, "pokemon.btnCancelEmoji"), `tr:cx:${session.id}`);
}

export function formatTradeConfirmMessage(session: TradeSession, locale: BotLocale): string {
  const lvLabel = locale === "es" ? "Nv." : "Lv.";
  const initStatus = session.initiatorConfirmed
    ? t(locale, "trade.statusReady")
    : t(locale, "trade.statusWaiting");
  const partnerStatus = session.partnerConfirmed
    ? t(locale, "trade.statusReady")
    : t(locale, "trade.statusWaiting");

  return t(locale, "trade.confirmMessage", {
    reqUser: escapeHtml(session.initiatorUsername),
    reqLabel: escapeHtml(session.initiatorPokemonLabel ?? ""),
    reqLevel: session.initiatorPokemonLevel ?? 25,
    reqStatus: initStatus,
    resUser: escapeHtml(session.partnerUsername ?? ""),
    resLabel: escapeHtml(session.partnerPokemonLabel ?? ""),
    resLevel: session.partnerPokemonLevel ?? 25,
    resStatus: partnerStatus,
    lvLabel,
  });
}

export function createTradeConfirmKeyboard(
  session: TradeSession,
  locale: BotLocale,
): InlineKeyboard {
  const kb = new InlineKeyboard();
  const initLabel = `${session.initiatorConfirmed ? "✅" : "☑️"} @${session.initiatorUsername}`;
  const partnerLabel = `${session.partnerConfirmed ? "✅" : "☑️"} @${session.partnerUsername ?? "partner"}`;
  return kb
    .text(initLabel, `tr:cf:${session.id}:${session.initiatorId}`)
    .text(partnerLabel, `tr:cf:${session.id}:${session.partnerId ?? 0}`)
    .row()
    .text(t(locale, "pokemon.btnCancelEmoji"), `tr:cx:${session.id}`);
}

export function formatGiftPickMessage(
  session: GiftSession,
  donor: UserEntity,
  remainingDaily: number,
  locale: BotLocale,
): string {
  const ordered = getOrderedCollection(donor);
  const totalPages = Math.max(1, Math.ceil(ordered.length / TRADE_GIFT_PAGE_SIZE));
  const safePage = Math.max(0, Math.min(session.page, totalPages - 1));

  return t(locale, "gift.pickMessage", {
    donor: escapeHtml(session.donorUsername),
    recipient: escapeHtml(session.recipientUsername),
    remaining: remainingDaily,
    limit: GIFT_DAILY_LIMIT,
    page: safePage + 1,
    totalPages,
  });
}

export function createGiftPickKeyboard(
  session: GiftSession,
  donor: UserEntity,
  locale: BotLocale,
): InlineKeyboard {
  const kb = new InlineKeyboard();
  const ordered = getOrderedCollection(donor);
  const totalPages = Math.max(1, Math.ceil(ordered.length / TRADE_GIFT_PAGE_SIZE));
  const safePage = Math.max(0, Math.min(session.page, totalPages - 1));
  const slice = ordered.slice(
    safePage * TRADE_GIFT_PAGE_SIZE,
    (safePage + 1) * TRADE_GIFT_PAGE_SIZE,
  );

  slice.forEach((p, idx) => {
    if (p.id === null) return;
    const shiny = p.isShiny ? " ✨" : "";
    const tag = p.isInParty ? "🎒" : "📦";
    kb.text(`${tag} ${formatShortButtonName(p)}${shiny}`, `gf:pk:${session.id}:${p.id}`);
    if (idx % 2 === 1) kb.row();
  });

  if (slice.length % 2 !== 0) kb.row();

  if (totalPages > 1) {
    const prev = (safePage - 1 + totalPages) % totalPages;
    const next = (safePage + 1) % totalPages;
    kb.text(t(locale, "pokemon.btnPrev"), `gf:pg:${session.id}:${prev}`)
      .text(`${safePage + 1}/${totalPages}`, `gf:noop:${session.id}`)
      .text(t(locale, "pokemon.btnNext"), `gf:pg:${session.id}:${next}`)
      .row();
  }

  kb.text(t(locale, "pokemon.btnCancelEmoji"), `gf:cx:${session.id}`);
  return kb;
}

export function formatGiftConfirmMessage(session: GiftSession, locale: BotLocale): string {
  const lvLabel = locale === "es" ? "Nv." : "Lv.";
  const donorStatus = session.donorConfirmed
    ? t(locale, "trade.statusReady")
    : t(locale, "trade.statusWaiting");
  const recipientStatus = session.recipientConfirmed
    ? t(locale, "trade.statusReady")
    : t(locale, "trade.statusWaiting");

  return t(locale, "gift.confirmMessage", {
    donor: escapeHtml(session.donorUsername),
    recipient: escapeHtml(session.recipientUsername),
    label: escapeHtml(session.pokemonLabel ?? ""),
    level: session.pokemonLevel ?? 25,
    lvLabel,
    donorStatus,
    recipientStatus,
  });
}

export function createGiftConfirmKeyboard(session: GiftSession, locale: BotLocale): InlineKeyboard {
  const donorBtn = `${session.donorConfirmed ? "✅" : "☑️"} ${t(locale, "gift.btnSend")} (@${session.donorUsername})`;
  const recipientBtn = `${session.recipientConfirmed ? "✅" : "☑️"} ${t(locale, "gift.btnAccept")} (@${session.recipientUsername})`;
  return new InlineKeyboard()
    .text(donorBtn, `gf:cf:${session.id}:${session.donorId}`)
    .row()
    .text(recipientBtn, `gf:cf:${session.id}:${session.recipientId}`)
    .row()
    .text(t(locale, "pokemon.btnCancelEmoji"), `gf:cx:${session.id}`);
}
