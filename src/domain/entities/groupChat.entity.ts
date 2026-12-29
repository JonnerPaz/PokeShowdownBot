import type { BattleFormat } from "../battle/types.js";
import {
  clampEvolveCap,
  clampShinyCap,
  clampSpawnIntervalHours,
  DEFAULT_GROUP_SETTINGS,
  normalizeDefaultTournamentFormat,
  normalizeEncounterTimeoutMinutes,
  normalizeGroupLanguage,
  normalizeMessageSpawnRate,
  normalizeTournamentRewardTier,
  type GroupLanguageSetting,
  type GroupMessageSpawnRate,
  type GroupTournamentRewardTier,
} from "./groupSettings.js";

export interface GroupChatEntity {
  id: number | null;
  chatId: bigint;
  title: string | null;
  scheduledSpawnsEnabled: boolean;
  lastSpawnAt: Date | null;
  lastMessageAt: Date | null;
  consecutiveMissed: number;
  language: GroupLanguageSetting;
  scheduledSpawnIntervalHours: number;
  messageSpawnsEnabled: boolean;
  messageSpawnRate: GroupMessageSpawnRate;
  encounterTimeoutMinutes: number;
  tournamentRewardTier: GroupTournamentRewardTier;
  battleRewardsEnabled: boolean;
  tournamentsEnabled: boolean;
  defaultTournamentFormat: BattleFormat;
  battlesEnabled: boolean;
  tradesEnabled: boolean;
  announceBattleResults: boolean;
  shinyCap: number;
  evolveCap: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface GroupChatInput {
  id?: number | null | undefined;
  chatId: bigint | number;
  title?: string | null | undefined;
  scheduledSpawnsEnabled?: boolean | undefined;
  lastSpawnAt?: Date | null | undefined;
  lastMessageAt?: Date | null | undefined;
  consecutiveMissed?: number | undefined;
  language?: GroupLanguageSetting | string | undefined;
  scheduledSpawnIntervalHours?: number | undefined;
  messageSpawnsEnabled?: boolean | undefined;
  messageSpawnRate?: GroupMessageSpawnRate | string | undefined;
  encounterTimeoutMinutes?: number | undefined;
  tournamentRewardTier?: GroupTournamentRewardTier | string | undefined;
  battleRewardsEnabled?: boolean | undefined;
  tournamentsEnabled?: boolean | undefined;
  defaultTournamentFormat?: BattleFormat | string | undefined;
  battlesEnabled?: boolean | undefined;
  tradesEnabled?: boolean | undefined;
  announceBattleResults?: boolean | undefined;
  shinyCap?: number | undefined;
  evolveCap?: number | undefined;
  createdAt?: Date | undefined;
  updatedAt?: Date | undefined;
}

export function createGroupChat(props: Partial<GroupChatInput>): GroupChatEntity {
  if (props.chatId === undefined || props.chatId === null) {
    throw new Error("GroupChat chatId is required");
  }

  return {
    id: props.id ?? null,
    chatId: typeof props.chatId === "bigint" ? props.chatId : BigInt(props.chatId),
    title: props.title ?? null,
    scheduledSpawnsEnabled:
      props.scheduledSpawnsEnabled ?? DEFAULT_GROUP_SETTINGS.scheduledSpawnsEnabled,
    lastSpawnAt: props.lastSpawnAt ?? null,
    lastMessageAt: props.lastMessageAt ?? null,
    consecutiveMissed: props.consecutiveMissed ?? 0,
    language: normalizeGroupLanguage(props.language),
    scheduledSpawnIntervalHours:
      props.scheduledSpawnIntervalHours !== undefined
        ? clampSpawnIntervalHours(props.scheduledSpawnIntervalHours)
        : DEFAULT_GROUP_SETTINGS.scheduledSpawnIntervalHours,
    messageSpawnsEnabled: props.messageSpawnsEnabled ?? DEFAULT_GROUP_SETTINGS.messageSpawnsEnabled,
    messageSpawnRate: normalizeMessageSpawnRate(props.messageSpawnRate),
    encounterTimeoutMinutes:
      props.encounterTimeoutMinutes !== undefined
        ? normalizeEncounterTimeoutMinutes(props.encounterTimeoutMinutes)
        : DEFAULT_GROUP_SETTINGS.encounterTimeoutMinutes,
    tournamentRewardTier: normalizeTournamentRewardTier(props.tournamentRewardTier),
    battleRewardsEnabled: props.battleRewardsEnabled ?? DEFAULT_GROUP_SETTINGS.battleRewardsEnabled,
    tournamentsEnabled: props.tournamentsEnabled ?? DEFAULT_GROUP_SETTINGS.tournamentsEnabled,
    defaultTournamentFormat: normalizeDefaultTournamentFormat(props.defaultTournamentFormat),
    battlesEnabled: props.battlesEnabled ?? DEFAULT_GROUP_SETTINGS.battlesEnabled,
    tradesEnabled: props.tradesEnabled ?? DEFAULT_GROUP_SETTINGS.tradesEnabled,
    announceBattleResults:
      props.announceBattleResults ?? DEFAULT_GROUP_SETTINGS.announceBattleResults,
    shinyCap:
      props.shinyCap !== undefined
        ? clampShinyCap(props.shinyCap)
        : DEFAULT_GROUP_SETTINGS.shinyCap,
    evolveCap:
      props.evolveCap !== undefined
        ? clampEvolveCap(props.evolveCap)
        : DEFAULT_GROUP_SETTINGS.evolveCap,
    createdAt: props.createdAt ?? new Date(),
    updatedAt: props.updatedAt ?? new Date(),
  };
}
