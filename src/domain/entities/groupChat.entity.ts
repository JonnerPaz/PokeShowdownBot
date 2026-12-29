import {
  DEFAULT_GROUP_SETTINGS,
  sanitizeGroupSettingsPatch,
  type GroupSettings,
} from "./groupSettings.js";

export interface GroupChatEntity extends GroupSettings {
  id: number | null;
  chatId: bigint;
  title: string | null;
  lastSpawnAt: Date | null;
  lastMessageAt: Date | null;
  consecutiveMissed: number;
  createdAt: Date;
  updatedAt: Date;
}

export type GroupChatInput = Partial<Record<keyof GroupSettings, unknown>> & {
  id?: number | null | undefined;
  chatId: bigint | number;
  title?: string | null | undefined;
  lastSpawnAt?: Date | null | undefined;
  lastMessageAt?: Date | null | undefined;
  consecutiveMissed?: number | undefined;
  createdAt?: Date | undefined;
  updatedAt?: Date | undefined;
};

export function createGroupChat(props: Partial<GroupChatInput>): GroupChatEntity {
  if (props.chatId === undefined || props.chatId === null) {
    throw new Error("GroupChat chatId is required");
  }

  return {
    ...DEFAULT_GROUP_SETTINGS,
    ...sanitizeGroupSettingsPatch(props),
    id: props.id ?? null,
    chatId: typeof props.chatId === "bigint" ? props.chatId : BigInt(props.chatId),
    title: props.title ?? null,
    lastSpawnAt: props.lastSpawnAt ?? null,
    lastMessageAt: props.lastMessageAt ?? null,
    consecutiveMissed: props.consecutiveMissed ?? 0,
    createdAt: props.createdAt ?? new Date(),
    updatedAt: props.updatedAt ?? new Date(),
  };
}
