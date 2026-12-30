import {
  getActivePokemon,
  getAvailableSwitchIndices,
  getDefaultAction,
  initBattle,
  resolveForcedSwitches,
  resolveRound,
} from "../../domain/battle/battleEngine.js";
import { CPU_TRAINER_TELEGRAM_ID, chooseCpuAction } from "../../domain/battle/cpu.js";
import type {
  BattleAction,
  BattleEvent,
  RoundResolution,
  TrainerBattleProfile,
} from "../../domain/battle/types.js";

import {
  ArenaError,
  type ArenaEvent,
  type ArenaFinishReason,
  type ArenaLogAction,
  type ArenaLogEventKey,
  type ArenaParticipant,
  type ArenaRoom,
} from "./arena.types.js";

export interface ArenaLogMeta {
  event?: BattleEvent | undefined;
  eventKey?: ArenaLogEventKey | undefined;
  params?: Record<string, string | number> | undefined;
}

/** Narrow host contract supplied by `ArenaService` to the turn-loop controller. */
export interface ArenaTurnLoopHost {
  readonly rng: () => number;
  readonly now: () => number;
  readonly turnTimeoutMs: number;
  readonly maxTurns: number;
  readonly logger: Pick<Console, "error" | "warn">;
  getRoom(code: string): ArenaRoom | null | undefined;
  touch(room: ArenaRoom): void;
  appendLog(
    room: ArenaRoom,
    action: ArenaLogAction,
    telegramId: number | null,
    message: string,
    meta?: ArenaLogMeta,
  ): void;
  emit(event: ArenaEvent): void;
  onBattleStarted(room: ArenaRoom): void;
  finishBattle(
    room: ArenaRoom,
    reason: ArenaFinishReason,
    winnerTelegramId: number | null,
    ranked: boolean,
  ): Promise<void>;
}

export interface ArenaTurnLoop {
  beginBattle(room: ArenaRoom): void;
  submitAction(
    room: ArenaRoom,
    participant: ArenaParticipant,
    rawAction: unknown,
  ): Promise<{ room: ArenaRoom; resolved: boolean; events: BattleEvent[] }>;
  armTurnTimer(room: ArenaRoom): void;
  clearTurnTimer(room: ArenaRoom): void;
}

export function isBattleAction(value: unknown): value is BattleAction {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Record<string, unknown>;
  if (candidate.type === "move") {
    return typeof candidate.moveIndex === "number" && Number.isInteger(candidate.moveIndex);
  }
  if (candidate.type === "switch") {
    return typeof candidate.targetIndex === "number" && Number.isInteger(candidate.targetIndex);
  }
  return false;
}

export function trainerProfileOf(
  state: NonNullable<ArenaRoom["state"]>,
  telegramId: number,
): TrainerBattleProfile | null {
  if (Number(state.trainerA.telegramId ?? state.trainerA.id) === telegramId) {
    return state.trainerA;
  }
  if (Number(state.trainerB.telegramId ?? state.trainerB.id) === telegramId) {
    return state.trainerB;
  }
  return null;
}

function toBattleProfile(participant: ArenaParticipant): TrainerBattleProfile {
  if (!participant.team || participant.team.length === 0) {
    throw new ArenaError("not_ready", 409, "Trainer has no battle team");
  }
  return {
    id: participant.telegramId,
    telegramId: participant.telegramId,
    name: participant.username,
    team: participant.team.map((mon) => ({ ...mon })),
    activeIndex: 0,
  };
}

function opponentOf(room: ArenaRoom, telegramId: number): ArenaParticipant | null {
  return room.participants.find((entry) => entry.telegramId !== telegramId) ?? null;
}

function validateRoundAction(trainer: TrainerBattleProfile, action: BattleAction): void {
  if (action.type === "switch") {
    const validIndices = getAvailableSwitchIndices(trainer);
    if (!validIndices.includes(action.targetIndex)) {
      throw new ArenaError("invalid_switch", 400, "Selected Pokemon cannot be switched in");
    }
    return;
  }

  const active = getActivePokemon(trainer);
  if (action.moveIndex < 0 || action.moveIndex >= active.moves.length) {
    throw new ArenaError("invalid_action", 400, "Invalid move index");
  }
}

/**
 * Encapsulates Arena battle execution once a room transitions from lobby to
 * active battle: round/switch validation, simultaneous phase resolution, CPU
 * auto-action & forced-switch draining, and per-turn timeout/abandonment timers.
 */
export function createArenaTurnLoop(host: ArenaTurnLoopHost): ArenaTurnLoop {
  function clearTurnTimer(room: ArenaRoom): void {
    if (room.turnTimer) {
      clearTimeout(room.turnTimer);
      room.turnTimer = null;
    }
  }

  function armTurnTimer(room: ArenaRoom): void {
    clearTurnTimer(room);
    const deadline = host.now() + host.turnTimeoutMs;
    room.turnDeadline = deadline;

    const timer = setTimeout(() => {
      void handleTurnTimeout(room.code, deadline).catch((error: unknown) => {
        host.logger.error("arena turn timeout failed", { error, code: room.code });
      });
    }, host.turnTimeoutMs);

    timer.unref?.();
    room.turnTimer = timer;
  }

  async function afterPhase(room: ArenaRoom, events: BattleEvent[]): Promise<void> {
    if (!room.state) return;

    const battleEnded = room.state.isFinished || room.state.turnCount > host.maxTurns;
    if (!battleEnded) {
      armTurnTimer(room);
    }
    host.emit({ type: "turn", room, events });

    if (room.state.isFinished) {
      const winnerId =
        room.state.winnerTrainerId !== undefined ? Number(room.state.winnerTrainerId) : null;
      await host.finishBattle(
        room,
        "knockout",
        winnerId !== null && Number.isFinite(winnerId) ? winnerId : null,
        winnerId !== null && Number.isFinite(winnerId),
      );
      return;
    }

    if (room.state.turnCount > host.maxTurns) {
      await host.finishBattle(room, "turn_limit", null, false);
    }
  }

  async function resolvePendingPhase(
    room: ArenaRoom,
    isForcedSwitchPhase: boolean,
  ): Promise<BattleEvent[]> {
    const state = room.state!;
    let resolution: RoundResolution;

    if (isForcedSwitchPhase) {
      const switches = state.pendingSwitches.map((id) => {
        const action = room.pendingActions.get(Number(id));
        if (action?.type !== "switch") {
          throw new ArenaError("invalid_switch", 400, "Missing switch target");
        }
        return { trainerId: id, targetIndex: action.targetIndex };
      });
      resolution = resolveForcedSwitches(state, switches, host.rng);
    } else {
      const idA = Number(state.trainerA.telegramId ?? state.trainerA.id);
      const idB = Number(state.trainerB.telegramId ?? state.trainerB.id);
      const actionA = room.pendingActions.get(idA)!;
      const actionB = room.pendingActions.get(idB)!;
      resolution = resolveRound(state, actionA, actionB, host.rng);
    }

    room.pendingActions.clear();
    room.state = resolution.state;
    clearTurnTimer(room);
    room.turnDeadline = null;
    host.touch(room);

    const logKind: ArenaLogAction = isForcedSwitchPhase ? "switch" : "round";
    resolution.logMessages.forEach((msg, index) => {
      const ev = resolution.events[index];
      host.appendLog(room, logKind, null, msg, ev ? { event: ev } : undefined);
    });

    await afterPhase(room, resolution.events);
    return resolution.events;
  }

  /**
   * Loops until the CPU has no pending forced switch (e.g. if a switch-in
   * faints immediately to Stealth Rock/Spikes), preventing 90s soft-locks.
   */
  async function resolveCpuForcedSwitches(room: ArenaRoom): Promise<BattleEvent[]> {
    const switchEvents: BattleEvent[] = [];
    while (
      room.mode === "cpu" &&
      room.status === "battle" &&
      room.state &&
      room.state.pendingSwitches.length === 1 &&
      Number(room.state.pendingSwitches[0]) === CPU_TRAINER_TELEGRAM_ID
    ) {
      room.pendingActions.set(
        CPU_TRAINER_TELEGRAM_ID,
        chooseCpuAction(room.state, CPU_TRAINER_TELEGRAM_ID, host.rng),
      );
      const nextEvents = await resolvePendingPhase(room, true);
      switchEvents.push(...nextEvents);
    }
    return switchEvents;
  }

  async function handleTurnTimeout(code: string, deadline: number): Promise<void> {
    const room = host.getRoom(code);
    if (room?.status !== "battle" || !room.state || room.turnDeadline !== deadline) return;

    const state = room.state;
    const isForcedSwitchPhase = state.pendingSwitches.length > 0;
    const requiredIds = isForcedSwitchPhase
      ? state.pendingSwitches.map(Number)
      : room.participants.map((p) => p.telegramId);

    const missingParticipants = requiredIds
      .filter((id) => !room.pendingActions.has(id))
      .map((id) => room.participants.find((p) => p.telegramId === id))
      .filter((p): p is ArenaParticipant => p !== undefined);

    // Never penalize the CPU trainer for timeouts; its action is computed lazily.
    const humanMissing = missingParticipants.filter(
      (p) => p.telegramId !== CPU_TRAINER_TELEGRAM_ID,
    );
    for (const missing of humanMissing) {
      missing.consecutiveMisses += 1;
    }
    room.updatedAt = host.now();

    const abandoned = humanMissing.filter((p) => p.consecutiveMisses >= 2);
    if (abandoned.length > 0) {
      const presentWinner =
        abandoned.length === 1
          ? (() => {
              const opp = opponentOf(room, abandoned[0]!.telegramId);
              return opp && opp.consecutiveMisses === 0 ? opp : null;
            })()
          : null;

      host.touch(room);
      host.appendLog(
        room,
        "system",
        null,
        presentWinner
          ? `${abandoned[0]!.username} missed two turns in a row. ${presentWinner.username} wins by abandonment.`
          : `Both trainers timed out. No contest.`,
        presentWinner
          ? {
              eventKey: "abandoned_win",
              params: { loser: abandoned[0]!.username, winner: presentWinner.username },
            }
          : { eventKey: "abandoned_draw" },
      );
      await host.finishBattle(
        room,
        "abandoned",
        presentWinner?.telegramId ?? null,
        presentWinner !== null,
      );
      return;
    }

    // Fill actions for timed-out human(s) and compute the CPU's action if needed.
    for (const missing of missingParticipants) {
      if (missing.telegramId === CPU_TRAINER_TELEGRAM_ID) {
        room.pendingActions.set(
          CPU_TRAINER_TELEGRAM_ID,
          chooseCpuAction(state, CPU_TRAINER_TELEGRAM_ID, host.rng),
        );
        continue;
      }

      const trainer = trainerProfileOf(state, missing.telegramId);
      if (!trainer) continue;

      if (isForcedSwitchPhase) {
        const nextIdx = getAvailableSwitchIndices(trainer)[0];
        if (nextIdx !== undefined) {
          room.pendingActions.set(missing.telegramId, { type: "switch", targetIndex: nextIdx });
        }
      } else {
        room.pendingActions.set(missing.telegramId, getDefaultAction(trainer));
      }
      host.appendLog(
        room,
        "timeout",
        missing.telegramId,
        `${missing.username} timed out and acted automatically.`,
        { eventKey: "timeout_auto", params: { trainer: missing.username } },
      );
    }

    await resolvePendingPhase(room, isForcedSwitchPhase);
    await resolveCpuForcedSwitches(room);
  }

  function beginBattle(room: ArenaRoom): void {
    const [first, second] = room.participants;
    if (!first || !second) return;

    room.state = initBattle(
      room.code,
      toBattleProfile(first),
      toBattleProfile(second),
      room.format,
      host.rng,
    );
    room.status = "battle";
    room.pendingActions.clear();

    const leadA = getActivePokemon(room.state.trainerA);
    const leadB = getActivePokemon(room.state.trainerB);
    host.appendLog(
      room,
      "system",
      null,
      `Battle started (${room.format}): ${first.username} (${leadA.name}) vs ${second.username} (${leadB.name}).`,
      {
        eventKey: "battle_started",
        params: {
          format: room.format,
          trainerA: first.username,
          pokemonA: leadA.name,
          trainerB: second.username,
          pokemonB: leadB.name,
        },
      },
    );
    armTurnTimer(room);
    host.onBattleStarted(room);
  }

  async function submitAction(
    room: ArenaRoom,
    participant: ArenaParticipant,
    rawAction: unknown,
  ): Promise<{ room: ArenaRoom; resolved: boolean; events: BattleEvent[] }> {
    if (room.status !== "battle" || !room.state) {
      throw new ArenaError("invalid_state", 409, "This room is not in battle");
    }
    if (!isBattleAction(rawAction)) {
      throw new ArenaError(
        "invalid_action",
        400,
        "Action must be { type: 'move', moveIndex } or { type: 'switch', targetIndex }",
      );
    }

    const state = room.state;
    const trainer = trainerProfileOf(state, participant.telegramId);
    if (!trainer) {
      throw new ArenaError("not_participant", 403, "You are not part of this battle");
    }

    const isForcedSwitchPhase = state.pendingSwitches.length > 0;

    if (isForcedSwitchPhase) {
      const mustSwitch = state.pendingSwitches.some((id) => Number(id) === participant.telegramId);
      if (!mustSwitch) {
        throw new ArenaError("not_your_turn", 403, "Waiting for your rival to send out a Pokemon");
      }
      if (rawAction.type !== "switch") {
        throw new ArenaError("invalid_switch", 400, "You must switch to a healthy Pokemon");
      }
      const validIndices = getAvailableSwitchIndices(trainer);
      if (!validIndices.includes(rawAction.targetIndex)) {
        throw new ArenaError("invalid_switch", 400, "Selected Pokemon cannot be switched in");
      }
    } else {
      validateRoundAction(trainer, rawAction);
    }

    if (room.pendingActions.has(participant.telegramId)) {
      throw new ArenaError(
        "already_submitted",
        409,
        "You already locked in your action this round",
      );
    }

    participant.consecutiveMisses = 0;
    room.pendingActions.set(participant.telegramId, rawAction);

    // In CPU practice mode, immediately compute the AI's action for this phase.
    if (room.mode === "cpu" && !room.pendingActions.has(CPU_TRAINER_TELEGRAM_ID)) {
      const cpuMustAct =
        !isForcedSwitchPhase ||
        state.pendingSwitches.some((id) => Number(id) === CPU_TRAINER_TELEGRAM_ID);
      if (cpuMustAct) {
        room.pendingActions.set(
          CPU_TRAINER_TELEGRAM_ID,
          chooseCpuAction(state, CPU_TRAINER_TELEGRAM_ID, host.rng),
        );
      }
    }

    const requiredIds = isForcedSwitchPhase
      ? state.pendingSwitches.map(Number)
      : room.participants.map((p) => p.telegramId);

    const allReady = requiredIds.every((id) => room.pendingActions.has(id));
    if (!allReady) {
      host.touch(room);
      host.emit({ type: "room", room });
      return { room, resolved: false, events: [] };
    }

    const events = await resolvePendingPhase(room, isForcedSwitchPhase);
    const cpuSwitchEvents = await resolveCpuForcedSwitches(room);
    events.push(...cpuSwitchEvents);

    return { room, resolved: true, events };
  }

  return {
    beginBattle,
    submitAction,
    armTurnTimer,
    clearTurnTimer,
  };
}
