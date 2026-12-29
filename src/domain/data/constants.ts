// ---------------------------------------------------------------------------
// Catalog & Trainer Roster Limits
// ---------------------------------------------------------------------------

/** Total National Pokédex species count supported for wild spawns (Gen 1–9). */
export const TOTAL_OF_POKEMON = 1025;
/** Maximum number of Pokémon allowed in a trainer's active battle party. */
export const MAX_PKMN_PARTY = 6;
/** Maximum distinct species/shiny variants a trainer can own across party + PC Box. */
export const MAX_USER_POKEMONS = 100;

// ---------------------------------------------------------------------------
// Evolution & Shiny Progression
// ---------------------------------------------------------------------------

/** Default duplicate catches required to evolve a Pokémon (configurable per group). */
export const EVOLVE_CAP = 3;
/** Default natural wild shiny odds expressed as `1 / SHINY_ODDS` (~0.195%). */
export const SHINY_ODDS = 512;
/** Default duplicate catches required to convert a Pokémon to shiny (configurable per group). */
export const SHINY_CAP = 10;

/** Minimum allowed per-group shiny conversion cost in `/settings`. */
export const SHINY_CAP_MIN = 5;
/** Maximum allowed per-group shiny conversion cost in `/settings`. */
export const SHINY_CAP_MAX = 30;
/** Selectable preset values for per-group shiny conversion cost in `/settings`. */
export const SHINY_CAP_PRESETS = [5, 10, 15, 20, 30] as const;

/** Minimum allowed per-group evolution cost in `/settings`. */
export const EVOLVE_CAP_MIN = 3;
/** Maximum allowed per-group evolution cost in `/settings`. */
export const EVOLVE_CAP_MAX = 10;
/** Selectable preset values for per-group evolution cost in `/settings`. */
export const EVOLVE_CAP_PRESETS = [3, 5, 8, 10] as const;

// ---------------------------------------------------------------------------
// Conversations & Rate Limiting
// ---------------------------------------------------------------------------

/** Max inactivity time (ms) before a grammY conversation step times out and aborts. */
export const CONVERSATION_TIMEOUT_MS = 60_000;

/** Sliding window (ms) for private/manual wild encounter spawn throttling. */
export const SPAWN_RATE_LIMIT_WINDOW_MS = 10_000;
/** Max manual spawns allowed per trainer inside `SPAWN_RATE_LIMIT_WINDOW_MS`. */
export const SPAWN_RATE_LIMIT_MAX = 1;

/** Sliding window (ms) for Pokéball throw throttling per trainer. */
export const CATCH_RATE_LIMIT_WINDOW_MS = 5_000;
/** Max ball throws allowed per trainer inside `CATCH_RATE_LIMIT_WINDOW_MS`. */
export const CATCH_RATE_LIMIT_MAX = 1;

/** Sliding window (ms) for standard slash-command rate limiting per trainer. */
export const COMMAND_RATE_LIMIT_WINDOW_MS = 30_000;
/** Max standard commands allowed per trainer inside `COMMAND_RATE_LIMIT_WINDOW_MS`. */
export const COMMAND_RATE_LIMIT_MAX = 10;

/** Sliding window (ms) for heavy commands (PokéAPI / DB-intensive queries). */
export const HEAVY_COMMAND_RATE_LIMIT_WINDOW_MS = 30_000;
/** Max heavy commands allowed per trainer inside `HEAVY_COMMAND_RATE_LIMIT_WINDOW_MS`. */
export const HEAVY_COMMAND_RATE_LIMIT_MAX = 4;

/** Sliding window (ms) for inline keyboard callback button taps per trainer. */
export const CALLBACK_RATE_LIMIT_WINDOW_MS = 15_000;
/** Max callback taps allowed per trainer inside `CALLBACK_RATE_LIMIT_WINDOW_MS`. */
export const CALLBACK_RATE_LIMIT_MAX = 20;

/** Cooldown window (ms) between rate-limit warning replies to avoid chat spam. */
export const RATE_LIMIT_NOTICE_WINDOW_MS = 15_000;
/** Max rate-limit warning notices sent to a trainer inside `RATE_LIMIT_NOTICE_WINDOW_MS`. */
export const RATE_LIMIT_NOTICE_MAX = 1;

// ---------------------------------------------------------------------------
// Spontaneous Group Activity Spawns
// ---------------------------------------------------------------------------

/** Minimum valid group messages required before a spontaneous wild Pokémon can spawn. */
export const GROUP_SPAWN_MESSAGE_MIN = 20;
/** Maximum valid group messages before a spontaneous wild Pokémon is guaranteed to spawn. */
export const GROUP_SPAWN_MESSAGE_MAX = 40;
/** Minimum cooldown (ms) between consecutive activity-triggered spawns in the same group. */
export const GROUP_SPAWN_COOLDOWN_MS = 5 * 60 * 1000;
/** Minimum distinct human senders required per spawn cycle (prevents solo message farming). */
export const GROUP_SPAWN_MIN_UNIQUE_SENDERS = 2;
/** Minimum character length for a group message to count toward the spawn threshold. */
export const GROUP_SPAWN_MIN_MESSAGE_LENGTH = 4;
/** Global per-sender cooldown (ms) across all groups to curb multi-group spam farming. */
export const GROUP_SENDER_GLOBAL_COOLDOWN_MS = 5_000;
/** Minimum Telegram chat member count required for spawns (`>= 2` humans + the bot). */
export const GROUP_MIN_MEMBERS_FOR_SPAWNS = 3;
/** Cache TTL (ms) for Telegram `getChatMemberCount` lookups (6 hours). */
export const GROUP_MEMBER_COUNT_CACHE_TTL_MS = 6 * 60 * 60 * 1000;
/** Default duration (ms) an activity-spawned group encounter stays catchable before fleeing. */
export const GROUP_ENCOUNTER_TIMEOUT_MS = 2 * 60 * 1000;
/** Probability (0–1) that a wild group Pokémon flees after a failed catch attempt. */
export const GROUP_CATCH_FLEE_CHANCE = 0.15;
/** Inactivity TTL (ms) after which idle group activity trackers are pruned from memory. */
export const GROUP_CHAT_ACTIVITY_TTL_MS = 24 * 60 * 60 * 1000;

// ---------------------------------------------------------------------------
// Periodic Scheduled Group Spawns
// ---------------------------------------------------------------------------

/** Default interval (ms) between periodic scheduled spawns in eligible groups (6 hours). */
export const GROUP_SCHEDULED_SPAWN_INTERVAL_MS = 6 * 60 * 60 * 1000;
/** Default duration (ms) a scheduled group encounter remains catchable before fleeing (20 min). */
export const GROUP_SCHEDULED_ENCOUNTER_TIMEOUT_MS = 20 * 60 * 1000;
/** Background scheduler tick interval (ms) for scanning groups due for a periodic spawn. */
export const GROUP_SCHEDULED_SWEEP_INTERVAL_MS = 5 * 60 * 1000;
/** Consecutive unattended scheduled spawns before auto-pausing a quiet group. */
export const GROUP_SCHEDULED_MAX_MISSED = 3;

// ---------------------------------------------------------------------------
// Gifting & In-Memory Maintenance
// ---------------------------------------------------------------------------

/** Maximum Pokémon gifts a trainer can send within `GIFT_DAILY_WINDOW_MS`. */
export const GIFT_DAILY_LIMIT = 5;
/** Sliding window (ms) for the per-trainer `/gift` send limit (24 hours). */
export const GIFT_DAILY_WINDOW_MS = 24 * 60 * 60 * 1000;
/** Number of store operations between opportunistic expired-entry pruning passes. */
export const MEMORY_PRUNE_INTERVAL = 100;
