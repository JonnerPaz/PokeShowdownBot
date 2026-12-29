import type { BattleFormat } from "../battle/types.js";

export type BattleMatchFinishReason = "knockout" | "forfeit" | "abandoned" | "turn_limit";
export type BattleMatchSide = "player1" | "player2";

export interface MatchTeamMemberSnapshot {
  name: string;
  nickname?: string | null | undefined;
  isShiny: boolean;
}

export interface BattleMatchEntity {
  id: number | null;
  roomCode: string;
  format: BattleFormat;
  isCpu: boolean;
  player1TelegramId: bigint;
  player1Username: string;
  player1Team: MatchTeamMemberSnapshot[];
  player2TelegramId: bigint | null;
  player2Username: string;
  player2Team: MatchTeamMemberSnapshot[];
  winnerTelegramId: bigint | null;
  winnerSide: BattleMatchSide | null;
  finishReason: BattleMatchFinishReason;
  turnsPlayed: number;
  finishedAt: Date;
}

export interface BattleMatchInput {
  id?: number | null | undefined;
  roomCode: string;
  format: string;
  isCpu: boolean;
  player1TelegramId: bigint | number;
  player1Username: string;
  player1Team: unknown;
  player2TelegramId?: bigint | number | null | undefined;
  player2Username: string;
  player2Team: unknown;
  winnerTelegramId?: bigint | number | null | undefined;
  winnerSide?: string | null | undefined;
  finishReason: string;
  turnsPlayed: number;
  finishedAt: Date;
}

function parseTeamSnapshot(raw: unknown): MatchTeamMemberSnapshot[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => typeof item === "object" && item !== null)
    .map((item) => ({
      name: typeof item.name === "string" ? item.name : "unknown",
      nickname: typeof item.nickname === "string" ? item.nickname : null,
      isShiny: Boolean(item.isShiny),
    }));
}

export function createBattleMatch(raw: BattleMatchInput): BattleMatchEntity {
  if (!raw.roomCode) {
    throw new Error("BattleMatchEntity requires a roomCode");
  }

  return {
    id: raw.id ?? null,
    roomCode: raw.roomCode,
    format: raw.format === "6v6" ? "6v6" : "3v3",
    isCpu: raw.isCpu,
    player1TelegramId: BigInt(raw.player1TelegramId),
    player1Username: raw.player1Username,
    player1Team: parseTeamSnapshot(raw.player1Team),
    player2TelegramId:
      raw.player2TelegramId !== undefined && raw.player2TelegramId !== null
        ? BigInt(raw.player2TelegramId)
        : null,
    player2Username: raw.player2Username,
    player2Team: parseTeamSnapshot(raw.player2Team),
    winnerTelegramId:
      raw.winnerTelegramId !== undefined && raw.winnerTelegramId !== null
        ? BigInt(raw.winnerTelegramId)
        : null,
    winnerSide:
      raw.winnerSide === "player1" || raw.winnerSide === "player2" ? raw.winnerSide : null,
    finishReason: raw.finishReason as BattleMatchFinishReason,
    turnsPlayed: raw.turnsPlayed,
    finishedAt: raw.finishedAt,
  };
}
