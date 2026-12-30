import {
  checkContactAbility,
  checkDefenseAbility,
  type DefenseAbilityCheck,
  getAttackAbilityMultiplier,
  hasSturdySurvival,
} from "./abilities.js";
import * as engineHelpers from "./engine/helpers.js";
import { applyMoveEffects } from "./engine/moveEffects.js";
import { applyEntryHazards, triggerSwitchInAbility } from "./engine/switchEffects.js";
import { getHeldItemDamageMultiplier, hasFocusSashSurvival, isChoiceItem } from "./heldItems.js";
import { getTypeEffectiveness } from "./typeEffectiveness.js";
import type {
  BattleAction,
  BattleEvent,
  BattleFormat,
  BattleMove,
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
} from "./engine/helpers.js";

export function getActivePokemon(trainer: TrainerBattleProfile): BattlePokemonStats {
  const mon = trainer.team[trainer.activeIndex] ?? trainer.team[0];
  if (!mon) {
    throw new Error(`Trainer ${trainer.name} has an empty battle team`);
  }
  return mon;
}

export function getAvailableSwitchIndices(trainer: TrainerBattleProfile): number[] {
  const indices: number[] = [];
  trainer.team.forEach((mon, idx) => {
    if (idx !== trainer.activeIndex && mon.currentHp > 0) {
      indices.push(idx);
    }
  });
  return indices;
}

export function getDefaultAction(trainer: TrainerBattleProfile): BattleAction {
  const active = getActivePokemon(trainer);
  const validMoveIdx = active.moves.findIndex((m) => m.pp > 0);
  return { type: "move", moveIndex: Math.max(validMoveIdx, 0) };
}

/**
 * Initializes a new Singles BattleState (1 active vs 1 active, 3v3 or 6v6 team)
 * and fires switch-in abilities in speed order.
 */
export function initBattle(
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
      ...engineHelpers.clonePokemon(mon),
      currentHp: mon.maxHp,
      status: null,
      sleepTurns: 0,
      stages: engineHelpers.createEmptyStages(),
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

  const field: engineHelpers.MutableBattleField = {
    weather: null,
    hazards: {
      trainerA: engineHelpers.createEmptyHazards(),
      trainerB: engineHelpers.createEmptyHazards(),
    },
    trainerAId: trainerA.id,
  };

  const events: BattleEvent[] = [];
  const speedA = engineHelpers.getEffectiveSpeed(getActivePokemon(trainerA));
  const speedB = engineHelpers.getEffectiveSpeed(getActivePokemon(trainerB));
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
    triggerSwitchInAbility(incomingTrainer, oppTrainer, field, events);
  }

  const logMessages = events.map(engineHelpers.formatEventMessage);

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
export function resolveRound(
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

  const trainerA = engineHelpers.cloneTrainer(state.trainerA);
  const trainerB = engineHelpers.cloneTrainer(state.trainerB);
  const field: engineHelpers.MutableBattleField = {
    weather: state.weather ? { ...state.weather } : null,
    hazards: engineHelpers.cloneHazards(state.hazards),
    trainerAId: trainerA.id,
  };
  const events: BattleEvent[] = [];

  // Step 1: Clear per-turn transient flags (Protect shield, flinch) before resolving actions.
  // Non-Protect actions reset protectStreak immediately so consecutive Protect decay
  // only counts back-to-back Protect turns.
  const activeA = getActivePokemon(trainerA);
  const activeB = getActivePokemon(trainerB);
  activeA.isProtected = false;
  activeB.isProtected = false;
  activeA.flinched = false;
  activeB.flinched = false;

  const isProtectAction = (t: TrainerBattleProfile, a: BattleAction): boolean => {
    if (a.type !== "move") return false;
    const { move } = engineHelpers.getSelectedMove(getActivePokemon(t), a.moveIndex);
    return Boolean(move.effect?.protect);
  };
  if (!isProtectAction(trainerA, actionA)) activeA.protectStreak = 0;
  if (!isProtectAction(trainerB, actionB)) activeB.protectStreak = 0;

  // Step 2: Order both trainers' secret actions deterministically:
  // Voluntary Switch (+6 priority) > Move Priority > Effective Speed > RNG tie-break.
  const prioA = engineHelpers.actionPriority(trainerA, actionA);
  const prioB = engineHelpers.actionPriority(trainerB, actionB);
  let aFirst: boolean;
  if (prioA !== prioB) {
    aFirst = prioA > prioB;
  } else {
    const speedA = engineHelpers.getEffectiveSpeed(activeA);
    const speedB = engineHelpers.getEffectiveSpeed(activeB);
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
    if (!engineHelpers.hasAlivePokemon(trainerA) || !engineHelpers.hasAlivePokemon(trainerB)) break;
    const actorMon = getActivePokemon(step.actor);
    if (actorMon.currentHp <= 0) continue;

    if (step.action.type === "switch") {
      performSwitch(step.actor, step.opponent, step.action.targetIndex, field, events);
    } else {
      performMove(step.actor, step.opponent, step.action.moveIndex, field, rng, events);
    }
  }

  // Step 4: End-of-turn residual effects (Sandstorm chip & weather decay, Leftovers,
  // burn/poison) resolved in effective speed order. Each loop exits early if a KO
  // wipes out a trainer's final Pokémon so post-match phantom chip never fires.
  if (engineHelpers.hasAlivePokemon(trainerA) && engineHelpers.hasAlivePokemon(trainerB)) {
    const endA = getActivePokemon(trainerA);
    const endB = getActivePokemon(trainerB);
    const endOrder: TrainerBattleProfile[] =
      engineHelpers.getEffectiveSpeed(endA) >= engineHelpers.getEffectiveSpeed(endB)
        ? [trainerA, trainerB]
        : [trainerB, trainerA];

    // 1. Weather tick & Sandstorm chip
    if (field.weather) {
      if (field.weather.type === "sand") {
        for (const trainer of endOrder) {
          const mon = getActivePokemon(trainer);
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
            if (!engineHelpers.hasAlivePokemon(trainer)) break;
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
    if (engineHelpers.hasAlivePokemon(trainerA) && engineHelpers.hasAlivePokemon(trainerB)) {
      for (const trainer of endOrder) {
        const mon = getActivePokemon(trainer);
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
    if (engineHelpers.hasAlivePokemon(trainerA) && engineHelpers.hasAlivePokemon(trainerB)) {
      for (const trainer of endOrder) {
        const mon = getActivePokemon(trainer);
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
            if (!engineHelpers.hasAlivePokemon(trainer)) break;
          }
        }
      }
    }
  }

  return finalizeResolution(state, trainerA, trainerB, field, events, true);
}

/**
 * Resolves mandatory switches for trainers whose active Pokemon fainted.
 */
export function resolveForcedSwitches(
  state: BattleState,
  switches: Array<{ trainerId: string | number; targetIndex: number }>,
  rng: () => number = Math.random,
): RoundResolution {
  if (state.isFinished) {
    throw new Error("Battle is already finished");
  }

  const trainerA = engineHelpers.cloneTrainer(state.trainerA);
  const trainerB = engineHelpers.cloneTrainer(state.trainerB);
  const field: engineHelpers.MutableBattleField = {
    weather: state.weather ? { ...state.weather } : null,
    hazards: engineHelpers.cloneHazards(state.hazards),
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
    const outgoing = getActivePokemon(item.actor);
    outgoing.stages = engineHelpers.createEmptyStages();
    outgoing.isProtected = false;
    outgoing.protectStreak = 0;
    outgoing.lockedMoveId = null;
    outgoing.confusionTurns = 0;
    outgoing.flinched = false;
    item.actor.activeIndex = item.targetIndex;
    const incoming = getActivePokemon(item.actor);
    events.push({
      kind: "switched",
      trainerId: item.actor.id,
      trainerName: item.actor.name,
      pokemonName: incoming.name,
      activeIndex: item.targetIndex,
    });
    applyEntryHazards(item.actor, field, events);
  }

  // Fire switch-in abilities in speed order.
  incomingOrder.sort((a, b) => {
    const sA = engineHelpers.getEffectiveSpeed(getActivePokemon(a.actor));
    const sB = engineHelpers.getEffectiveSpeed(getActivePokemon(b.actor));
    if (sA !== sB) return sB - sA;
    return rng() < 0.5 ? -1 : 1;
  });
  for (const item of incomingOrder) {
    triggerSwitchInAbility(item.actor, item.opponent, field, events);
  }

  return finalizeResolution(state, trainerA, trainerB, field, events, false);
}

function finalizeResolution(
  prevState: BattleState,
  trainerA: TrainerBattleProfile,
  trainerB: TrainerBattleProfile,
  field: engineHelpers.MutableBattleField,
  events: BattleEvent[],
  incrementTurn: boolean,
): RoundResolution {
  const aliveA = engineHelpers.hasAlivePokemon(trainerA);
  const aliveB = engineHelpers.hasAlivePokemon(trainerB);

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
    if (getActivePokemon(trainerA).currentHp <= 0) {
      pendingSwitches.push(trainerA.id);
    }
    if (getActivePokemon(trainerB).currentHp <= 0) {
      pendingSwitches.push(trainerB.id);
    }
  }

  const logMessages = events.map(engineHelpers.formatEventMessage);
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

function performSwitch(
  actor: TrainerBattleProfile,
  opponent: TrainerBattleProfile,
  targetIndex: number,
  field: engineHelpers.MutableBattleField,
  events: BattleEvent[],
): void {
  const target = actor.team[targetIndex];
  if (!target || target.currentHp <= 0 || targetIndex === actor.activeIndex) {
    throw new Error(`Invalid switch target index ${targetIndex} for ${actor.name}`);
  }

  const outgoing = getActivePokemon(actor);
  outgoing.stages = engineHelpers.createEmptyStages();
  outgoing.isProtected = false;
  outgoing.protectStreak = 0;
  outgoing.lockedMoveId = null;
  outgoing.confusionTurns = 0;
  outgoing.flinched = false;

  actor.activeIndex = targetIndex;
  const incoming = getActivePokemon(actor);
  events.push({
    kind: "switched",
    trainerId: actor.id,
    trainerName: actor.name,
    pokemonName: incoming.name,
    activeIndex: targetIndex,
  });

  applyEntryHazards(actor, field, events);

  if (incoming.currentHp > 0) {
    triggerSwitchInAbility(actor, opponent, field, events);
  }
}

/**
 * Stage 1 of `performMove`: checks flinch, sleep/freeze/paralysis, and confusion.
 * Returns `false` if the attacker's turn ends before using its move.
 */
function canAttackerExecuteMove(
  actorTrainer: TrainerBattleProfile,
  attacker: BattlePokemonStats,
  rng: () => number,
  events: BattleEvent[],
): boolean {
  // Flinch check (blocks slower Pokemon after a flinching hit earlier this turn).
  if (attacker.flinched) {
    attacker.flinched = false;
    attacker.protectStreak = 0;
    events.push({
      kind: "flinched",
      trainerId: actorTrainer.id,
      pokemonName: attacker.name,
    });
    return false;
  }

  // Pre-action status checks (sleep, freeze, paralysis).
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
      return false;
    }
    attacker.status = null;
    events.push({
      kind: "status_cured",
      trainerId: actorTrainer.id,
      pokemonName: attacker.name,
      status: "sleep",
    });
  } else if (attacker.status === "freeze") {
    if (rng() >= engineHelpers.FREEZE_THAW_CHANCE) {
      attacker.protectStreak = 0;
      events.push({
        kind: "status_blocked",
        trainerId: actorTrainer.id,
        pokemonName: attacker.name,
        status: "freeze",
      });
      return false;
    }
    attacker.status = null;
    events.push({
      kind: "status_cured",
      trainerId: actorTrainer.id,
      pokemonName: attacker.name,
      status: "freeze",
    });
  } else if (attacker.status === "paralysis" && rng() < engineHelpers.PARALYSIS_IMMOBILIZE_CHANCE) {
    attacker.protectStreak = 0;
    events.push({
      kind: "status_blocked",
      trainerId: actorTrainer.id,
      pokemonName: attacker.name,
      status: "paralysis",
    });
    return false;
  }

  // Confusion check (1-4 active turns, 33% self-hit chance).
  if ((attacker.confusionTurns ?? 0) > 0) {
    attacker.confusionTurns = Math.max(0, (attacker.confusionTurns ?? 0) - 1);
    if (attacker.confusionTurns === 0) {
      events.push({
        kind: "confusion_cured",
        trainerId: actorTrainer.id,
        pokemonName: attacker.name,
      });
    } else if (rng() < engineHelpers.CONFUSION_SELF_HIT_CHANCE) {
      attacker.protectStreak = 0;
      const atk = engineHelpers.getEffectiveStat(attacker.attack, attacker.stages.attack);
      const def = engineHelpers.getEffectiveStat(attacker.defense, attacker.stages.defense);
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
      return false;
    }
  }

  return true;
}

/**
 * Stage 2 of `performMove`: handles field moves (weather, hazards), self-targeted
 * Protect, and self-only status moves. Returns `true` if the move is fully resolved.
 */
function resolveFieldOrSelfMove(
  actorTrainer: TrainerBattleProfile,
  defenderTrainer: TrainerBattleProfile,
  move: BattleMove,
  field: engineHelpers.MutableBattleField,
  rng: () => number,
  events: BattleEvent[],
): boolean {
  const attacker = getActivePokemon(actorTrainer);

  // Field moves: Weather & Entry Hazards.
  if (move.effect?.setWeather) {
    field.weather = {
      type: move.effect.setWeather,
      turnsLeft: engineHelpers.DEFAULT_WEATHER_TURNS,
    };
    events.push({
      kind: "weather_changed",
      weather: move.effect.setWeather,
      turns: engineHelpers.DEFAULT_WEATHER_TURNS,
      sourceName: attacker.name,
    });
    return true;
  }

  if (move.effect?.setHazard) {
    const oppHazards = engineHelpers.sideHazardsFor(field, defenderTrainer);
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
    } else if (oppHazards.spikes < engineHelpers.MAX_SPIKES_LAYERS) {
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
    return true;
  }

  // Self-targeted Protect.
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
    return true;
  }

  // Self-only status moves (heal or self stat boosts without hitting opponent).
  const targetsOpponent =
    move.category !== "status" ||
    Boolean(move.effect?.inflictStatus) ||
    Boolean(move.effect?.confuseChance) ||
    Boolean(move.effect?.statChanges?.some((c) => c.target === "opponent"));

  if (!targetsOpponent) {
    applyMoveEffects(actorTrainer, defenderTrainer, move, 0, field, rng, events);
    return true;
  }

  return false;
}

/**
 * Stage 3 of `performMove`: checks defensive abilities that negate or absorb
 * an incoming move (e.g., Levitate, Water Absorb, Flash Fire, Lightning Rod).
 * Returns `"blocked"` when the move is negated, or the non-immune modifier info.
 */
function resolveDefenseAbilityBlock(
  defenderTrainer: TrainerBattleProfile,
  defender: BattlePokemonStats,
  move: BattleMove,
  events: BattleEvent[],
): DefenseAbilityCheck | null | "blocked" {
  const defAbility = checkDefenseAbility(defender, move);
  if (!defAbility?.immune) {
    return defAbility;
  }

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
    const applied = engineHelpers.applyStageChange(defender, "attack", defAbility.selfAttackBoost);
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

  return "blocked";
}

/**
 * Stage 4 of `performMove`: resolves offensive damage (single-hit and multi-hit),
 * including type immunity, STAB, weather, crits, Sturdy/Focus Sash, and Fire thaw.
 * Returns `null` when the defender is type-immune.
 */
function executeOffensiveHits(
  actorTrainer: TrainerBattleProfile,
  defenderTrainer: TrainerBattleProfile,
  move: BattleMove,
  isStruggle: boolean,
  defAbility: DefenseAbilityCheck | null,
  field: engineHelpers.MutableBattleField,
  rng: () => number,
  events: BattleEvent[],
): { totalDamage: number; lifeOrbRecoil: boolean } | null {
  const attacker = getActivePokemon(actorTrainer);
  const defender = getActivePokemon(defenderTrainer);

  const typeMultiplier = isStruggle ? 1.0 : getTypeEffectiveness(move.type, defender.types);
  if (typeMultiplier === 0) {
    events.push({
      kind: "immune",
      trainerId: defenderTrainer.id,
      targetName: defender.name,
      moveType: move.type,
    });
    return null;
  }

  const attackAbility = getAttackAbilityMultiplier(attacker, move);
  const heldItemAttack = getHeldItemDamageMultiplier(attacker, move);
  const hasStab =
    !isStruggle && attacker.types.map((t) => t.toLowerCase()).includes(move.type.toLowerCase());
  const stabMultiplier = hasStab ? (attackAbility.stabOverride ?? 1.5) : 1.0;
  const weatherMult = isStruggle
    ? 1.0
    : engineHelpers.weatherDamageMultiplier(field.weather?.type ?? null, move.type);

  const burnMultiplier =
    move.category === "physical" && attacker.status === "burn" && !attackAbility.ignoresBurnPenalty
      ? 0.5
      : 1.0;

  const defenseAbilityMult = defAbility?.damageMultiplier ?? 1.0;
  const defTypes = defender.types.map((t) => t.toLowerCase());
  const weatherDefBoost =
    (field.weather?.type === "sand" && move.category === "special" && defTypes.includes("rock")) ||
    (field.weather?.type === "snow" && move.category === "physical" && defTypes.includes("ice"))
      ? 1.5
      : 1.0;

  const plannedHits = move.effect?.multiHit
    ? engineHelpers.rollMultiHitCount(move.effect.multiHit.min, move.effect.multiHit.max, rng)
    : 1;

  let totalDamage = 0;
  let hitsLanded = 0;
  let anyCritical = false;
  let sturdySaved = false;
  let focusSashSaved = false;

  for (let hit = 0; hit < plannedHits && defender.currentHp > 0; hit++) {
    const critChance = move.effect?.highCrit
      ? engineHelpers.HIGH_CRIT_CHANCE
      : engineHelpers.BASE_CRIT_CHANCE;
    const isCritical = rng() < critChance;
    const critMultiplier = isCritical ? 1.5 : 1.0;
    if (isCritical) anyCritical = true;

    const atkStage =
      move.category === "special" ? attacker.stages.specialAttack : attacker.stages.attack;
    const defStage =
      move.category === "special" ? defender.stages.specialDefense : defender.stages.defense;

    const effectiveAtkStage = isCritical && atkStage < 0 ? 0 : atkStage;
    const effectiveDefStage = isCritical && defStage > 0 ? 0 : defStage;

    const attackStat = engineHelpers.getEffectiveStat(
      move.category === "special" ? attacker.specialAttack : attacker.attack,
      effectiveAtkStage,
    );
    const defenseStat = Math.max(
      1,
      Math.floor(
        engineHelpers.getEffectiveStat(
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

  return { totalDamage, lifeOrbRecoil: heldItemAttack.lifeOrbRecoil };
}

/**
 * Stage 5 of `performMove`: applies post-attack item/contact chips (Life Orb,
 * Rocky Helmet), defensive contact abilities (Static, Flame Body, Poison Point),
 * and emits faint events for either battler.
 */
function applyPostAttackEffects(
  actorTrainer: TrainerBattleProfile,
  defenderTrainer: TrainerBattleProfile,
  move: BattleMove,
  totalDamage: number,
  lifeOrbRecoil: boolean,
  rng: () => number,
  events: BattleEvent[],
): void {
  const attacker = getActivePokemon(actorTrainer);
  const defender = getActivePokemon(defenderTrainer);

  // Life Orb recoil & Rocky Helmet contact chip.
  if (lifeOrbRecoil && totalDamage > 0 && attacker.currentHp > 0) {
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

  // Contact defensive abilities (Static, Flame Body, Poison Point).
  if (attacker.currentHp > 0) {
    const contact = checkContactAbility(defender, move);
    if (
      contact?.inflictStatus &&
      engineHelpers.canInflictStatus(attacker, contact.inflictStatus) &&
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

  // Faint checks.
  if (defender.currentHp <= 0) {
    events.push({ kind: "fainted", trainerId: defenderTrainer.id, pokemonName: defender.name });
  }
  if (attacker.currentHp <= 0) {
    events.push({ kind: "fainted", trainerId: actorTrainer.id, pokemonName: attacker.name });
  }
}

function performMove(
  actorTrainer: TrainerBattleProfile,
  defenderTrainer: TrainerBattleProfile,
  moveIndex: number,
  field: engineHelpers.MutableBattleField,
  rng: () => number,
  events: BattleEvent[],
): void {
  const attacker = getActivePokemon(actorTrainer);
  const defender = getActivePokemon(defenderTrainer);

  // Stage 1: Flinch, sleep/freeze/paralysis, and confusion checks.
  if (!canAttackerExecuteMove(actorTrainer, attacker, rng, events)) return;

  // Resolve move, apply Choice lock, & deduct PP.
  const { move, isStruggle } = engineHelpers.getSelectedMove(attacker, moveIndex);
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

  // Stage 2: Weather, hazards, self-Protect, and self-only status moves.
  if (resolveFieldOrSelfMove(actorTrainer, defenderTrainer, move, field, rng, events)) return;
  if (defender.currentHp <= 0) return;

  // Stage 3: Opponent Protect, accuracy, and defensive ability immunity/absorption.
  if (defender.isProtected) {
    events.push({
      kind: "protected",
      trainerId: defenderTrainer.id,
      pokemonName: defender.name,
    });
    return;
  }

  if (move.accuracy !== null && rng() * 100 >= move.accuracy) {
    events.push({
      kind: "missed",
      trainerId: actorTrainer.id,
      pokemonName: attacker.name,
      moveName: move.name,
    });
    return;
  }

  const defAbility = resolveDefenseAbilityBlock(defenderTrainer, defender, move, events);
  if (defAbility === "blocked") return;

  // Pure status move targeting opponent (Will-O-Wisp, Thunder Wave, Toxic, Hypnosis, Confuse Ray).
  if (move.category === "status") {
    if (move.type === "electric" && defender.types.map((t) => t.toLowerCase()).includes("ground")) {
      events.push({
        kind: "immune",
        trainerId: defenderTrainer.id,
        targetName: defender.name,
        moveType: move.type,
      });
      return;
    }
    applyMoveEffects(actorTrainer, defenderTrainer, move, 0, field, rng, events);
    return;
  }

  // Stage 4: Offensive hits (single-hit / multi-hit) and secondary move effects.
  const attackOutcome = executeOffensiveHits(
    actorTrainer,
    defenderTrainer,
    move,
    isStruggle,
    defAbility,
    field,
    rng,
    events,
  );
  if (!attackOutcome) return;

  applyMoveEffects(
    actorTrainer,
    defenderTrainer,
    move,
    attackOutcome.totalDamage,
    field,
    rng,
    events,
  );

  // Stage 5: Post-attack item recoil/chip, contact abilities, and faint checks.
  applyPostAttackEffects(
    actorTrainer,
    defenderTrainer,
    move,
    attackOutcome.totalDamage,
    attackOutcome.lifeOrbRecoil,
    rng,
    events,
  );
}

/**
 * Renders a 5-block graphical HP bar representation.
 * Example: 🟩🟩🟩🟨⬜
 */
export function renderHpBar(currentHp: number, maxHp: number, totalBlocks = 5): string {
  if (maxHp <= 0) return "⬜".repeat(totalBlocks);
  const ratio = Math.max(0, Math.min(1, currentHp / maxHp));
  const filledBlocks = Math.round(ratio * totalBlocks);
  const emptyBlocks = totalBlocks - filledBlocks;

  const blockEmoji = ratio > 0.5 ? "🟩" : ratio > 0.2 ? "🟨" : "🟥";
  return blockEmoji.repeat(filledBlocks) + "⬜".repeat(emptyBlocks);
}
