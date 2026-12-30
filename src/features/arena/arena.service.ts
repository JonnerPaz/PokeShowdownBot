import { randomInt, randomUUID } from "node:crypto";

import { getActivePokemon } from "../../domain/battle/battleEngine.js";
import type { BallRewardDelta } from "../../domain/battle/battleRewards.js";
import {
  buildCpuTeam,
  CPU_TRAINER_TELEGRAM_ID,
  CPU_TRAINER_USERNAME,
} from "../../domain/battle/cpu.js";
import type { BattleEvent, BattleFormat, BattlePokemonStats } from "../../domain/battle/types.js";
import type { BattleMatchDataSource } from "../../domain/datasource/index.js";
import type { PokemonEntity, UserEntity } from "../../domain/entities/index.js";

import { QuickMatchQueue } from "./arena.matchmaking.js";
import { ArenaSettlementService } from "./arena.settlement.js";
import { ArenaRoomStore } from "./arena.store.js";
import {
  type ArenaLogMeta,
  type ArenaTurnLoop,
  createArenaTurnLoop,
  trainerProfileOf,
} from "./arena.turnLoop.js";
import {
  ArenaError,
  type ArenaEvent,
  type ArenaFinishReason,
  type ArenaListener,
  type ArenaLockedTeam,
  type ArenaLogAction,
  type ArenaParticipant,
  type ArenaRoom,
  type ArenaRoomMode,
  type SpectatorReaction,
} from "./arena.types.js";

/** Total rounds allowed before the battle is declared a draw. */
export const ARENA_MAX_TURNS = 99;
export const ARENA_DEFAULT_TURN_TIMEOUT_MS = 90_000;
export const ARENA_LOBBY_TTL_MS = 15 * 60_000;
export const ARENA_FINISHED_TTL_MS = 10 * 60_000;
export const ARENA_SWEEP_INTERVAL_MS = 60_000;
export const ARENA_QUEUE_TTL_MS = 5 * 60_000;
export const MAX_SPECTATORS_PER_ROOM = 20;
export const SPECTATOR_REACTION_MAX_LENGTH = 60;
export const SPECTATOR_REACTION_COOLDOWN_MS = 3_000;

export type QuickMatchResult =
  | { status: "queued"; format: BattleFormat }
  | { status: "matched"; room: ArenaRoom }
  | { status: "idle" };

const ROOM_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const ROOM_CODE_LENGTH = 6;
const VALID_FORMATS: readonly BattleFormat[] = ["3v3", "6v6"];

export function isBattleFormat(value: unknown): value is BattleFormat {
  return typeof value === "string" && (VALID_FORMATS as readonly string[]).includes(value);
}

export function maxTeamSizeForFormat(format: BattleFormat): number {
  return format === "6v6" ? 6 : 3;
}

export interface ArenaBattlePort {
  resolveBattlePokemon(pokemon: PokemonEntity): BattlePokemonStats | Promise<BattlePokemonStats>;
  recordBattleOutcome(
    winnerTelegramId: number | bigint,
    loserTelegramId: number | bigint,
    winningPokemonId?: number,
  ): Promise<unknown>;
  awardBattleBalls?(winnerTelegramId: number | bigint, balls: BallRewardDelta): Promise<unknown>;
}

export interface ArenaServiceOptions {
  battleService: ArenaBattlePort;
  battleMatchDataSource?: BattleMatchDataSource | undefined;
  /** Used only to break speed ties, roll accuracy/crits/damage. Injectable for tests. */
  rng?: (() => number) | undefined;
  now?: (() => number) | undefined;
  turnTimeoutMs?: number | undefined;
  /** Set to 0 to disable the background sweeper (tests). */
  sweepIntervalMs?: number | undefined;
  logger?: Pick<Console, "error" | "warn"> | undefined;
  /** Invoked once after a room transitions from lobby to active battle. */
  onBattleStarted?: ((room: ArenaRoom) => Promise<void> | void) | undefined;
  /** Invoked once after a running battle transitions to finished. */
  onFinished?: ((room: ArenaRoom) => Promise<void> | void) | undefined;
}

/**
 * Single-replica in-memory coordinator for Mini App Arena rooms, Quick Match
 * queues, CPU practice matches, and SSE listener fan-out.
 *
 * Rooms are ephemeral by design (swept after lobby/post-battle TTLs) and rely
 * on in-process state and timers, so horizontal scaling would require moving
 * `ArenaRoomStore` and event pub/sub to a shared store (Redis/Postgres).
 */
export class ArenaService {
  private readonly store = new ArenaRoomStore();
  private readonly listeners = new Map<string, Set<ArenaListener>>();
  private readonly quickMatch: QuickMatchQueue;
  private readonly settlement: ArenaSettlementService;
  private readonly turnLoop: ArenaTurnLoop;
  private readonly spectatorReactionCooldowns = new Map<string, number>();
  private readonly battleService: ArenaBattlePort;
  private readonly rng: () => number;
  private readonly now: () => number;
  private readonly turnTimeoutMs: number;
  private readonly logger: Pick<Console, "error" | "warn">;
  private onBattleStarted?: ((room: ArenaRoom) => Promise<void> | void) | undefined;
  private onFinished?: ((room: ArenaRoom) => Promise<void> | void) | undefined;
  private sweepTimer: NodeJS.Timeout | null = null;

  /**
   * Registers lifecycle hooks after construction so the bot/tournament layer
   * can wire announcements without circular construction-time closures.
   */
  public setCallbacks(callbacks: {
    onBattleStarted?: ((room: ArenaRoom) => Promise<void> | void) | undefined;
    onFinished?: ((room: ArenaRoom) => Promise<void> | void) | undefined;
  }): void {
    this.onBattleStarted = callbacks.onBattleStarted;
    this.onFinished = callbacks.onFinished;
  }

  public getRoomCount(): number {
    return this.store.size;
  }

  public getRoom(rawCode: string): ArenaRoom | null {
    const code = rawCode.trim().toUpperCase();
    return this.store.get(code) ?? null;
  }

  public listRooms(): ArenaRoom[] {
    return Array.from(this.store.values());
  }

  public forceCloseRoom(rawCode: string): ArenaRoom | null {
    const code = rawCode.trim().toUpperCase();
    const room = this.store.get(code);
    if (!room) return null;

    this.turnLoop.clearTurnTimer(room);
    for (const participant of room.participants) {
      this.store.release(participant.telegramId, room.code);
    }
    if (room.status !== "finished") {
      room.status = "finished";
      room.finishReason = "abandoned";
      room.updatedAt = this.now();
      room.revision += 1;
      this.emit({ type: "finished", room });
    }
    return room;
  }

  constructor(options: ArenaServiceOptions) {
    this.battleService = options.battleService;
    this.rng = options.rng ?? Math.random;
    this.now = options.now ?? Date.now;
    this.turnTimeoutMs = options.turnTimeoutMs ?? ARENA_DEFAULT_TURN_TIMEOUT_MS;
    this.logger = options.logger ?? console;
    this.onBattleStarted = options.onBattleStarted;
    this.onFinished = options.onFinished;
    this.quickMatch = new QuickMatchQueue({ ttlMs: ARENA_QUEUE_TTL_MS, now: this.now });
    this.settlement = new ArenaSettlementService({
      battleService: this.battleService,
      battleMatchDataSource: options.battleMatchDataSource,
      now: this.now,
      logger: this.logger,
    });
    this.turnLoop = createArenaTurnLoop({
      rng: this.rng,
      now: this.now,
      turnTimeoutMs: this.turnTimeoutMs,
      maxTurns: ARENA_MAX_TURNS,
      logger: this.logger,
      getRoom: (code) => this.store.get(code),
      touch: (room) => this.touch(room),
      appendLog: (room, action, telegramId, message, meta) =>
        this.appendLog(room, action, telegramId, message, meta),
      emit: (event) => this.emit(event),
      onBattleStarted: (room) => {
        if (!this.onBattleStarted) return;
        Promise.resolve(this.onBattleStarted(room)).catch((error: unknown) => {
          this.logger.error("arena onBattleStarted callback failed", { error, code: room.code });
        });
      },
      finishBattle: (room, reason, winnerTelegramId, ranked) =>
        this.finishBattle(room, reason, winnerTelegramId, ranked),
    });

    const sweepIntervalMs = options.sweepIntervalMs ?? ARENA_SWEEP_INTERVAL_MS;
    if (sweepIntervalMs > 0) {
      this.sweepTimer = setInterval(() => this.sweep(), sweepIntervalMs);
      this.sweepTimer.unref?.();
    }
  }

  // ---------------------------------------------------------------------------
  // Lobby
  // ---------------------------------------------------------------------------

  public createRoom(
    user: UserEntity,
    chatId: number | null = null,
    format: BattleFormat = "3v3",
    mode: ArenaRoomMode = "pvp",
    options?: { rewardsEnabled?: boolean | undefined; locale?: "en" | "es" | undefined },
  ): ArenaRoom {
    const telegramId = this.requireTelegramId(user);
    if (!isBattleFormat(format)) {
      throw new ArenaError("invalid_format", 400, "Format must be 3v3 or 6v6");
    }
    if (user.party.length === 0) {
      throw new ArenaError("empty_party", 409, "Move at least one Pokemon to your party");
    }
    if (this.store.getActiveRoom(telegramId)) {
      throw new ArenaError("already_in_room", 409, "You are already in an active room");
    }

    this.leaveQuickMatch(telegramId);

    const now = this.now();
    const room: ArenaRoom = {
      code: this.allocateCode(),
      mode,
      format,
      status: "open",
      revision: 1,
      createdAt: now,
      updatedAt: now,
      creatorTelegramId: telegramId,
      participants: [this.toParticipant(user, now)],
      spectatorIds: new Set(),
      chatId,
      ...(options?.rewardsEnabled !== undefined ? { rewardsEnabled: options.rewardsEnabled } : {}),
      ...(options?.locale !== undefined ? { locale: options.locale } : {}),
      state: null,
      pendingActions: new Map(),
      turnDeadline: null,
      log: [],
      finishReason: null,
      winnerTelegramId: null,
      rankingRecorded: false,
      reward: null,
      rematchCode: null,
      turnTimer: null,
    };

    this.store.create(room);
    this.store.markActive(telegramId, room.code);
    this.emit({ type: "room", room });
    return room;
  }

  /**
   * Creates an open PvP room reserved for two tournament competitors whose
   * teams are already locked. Each player auto-locks their frozen team upon
   * joining, and the battle starts automatically once both check in.
   */
  public createTournamentRoom(options: {
    tournamentId: string;
    chatId: number;
    format: BattleFormat;
    players: Array<{ telegramId: number; pokemonIds: number[]; team: BattlePokemonStats[] }>;
  }): ArenaRoom {
    if (options.players.length !== 2) {
      throw new ArenaError("invalid_team", 400, "Tournament match requires exactly two players");
    }

    const [pA, pB] = options.players as [
      { telegramId: number; pokemonIds: number[]; team: BattlePokemonStats[] },
      { telegramId: number; pokemonIds: number[]; team: BattlePokemonStats[] },
    ];
    const now = this.now();
    const lockedTeams = new Map<number, ArenaLockedTeam>([
      [pA.telegramId, { pokemonIds: [...pA.pokemonIds], team: pA.team }],
      [pB.telegramId, { pokemonIds: [...pB.pokemonIds], team: pB.team }],
    ]);

    const room: ArenaRoom = {
      code: this.allocateCode(),
      mode: "pvp",
      format: options.format,
      status: "open",
      revision: 1,
      createdAt: now,
      updatedAt: now,
      creatorTelegramId: pA.telegramId,
      participants: [],
      spectatorIds: new Set(),
      chatId: options.chatId,
      tournamentId: options.tournamentId,
      allowedParticipantIds: new Set([pA.telegramId, pB.telegramId]),
      lockedTeams,
      state: null,
      pendingActions: new Map(),
      turnDeadline: null,
      log: [],
      finishReason: null,
      winnerTelegramId: null,
      rankingRecorded: false,
      reward: null,
      rematchCode: null,
      turnTimer: null,
    };

    this.store.create(room);
    this.emit({ type: "room", room });
    return room;
  }

  public createCpuRoom(user: UserEntity, format: BattleFormat = "3v3"): ArenaRoom {
    const room = this.createRoom(user, null, format, "cpu");
    room.participants.push({
      telegramId: CPU_TRAINER_TELEGRAM_ID,
      userId: null,
      username: CPU_TRAINER_USERNAME,
      joinedAt: this.now(),
      pokemonIds: [],
      team: null,
      consecutiveMisses: 0,
    });
    this.touch(room);
    this.emit({ type: "room", room });
    return room;
  }

  public joinQuickMatch(user: UserEntity, format: BattleFormat = "3v3"): QuickMatchResult {
    const telegramId = this.requireTelegramId(user);
    if (!isBattleFormat(format)) {
      throw new ArenaError("invalid_format", 400, "Format must be 3v3 or 6v6");
    }
    if (user.party.length === 0) {
      throw new ArenaError("empty_party", 409, "Move at least one Pokemon to your party");
    }
    const existing = this.store.getActiveRoom(telegramId);
    if (existing && existing.status !== "finished") {
      return { status: "matched", room: existing };
    }

    this.leaveQuickMatch(telegramId);
    const rival = this.quickMatch.popEligibleRival(format, telegramId, (id) =>
      Boolean(this.store.getActiveRoom(id)),
    );
    if (rival) {
      const room = this.createRoom(rival.user, null, format, "quick");
      this.joinRoom(room.code, user);
      return { status: "matched", room };
    }

    this.quickMatch.enqueue(format, telegramId, user);
    return { status: "queued", format };
  }

  public leaveQuickMatch(telegramId: number): void {
    this.quickMatch.remove(telegramId);
  }

  public getQuickMatchStatus(telegramId: number): QuickMatchResult {
    const active = this.getCurrentRoom(telegramId);
    if (active) {
      return { status: "matched", room: active };
    }
    const format = this.quickMatch.findQueuedFormat(telegramId);
    if (format) {
      return { status: "queued", format };
    }
    return { status: "idle" };
  }

  public spectateRoom(code: string, user: UserEntity): ArenaRoom {
    const room = this.findRoom(code);
    const telegramId = this.requireTelegramId(user);

    if (room.participants.some((p) => p.telegramId === telegramId)) {
      return room;
    }

    if (!room.spectatorIds.has(telegramId)) {
      if (room.spectatorIds.size >= MAX_SPECTATORS_PER_ROOM) {
        throw new ArenaError("spectator_limit", 429, "Too many spectators in this room");
      }
      room.spectatorIds.add(telegramId);
      this.touch(room);
      this.emit({ type: "room", room });
    }
    return room;
  }

  public joinRoom(code: string, user: UserEntity): ArenaRoom {
    const room = this.findRoom(code);
    const telegramId = this.requireTelegramId(user);

    if (room.status !== "open") {
      throw new ArenaError("invalid_state", 409, "This room is no longer accepting trainers");
    }
    if (room.allowedParticipantIds && !room.allowedParticipantIds.has(telegramId)) {
      throw new ArenaError(
        "not_participant",
        403,
        "This tournament match is reserved for its scheduled players",
      );
    }
    if (room.participants.some((participant) => participant.telegramId === telegramId)) {
      throw new ArenaError("already_joined", 409, "You are already in this room");
    }
    if (this.store.getActiveRoom(telegramId)) {
      throw new ArenaError("already_in_room", 409, "You are already in an active room");
    }
    if (room.participants.length >= 2) {
      throw new ArenaError("room_full", 409, "This room already has two trainers");
    }
    if (!room.lockedTeams?.has(telegramId) && user.party.length === 0) {
      throw new ArenaError("empty_party", 409, "Move at least one Pokemon to your party");
    }

    const participant = this.toParticipant(user, this.now());
    const locked = room.lockedTeams?.get(telegramId);
    if (locked) {
      participant.pokemonIds = [...locked.pokemonIds];
      participant.team = locked.team;
    }

    // Promote spectator -> participant if they were watching before joining.
    room.spectatorIds.delete(telegramId);
    room.participants.push(participant);
    this.store.markActive(telegramId, room.code);
    this.touch(room);

    if (
      room.participants.length === 2 &&
      room.participants.every((candidate) => candidate.team !== null && candidate.team.length > 0)
    ) {
      this.turnLoop.beginBattle(room);
    }

    this.emit({ type: "room", room });
    return room;
  }

  public async pickTeam(code: string, user: UserEntity, pokemonIds: number[]): Promise<ArenaRoom> {
    const room = this.findRoom(code);
    const participant = this.requireParticipant(room, this.requireTelegramId(user));

    if (room.tournamentId) {
      throw new ArenaError(
        "invalid_state",
        409,
        "Tournament teams are locked and cannot be changed",
      );
    }

    if (room.status !== "open") {
      throw new ArenaError("invalid_state", 409, "The battle already started");
    }

    const maxSize = maxTeamSizeForFormat(room.format);
    const uniqueIds = [...new Set(pokemonIds)];
    if (
      pokemonIds.length === 0 ||
      uniqueIds.length !== pokemonIds.length ||
      pokemonIds.length > maxSize
    ) {
      throw new ArenaError(
        "invalid_team",
        400,
        `Select between 1 and ${maxSize} unique party Pokemon for ${room.format}`,
      );
    }

    const selectedEntities: PokemonEntity[] = [];
    for (const pokemonId of pokemonIds) {
      const pokemon = user.pokemons.find((candidate) => candidate.id === pokemonId);
      if (!pokemon) {
        throw new ArenaError("pokemon_not_owned", 403, "You do not own that Pokemon");
      }
      if (!pokemon.isInParty) {
        throw new ArenaError("pokemon_not_in_party", 409, "Move that Pokemon to your party first");
      }
      selectedEntities.push(pokemon);
    }

    const resolvedTeam: BattlePokemonStats[] = [];
    for (const pokemon of selectedEntities) {
      const stats = await this.battleService.resolveBattlePokemon(pokemon);
      // resolveBattlePokemon escapes the name for Markdown; the web API wants it raw.
      resolvedTeam.push({ ...stats, name: pokemon.nickname ?? pokemon.name });
    }

    // Re-validate room membership after awaiting PokéAPI stat resolution: the
    // lobby may have been closed, swept, or started while `resolveBattlePokemon` ran.
    if (
      room.status !== "open" ||
      !room.participants.includes(participant) ||
      this.store.get(room.code) !== room
    ) {
      throw new ArenaError("invalid_state", 409, "The room is no longer available");
    }

    participant.pokemonIds = [...pokemonIds];
    participant.team = resolvedTeam;

    // In CPU practice rooms, auto-generate a matched CPU team as soon as the trainer locks in.
    if (room.mode === "cpu") {
      const cpuParticipant = room.participants.find(
        (candidate) => candidate.telegramId === CPU_TRAINER_TELEGRAM_ID,
      );
      if (cpuParticipant) {
        const avgCatches =
          resolvedTeam.reduce((sum, mon) => sum + mon.timesCaught, 0) / resolvedTeam.length;
        const cpuTeam = buildCpuTeam(room.format, resolvedTeam.length, avgCatches, this.rng);
        cpuParticipant.team = cpuTeam;
        cpuParticipant.pokemonIds = cpuTeam.map((m) => m.id ?? -1);
      }
    }

    this.touch(room);

    if (
      room.participants.length === 2 &&
      room.participants.every((candidate) => candidate.team !== null && candidate.team.length > 0)
    ) {
      this.turnLoop.beginBattle(room);
    }
    this.emit({ type: "room", room });
    return room;
  }

  public async leaveRoom(code: string, user: UserEntity): Promise<ArenaRoom | null> {
    const room = this.findRoom(code);
    const telegramId = this.requireTelegramId(user);

    const participant = room.participants.find((candidate) => candidate.telegramId === telegramId);
    if (!participant && room.spectatorIds.has(telegramId)) {
      room.spectatorIds.delete(telegramId);
      if (room.status !== "finished") {
        this.touch(room);
        this.emit({ type: "room", room });
      }
      return null;
    }

    if (!participant) {
      throw new ArenaError("not_participant", 403, "You are not a participant in this room");
    }

    if (room.status === "battle") {
      return this.forfeit(room, participant);
    }

    if (room.status !== "open") {
      throw new ArenaError("invalid_state", 409, "This room is already finished");
    }

    // Normal lobbies close when the creator leaves, but tournament lobbies must
    // stay open so the remaining scheduled player can still check in and win by
    // walkover if Player A backs out before battle start.
    if (room.creatorTelegramId === telegramId && !room.tournamentId) {
      this.closeLobby(room);
      return null;
    }

    room.participants = room.participants.filter(
      (candidate) => candidate.telegramId !== participant.telegramId,
    );
    this.store.release(telegramId, room.code);
    this.touch(room);
    this.emit({ type: "room", room });
    return room;
  }

  public requestRematch(code: string, user: UserEntity): ArenaRoom {
    const finishedRoom = this.findRoom(code);
    const telegramId = this.requireTelegramId(user);
    this.requireParticipant(finishedRoom, telegramId);

    if (finishedRoom.status !== "finished") {
      throw new ArenaError("invalid_state", 409, "Rematch is only available after the battle ends");
    }
    if (finishedRoom.tournamentId) {
      throw new ArenaError("invalid_state", 409, "Tournament matches advance via the bracket");
    }
    if (this.store.getActiveRoom(telegramId)) {
      throw new ArenaError("already_in_room", 409, "You are already in an active room");
    }

    if (finishedRoom.rematchCode) {
      const existing = this.store.get(finishedRoom.rematchCode);
      if (existing && existing.status === "open") {
        if (existing.participants.some((p) => p.telegramId === telegramId)) {
          return existing;
        }
        if (existing.participants.length < 2) {
          return this.joinRoom(existing.code, user);
        }
      }
    }

    if (finishedRoom.mode === "cpu") {
      const cpuRematch = this.createCpuRoom(user, finishedRoom.format);
      finishedRoom.rematchCode = cpuRematch.code;
      this.touch(finishedRoom);
      return cpuRematch;
    }

    // Preserve group context (`chatId`, `rewardsEnabled`, `locale`) on rematches
    // so group-scoped reward toggles and language don't reset on the second game.
    const nextRoom = this.createRoom(user, finishedRoom.chatId, finishedRoom.format, "pvp", {
      rewardsEnabled: finishedRoom.rewardsEnabled,
      locale: finishedRoom.locale,
    });
    finishedRoom.rematchCode = nextRoom.code;
    this.touch(finishedRoom);
    this.emit({ type: "room", room: finishedRoom });
    return nextRoom;
  }

  // ---------------------------------------------------------------------------
  // Battle (simultaneous singles rounds + forced switches delegated to turnLoop)
  // ---------------------------------------------------------------------------

  public async submitAction(
    code: string,
    user: UserEntity,
    rawAction: unknown,
  ): Promise<{ room: ArenaRoom; resolved: boolean; events: BattleEvent[] }> {
    const room = this.findRoom(code);
    const participant = this.requireParticipant(room, this.requireTelegramId(user));
    return this.turnLoop.submitAction(room, participant, rawAction);
  }

  private async forfeit(room: ArenaRoom, participant: ArenaParticipant): Promise<ArenaRoom> {
    const opponent = this.opponentOf(room, participant.telegramId);
    await this.finishBattle(room, "forfeit", opponent?.telegramId ?? null, true);
    return room;
  }

  // ---------------------------------------------------------------------------
  // Reads
  // ---------------------------------------------------------------------------

  public canWatchRoom(room: ArenaRoom, telegramId: number): boolean {
    return (
      room.participants.some((entry) => entry.telegramId === telegramId) ||
      room.spectatorIds.has(telegramId)
    );
  }

  public getRoomFor(code: string, telegramId: number): ArenaRoom {
    const room = this.findRoom(code);
    if (!this.canWatchRoom(room, telegramId)) {
      throw new ArenaError("not_participant", 403, "You are not part of this room");
    }
    return room;
  }

  public getCurrentRoom(telegramId: number): ArenaRoom | null {
    const room = this.store.getActiveRoom(telegramId);
    if (!room || room.status === "finished") return null;
    return room;
  }

  public subscribe(code: string, listener: ArenaListener): () => void {
    const normalized = code.trim().toUpperCase();
    const listeners = this.listeners.get(normalized) ?? new Set<ArenaListener>();
    listeners.add(listener);
    this.listeners.set(normalized, listeners);

    return () => {
      listeners.delete(listener);
      if (listeners.size === 0) {
        this.listeners.delete(normalized);
      }
    };
  }

  public sendSpectatorReaction(
    code: string,
    user: UserEntity,
    rawMessage: string,
  ): SpectatorReaction {
    const room = this.findRoom(code);
    if (room.status === "finished") {
      throw new ArenaError("invalid_state", 409, "Cannot react in a finished battle");
    }

    const telegramId = this.requireTelegramId(user);
    if (!room.spectatorIds.has(telegramId)) {
      throw new ArenaError(
        "not_spectator",
        403,
        "Only active spectators can send battle reactions",
      );
    }

    const message = rawMessage.replace(/[\r\n]+/g, " ").trim();
    if (!message || Array.from(message).length > SPECTATOR_REACTION_MAX_LENGTH) {
      throw new ArenaError(
        "invalid_reaction",
        400,
        `Reaction must be 1–${SPECTATOR_REACTION_MAX_LENGTH} characters`,
      );
    }

    const nowMs = this.now();
    const cooldownKey = `${room.code}:${telegramId}`;
    const lastAt = this.spectatorReactionCooldowns.get(cooldownKey);
    if (lastAt !== undefined && nowMs - lastAt < SPECTATOR_REACTION_COOLDOWN_MS) {
      throw new ArenaError("reaction_cooldown", 429, "Please wait before sending another reaction");
    }

    this.spectatorReactionCooldowns.set(cooldownKey, nowMs);
    const reaction: SpectatorReaction = {
      id: randomUUID(),
      roomCode: room.code,
      senderTelegramId: telegramId,
      senderUsername: user.username,
      message,
      createdAt: new Date(nowMs).toISOString(),
    };

    this.emit({ type: "reaction", room, reaction });
    return reaction;
  }

  public destroy(): void {
    if (this.sweepTimer) {
      clearInterval(this.sweepTimer);
      this.sweepTimer = null;
    }
    for (const room of this.store.values()) {
      this.turnLoop.clearTurnTimer(room);
    }
    this.listeners.clear();
    this.quickMatch.clear();
    this.settlement.clear();
    this.spectatorReactionCooldowns.clear();
    this.store.clear();
  }

  // ---------------------------------------------------------------------------
  // Battle finish & settlement
  // ---------------------------------------------------------------------------

  private async finishBattle(
    room: ArenaRoom,
    reason: ArenaFinishReason,
    winnerTelegramId: number | null,
    ranked: boolean,
  ): Promise<void> {
    this.transitionToFinished(room, reason, winnerTelegramId);

    // Practice matches against the CPU are never ranked.
    const shouldRank = ranked && room.mode !== "cpu";
    const winner =
      winnerTelegramId !== null
        ? (room.participants.find((participant) => participant.telegramId === winnerTelegramId) ??
          null)
        : null;
    const loser =
      winnerTelegramId !== null
        ? (room.participants.find((participant) => participant.telegramId !== winnerTelegramId) ??
          null)
        : null;

    let winnerNewTotalWins: number | undefined;
    let mvpPokemonName: string | undefined;

    if (shouldRank && winner && loser) {
      const winningTrainer = room.state ? trainerProfileOf(room.state, winner.telegramId) : null;
      const activePokemon = winningTrainer ? getActivePokemon(winningTrainer) : null;
      const activePokemonId = activePokemon?.id ?? winner.pokemonIds[0];

      try {
        const outcome = await this.battleService.recordBattleOutcome(
          winner.telegramId,
          loser.telegramId,
          activePokemonId ?? undefined,
        );
        room.rankingRecorded = true;
        const parsed = this.settlement.extractOutcomeSummary(outcome);
        winnerNewTotalWins = parsed.winnerWins;
        mvpPokemonName = parsed.upgradedPokemonName ?? activePokemon?.name;
      } catch (error) {
        this.logger.error("arena ranking update failed", { error, code: room.code });
      }
    }

    await this.settlement.applyVictoryRewards(
      room,
      reason,
      winnerTelegramId,
      loser?.telegramId ?? null,
      {
        winnerNewTotalWins,
        mvpPokemonName,
        mvpCatchBoost: shouldRank && room.rankingRecorded ? 1 : 0,
      },
    );

    await this.settlement.recordFinishedMatch(room, reason, winnerTelegramId);

    this.emit({ type: "finished", room });

    if (this.onFinished) {
      try {
        await this.onFinished(room);
      } catch (error) {
        this.logger.error("arena onFinished hook failed", { error, code: room.code });
      }
    }
  }

  private transitionToFinished(
    room: ArenaRoom,
    reason: ArenaFinishReason,
    winnerTelegramId: number | null,
  ): void {
    this.turnLoop.clearTurnTimer(room);
    room.pendingActions.clear();
    room.status = "finished";
    room.finishReason = reason;
    room.winnerTelegramId = winnerTelegramId;
    room.turnDeadline = null;
    this.touch(room);

    for (const participant of room.participants) {
      this.store.release(participant.telegramId, room.code);
    }
  }

  private closeLobby(room: ArenaRoom): void {
    this.transitionToFinished(room, "abandoned", null);
    this.emit({ type: "finished", room });
    this.store.delete(room.code);
  }

  // ---------------------------------------------------------------------------
  // Sweeper
  // ---------------------------------------------------------------------------

  private sweep(): void {
    const now = this.now();

    for (const room of this.store.values()) {
      if (room.status === "finished") {
        if (now - room.updatedAt >= ARENA_FINISHED_TTL_MS) {
          this.store.delete(room.code);
          // Drop any lingering SSE listener set so expired rooms release references.
          this.listeners.delete(room.code);
        }
        continue;
      }

      if (room.status === "open" && now - room.updatedAt >= ARENA_LOBBY_TTL_MS) {
        this.closeLobby(room);
      }
    }

    this.quickMatch.sweep(now);
    this.settlement.sweep(now);

    for (const [key, reactedAt] of this.spectatorReactionCooldowns) {
      if (now - reactedAt >= SPECTATOR_REACTION_COOLDOWN_MS) {
        this.spectatorReactionCooldowns.delete(key);
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Helpers
  // ---------------------------------------------------------------------------

  private requireTelegramId(user: UserEntity): number {
    if (user.telegramId === null) {
      throw new ArenaError("user_not_registered", 409, "Trainer is not registered");
    }
    return Number(user.telegramId);
  }

  private findRoom(rawCode: string): ArenaRoom {
    const code = rawCode.trim().toUpperCase();
    const room = this.store.get(code);
    if (!room) {
      throw new ArenaError("room_not_found", 404, "Room not found");
    }
    return room;
  }

  private requireParticipant(room: ArenaRoom, telegramId: number): ArenaParticipant {
    const participant = room.participants.find((entry) => entry.telegramId === telegramId);
    if (!participant) {
      throw new ArenaError("not_participant", 403, "You are not part of this room");
    }
    return participant;
  }

  private opponentOf(room: ArenaRoom, telegramId: number): ArenaParticipant | null {
    return room.participants.find((entry) => entry.telegramId !== telegramId) ?? null;
  }

  private toParticipant(user: UserEntity, now: number): ArenaParticipant {
    return {
      telegramId: this.requireTelegramId(user),
      userId: user.id,
      username: user.username,
      joinedAt: now,
      pokemonIds: [],
      team: null,
      consecutiveMisses: 0,
    };
  }

  private allocateCode(): string {
    for (let attempt = 0; attempt < 20; attempt += 1) {
      let code = "";
      for (let index = 0; index < ROOM_CODE_LENGTH; index += 1) {
        code += ROOM_ALPHABET.charAt(randomInt(ROOM_ALPHABET.length));
      }
      if (!this.store.get(code)) return code;
    }
    throw new Error("Could not allocate a unique room code");
  }

  private touch(room: ArenaRoom): void {
    room.revision += 1;
    room.updatedAt = this.now();
  }

  private appendLog(
    room: ArenaRoom,
    action: ArenaLogAction,
    telegramId: number | null,
    message: string,
    meta?: ArenaLogMeta,
  ): void {
    room.log.push({
      revision: room.revision,
      at: this.now(),
      turn: room.state?.turnCount ?? 0,
      telegramId,
      action,
      message,
      ...(meta?.event ? { event: meta.event } : {}),
      ...(meta?.eventKey ? { eventKey: meta.eventKey } : {}),
      ...(meta?.params ? { params: meta.params } : {}),
    });
  }

  private emit(event: ArenaEvent): void {
    const listeners = this.listeners.get(event.room.code);
    if (!listeners) return;

    for (const listener of [...listeners]) {
      try {
        listener(event);
      } catch (error) {
        this.logger.error("arena listener failed", { error, code: event.room.code });
      }
    }
  }
}
