import { normalizeAbility } from "../abilities.js";
import { getHeldItemName, getHeldItemSpeedMultiplier, isChoiceItem } from "../heldItems.js";
import { createStruggleMove } from "../moveCatalog.js";
import type {
  BattleAction,
  BattleEvent,
  BattleMove,
  BattlePokemonStats,
  BattleState,
  BattleWeather,
  SideHazards,
  StatStageKey,
  StatStages,
  StatusCondition,
  TrainerBattleProfile,
  WeatherType,
} from "../types.js";

export const MIN_STAGE = -6;
export const MAX_STAGE = 6;
export const BASE_CRIT_CHANCE = 0.0625;
export const HIGH_CRIT_CHANCE = 0.125;
export const PARALYSIS_IMMOBILIZE_CHANCE = 0.25;
export const FREEZE_THAW_CHANCE = 0.2;
export const CONFUSION_SELF_HIT_CHANCE = 1 / 3;
export const DEFAULT_WEATHER_TURNS = 5;
export const MAX_SPIKES_LAYERS = 3;

export interface MutableBattleField {
  weather: BattleWeather | null;
  hazards: {
    trainerA: SideHazards;
    trainerB: SideHazards;
  };
  trainerAId: string | number;
}

export function getActivePokemon(trainer: TrainerBattleProfile): BattlePokemonStats {
  const active = trainer.team[trainer.activeIndex];
  if (!active) {
    throw new Error(`Invalid activeIndex ${trainer.activeIndex} for trainer ${trainer.name}`);
  }
  return active;
}

export function createEmptyHazards(): SideHazards {
  return { stealthRock: false, spikes: 0 };
}

export function cloneHazards(hazards: BattleState["hazards"]): {
  trainerA: SideHazards;
  trainerB: SideHazards;
} {
  return {
    trainerA: hazards?.trainerA ? { ...hazards.trainerA } : createEmptyHazards(),
    trainerB: hazards?.trainerB ? { ...hazards.trainerB } : createEmptyHazards(),
  };
}

export function sideHazardsFor(
  field: MutableBattleField,
  trainer: TrainerBattleProfile,
): SideHazards {
  return String(trainer.id) === String(field.trainerAId)
    ? field.hazards.trainerA
    : field.hazards.trainerB;
}

/**
 * Rolls multi-hit move count. Standard 2–5 hit moves use main-series weighted
 * probabilities (35% for 2, 35% for 3, 15% for 4, 15% for 5) rather than uniform.
 */
export function rollMultiHitCount(min: number, max: number, rng: () => number): number {
  if (min >= max) return min;
  if (min === 2 && max === 5) {
    const r = rng();
    if (r < 0.35) return 2;
    if (r < 0.7) return 3;
    if (r < 0.85) return 4;
    return 5;
  }
  return min + Math.floor(rng() * (max - min + 1));
}

export function isGrounded(pokemon: BattlePokemonStats): boolean {
  const types = pokemon.types.map((t) => t.toLowerCase());
  if (types.includes("flying")) return false;
  if (normalizeAbility(pokemon.ability) === "levitate") return false;
  return true;
}

export function weatherDamageMultiplier(weather: WeatherType | null, moveType: string): number {
  const lowered = moveType.toLowerCase();
  if (weather === "sun") {
    if (lowered === "fire") return 1.5;
    if (lowered === "water") return 0.5;
  }
  if (weather === "rain") {
    if (lowered === "water") return 1.5;
    if (lowered === "fire") return 0.5;
  }
  return 1.0;
}

export function createEmptyStages(): StatStages {
  return {
    attack: 0,
    defense: 0,
    specialAttack: 0,
    specialDefense: 0,
    speed: 0,
  };
}

/**
 * Standard Pokémon stat-stage multiplier clamped to [-6, +6]:
 * positive stages scale linearly by (2 + s)/2 (up to 4x), negative by 2/(2 - s) (down to 0.25x).
 */
export function getStatStageMultiplier(stage: number): number {
  const clamped = Math.max(MIN_STAGE, Math.min(MAX_STAGE, Math.trunc(stage)));
  return clamped >= 0 ? (2 + clamped) / 2 : 2 / (2 - clamped);
}

export function getEffectiveStat(base: number, stage: number): number {
  return Math.max(1, Math.floor(base * getStatStageMultiplier(stage)));
}

/**
 * Computes effective combat speed including stat stages, paralysis halving (0.5x),
 * and Choice Scarf (1.5x). Used for turn order, end-of-turn chip order, and CPU heuristics.
 */
export function getEffectiveSpeed(pokemon: BattlePokemonStats): number {
  const staged = getEffectiveStat(pokemon.speed, pokemon.stages.speed);
  const itemBoosted = Math.max(1, Math.floor(staged * getHeldItemSpeedMultiplier(pokemon)));
  return pokemon.status === "paralysis" ? Math.max(1, Math.floor(itemBoosted * 0.5)) : itemBoosted;
}

export function canInflictStatus(target: BattlePokemonStats, status: StatusCondition): boolean {
  if (target.currentHp <= 0 || target.status !== null) return false;
  const types = target.types.map((t) => t.toLowerCase());
  if (status === "burn" && types.includes("fire")) return false;
  if (status === "paralysis" && types.includes("electric")) return false;
  if (status === "poison" && (types.includes("poison") || types.includes("steel"))) return false;
  if (status === "freeze" && types.includes("ice")) return false;
  return true;
}

export function cloneMove(move: BattleMove): BattleMove {
  return {
    ...move,
    ...(move.effect
      ? {
          effect: {
            ...move.effect,
            ...(move.effect.inflictStatus
              ? { inflictStatus: { ...move.effect.inflictStatus } }
              : {}),
            ...(move.effect.statChanges
              ? { statChanges: move.effect.statChanges.map((c) => ({ ...c })) }
              : {}),
          },
        }
      : {}),
  };
}

export function clonePokemon(pokemon: BattlePokemonStats): BattlePokemonStats {
  return {
    ...pokemon,
    types: [...pokemon.types],
    moves: pokemon.moves.map(cloneMove),
    stages: { ...pokemon.stages },
  };
}

export function cloneTrainer(trainer: TrainerBattleProfile): TrainerBattleProfile {
  return {
    ...trainer,
    team: trainer.team.map(clonePokemon),
  };
}

export function applyStageChange(
  target: BattlePokemonStats,
  stat: StatStageKey,
  delta: number,
): number {
  const before = target.stages[stat];
  const after = Math.max(MIN_STAGE, Math.min(MAX_STAGE, before + delta));
  target.stages[stat] = after;
  return after - before;
}

export function hasAlivePokemon(trainer: TrainerBattleProfile): boolean {
  return trainer.team.some((mon) => mon.currentHp > 0);
}

export function getSelectedMove(
  pokemon: BattlePokemonStats,
  moveIndex: number,
): {
  move: BattleMove;
  isStruggle: boolean;
} {
  if (isChoiceItem(pokemon.heldItem) && !pokemon.heldItemConsumed && pokemon.lockedMoveId) {
    const locked = pokemon.moves.find((m) => m.id === pokemon.lockedMoveId && m.pp > 0);
    if (locked) {
      return { move: locked, isStruggle: false };
    }
    return { move: createStruggleMove(), isStruggle: true };
  }

  const hasAnyPp = pokemon.moves.some((m) => m.pp > 0);
  if (!hasAnyPp) {
    return { move: createStruggleMove(), isStruggle: true };
  }
  const chosen = pokemon.moves[moveIndex];
  if (!chosen || chosen.pp <= 0) {
    const fallback = pokemon.moves.find((m) => m.pp > 0);
    return fallback
      ? { move: fallback, isStruggle: false }
      : { move: createStruggleMove(), isStruggle: true };
  }
  return { move: chosen, isStruggle: false };
}

export function actionPriority(trainer: TrainerBattleProfile, action: BattleAction): number {
  if (action.type === "switch") return 6;
  const active = getActivePokemon(trainer);
  const { move } = getSelectedMove(active, action.moveIndex);
  return move.priority;
}

export function formatEventMessage(event: BattleEvent): string {
  switch (event.kind) {
    case "switched":
      return `${event.trainerName} sent out ${event.pokemonName}!`;
    case "ability_triggered":
      return `${event.pokemonName}'s ${event.ability} ${event.detail}!`;
    case "status_blocked":
      if (event.status === "sleep") return `${event.pokemonName} is fast asleep!`;
      if (event.status === "freeze") return `${event.pokemonName} is frozen solid!`;
      return `${event.pokemonName} is paralyzed and can't move!`;
    case "status_cured":
      if (event.status === "sleep") return `${event.pokemonName} woke up!`;
      return `${event.pokemonName} thawed out!`;
    case "move_used":
      return `${event.pokemonName} used ${event.moveName}!`;
    case "missed":
      return `${event.pokemonName}'s ${event.moveName} missed!`;
    case "protected":
      return `${event.pokemonName} protected itself!`;
    case "immune":
      return `It doesn't affect ${event.targetName}...`;
    case "damage": {
      const notes: string[] = [];
      if (event.hitCount && event.hitCount > 1) notes.push(`${event.hitCount} hits`);
      if (event.isCritical) notes.push("critical hit");
      if (event.typeMultiplier >= 2) notes.push("super effective");
      else if (event.typeMultiplier > 0 && event.typeMultiplier < 1) {
        notes.push("not very effective");
      }
      if (event.sturdySaved) notes.push("endured with Sturdy");
      if (event.focusSashSaved) notes.push("hung on with Focus Sash");
      const suffix = notes.length > 0 ? ` (${notes.join(", ")})` : "";
      return `${event.targetName} took ${event.damage} damage${suffix}.`;
    }
    case "status_inflicted":
      return `${event.targetName} was afflicted with ${event.status}!`;
    case "stat_change": {
      const dir = event.stages > 0 ? "rose" : "fell";
      const amount = Math.abs(event.stages) >= 2 ? " sharply" : "";
      return `${event.targetName}'s ${event.stat}${amount} ${dir}!`;
    }
    case "heal":
      return `${event.pokemonName} restored ${event.amount} HP!`;
    case "recoil":
      return `${event.pokemonName} took ${event.damage} recoil damage!`;
    case "status_damage":
      return `${event.pokemonName} took ${event.damage} damage from ${event.status}!`;
    case "fainted":
      return `${event.pokemonName} fainted!`;
    case "weather_changed":
      return `The weather changed to ${event.weather}!`;
    case "weather_ended":
      return `The ${event.weather} subsided.`;
    case "weather_damage":
      return `${event.pokemonName} is buffeted by the ${event.weather} (${event.damage} damage)!`;
    case "hazard_set":
      return event.hazard === "stealth-rock"
        ? "Pointed stones float around the opposing team!"
        : `Spikes were scattered around the opposing team (layer ${event.layers ?? 1})!`;
    case "hazard_damage":
      return `${event.pokemonName} took ${event.damage} damage from ${event.hazard === "stealth-rock" ? "Stealth Rock" : "Spikes"}!`;
    case "hazard_cleared":
      return `${event.pokemonName} blew away the entry hazards!`;
    case "item_triggered":
      return `${event.pokemonName}'s ${getHeldItemName(event.item)} ${event.detail}!`;
    case "flinched":
      return `${event.pokemonName} flinched and couldn't move!`;
    case "confusion_inflicted":
      return `${event.targetName} became confused!`;
    case "confusion_hit":
      return `${event.pokemonName} hurt itself in its confusion (${event.damage} damage)!`;
    case "confusion_cured":
      return `${event.pokemonName} snapped out of confusion!`;
  }
}
