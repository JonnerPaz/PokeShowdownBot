import type { BattleEvent, BattleMove, TrainerBattleProfile } from "../types.js";

import {
  applyStageChange,
  canInflictStatus,
  getActivePokemon,
  type MutableBattleField,
  sideHazardsFor,
} from "./helpers.js";

/**
 * Applies secondary/non-damage move effects after a move lands: hazard clears,
 * healing, drain, recoil, status infliction, confusion, flinch, and stat stages.
 */
export function applyMoveEffects(
  actorTrainer: TrainerBattleProfile,
  defenderTrainer: TrainerBattleProfile,
  move: BattleMove,
  damageDealt: number,
  field: MutableBattleField,
  rng: () => number,
  events: BattleEvent[],
): void {
  const effect = move.effect;
  if (!effect) return;

  const attacker = getActivePokemon(actorTrainer);
  const defender = getActivePokemon(defenderTrainer);

  if (effect.clearOwnHazards && attacker.currentHp > 0) {
    const ownHazards = sideHazardsFor(field, actorTrainer);
    if (ownHazards.stealthRock || ownHazards.spikes > 0) {
      ownHazards.stealthRock = false;
      ownHazards.spikes = 0;
      events.push({
        kind: "hazard_cleared",
        trainerId: actorTrainer.id,
        pokemonName: attacker.name,
      });
    }
  }

  if (effect.healRatio && attacker.currentHp > 0) {
    const heal = Math.max(1, Math.floor(attacker.maxHp * effect.healRatio));
    const before = attacker.currentHp;
    attacker.currentHp = Math.min(attacker.maxHp, attacker.currentHp + heal);
    const actual = attacker.currentHp - before;
    if (actual > 0) {
      events.push({
        kind: "heal",
        trainerId: actorTrainer.id,
        pokemonName: attacker.name,
        amount: actual,
        remainingHp: attacker.currentHp,
        maxHp: attacker.maxHp,
      });
    }
  }

  if (effect.drainRatio && damageDealt > 0 && attacker.currentHp > 0) {
    const drain = Math.max(1, Math.floor(damageDealt * effect.drainRatio));
    const before = attacker.currentHp;
    attacker.currentHp = Math.min(attacker.maxHp, attacker.currentHp + drain);
    const actual = attacker.currentHp - before;
    if (actual > 0) {
      events.push({
        kind: "heal",
        trainerId: actorTrainer.id,
        pokemonName: attacker.name,
        amount: actual,
        remainingHp: attacker.currentHp,
        maxHp: attacker.maxHp,
      });
    }
  }

  if (effect.recoilRatio && damageDealt > 0 && attacker.currentHp > 0) {
    const recoil = Math.max(1, Math.floor(damageDealt * effect.recoilRatio));
    attacker.currentHp = Math.max(0, attacker.currentHp - recoil);
    events.push({
      kind: "recoil",
      trainerId: actorTrainer.id,
      pokemonName: attacker.name,
      damage: recoil,
      remainingHp: attacker.currentHp,
      maxHp: attacker.maxHp,
    });
  }

  if (effect.inflictStatus && defender.currentHp > 0) {
    const { status, chance } = effect.inflictStatus;
    const sunBlocksFreeze = status === "freeze" && field.weather?.type === "sun";
    if (!sunBlocksFreeze && canInflictStatus(defender, status) && (chance >= 1 || rng() < chance)) {
      defender.status = status;
      if (status === "sleep") {
        defender.sleepTurns = 1 + Math.floor(rng() * 3); // 1-3 turns
      }
      events.push({
        kind: "status_inflicted",
        targetTrainerId: defenderTrainer.id,
        targetName: defender.name,
        status,
      });
    }
  }

  if (
    effect.confuseChance &&
    defender.currentHp > 0 &&
    !(defender.confusionTurns && defender.confusionTurns > 0) &&
    (effect.confuseChance >= 1 || rng() < effect.confuseChance)
  ) {
    defender.confusionTurns = 2 + Math.floor(rng() * 3); // 2-4 turns
    events.push({
      kind: "confusion_inflicted",
      targetTrainerId: defenderTrainer.id,
      targetName: defender.name,
    });
  }

  if (effect.flinchChance && damageDealt > 0 && defender.currentHp > 0) {
    if (effect.flinchChance >= 1 || rng() < effect.flinchChance) {
      defender.flinched = true;
    }
  }

  if (effect.statChanges) {
    for (const change of effect.statChanges) {
      if (change.chance !== undefined && change.chance < 1 && rng() >= change.chance) {
        continue;
      }
      const targetTrainer = change.target === "self" ? actorTrainer : defenderTrainer;
      const targetMon = getActivePokemon(targetTrainer);
      if (targetMon.currentHp <= 0) continue;

      const applied = applyStageChange(targetMon, change.stat, change.stages);
      if (applied !== 0) {
        events.push({
          kind: "stat_change",
          targetTrainerId: targetTrainer.id,
          targetName: targetMon.name,
          stat: change.stat,
          stages: applied,
        });
      }
    }
  }
}
