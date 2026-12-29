import type { BattleFormat } from "../battle/types.js";
import { EVOLVE_CAP, SHINY_CAP } from "../data/constants.js";

/** Selectable preset values for per-group shiny conversion cost in `/settings`. */
export const SHINY_CAP_PRESETS = [5, 10, 15, 20, 30] as const;
/** Selectable preset values for per-group evolution cost in `/settings`. */
export const EVOLVE_CAP_PRESETS = [3, 5, 8, 10] as const;

/** Consecutive unattended scheduled spawns before auto-pausing a quiet group. */
export const GROUP_SCHEDULED_MAX_MISSED = 3;

export type GroupLanguageSetting = "auto" | "en" | "es";
export type GroupMessageSpawnRate = "normal" | "relaxed" | "quiet";
export type GroupTournamentRewardTier = "off" | "standard" | "generous";

const ALLOWED_LANGUAGES: readonly GroupLanguageSetting[] = ["auto", "en", "es"];
const ALLOWED_MESSAGE_SPAWN_RATES: readonly GroupMessageSpawnRate[] = [
  "normal",
  "relaxed",
  "quiet",
];
const ALLOWED_TOURNAMENT_REWARD_TIERS: readonly GroupTournamentRewardTier[] = [
  "off",
  "standard",
  "generous",
];
const ALLOWED_TOURNAMENT_FORMATS: readonly BattleFormat[] = ["3v3", "6v6"];

export const MIN_GROUP_SPAWN_INTERVAL_HOURS = 3;
export const DEFAULT_GROUP_SPAWN_INTERVAL_HOURS = 6;
export const MAX_GROUP_SPAWN_INTERVAL_HOURS = 48;

export const ALLOWED_SPAWN_INTERVAL_HOURS = [3, 4, 6, 8, 12, 24] as const;
export const ALLOWED_ENCOUNTER_TIMEOUT_MINUTES = [2, 5, 10, 20] as const;

export const DEFAULT_ENCOUNTER_TIMEOUT_MINUTES = 2;

export const GROUP_MESSAGE_SPAWN_RANGES: Record<
  GroupMessageSpawnRate,
  { min: number; max: number }
> = {
  normal: { min: 20, max: 40 },
  relaxed: { min: 40, max: 70 },
  quiet: { min: 70, max: 120 },
};

export interface GroupSettings {
  scheduledSpawnsEnabled: boolean;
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
}

export type GroupSettingsPatch = Partial<GroupSettings>;

export const DEFAULT_GROUP_SETTINGS: Readonly<GroupSettings> = Object.freeze({
  scheduledSpawnsEnabled: true,
  language: "auto",
  scheduledSpawnIntervalHours: DEFAULT_GROUP_SPAWN_INTERVAL_HOURS,
  messageSpawnsEnabled: true,
  messageSpawnRate: "normal",
  encounterTimeoutMinutes: DEFAULT_ENCOUNTER_TIMEOUT_MINUTES,
  tournamentRewardTier: "standard",
  battleRewardsEnabled: true,
  tournamentsEnabled: true,
  defaultTournamentFormat: "3v3",
  battlesEnabled: true,
  tradesEnabled: true,
  announceBattleResults: true,
  shinyCap: SHINY_CAP,
  evolveCap: EVOLVE_CAP,
});

function oneOf<T>(value: unknown, allowed: readonly T[], fallback: T): T {
  return (allowed as readonly unknown[]).includes(value) ? (value as T) : fallback;
}

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  const num = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, Math.round(num)));
}

export function normalizeGroupLanguage(value: unknown): GroupLanguageSetting {
  return oneOf(value, ALLOWED_LANGUAGES, DEFAULT_GROUP_SETTINGS.language);
}

export function clampSpawnIntervalHours(value: unknown): number {
  return clampInt(
    value,
    MIN_GROUP_SPAWN_INTERVAL_HOURS,
    MAX_GROUP_SPAWN_INTERVAL_HOURS,
    DEFAULT_GROUP_SPAWN_INTERVAL_HOURS,
  );
}

export function normalizeMessageSpawnRate(value: unknown): GroupMessageSpawnRate {
  return oneOf(value, ALLOWED_MESSAGE_SPAWN_RATES, DEFAULT_GROUP_SETTINGS.messageSpawnRate);
}

export function normalizeEncounterTimeoutMinutes(value: unknown): number {
  const num = typeof value === "number" ? value : Number(value);
  return Number.isInteger(num)
    ? oneOf(num, ALLOWED_ENCOUNTER_TIMEOUT_MINUTES, DEFAULT_ENCOUNTER_TIMEOUT_MINUTES)
    : DEFAULT_ENCOUNTER_TIMEOUT_MINUTES;
}

export function normalizeTournamentRewardTier(value: unknown): GroupTournamentRewardTier {
  return oneOf(value, ALLOWED_TOURNAMENT_REWARD_TIERS, DEFAULT_GROUP_SETTINGS.tournamentRewardTier);
}

export function normalizeDefaultTournamentFormat(value: unknown): BattleFormat {
  return oneOf(value, ALLOWED_TOURNAMENT_FORMATS, DEFAULT_GROUP_SETTINGS.defaultTournamentFormat);
}

export function clampShinyCap(value: unknown): number {
  return clampInt(
    value,
    SHINY_CAP_PRESETS[0],
    SHINY_CAP_PRESETS[SHINY_CAP_PRESETS.length - 1]!,
    SHINY_CAP,
  );
}

export function clampEvolveCap(value: unknown): number {
  return clampInt(
    value,
    EVOLVE_CAP_PRESETS[0],
    EVOLVE_CAP_PRESETS[EVOLVE_CAP_PRESETS.length - 1]!,
    EVOLVE_CAP,
  );
}

type GroupSettingSanitizers = {
  [K in keyof GroupSettings]: (value: unknown) => GroupSettings[K];
};

const GROUP_SETTING_SANITIZERS: GroupSettingSanitizers = {
  scheduledSpawnsEnabled: Boolean,
  language: normalizeGroupLanguage,
  scheduledSpawnIntervalHours: clampSpawnIntervalHours,
  messageSpawnsEnabled: Boolean,
  messageSpawnRate: normalizeMessageSpawnRate,
  encounterTimeoutMinutes: normalizeEncounterTimeoutMinutes,
  tournamentRewardTier: normalizeTournamentRewardTier,
  battleRewardsEnabled: Boolean,
  tournamentsEnabled: Boolean,
  defaultTournamentFormat: normalizeDefaultTournamentFormat,
  battlesEnabled: Boolean,
  tradesEnabled: Boolean,
  announceBattleResults: Boolean,
  shinyCap: clampShinyCap,
  evolveCap: clampEvolveCap,
};

const GROUP_SETTING_KEYS = Object.keys(GROUP_SETTING_SANITIZERS) as Array<keyof GroupSettings>;

function assignSanitized<K extends keyof GroupSettings>(
  target: GroupSettingsPatch,
  key: K,
  value: unknown,
): void {
  target[key] = GROUP_SETTING_SANITIZERS[key](value);
}

/**
 * Sanitizes any subset of `GroupSettings` keys using the exhaustive
 * `GROUP_SETTING_SANITIZERS` table. Undefined and unrecognized keys are ignored.
 */
export function sanitizeGroupSettingsPatch(
  patch: Partial<Record<keyof GroupSettings, unknown>>,
): GroupSettingsPatch {
  const sanitized: GroupSettingsPatch = {};
  for (const key of GROUP_SETTING_KEYS) {
    const value = patch[key];
    if (value !== undefined) {
      assignSanitized(sanitized, key, value);
    }
  }
  return sanitized;
}
