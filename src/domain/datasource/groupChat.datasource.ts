import type { GroupChatEntity } from "../entities/groupChat.entity.js";
import type { GroupSettingsPatch } from "../entities/groupSettings.js";

export interface UpsertGroupChatData {
  title?: string | null | undefined;
  touchMessage?: boolean | undefined;
  resetMissed?: boolean | undefined;
  now?: Date | undefined;
}

export interface GroupChatStats {
  total: number;
  enabled: number;
  paused: number;
}

export interface GroupChatDataSource {
  upsertGroup(chatId: bigint, data?: UpsertGroupChatData): Promise<GroupChatEntity>;
  findGroupByChatId(chatId: bigint): Promise<GroupChatEntity | null>;
  listEligibleForScheduledSpawn(
    cutoff: Date,
    maxConsecutiveMissed: number,
  ): Promise<GroupChatEntity[]>;
  recordSpawn(chatId: bigint, spawnedAt: Date): Promise<void>;
  incrementMissedSpawns(chatId: bigint): Promise<number>;
  resetMissedSpawns(chatId: bigint): Promise<void>;
  setScheduledSpawnsEnabled(chatId: bigint, enabled: boolean): Promise<GroupChatEntity>;
  updateGroupSettings(
    chatId: bigint,
    patch: GroupSettingsPatch,
    title?: string | null,
  ): Promise<GroupChatEntity>;
  resetGroupSettings(chatId: bigint, title?: string | null): Promise<GroupChatEntity>;
  migrateChatId(oldChatId: bigint, newChatId: bigint): Promise<void>;
  deleteGroup(chatId: bigint): Promise<void>;
  getGroupStats(maxConsecutiveMissed?: number): Promise<GroupChatStats>;
}
