import {
  calculateBattleReward,
  hasAnyBallReward,
  PVP_PAIR_COOLDOWN_MS,
  rewardBucketForMode,
} from "../../domain/battle/battleRewards.js";
import { CPU_TRAINER_TELEGRAM_ID } from "../../domain/battle/cpu.js";
import type { BattleMatchDataSource } from "../../domain/datasource/battleMatch.datasource.js";
import { BattleMatchEntity } from "../../domain/entities/battleMatch.entity.js";
import type { ArenaBattlePort } from "./arena.service.js";
import type {
  ArenaFinishReason,
  ArenaParticipant,
  ArenaRoom,
  ArenaRoomMode,
} from "./arena.types.js";

export interface ArenaSettlementOptions {
  battleService: ArenaBattlePort;
  battleMatchDataSource?: BattleMatchDataSource | undefined;
  now: () => number;
  logger: Pick<Console, "error">;
}

/**
 * Handles post-battle match history persistence and daily/pair-capped Pokéball
 * reward payouts for finished Arena rooms.
 */
export class ArenaSettlementService {
  private readonly battleService: ArenaBattlePort;
  private readonly battleMatchDataSource?: BattleMatchDataSource | undefined;
  private readonly now: () => number;
  private readonly logger: Pick<Console, "error">;
  private readonly dailyRewardCounts = new Map<string, number>();
  private readonly pairRewardCooldowns = new Map<string, number>();

  constructor(options: ArenaSettlementOptions) {
    this.battleService = options.battleService;
    this.battleMatchDataSource = options.battleMatchDataSource;
    this.now = options.now;
    this.logger = options.logger;
  }

  public extractOutcomeSummary(outcome: unknown): {
    winnerWins?: number | undefined;
    upgradedPokemonName?: string | undefined;
  } {
    if (typeof outcome !== "object" || outcome === null) return {};
    const record = outcome as {
      winner?: { wins?: unknown } | null;
      upgradedPokemon?: { name?: unknown; nickname?: unknown } | null;
    };
    const winnerWins = typeof record.winner?.wins === "number" ? record.winner.wins : undefined;
    const upgradedPokemonName =
      typeof record.upgradedPokemon?.nickname === "string" && record.upgradedPokemon.nickname
        ? record.upgradedPokemon.nickname
        : typeof record.upgradedPokemon?.name === "string"
          ? record.upgradedPokemon.name
          : undefined;
    return { winnerWins, upgradedPokemonName };
  }

  public async recordFinishedMatch(
    room: ArenaRoom,
    reason: ArenaFinishReason,
    winnerTelegramId: number | null,
  ): Promise<void> {
    if (!this.battleMatchDataSource) return;
    const p1 = room.participants[0];
    const p2 = room.participants[1];
    if (!p1 || !p2) return;

    const toSnapshot = (team: ArenaParticipant["team"]) =>
      (team ?? []).map((mon) => ({
        name: mon.name,
        nickname: mon.nickname ?? null,
        isShiny: Boolean(mon.isShiny),
      }));

    const winnerSide =
      winnerTelegramId === null
        ? null
        : winnerTelegramId === p1.telegramId
          ? "player1"
          : winnerTelegramId === p2.telegramId
            ? "player2"
            : null;

    try {
      await this.battleMatchDataSource.recordMatch(
        new BattleMatchEntity({
          roomCode: room.code,
          format: room.format,
          isCpu: room.mode === "cpu",
          player1TelegramId: BigInt(p1.telegramId),
          player1Username: p1.username,
          player1Team: toSnapshot(p1.team),
          player2TelegramId: room.mode === "cpu" ? null : BigInt(p2.telegramId),
          player2Username: p2.username,
          player2Team: toSnapshot(p2.team),
          winnerTelegramId:
            winnerTelegramId !== null && (room.mode !== "cpu" || winnerTelegramId === p1.telegramId)
              ? BigInt(winnerTelegramId)
              : null,
          winnerSide,
          finishReason: reason,
          turnsPlayed: room.state?.turnCount ?? 0,
          finishedAt: new Date(room.updatedAt || this.now()),
        }),
      );
    } catch (error) {
      this.logger.error("arena battle match history insert failed", { error, code: room.code });
    }
  }

  public async applyVictoryRewards(
    room: ArenaRoom,
    reason: ArenaFinishReason,
    winnerTelegramId: number | null,
    loserTelegramId: number | null,
    meta: {
      winnerNewTotalWins?: number | undefined;
      mvpPokemonName?: string | undefined;
      mvpCatchBoost: number;
    },
  ): Promise<void> {
    if (room.rewardsEnabled === false) {
      room.reward = null;
      return;
    }

    const now = this.now();
    const isDraw = winnerTelegramId === null;
    const isCpuWinner = winnerTelegramId === CPU_TRAINER_TELEGRAM_ID;
    const dailyKey =
      winnerTelegramId !== null && !isCpuWinner
        ? this.dailyRewardKey(winnerTelegramId, room.mode, now)
        : null;
    const dailyRewardsUsed = dailyKey ? (this.dailyRewardCounts.get(dailyKey) ?? 0) : 0;

    const pairKey =
      room.mode !== "cpu" && winnerTelegramId !== null && loserTelegramId !== null && !isCpuWinner
        ? `${winnerTelegramId}:${loserTelegramId}`
        : null;
    const lastPairRewardAt = pairKey ? this.pairRewardCooldowns.get(pairKey) : undefined;
    const pairOnCooldown =
      lastPairRewardAt !== undefined && now - lastPairRewardAt < PVP_PAIR_COOLDOWN_MS;

    const reward = calculateBattleReward({
      mode: room.mode,
      format: room.format,
      finishReason: reason,
      turnCount: room.state?.turnCount ?? 0,
      isDraw,
      isCpuWinner,
      winnerNewTotalWins: meta.winnerNewTotalWins,
      mvpPokemonName: meta.mvpPokemonName,
      mvpCatchBoost: meta.mvpCatchBoost,
      dailyRewardsUsed,
      pairOnCooldown,
    });

    if (reward.granted && winnerTelegramId !== null && hasAnyBallReward(reward.balls)) {
      try {
        if (this.battleService.awardBattleBalls) {
          await this.battleService.awardBattleBalls(winnerTelegramId, reward.balls);
        }
        if (dailyKey) {
          this.dailyRewardCounts.set(dailyKey, dailyRewardsUsed + 1);
        }
        if (pairKey) {
          this.pairRewardCooldowns.set(pairKey, now);
        }
      } catch (error) {
        this.logger.error("arena reward payout failed", { error, code: room.code });
        room.reward = null;
        return;
      }
    }

    room.reward = reward;
  }

  /** Prunes prior-day reward counters and expired PvP pair cooldowns. */
  public sweep(now: number = this.now()): void {
    const todayPrefix = `${this.utcDayKey(now)}:`;
    for (const key of this.dailyRewardCounts.keys()) {
      if (!key.startsWith(todayPrefix)) {
        this.dailyRewardCounts.delete(key);
      }
    }

    for (const [pairKey, rewardedAt] of this.pairRewardCooldowns) {
      if (now - rewardedAt >= PVP_PAIR_COOLDOWN_MS) {
        this.pairRewardCooldowns.delete(pairKey);
      }
    }
  }

  public clear(): void {
    this.dailyRewardCounts.clear();
    this.pairRewardCooldowns.clear();
  }

  private utcDayKey(timestampMs: number): string {
    return new Date(timestampMs).toISOString().slice(0, 10);
  }

  private dailyRewardKey(telegramId: number, mode: ArenaRoomMode, timestampMs: number): string {
    return `${this.utcDayKey(timestampMs)}:${telegramId}:${rewardBucketForMode(mode)}`;
  }
}
