import type { CommandGroup } from "@grammyjs/commands";

import { EVOLVE_CAP, SHINY_CAP } from "../../../domain/data/constants.js";
import type { GroupChatEntity } from "../../../domain/entities/groupChat.entity.js";
import { PokemonEntity } from "../../../domain/entities/pokemon.entity.js";
import type { UserEntity } from "../../../domain/entities/users.entity.js";
import type { PokemonReleaseMetadata } from "../../../infrastructure/pokeapi/pokeapi.service.js";
import type { AppContext } from "../../../presentation/data/types.js";
import { isGroupChat } from "../../common/chatHelper.js";
import { MenuAutoDeleteManager } from "../../common/menuLifecycle.js";
import { GroupEncounterService } from "../groupEncounter.service.js";
import { evolvePokemonOperation } from "../pokemon.catch.js";
import type { PokemonConversationDeps } from "../pokemon.conversations.js";
import { POKEMON_MENU_TIMEOUT_MS } from "../pokemon.upgrade.js";
import { TeamDraftStore } from "../teamBuilder.service.js";
import { GiftSessionStore, TradeSessionStore } from "../tradeGift.service.js";

export interface PokemonFeatureRuntime {
  readonly deps: PokemonConversationDeps;
  readonly groupEncounterService: GroupEncounterService;
  readonly commandGroup: CommandGroup<AppContext>;
  readonly menuLifecycle: MenuAutoDeleteManager;
  readonly lastGroupSyncAt: Map<number, number>;
  readonly evolveInFlight: Set<number>;
  readonly shinyInFlight: Set<number>;
  readonly teamDraftStore: TeamDraftStore;
  readonly tradeSessionStore: TradeSessionStore;
  readonly giftSessionStore: GiftSessionStore;
  resolveGroup(ctx: AppContext): Promise<GroupChatEntity | null>;
  resolveReleaseMetadata(name: string): Promise<PokemonReleaseMetadata | undefined>;
  resolveReleaseMetadataMap(
    pokemons: PokemonEntity[],
  ): Promise<Map<string, PokemonReleaseMetadata> | undefined>;
  executeEvolution(
    user: UserEntity,
    pokemon: PokemonEntity,
    evolveCap?: number,
  ): Promise<{ evolved: true; result: PokemonEntity } | { evolved: false }>;
  executeShinyUnlock(pokemon: PokemonEntity, shinyCap?: number): Promise<PokemonEntity>;
}

/**
 * Constructs the shared per-feature runtime state and domain helpers passed to
 * every Pokémon sub-handler module (`handlers/*.handlers.ts`).
 */
export function createPokemonFeatureRuntime(
  deps: PokemonConversationDeps,
  commandGroup: CommandGroup<AppContext>,
): PokemonFeatureRuntime {
  const groupEncounterService = deps.groupEncounterService ?? new GroupEncounterService();
  const effectiveDeps: PokemonConversationDeps = {
    ...deps,
    groupEncounterService,
  };

  return {
    deps: effectiveDeps,
    groupEncounterService,
    commandGroup,
    menuLifecycle: new MenuAutoDeleteManager(POKEMON_MENU_TIMEOUT_MS),
    lastGroupSyncAt: new Map<number, number>(),
    evolveInFlight: new Set<number>(),
    shinyInFlight: new Set<number>(),
    teamDraftStore: new TeamDraftStore(),
    tradeSessionStore: new TradeSessionStore(),
    giftSessionStore: new GiftSessionStore(),

    async resolveGroup(ctx: AppContext): Promise<GroupChatEntity | null> {
      if (!isGroupChat(ctx) || !ctx.chat) return null;
      if (ctx.groupSettings) return ctx.groupSettings;
      if (effectiveDeps.groupSettingsService) {
        return effectiveDeps.groupSettingsService
          .getSettings(BigInt(ctx.chat.id))
          .catch(() => null);
      }
      if (!effectiveDeps.groupChatDataSource) return null;
      return effectiveDeps.groupChatDataSource
        .findGroupByChatId(BigInt(ctx.chat.id))
        .catch(() => null);
    },

    async resolveReleaseMetadata(name: string): Promise<PokemonReleaseMetadata | undefined> {
      if (typeof effectiveDeps.pokeApi.getPokemonReleaseMetadata !== "function") {
        return undefined;
      }
      return effectiveDeps.pokeApi.getPokemonReleaseMetadata(name).catch(() => undefined);
    },

    async resolveReleaseMetadataMap(
      pokemons: PokemonEntity[],
    ): Promise<Map<string, PokemonReleaseMetadata> | undefined> {
      if (
        pokemons.length === 0 ||
        typeof effectiveDeps.pokeApi.getReleaseMetadataMap !== "function"
      ) {
        return undefined;
      }
      return effectiveDeps.pokeApi
        .getReleaseMetadataMap(pokemons.map((p) => p.name))
        .catch(() => undefined);
    },

    async executeEvolution(
      user: UserEntity,
      pokemon: PokemonEntity,
      evolveCap: number = EVOLVE_CAP,
    ): Promise<{ evolved: true; result: PokemonEntity } | { evolved: false }> {
      const wasBuddy = user.buddyPokemonId === pokemon.id;
      const evolvedPokemon = await evolvePokemonOperation(
        pokemon,
        effectiveDeps.pokeApi,
        effectiveDeps.pokemonDataSource,
        user.id ?? undefined,
        evolveCap,
      );

      if (evolvedPokemon.name === pokemon.name) {
        return { evolved: false };
      }

      if (wasBuddy && evolvedPokemon.id !== pokemon.id) {
        await effectiveDeps.userDataSource.updateUser(user, {
          buddyPokemonId: evolvedPokemon.id,
        });
      }

      return { evolved: true, result: evolvedPokemon };
    },

    async executeShinyUnlock(
      pokemon: PokemonEntity,
      shinyCap: number = SHINY_CAP,
    ): Promise<PokemonEntity> {
      const shinyPokemon = PokemonEntity.fromObject(pokemon).spendForShiny(shinyCap);
      await effectiveDeps.pokemonDataSource.updatePokemon(pokemon, {
        isShiny: shinyPokemon.isShiny,
        timesCaught: shinyPokemon.timesCaught,
      });
      return shinyPokemon;
    },
  };
}
