import type { BattleFormat } from "../battle/types.js";
import type { TeamPresetEntity } from "../entities/teamPreset.entity.js";

export interface SaveTeamPresetParams {
  userId: number;
  name: string;
  format: BattleFormat;
  pokemonIds: number[];
}

export interface TeamPresetDataSource {
  findByUserId(userId: number): Promise<TeamPresetEntity[]>;
  findById(id: number, userId: number): Promise<TeamPresetEntity | null>;
  savePreset(params: SaveTeamPresetParams): Promise<TeamPresetEntity>;
  renamePreset(id: number, userId: number, newName: string): Promise<TeamPresetEntity | null>;
  deletePreset(id: number, userId: number): Promise<boolean>;
}
