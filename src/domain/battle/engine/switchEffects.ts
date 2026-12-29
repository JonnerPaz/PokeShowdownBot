import { checkSwitchInAbility } from "../abilities.js";
import { getTypeEffectiveness } from "../typeEffectiveness.js";
import type { BattleEvent, TrainerBattleProfile } from "../types.js";

import {
  applyStageChange,
  DEFAULT_WEATHER_TURNS,
  getActivePokemon,
  isGrounded,
  type MutableBattleField,
  sideHazardsFor,
} from "./helpers.js";

/**
 * Applies Stealth Rock and Spikes damage to an incoming Pokémon on switch-in.
 */
export function applyEntryHazards(
  incomingTrainer: TrainerBattleProfile,
  field: MutableBattleField,
  events: BattleEvent[],
): void {
  const incoming = getActivePokemon(incomingTrainer);
  if (incoming.currentHp <= 0) return;

  const sideHazards = sideHazardsFor(field, incomingTrainer);
  if (sideHazards.stealthRock) {
    const mult = getTypeEffectiveness("rock", incoming.types);
    const damage = Math.max(1, Math.floor((incoming.maxHp / 8) * mult));
    incoming.currentHp = Math.max(0, incoming.currentHp - damage);
    events.push({
      kind: "hazard_damage",
      trainerId: incomingTrainer.id,
      pokemonName: incoming.name,
      hazard: "stealth-rock",
      damage,
      remainingHp: incoming.currentHp,
      maxHp: incoming.maxHp,
    });
    if (incoming.currentHp <= 0) {
      events.push({ kind: "fainted", trainerId: incomingTrainer.id, pokemonName: incoming.name });
      return;
    }
  }

  if (sideHazards.spikes > 0 && isGrounded(incoming)) {
    const divisor = sideHazards.spikes === 1 ? 8 : sideHazards.spikes === 2 ? 6 : 4;
    const damage = Math.max(1, Math.floor(incoming.maxHp / divisor));
    incoming.currentHp = Math.max(0, incoming.currentHp - damage);
    events.push({
      kind: "hazard_damage",
      trainerId: incomingTrainer.id,
      pokemonName: incoming.name,
      hazard: "spikes",
      damage,
      remainingHp: incoming.currentHp,
      maxHp: incoming.maxHp,
    });
    if (incoming.currentHp <= 0) {
      events.push({ kind: "fainted", trainerId: incomingTrainer.id, pokemonName: incoming.name });
    }
  }
}

/**
 * Triggers switch-in abilities (e.g. Intimidate, Drought, Drizzle, Sand Stream,
 * Snow Warning) when a Pokémon enters the field.
 */
export function triggerSwitchInAbility(
  incomingTrainer: TrainerBattleProfile,
  opponentTrainer: TrainerBattleProfile,
  field: MutableBattleField,
  events: BattleEvent[],
): void {
  const incoming = getActivePokemon(incomingTrainer);
  const opponent = getActivePokemon(opponentTrainer);
  if (incoming.currentHp <= 0) return;

  const abilityRes = checkSwitchInAbility(incoming);
  if (!abilityRes) return;

  if (abilityRes.opponentStatChange && opponent.currentHp > 0) {
    const applied = applyStageChange(
      opponent,
      abilityRes.opponentStatChange.stat,
      abilityRes.opponentStatChange.stages,
    );
    if (applied !== 0) {
      events.push({
        kind: "ability_triggered",
        trainerId: incomingTrainer.id,
        pokemonName: incoming.name,
        ability: abilityRes.ability,
        detail: abilityRes.detail ?? "",
      });
      events.push({
        kind: "stat_change",
        targetTrainerId: opponentTrainer.id,
        targetName: opponent.name,
        stat: abilityRes.opponentStatChange.stat,
        stages: applied,
      });
    }
  }

  if (abilityRes.setWeather && field.weather?.type !== abilityRes.setWeather) {
    field.weather = { type: abilityRes.setWeather, turnsLeft: DEFAULT_WEATHER_TURNS };
    events.push({
      kind: "ability_triggered",
      trainerId: incomingTrainer.id,
      pokemonName: incoming.name,
      ability: abilityRes.ability,
      detail: abilityRes.detail ?? "",
    });
    events.push({
      kind: "weather_changed",
      weather: abilityRes.setWeather,
      turns: DEFAULT_WEATHER_TURNS,
      sourceName: incoming.name,
    });
  }
}
