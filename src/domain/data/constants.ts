export const TOTAL_OF_POKEMON = 1025;
export const MAX_PKMN_PARTY = 6;
export const MAX_USER_POKEMONS = 100;
export const EVOLVE_CAP = 3;
export const SHINY_ODDS = 512;
export const SHINY_CAP = 10;

export const SHINY_CAP_MIN = 5;
export const SHINY_CAP_MAX = 30;
export const SHINY_CAP_PRESETS = [5, 10, 15, 20, 30] as const;

export const EVOLVE_CAP_MIN = 3;
export const EVOLVE_CAP_MAX = 10;
export const EVOLVE_CAP_PRESETS = [3, 5, 8, 10] as const;

export const CONVERSATION_TIMEOUT_MS = 60_000;
export const SPAWN_RATE_LIMIT_WINDOW_MS = 10_000;
export const SPAWN_RATE_LIMIT_MAX = 1;
export const CATCH_RATE_LIMIT_WINDOW_MS = 5_000;
export const CATCH_RATE_LIMIT_MAX = 1;
export const COMMAND_RATE_LIMIT_WINDOW_MS = 30_000;
export const COMMAND_RATE_LIMIT_MAX = 10;
export const HEAVY_COMMAND_RATE_LIMIT_WINDOW_MS = 30_000;
export const HEAVY_COMMAND_RATE_LIMIT_MAX = 4;
export const CALLBACK_RATE_LIMIT_WINDOW_MS = 15_000;
export const CALLBACK_RATE_LIMIT_MAX = 20;
export const RATE_LIMIT_NOTICE_WINDOW_MS = 15_000;
export const RATE_LIMIT_NOTICE_MAX = 1;
export const GROUP_SPAWN_MESSAGE_MIN = 20;
export const GROUP_SPAWN_MESSAGE_MAX = 40;
export const GROUP_SPAWN_COOLDOWN_MS = 5 * 60 * 1000;
export const GROUP_SPAWN_MIN_UNIQUE_SENDERS = 2;
export const GROUP_SPAWN_MIN_MESSAGE_LENGTH = 4;
export const GROUP_SENDER_GLOBAL_COOLDOWN_MS = 5_000;
export const GROUP_MIN_MEMBERS_FOR_SPAWNS = 3; // >= 2 humans + bot
export const GROUP_MEMBER_COUNT_CACHE_TTL_MS = 6 * 60 * 60 * 1000;
export const GROUP_ENCOUNTER_TIMEOUT_MS = 2 * 60 * 1000;
export const GROUP_CATCH_FLEE_CHANCE = 0.15;
export const GROUP_CHAT_ACTIVITY_TTL_MS = 24 * 60 * 60 * 1000;
export const GROUP_SCHEDULED_SPAWN_INTERVAL_MS = 6 * 60 * 60 * 1000;
export const GROUP_SCHEDULED_ENCOUNTER_TIMEOUT_MS = 20 * 60 * 1000;
export const GROUP_SCHEDULED_SWEEP_INTERVAL_MS = 5 * 60 * 1000;
export const GROUP_SCHEDULED_MAX_MISSED = 3;
export const GIFT_DAILY_LIMIT = 5;
export const GIFT_DAILY_WINDOW_MS = 24 * 60 * 60 * 1000;
export const MEMORY_PRUNE_INTERVAL = 100;
