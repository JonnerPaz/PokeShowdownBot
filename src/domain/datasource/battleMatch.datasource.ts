import type { BattleMatchEntity } from "../entities/battleMatch.entity.js";

export interface BattleMatchDataSource {
  recordMatch(match: BattleMatchEntity): Promise<BattleMatchEntity>;
  findRecentByTelegramId(telegramId: number | bigint, limit?: number): Promise<BattleMatchEntity[]>;
}
