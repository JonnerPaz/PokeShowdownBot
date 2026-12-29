import {
  checkContactAbility,
  checkDefenseAbility,
  getAttackAbilityMultiplier,
  hasSturdySurvival,
} from "./abilities.js";
import {
  actionPriority,
  applyStageChange,
  BASE_CRIT_CHANCE,
  canInflictStatus,
  cloneHazards,
  clonePokemon,
  cloneTrainer,
  CONFUSION_SELF_HIT_CHANCE,
  createEmptyHazards,
  createEmptyStages,
  DEFAULT_WEATHER_TURNS,
  formatEventMessage,
  FREEZE_THAW_CHANCE,
  getEffectiveSpeed,
  getEffectiveStat,
  getSelectedMove,
  getStatStageMultiplier,
  hasAlivePokemon,
  HIGH_CRIT_CHANCE,
  MAX_SPIKES_LAYERS,
  PARALYSIS_IMMOBILIZE_CHANCE,
  rollMultiHitCount,
  sideHazardsFor,
  weatherDamageMultiplier,
  type MutableBattleField,
} from "./engine/helpers.js";
import { applyMoveEffects } from "./engine/moveEffects.js";
import { applyEntryHazards, triggerSwitchInAbility } from "./engine/switchEffects.js";
import { getHeldItemDamageMultiplier, hasFocusSashSurvival, isChoiceItem } from "./heldItems.js";
import { getTypeEffectiveness } from "./typeEffectiveness.js";
import type {
  BattleAction,
  BattleEvent,
  BattleFormat,
  BattlePokemonStats,
  BattleState,
  RoundResolution,
  TrainerBattleProfile,
} from "./types.js";

export {
  canInflictStatus,
  createEmptyStages,
  getEffectiveSpeed,
  getEffectiveStat,
  getStatStageMultiplier,
};

export class BattleEngine {
  public static getActivePokemon(trainer: TrainerBattleProfile): BattlePokemonStats {
    const mon = trainer.team[trainer.activeIndex] ?? trainer.team[0];
    if (!mon) {
      throw new Error(`Trainer ${trainer.name} has an empty battle team`);
    }
    return mon;
  }

  public static getAvailableSwitchIndices(trainer: TrainerBattleProfile): number[] {
    const indices: number[] = [];
    trainer.team.forEach((mon, idx) => {
      if (idx !== trainer.activeIndex && mon.currentHp > 0) {
        indices.push(idx);
      }
    });
    return indices;
  }

  public static getDefaultAction(trainer: TrainerBattleProfile): BattleAction {
    const active = BattleEngine.getActivePokemon(trainer);
    const validMoveIdx = active.moves.findIndex((m) => m.pp > 0);
    return { type: "move", moveIndex: validMoveIdx >= 0 ? validMoveIdx : 0 };
  }

  /**
   * Initializes a new Singles BattleState (1 active vs 1 active, 3v3 or 6v6 team)
   * and fires switch-in abilities in speed order.
   */
  public static initBattle(
    battleId: string,
    trainerAInput: TrainerBattleProfile,
    trainerBInput: TrainerBattleProfile,
    format: BattleFormat = "3v3",
    rng: () => number = Math.random,
  ): BattleState {
    if (trainerAInput.team.length === 0 || trainerBInput.team.length === 0) {
      throw new Error("Both trainers must have at least one Pokemon in their team");
    }

    const prepareTeam = (team: BattlePokemonStats[]): BattlePokemonStats[] =>
      team.map((mon) => ({
        ...clonePokemon(mon),
        currentHp: mon.maxHp,
        status: null,
        sleepTurns: 0,
        stages: createEmptyStages(),
        isProtected: false,
        protectStreak: 0,
        heldItemConsumed: false,
        lockedMoveId: null,
        confusionTurns: 0,
        flinched: false,
      }));

    const trainerA: TrainerBattleProfile = {
      ...trainerAInput,
      team: prepareTeam(trainerAInput.team),
      activeIndex: Math.max(0, Math.min(trainerAInput.activeIndex, trainerAInput.team.length - 1)),
    };
    const trainerB: TrainerBattleProfile = {
      ...trainerBInput,
      team: prepareTeam(trainerBInput.team),
      activeIndex: Math.max(0, Math.min(trainerBInput.activeIndex, trainerBInput.team.length - 1)),
    };

    const field: MutableBattleField = {
      weather: null,
      hazards: {
        trainerA: createEmptyHazards(),
        trainerB: createEmptyHazards(),
      },
      trainerAId: trainerA.id,
    };

    const events: BattleEvent[] = [];
    const speedA = getEffectiveSpeed(BattleEngine.getActivePokemon(trainerA));
    const speedB = getEffectiveSpeed(BattleEngine.getActivePokemon(trainerB));
    const aFirst = speedA > speedB ? true : speedB > speedA ? false : rng() < 0.5;

    const pairs: Array<[TrainerBattleProfile, TrainerBattleProfile]> = aFirst
      ? [
          [trainerA, trainerB],
          [trainerB, trainerA],
        ]
      : [
          [trainerB, trainerA],
          [trainerA, trainerB],
        ];

    for (const [incomingTrainer, oppTrainer] of pairs) {
      BattleEngine.triggerSwitchInAbility(incomingTrainer, oppTrainer, field, events);
    }

    const logMessages = events.map(formatEventMessage);

    return {
      battleId,
      format,
      trainerA,
      trainerB,
      turnCount: 1,
      pendingSwitches: [],
      isFinished: false,
      weather: field.weather,
      hazards: field.hazards,
      lastRoundEvents: events,
      ...(logMessages.length > 0 ? { lastTurnLog: logMessages.at(-1) } : {}),
    };
  }

  /**
   * Resolves a simultaneous round where both trainers submit their chosen move or switch.
   */
  public static resolveRound(
    state: BattleState,
    actionA: BattleAction,
    actionB: BattleAction,
    rng: () => number = Math.random,
  ): RoundResolution {
    if (state.isFinished) {
      throw new Error("Battle is already finished");
    }
    if (state.pendingSwitches.length > 0) {
      throw new Error("Forced switches must be resolved before the next round");
    }

    const trainerA = cloneTrainer(state.trainerA);
    const trainerB = cloneTrainer(state.trainerB);
    const field: MutableBattleField = {
      weather: state.weather ? { ...state.weather } : null,
      hazards: cloneHazards(state.hazards),
      trainerAId: trainerA.id,
    };
    const events: BattleEvent[] = [];

    // Step 1: Clear per-turn transient flags (Protect shield, flinch) before resolving actions.
    // Non-Protect actions reset protectStreak immediately so consecutive Protect decay
    // only counts back-to-back Protect turns.
    const activeA = BattleEngine.getActivePokemon(trainerA);
    const activeB = BattleEngine.getActivePokemon(trainerB);
    activeA.isProtected = false;
    activeB.isProtected = false;
    activeA.flinched = false;
    activeB.flinched = false;

    const isProtectAction = (t: TrainerBattleProfile, a: BattleAction): boolean => {
      if (a.type !== "move") return false;
      const { move } = getSelectedMove(BattleEngine.getActivePokemon(t), a.moveIndex);
      return Boolean(move.effect?.protect);
    };
    if (!isProtectAction(trainerA, actionA)) activeA.protectStreak = 0;
    if (!isProtectAction(trainerB, actionB)) activeB.protectStreak = 0;

    // Step 2: Order both trainers' secret actions deterministically:
    // Voluntary Switch (+6 priority) > Move Priority > Effective Speed > RNG tie-break.
    const prioA = actionPriority(trainerA, actionA);
    const prioB = actionPriority(trainerB, actionB);
    let aFirst: boolean;
    if (prioA !== prioB) {
      aFirst = prioA > prioB;
    } else {
      const speedA = getEffectiveSpeed(activeA);
      const speedB = getEffectiveSpeed(activeB);
      aFirst = speedA !== speedB ? speedA > speedB : rng() < 0.5;
    }

    const ordered: Array<{
      actor: TrainerBattleProfile;
      opponent: TrainerBattleProfile;
      action: BattleAction;
    }> = aFirst
      ? [
          { actor: trainerA, opponent: trainerB, action: actionA },
          { actor: trainerB, opponent: trainerA, action: actionB },
        ]
      : [
          { actor: trainerB, opponent: trainerA, action: actionB },
          { actor: trainerA, opponent: trainerB, action: actionA },
        ];

    // Step 3: Execute actions sequentially. Stop early if either trainer has no healthy
    // Pokémon left, and skip the slower trainer's action if they fainted before moving.
    for (const step of ordered) {
      if (!hasAlivePokemon(trainerA) || !hasAlivePokemon(trainerB)) break;
      const actorMon = BattleEngine.getActivePokemon(step.actor);
      if (actorMon.currentHp <= 0) continue;

      if (step.action.type === "switch") {
        BattleEngine.performSwitch(
          step.actor,
          step.opponent,
          step.action.targetIndex,
          field,
          events,
        );
      } else {
        BattleEngine.performMove(
          step.actor,
          step.opponent,
          step.action.moveIndex,
          field,
          rng,
          events,
        );
      }
    }

    // Step 4: End-of-turn residual effects (Sandstorm chip & weather decay, Leftovers,
    // burn/poison) resolved in effective speed order. Each loop exits early if a KO
    // wipes out a trainer's final Pokémon so post-match phantom chip never fires.
    if (hasAlivePokemon(trainerA) && hasAlivePokemon(trainerB)) {
      const endA = BattleEngine.getActivePokemon(trainerA);
      const endB = BattleEngine.getActivePokemon(trainerB);
      const endOrder: TrainerBattleProfile[] =
        getEffectiveSpeed(endA) >= getEffectiveSpeed(endB)
          ? [trainerA, trainerB]
          : [trainerB, trainerA];

      // 1. Weather tick & Sandstorm chip
      if (field.weather) {
        if (field.weather.type === "sand") {
          for (const trainer of endOrder) {
            const mon = BattleEngine.getActivePokemon(trainer);
            if (mon.currentHp <= 0) continue;
            const types = mon.types.map((t) => t.toLowerCase());
            if (types.includes("rock") || types.includes("ground") || types.includes("steel")) {
              continue;
            }
            const chip = Math.max(1, Math.floor(mon.maxHp / 16));
            mon.currentHp = Math.max(0, mon.currentHp - chip);
            events.push({
              kind: "weather_damage",
              trainerId: trainer.id,
              pokemonName: mon.name,
              weather: "sand",
              damage: chip,
              remainingHp: mon.currentHp,
              maxHp: mon.maxHp,
            });
            if (mon.currentHp <= 0) {
              events.push({ kind: "fainted", trainerId: trainer.id, pokemonName: mon.name });
              if (!hasAlivePokemon(trainer)) break;
            }
          }
        }
        field.weather.turnsLeft -= 1;
        if (field.weather.turnsLeft <= 0) {
          const endedType = field.weather.type;
          field.weather = null;
          events.push({ kind: "weather_ended", weather: endedType });
        }
      }

      // 2. Leftovers end-of-turn healing
      if (hasAlivePokemon(trainerA) && hasAlivePokemon(trainerB)) {
        for (const trainer of endOrder) {
          const mon = BattleEngine.getActivePokemon(trainer);
          if (
            mon.currentHp > 0 &&
            mon.currentHp < mon.maxHp &&
            !mon.heldItemConsumed &&
            mon.heldItem === "leftovers"
          ) {
            const heal = Math.max(1, Math.floor(mon.maxHp / 16));
            const before = mon.currentHp;
            mon.currentHp = Math.min(mon.maxHp, mon.currentHp + heal);
            const actual = mon.currentHp - before;
            if (actual > 0) {
              events.push({
                kind: "item_triggered",
                trainerId: trainer.id,
                pokemonName: mon.name,
                item: "leftovers",
                detail: "restored a little HP",
              });
              events.push({
                kind: "heal",
                trainerId: trainer.id,
                pokemonName: mon.name,
                amount: actual,
                remainingHp: mon.currentHp,
                maxHp: mon.maxHp,
              });
            }
          }
        }
      }

      // 3. Burn & poison chip
      if (hasAlivePokemon(trainerA) && hasAlivePokemon(trainerB)) {
        for (const trainer of endOrder) {
          const mon = BattleEngine.getActivePokemon(trainer);
          if (mon.currentHp <= 0) continue;
          if (mon.status === "burn" || mon.status === "poison") {
            const divisor = mon.status === "burn" ? 16 : 8;
            const chip = Math.max(1, Math.floor(mon.maxHp / divisor));
            mon.currentHp = Math.max(0, mon.currentHp - chip);
            events.push({
              kind: "status_damage",
              trainerId: trainer.id,
              pokemonName: mon.name,
              status: mon.status,
              damage: chip,
              remainingHp: mon.currentHp,
              maxHp: mon.maxHp,
            });
            if (mon.currentHp <= 0) {
              events.push({ kind: "fainted", trainerId: trainer.id, pokemonName: mon.name });
              if (!hasAlivePokemon(trainer)) break;
            }
          }
        }
      }
    }

    return BattleEngine.finalizeResolution(state, trainerA, trainerB, field, events, true);
  }

  /**
   * Resolves mandatory switches for trainers whose active Pokemon fainted.
   */
  public static resolveForcedSwitches(
    state: BattleState,
    switches: Array<{ trainerId: string | number; targetIndex: number }>,
    rng: () => number = Math.random,
  ): RoundResolution {
    if (state.isFinished) {
      throw new Error("Battle is already finished");
    }

    const trainerA = cloneTrainer(state.trainerA);
    const trainerB = cloneTrainer(state.trainerB);
    const field: MutableBattleField = {
      weather: state.weather ? { ...state.weather } : null,
      hazards: cloneHazards(state.hazards),
      trainerAId: trainerA.id,
    };
    const events: BattleEvent[] = [];

    const incomingOrder: Array<{
      actor: TrainerBattleProfile;
      opponent: TrainerBattleProfile;
      targetIndex: number;
    }> = [];

    for (const sw of switches) {
      const isA = String(sw.trainerId) === String(trainerA.id);
      const actor = isA ? trainerA : trainerB;
      const opponent = isA ? trainerB : trainerA;
      const target = actor.team[sw.targetIndex];
      if (!target || target.currentHp <= 0 || sw.targetIndex === actor.activeIndex) {
        throw new Error(`Invalid switch target index ${sw.targetIndex} for ${actor.name}`);
      }
      incomingOrder.push({ actor, opponent, targetIndex: sw.targetIndex });
    }

    // Perform the switches first and apply entry hazards to each incoming Pokemon.
    for (const item of incomingOrder) {
      const outgoing = BattleEngine.getActivePokemon(item.actor);
      outgoing.stages = createEmptyStages();
      outgoing.isProtected = false;
      outgoing.protectStreak = 0;
      outgoing.lockedMoveId = null;
      outgoing.confusionTurns = 0;
      outgoing.flinched = false;
      item.actor.activeIndex = item.targetIndex;
      const incoming = BattleEngine.getActivePokemon(item.actor);
      events.push({
        kind: "switched",
        trainerId: item.actor.id,
        trainerName: item.actor.name,
        pokemonName: incoming.name,
        activeIndex: item.targetIndex,
      });
      BattleEngine.applyEntryHazards(item.actor, field, events);
    }

    // Fire switch-in abilities in speed order.
    incomingOrder.sort((a, b) => {
      const sA = getEffectiveSpeed(BattleEngine.getActivePokemon(a.actor));
      const sB = getEffectiveSpeed(BattleEngine.getActivePokemon(b.actor));
      if (sA !== sB) return sB - sA;
      return rng() < 0.5 ? -1 : 1;
    });
    for (const item of incomingOrder) {
      BattleEngine.triggerSwitchInAbility(item.actor, item.opponent, field, events);
    }

    return BattleEngine.finalizeResolution(state, trainerA, trainerB, field, events, false);
  }

  private static finalizeResolution(
    prevState: BattleState,
    trainerA: TrainerBattleProfile,
    trainerB: TrainerBattleProfile,
    field: MutableBattleField,
    events: BattleEvent[],
    incrementTurn: boolean,
  ): RoundResolution {
    const aliveA = hasAlivePokemon(trainerA);
    const aliveB = hasAlivePokemon(trainerB);

    let isFinished = false;
    let winnerTrainerId: string | number | undefined;
    if (!aliveA && !aliveB) {
      isFinished = true;
      winnerTrainerId = undefined;
    } else if (!aliveA) {
      isFinished = true;
      winnerTrainerId = trainerB.id;
    } else if (!aliveB) {
      isFinished = true;
      winnerTrainerId = trainerA.id;
    }

    const pendingSwitches: Array<string | number> = [];
    if (!isFinished) {
      if (BattleEngine.getActivePokemon(trainerA).currentHp <= 0) {
        pendingSwitches.push(trainerA.id);
      }
      if (BattleEngine.getActivePokemon(trainerB).currentHp <= 0) {
        pendingSwitches.push(trainerB.id);
      }
    }

    const logMessages = events.map(formatEventMessage);
    const nextState: BattleState = {
      ...prevState,
      trainerA,
      trainerB,
      turnCount: incrementTurn ? prevState.turnCount + 1 : prevState.turnCount,
      pendingSwitches,
      isFinished,
      winnerTrainerId,
      weather: field.weather,
      hazards: field.hazards,
      lastRoundEvents: events,
      lastTurnLog: logMessages.at(-1) ?? prevState.lastTurnLog,
    };

    return { state: nextState, events, logMessages };
  }

  private static performSwitch(
    actor: TrainerBattleProfile,
    opponent: TrainerBattleProfile,
    targetIndex: number,
    field: MutableBattleField,
    events: BattleEvent[],
  ): void {
    const target = actor.team[targetIndex];
    if (!target || target.currentHp <= 0 || targetIndex === actor.activeIndex) {
      throw new Error(`Invalid switch target index ${targetIndex} for ${actor.name}`);
    }

    const outgoing = BattleEngine.getActivePokemon(actor);
    outgoing.stages = createEmptyStages();
    outgoing.isProtected = false;
    outgoing.protectStreak = 0;
    outgoing.lockedMoveId = null;
    outgoing.confusionTurns = 0;
    outgoing.flinched = false;

    actor.activeIndex = targetIndex;
    const incoming = BattleEngine.getActivePokemon(actor);
    events.push({
      kind: "switched",
      trainerId: actor.id,
      trainerName: actor.name,
      pokemonName: incoming.name,
      activeIndex: targetIndex,
    });

    BattleEngine.applyEntryHazards(actor, field, events);

    if (incoming.currentHp > 0) {
      BattleEngine.triggerSwitchInAbility(actor, opponent, field, events);
    }
  }

  private static applyEntryHazards(
    incomingTrainer: TrainerBattleProfile,
    field: MutableBattleField,
    events: BattleEvent[],
  ): void {
    applyEntryHazards(incomingTrainer, field, events);
  }

  private static triggerSwitchInAbility(
    incomingTrainer: TrainerBattleProfile,
    opponentTrainer: TrainerBattleProfile,
    field: MutableBattleField,
    events: BattleEvent[],
  ): void {
    triggerSwitchInAbility(incomingTrainer, opponentTrainer, field, events);
  }

  private static performMove(
    actorTrainer: TrainerBattleProfile,
    defenderTrainer: TrainerBattleProfile,
    moveIndex: number,
    field: MutableBattleField,
    rng: () => number,
    events: BattleEvent[],
  ): void {
    const attacker = BattleEngine.getActivePokemon(actorTrainer);
    const defender = BattleEngine.getActivePokemon(defenderTrainer);

    // 0. Flinch check (blocks slower Pokemon after a flinching hit earlier this turn).
    if (attacker.flinched) {
      attacker.flinched = false;
      attacker.protectStreak = 0;
      events.push({
        kind: "flinched",
        trainerId: actorTrainer.id,
        pokemonName: attacker.name,
      });
      return;
    }

    // 1. Pre-action status checks (sleep, freeze, paralysis).
    if (attacker.status === "sleep") {
      attacker.sleepTurns = Math.max(0, attacker.sleepTurns - 1);
      if (attacker.sleepTurns > 0) {
        attacker.protectStreak = 0;
        events.push({
          kind: "status_blocked",
          trainerId: actorTrainer.id,
          pokemonName: attacker.name,
          status: "sleep",
        });
        return;
      }
      attacker.status = null;
      events.push({
        kind: "status_cured",
        trainerId: actorTrainer.id,
        pokemonName: attacker.name,
        status: "sleep",
      });
    } else if (attacker.status === "freeze") {
      if (rng() >= FREEZE_THAW_CHANCE) {
        attacker.protectStreak = 0;
        events.push({
          kind: "status_blocked",
          trainerId: actorTrainer.id,
          pokemonName: attacker.name,
          status: "freeze",
        });
        return;
      }
      attacker.status = null;
      events.push({
        kind: "status_cured",
        trainerId: actorTrainer.id,
        pokemonName: attacker.name,
        status: "freeze",
      });
    } else if (attacker.status === "paralysis" && rng() < PARALYSIS_IMMOBILIZE_CHANCE) {
      attacker.protectStreak = 0;
      events.push({
        kind: "status_blocked",
        trainerId: actorTrainer.id,
        pokemonName: attacker.name,
        status: "paralysis",
      });
      return;
    }

    // 1b. Confusion check (1-4 active turns, 33% self-hit chance).
    if ((attacker.confusionTurns ?? 0) > 0) {
      attacker.confusionTurns = Math.max(0, (attacker.confusionTurns ?? 0) - 1);
      if (attacker.confusionTurns === 0) {
        events.push({
          kind: "confusion_cured",
          trainerId: actorTrainer.id,
          pokemonName: attacker.name,
        });
      } else if (rng() < CONFUSION_SELF_HIT_CHANCE) {
        attacker.protectStreak = 0;
        const atk = getEffectiveStat(attacker.attack, attacker.stages.attack);
        const def = getEffectiveStat(attacker.defense, attacker.stages.defense);
        const selfDamage = Math.max(
          1,
          Math.floor((((2 * attacker.level) / 5 + 2) * 40 * (atk / Math.max(1, def))) / 50 + 2),
        );
        attacker.currentHp = Math.max(0, attacker.currentHp - selfDamage);
        events.push({
          kind: "confusion_hit",
          trainerId: actorTrainer.id,
          pokemonName: attacker.name,
          damage: selfDamage,
          remainingHp: attacker.currentHp,
          maxHp: attacker.maxHp,
        });
        if (attacker.currentHp <= 0) {
          events.push({ kind: "fainted", trainerId: actorTrainer.id, pokemonName: attacker.name });
        }
        return;
      }
    }

    // 2. Resolve move, apply Choice lock, & deduct PP.
    const { move, isStruggle } = getSelectedMove(attacker, moveIndex);
    if (!isStruggle) {
      move.pp = Math.max(0, move.pp - 1);
      if (isChoiceItem(attacker.heldItem) && !attacker.heldItemConsumed && !attacker.lockedMoveId) {
        attacker.lockedMoveId = move.id;
      }
    }

    events.push({
      kind: "move_used",
      trainerId: actorTrainer.id,
      pokemonName: attacker.name,
      moveId: move.id,
      moveName: move.name,
      moveType: move.type,
      category: move.category,
    });

    // 3. Field moves: Weather & Entry Hazards.
    if (move.effect?.setWeather) {
      field.weather = { type: move.effect.setWeather, turnsLeft: DEFAULT_WEATHER_TURNS };
      events.push({
        kind: "weather_changed",
        weather: move.effect.setWeather,
        turns: DEFAULT_WEATHER_TURNS,
        sourceName: attacker.name,
      });
      return;
    }

    if (move.effect?.setHazard) {
      const oppHazards = sideHazardsFor(field, defenderTrainer);
      if (move.effect.setHazard === "stealth-rock") {
        if (!oppHazards.stealthRock) {
          oppHazards.stealthRock = true;
          events.push({
            kind: "hazard_set",
            targetTrainerId: defenderTrainer.id,
            hazard: "stealth-rock",
          });
        } else {
          events.push({
            kind: "missed",
            trainerId: actorTrainer.id,
            pokemonName: attacker.name,
            moveName: move.name,
          });
        }
      } else if (oppHazards.spikes < MAX_SPIKES_LAYERS) {
        oppHazards.spikes += 1;
        events.push({
          kind: "hazard_set",
          targetTrainerId: defenderTrainer.id,
          hazard: "spikes",
          layers: oppHazards.spikes,
        });
      } else {
        events.push({
          kind: "missed",
          trainerId: actorTrainer.id,
          pokemonName: attacker.name,
          moveName: move.name,
        });
      }
      return;
    }

    // 4. Self-targeted Protect.
    if (move.effect?.protect) {
      const successRate = 1 / 2 ** attacker.protectStreak;
      if (rng() < successRate) {
        attacker.isProtected = true;
        attacker.protectStreak += 1;
        events.push({
          kind: "protected",
          trainerId: actorTrainer.id,
          pokemonName: attacker.name,
        });
      } else {
        attacker.protectStreak = 0;
        events.push({
          kind: "missed",
          trainerId: actorTrainer.id,
          pokemonName: attacker.name,
          moveName: move.name,
        });
      }
      return;
    }

    // 5. Self-only status moves (heal or self stat boosts without hitting opponent).
    const targetsOpponent =
      move.category !== "status" ||
      Boolean(move.effect?.inflictStatus) ||
      Boolean(move.effect?.confuseChance) ||
      Boolean(move.effect?.statChanges?.some((c) => c.target === "opponent"));

    if (!targetsOpponent) {
      BattleEngine.applyMoveEffects(actorTrainer, defenderTrainer, move, 0, field, rng, events);
      return;
    }

    if (defender.currentHp <= 0) return;

    // 6. Opponent Protect check.
    if (defender.isProtected) {
      events.push({
        kind: "protected",
        trainerId: defenderTrainer.id,
        pokemonName: defender.name,
      });
      return;
    }

    // 7. Accuracy check.
    if (move.accuracy !== null && rng() * 100 >= move.accuracy) {
      events.push({
        kind: "missed",
        trainerId: actorTrainer.id,
        pokemonName: attacker.name,
        moveName: move.name,
      });
      return;
    }

    // 8. Defense ability immunity / absorption check (Levitate, Water Absorb, etc.).
    const defAbility = checkDefenseAbility(defender, move);
    if (defAbility?.immune) {
      events.push({
        kind: "ability_triggered",
        trainerId: defenderTrainer.id,
        pokemonName: defender.name,
        ability: defender.ability,
        detail: defAbility.detail ?? "negated the move",
      });
      if (defAbility.healRatio) {
        const heal = Math.max(1, Math.floor(defender.maxHp * defAbility.healRatio));
        const before = defender.currentHp;
        defender.currentHp = Math.min(defender.maxHp, defender.currentHp + heal);
        const actual = defender.currentHp - before;
        if (actual > 0) {
          events.push({
            kind: "heal",
            trainerId: defenderTrainer.id,
            pokemonName: defender.name,
            amount: actual,
            remainingHp: defender.currentHp,
            maxHp: defender.maxHp,
          });
        }
      }
      if (defAbility.selfAttackBoost) {
        const applied = applyStageChange(defender, "attack", defAbility.selfAttackBoost);
        if (applied !== 0) {
          events.push({
            kind: "stat_change",
            targetTrainerId: defenderTrainer.id,
            targetName: defender.name,
            stat: "attack",
            stages: applied,
          });
        }
      }
      return;
    }

    // 9. Pure status move targeting opponent (Will-O-Wisp, Thunder Wave, Toxic, Hypnosis, Confuse Ray).
    if (move.category === "status") {
      if (
        move.type === "electric" &&
        defender.types.map((t) => t.toLowerCase()).includes("ground")
      ) {
        events.push({
          kind: "immune",
          trainerId: defenderTrainer.id,
          targetName: defender.name,
          moveType: move.type,
        });
        return;
      }
      BattleEngine.applyMoveEffects(actorTrainer, defenderTrainer, move, 0, field, rng, events);
      return;
    }

    // 10. Offensive damage calculation (supports single-hit and multi-hit moves).
    const typeMultiplier = isStruggle ? 1.0 : getTypeEffectiveness(move.type, defender.types);
    if (typeMultiplier === 0) {
      events.push({
        kind: "immune",
        trainerId: defenderTrainer.id,
        targetName: defender.name,
        moveType: move.type,
      });
      return;
    }

    const attackAbility = getAttackAbilityMultiplier(attacker, move);
    const heldItemAttack = getHeldItemDamageMultiplier(attacker, move);
    const hasStab =
      !isStruggle && attacker.types.map((t) => t.toLowerCase()).includes(move.type.toLowerCase());
    const stabMultiplier = hasStab ? (attackAbility.stabOverride ?? 1.5) : 1.0;
    const weatherMult = isStruggle
      ? 1.0
      : weatherDamageMultiplier(field.weather?.type ?? null, move.type);

    const burnMultiplier =
      move.category === "physical" &&
      attacker.status === "burn" &&
      !attackAbility.ignoresBurnPenalty
        ? 0.5
        : 1.0;

    const defenseAbilityMult = defAbility?.damageMultiplier ?? 1.0;
    const defTypes = defender.types.map((t) => t.toLowerCase());
    const weatherDefBoost =
      (field.weather?.type === "sand" &&
        move.category === "special" &&
        defTypes.includes("rock")) ||
      (field.weather?.type === "snow" && move.category === "physical" && defTypes.includes("ice"))
        ? 1.5
        : 1.0;

    const plannedHits = move.effect?.multiHit
      ? rollMultiHitCount(move.effect.multiHit.min, move.effect.multiHit.max, rng)
      : 1;

    let totalDamage = 0;
    let hitsLanded = 0;
    let anyCritical = false;
    let sturdySaved = false;
    let focusSashSaved = false;

    for (let hit = 0; hit < plannedHits && defender.currentHp > 0; hit++) {
      const critChance = move.effect?.highCrit ? HIGH_CRIT_CHANCE : BASE_CRIT_CHANCE;
      const isCritical = rng() < critChance;
      const critMultiplier = isCritical ? 1.5 : 1.0;
      if (isCritical) anyCritical = true;

      const atkStage =
        move.category === "special" ? attacker.stages.specialAttack : attacker.stages.attack;
      const defStage =
        move.category === "special" ? defender.stages.specialDefense : defender.stages.defense;

      const effectiveAtkStage = isCritical && atkStage < 0 ? 0 : atkStage;
      const effectiveDefStage = isCritical && defStage > 0 ? 0 : defStage;

      const attackStat = getEffectiveStat(
        move.category === "special" ? attacker.specialAttack : attacker.attack,
        effectiveAtkStage,
      );
      const defenseStat = Math.max(
        1,
        Math.floor(
          getEffectiveStat(
            move.category === "special" ? defender.specialDefense : defender.defense,
            effectiveDefStage,
          ) * weatherDefBoost,
        ),
      );

      const variance = 0.85 + rng() * 0.15;
      const rawDamage =
        ((((2 * attacker.level) / 5 + 2) * move.power * (attackStat / Math.max(1, defenseStat))) /
          50 +
          2) *
        stabMultiplier *
        typeMultiplier *
        weatherMult *
        critMultiplier *
        burnMultiplier *
        attackAbility.multiplier *
        heldItemAttack.multiplier *
        defenseAbilityMult *
        variance;

      let hitDamage = Math.max(1, Math.floor(rawDamage));
      if (hasSturdySurvival(defender, hitDamage)) {
        hitDamage = defender.currentHp - 1;
        sturdySaved = true;
      } else if (hasFocusSashSurvival(defender, hitDamage)) {
        hitDamage = defender.currentHp - 1;
        defender.heldItemConsumed = true;
        focusSashSaved = true;
      }

      defender.currentHp = Math.max(0, defender.currentHp - hitDamage);
      totalDamage += hitDamage;
      hitsLanded += 1;
    }

    // Fire moves thaw a frozen defender.
    if (defender.status === "freeze" && move.type === "fire" && defender.currentHp > 0) {
      defender.status = null;
      events.push({
        kind: "status_cured",
        trainerId: defenderTrainer.id,
        pokemonName: defender.name,
        status: "freeze",
      });
    }

    events.push({
      kind: "damage",
      attackerTrainerId: actorTrainer.id,
      targetTrainerId: defenderTrainer.id,
      targetName: defender.name,
      damage: totalDamage,
      remainingHp: defender.currentHp,
      maxHp: defender.maxHp,
      typeMultiplier,
      isCritical: anyCritical,
      ...(sturdySaved ? { sturdySaved: true } : {}),
      ...(focusSashSaved ? { focusSashSaved: true } : {}),
      ...(hitsLanded > 1 ? { hitCount: hitsLanded } : {}),
    });

    if (focusSashSaved) {
      events.push({
        kind: "item_triggered",
        trainerId: defenderTrainer.id,
        pokemonName: defender.name,
        item: "focus-sash",
        detail: "hung on with 1 HP",
      });
    }

    // 11. Secondary move effects (drain, recoil, status, confusion, flinch, hazards clear, stages).
    BattleEngine.applyMoveEffects(
      actorTrainer,
      defenderTrainer,
      move,
      totalDamage,
      field,
      rng,
      events,
    );

    // 12. Life Orb recoil & Rocky Helmet contact chip.
    if (heldItemAttack.lifeOrbRecoil && totalDamage > 0 && attacker.currentHp > 0) {
      const orbRecoil = Math.max(1, Math.floor(attacker.maxHp / 10));
      attacker.currentHp = Math.max(0, attacker.currentHp - orbRecoil);
      events.push({
        kind: "item_triggered",
        trainerId: actorTrainer.id,
        pokemonName: attacker.name,
        item: "life-orb",
        detail: "boosted the move at the cost of HP",
      });
      events.push({
        kind: "recoil",
        trainerId: actorTrainer.id,
        pokemonName: attacker.name,
        damage: orbRecoil,
        remainingHp: attacker.currentHp,
        maxHp: attacker.maxHp,
      });
    }

    if (
      move.category === "physical" &&
      !defender.heldItemConsumed &&
      defender.heldItem === "rocky-helmet" &&
      attacker.currentHp > 0
    ) {
      const helmetDamage = Math.max(1, Math.floor(attacker.maxHp / 6));
      attacker.currentHp = Math.max(0, attacker.currentHp - helmetDamage);
      events.push({
        kind: "item_triggered",
        trainerId: defenderTrainer.id,
        pokemonName: defender.name,
        item: "rocky-helmet",
        detail: `hurt ${attacker.name} on contact`,
      });
      events.push({
        kind: "recoil",
        trainerId: actorTrainer.id,
        pokemonName: attacker.name,
        damage: helmetDamage,
        remainingHp: attacker.currentHp,
        maxHp: attacker.maxHp,
      });
    }

    // 13. Contact defensive abilities (Static, Flame Body, Poison Point).
    if (attacker.currentHp > 0) {
      const contact = checkContactAbility(defender, move);
      if (
        contact?.inflictStatus &&
        canInflictStatus(attacker, contact.inflictStatus) &&
        rng() < contact.chance
      ) {
        attacker.status = contact.inflictStatus;
        events.push({
          kind: "ability_triggered",
          trainerId: defenderTrainer.id,
          pokemonName: defender.name,
          ability: contact.ability,
          detail: `inflicted ${contact.inflictStatus}`,
        });
        events.push({
          kind: "status_inflicted",
          targetTrainerId: actorTrainer.id,
          targetName: attacker.name,
          status: contact.inflictStatus,
        });
      }
    }

    // 14. Faint checks.
    if (defender.currentHp <= 0) {
      events.push({ kind: "fainted", trainerId: defenderTrainer.id, pokemonName: defender.name });
    }
    if (attacker.currentHp <= 0) {
      events.push({ kind: "fainted", trainerId: actorTrainer.id, pokemonName: attacker.name });
    }
  }

  private static applyMoveEffects(
    actorTrainer: TrainerBattleProfile,
    defenderTrainer: TrainerBattleProfile,
    move: BattlePokemonStats["moves"][number],
    damageDealt: number,
    field: MutableBattleField,
    rng: () => number,
    events: BattleEvent[],
  ): void {
    applyMoveEffects(actorTrainer, defenderTrainer, move, damageDealt, field, rng, events);
  }

  /**
   * Renders a 5-block graphical HP bar representation.
   * Example: 🟩🟩🟩🟨⬜
   */
  public static renderHpBar(currentHp: number, maxHp: number, totalBlocks = 5): string {
    if (maxHp <= 0) return "⬜".repeat(totalBlocks);
    const ratio = Math.max(0, Math.min(1, currentHp / maxHp));
    const filledBlocks = Math.round(ratio * totalBlocks);
    const emptyBlocks = totalBlocks - filledBlocks;

    const blockEmoji = ratio > 0.5 ? "🟩" : ratio > 0.2 ? "🟨" : "🟥";
    return blockEmoji.repeat(filledBlocks) + "⬜".repeat(emptyBlocks);
  }
}
