import type { BattleMatchDataSource } from "../domain/datasource/battleMatch.datasource.js";
import type { GroupChatDataSource } from "../domain/datasource/groupChat.datasource.js";
import type { PokemonDataSource } from "../domain/datasource/pokemon.datasource.js";
import type { TeamPresetDataSource } from "../domain/datasource/teamPreset.datasource.js";
import type { UserDataSource } from "../domain/datasource/user.datasource.js";
import { ArenaService } from "../features/arena/arena.service.js";
import type { ArenaRoom } from "../features/arena/arena.types.js";
import { type BattleService, createBattleService } from "../features/battle/battle.service.js";
import { normalizeTelegramUsername } from "../features/common/stringHelper.js";
import { type DonationConfig, resolveDonationConfig } from "../features/donate/donate.config.js";
import { GroupEncounterService } from "../features/pokemon/groupEncounter.service.js";
import { GroupSettingsService } from "../features/settings/groupSettings.service.js";
import { TournamentService } from "../features/tournament/tournament.service.js";
import { battleMatchDataSource as defaultBattleMatchDataSource } from "../infrastructure/datasource/battleMatch.datasource.impl.js";
import { groupChatDataSource as defaultGroupChatDataSource } from "../infrastructure/datasource/groupChat.datasource.impl.js";
import { pokemonDataSource as defaultPokemonDataSource } from "../infrastructure/datasource/pokemon.datasource.impl.js";
import { teamPresetDataSource as defaultTeamPresetDataSource } from "../infrastructure/datasource/teamPreset.datasource.impl.js";
import { userDataSource as defaultUserDataSource } from "../infrastructure/datasource/user.datasource.impl.js";

import { MetricsService } from "./services/metrics.service.js";
import { PokeApiService } from "./services/pokeapi.service.js";
import { RateLimiterService } from "./services/rateLimiter.service.js";
import { RoomAuditService } from "./services/roomAudit.service.js";

/**
 * Long-lived collaborators shared by the Telegram bot and the web layer.
 * Both entry points must use the same instances so state (rate limits,
 * group encounters, arena rooms, datasource connections) is not duplicated.
 */
export interface AppDeps {
  userDataSource: UserDataSource;
  pokemonDataSource: PokemonDataSource;
  groupChatDataSource: GroupChatDataSource;
  battleMatchDataSource: BattleMatchDataSource;
  teamPresetDataSource: TeamPresetDataSource;
  pokeApi: PokeApiService;
  rateLimiter: RateLimiterService;
  battleService: BattleService;
  groupEncounterService: GroupEncounterService;
  groupSettingsService: GroupSettingsService;
  metrics: MetricsService;
  roomAudit: RoomAuditService;
  arena: ArenaService | null;
  tournamentService: TournamentService | null;
  webAppUrl: string | undefined;
  generateAllowedUsername: string | null;
  donationConfig: DonationConfig;
}

export interface AppDepsOverrides {
  userDataSource?: UserDataSource | undefined;
  pokemonDataSource?: PokemonDataSource | undefined;
  groupChatDataSource?: GroupChatDataSource | undefined;
  battleMatchDataSource?: BattleMatchDataSource | undefined;
  teamPresetDataSource?: TeamPresetDataSource | undefined;
  pokeApi?: PokeApiService | undefined;
  rateLimiter?: RateLimiterService | undefined;
  battleService?: BattleService | undefined;
  groupEncounterService?: GroupEncounterService | undefined;
  groupSettingsService?: GroupSettingsService | undefined;
  metrics?: MetricsService | undefined;
  roomAudit?: RoomAuditService | undefined;
  arena?: ArenaService | null | undefined;
  tournamentService?: TournamentService | null | undefined;
  webAppUrl?: string | undefined;
  turnTimeoutMs?: number | undefined;
  generateAllowedUsername?: string | null | undefined;
  donationConfig?: DonationConfig | undefined;
  onBattleStarted?: ((room: ArenaRoom) => Promise<void> | void) | undefined;
  onBattleFinished?: ((room: ArenaRoom) => Promise<void> | void) | undefined;
}

export function createAppDeps(overrides: AppDepsOverrides = {}): AppDeps {
  const userDataSource = overrides.userDataSource ?? defaultUserDataSource;
  const pokemonDataSource = overrides.pokemonDataSource ?? defaultPokemonDataSource;
  const groupChatDataSource = overrides.groupChatDataSource ?? defaultGroupChatDataSource;
  const battleMatchDataSource = overrides.battleMatchDataSource ?? defaultBattleMatchDataSource;
  const teamPresetDataSource = overrides.teamPresetDataSource ?? defaultTeamPresetDataSource;
  const pokeApi = overrides.pokeApi ?? new PokeApiService();
  const rateLimiter = overrides.rateLimiter ?? new RateLimiterService();
  const battleService =
    overrides.battleService ?? createBattleService({ userDataSource, pokemonDataSource });
  const groupEncounterService = overrides.groupEncounterService ?? new GroupEncounterService();
  const groupSettingsService =
    overrides.groupSettingsService ?? new GroupSettingsService(groupChatDataSource);
  const metrics = overrides.metrics ?? new MetricsService();
  const roomAudit = overrides.roomAudit ?? new RoomAuditService();
  const webAppUrl = overrides.webAppUrl;
  const generateAllowedUsername = normalizeTelegramUsername(overrides.generateAllowedUsername);
  const donationConfig = overrides.donationConfig ?? resolveDonationConfig();
  const arena =
    overrides.arena !== undefined
      ? overrides.arena
      : webAppUrl
        ? new ArenaService({
            battleService,
            battleMatchDataSource,
            ...(overrides.turnTimeoutMs !== undefined
              ? { turnTimeoutMs: overrides.turnTimeoutMs }
              : {}),
            ...(overrides.onBattleStarted ? { onBattleStarted: overrides.onBattleStarted } : {}),
            ...(overrides.onBattleFinished ? { onFinished: overrides.onBattleFinished } : {}),
          })
        : null;
  const tournamentService =
    overrides.tournamentService !== undefined
      ? overrides.tournamentService
      : arena
        ? new TournamentService({ arena, battleService, userDataSource })
        : null;

  return {
    userDataSource,
    pokemonDataSource,
    groupChatDataSource,
    battleMatchDataSource,
    teamPresetDataSource,
    pokeApi,
    rateLimiter,
    battleService,
    groupEncounterService,
    groupSettingsService,
    metrics,
    roomAudit,
    arena,
    tournamentService,
    webAppUrl,
    generateAllowedUsername,
    donationConfig,
  };
}
