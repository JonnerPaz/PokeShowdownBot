import type {
  BattleMatchDataSource,
  GroupChatDataSource,
  PokemonDataSource,
  TeamPresetDataSource,
  UserDataSource,
} from "../domain/datasource/index.js";
import { ArenaService } from "../features/arena/arena.service.js";
import { type BattleService, createBattleService } from "../features/battle/battle.service.js";
import { normalizeTelegramUsername } from "../features/common/index.js";
import { type DonationConfig, resolveDonationConfig } from "../features/donate/donate.config.js";
import { GroupEncounterService } from "../features/pokemon/groupEncounter.service.js";
import { GroupSettingsService } from "../features/settings/groupSettings.service.js";
import { TournamentService } from "../features/tournament/tournament.service.js";
import {
  battleMatchDataSource,
  groupChatDataSource,
  pokemonDataSource,
  teamPresetDataSource,
  userDataSource,
} from "../infrastructure/datasource/index.js";
import { PokeApiService } from "../infrastructure/pokeapi/pokeapi.service.js";

import { MetricsService } from "./services/metrics.service.js";
import { RateLimiterService } from "./services/rateLimiter.service.js";
import { RoomAuditService } from "./services/roomAudit.service.js";

/**
 * Persistence contracts backed by Prisma in production and in-memory stores
 * in tests. Isolated from stateful services so storage is swappable cleanly.
 */
export interface AppDataSources {
  user: UserDataSource;
  pokemon: PokemonDataSource;
  groupChat: GroupChatDataSource;
  battleMatch: BattleMatchDataSource;
  teamPreset: TeamPresetDataSource;
}

/**
 * Long-lived runtime services shared across the Telegram bot, scheduled group
 * spawns, and the Mini App web layer so in-memory state (rate limits, wild
 * encounters, Arena rooms, tournament brackets) is never duplicated.
 */
export interface AppServices {
  pokeApi: PokeApiService;
  rateLimiter: RateLimiterService;
  battle: BattleService;
  groupEncounter: GroupEncounterService;
  groupSettings: GroupSettingsService;
  metrics: MetricsService;
  roomAudit: RoomAuditService;
  arena: ArenaService | null;
  tournament: TournamentService | null;
}

/**
 * Feature-level runtime settings consumed by bot features and the admin API
 * (decoupled from transport/HTTP settings in `RuntimeConfig`).
 */
export interface AppFeatureConfig {
  webAppUrl: string | undefined;
  generateAllowedUsername: string | null;
  donation: DonationConfig;
}

/**
 * Root dependency container assembled once at startup (`src/index.ts`) and
 * passed explicitly to `MainBot`, `createWebApp`, and background schedulers.
 */
export interface AppContainer {
  data: AppDataSources;
  services: AppServices;
  config: AppFeatureConfig;
}

/** Allows explicit `undefined` override values under `exactOptionalPropertyTypes`. */
type OptionalFields<T> = { [K in keyof T]?: T[K] | undefined };

/**
 * Optional per-slice overrides accepted by `createAppContainer`, primarily used
 * by tests to inject in-memory datasources or deterministic service doubles.
 */
export interface AppContainerOverrides {
  data?: OptionalFields<AppDataSources> | undefined;
  services?: OptionalFields<AppServices> | undefined;
  config?: OptionalFields<AppFeatureConfig> | undefined;
}

export function createDataSources(overrides: OptionalFields<AppDataSources> = {}): AppDataSources {
  return {
    user: overrides.user ?? userDataSource,
    pokemon: overrides.pokemon ?? pokemonDataSource,
    groupChat: overrides.groupChat ?? groupChatDataSource,
    battleMatch: overrides.battleMatch ?? battleMatchDataSource,
    teamPreset: overrides.teamPreset ?? teamPresetDataSource,
  };
}

function createFeatureConfig(overrides: OptionalFields<AppFeatureConfig> = {}): AppFeatureConfig {
  return {
    webAppUrl: overrides.webAppUrl,
    generateAllowedUsername: normalizeTelegramUsername(overrides.generateAllowedUsername),
    donation: overrides.donation ?? resolveDonationConfig(),
  };
}

function createArenaService(params: {
  enabled: boolean;
  battle: BattleService;
  battleMatch: BattleMatchDataSource;
  override?: ArenaService | null | undefined;
}): ArenaService | null {
  if (params.override !== undefined) return params.override;
  if (!params.enabled) return null;

  return new ArenaService({
    battleService: params.battle,
    battleMatchDataSource: params.battleMatch,
  });
}

function createTournamentService(params: {
  arena: ArenaService | null;
  battle: BattleService;
  user: UserDataSource;
  override?: TournamentService | null | undefined;
}): TournamentService | null {
  if (params.override !== undefined) return params.override;
  if (!params.arena) return null;

  return new TournamentService({
    arena: params.arena,
    battleService: params.battle,
    userDataSource: params.user,
  });
}

function createServices(
  data: AppDataSources,
  webAppEnabled: boolean,
  overrides: OptionalFields<AppServices> = {},
): AppServices {
  const battle =
    overrides.battle ??
    createBattleService({ userDataSource: data.user, pokemonDataSource: data.pokemon });

  const arena = createArenaService({
    enabled: webAppEnabled,
    battle,
    battleMatch: data.battleMatch,
    override: overrides.arena,
  });

  const tournament = createTournamentService({
    arena,
    battle,
    user: data.user,
    override: overrides.tournament,
  });

  return {
    pokeApi: overrides.pokeApi ?? new PokeApiService(),
    rateLimiter: overrides.rateLimiter ?? new RateLimiterService(),
    battle,
    groupEncounter: overrides.groupEncounter ?? new GroupEncounterService(),
    groupSettings: overrides.groupSettings ?? new GroupSettingsService(data.groupChat),
    metrics: overrides.metrics ?? new MetricsService(),
    roomAudit: overrides.roomAudit ?? new RoomAuditService(),
    arena,
    tournament,
  };
}

/**
 * Assembles the application dependency graph from explicit slices (`data`,
 * `services`, `config`) without hiding side effects behind `MainBot`.
 */
export function createAppContainer(overrides: AppContainerOverrides = {}): AppContainer {
  const data = createDataSources(overrides.data);
  const config = createFeatureConfig(overrides.config);
  const services = createServices(data, Boolean(config.webAppUrl), overrides.services);

  return { data, services, config };
}
