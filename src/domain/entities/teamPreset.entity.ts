import type { BattleFormat } from "../battle/types.js";

export const MAX_TEAM_PRESETS = 3;
export const MAX_PRESET_NAME_LENGTH = 24;

export interface TeamPresetEntity {
  id: number | null;
  userId: number;
  name: string;
  format: BattleFormat;
  pokemonIds: number[];
  createdAt: Date;
  updatedAt: Date;
}

export interface TeamPresetInput {
  id: number | null;
  userId: number;
  name: string;
  format: string;
  pokemonIds: number[];
  createdAt?: Date | undefined;
  updatedAt?: Date | undefined;
}

export function createTeamPreset(input: TeamPresetInput): TeamPresetEntity {
  return {
    id: input.id,
    userId: input.userId,
    name: input.name.trim(),
    format: input.format === "6v6" ? "6v6" : "3v3",
    pokemonIds: [...input.pokemonIds],
    createdAt: input.createdAt ?? new Date(),
    updatedAt: input.updatedAt ?? new Date(),
  };
}
