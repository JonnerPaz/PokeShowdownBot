import { EVOLVE_CAP, MAX_PKMN_PARTY, MAX_USER_POKEMONS } from "../../domain/data/constants.js";
import type { PokemonDataSource } from "../../domain/datasource/pokemon.datasource.js";
import type { UserDataSource } from "../../domain/datasource/user.datasource.js";
import type { PokemonEntity } from "../../domain/entities/pokemon.entity.js";
import type { UserEntity } from "../../domain/entities/users.entity.js";
import { PokemonStorageFullError } from "../../domain/errors/storageLimit.error.js";
import {
  type BallType,
  DEFAULT_FLEE_RATE,
  getBallUserField,
  getUserBallCount,
  rollCatchAttempt,
  rollFlee,
} from "../../domain/items/ballTypes.js";
import type { PokeApiService } from "../../infrastructure/pokeapi/pokeapi.service.js";
import type { MetricsService } from "../../presentation/services/metrics.service.js";
import type { RateLimiterService } from "../../presentation/services/rateLimiter.service.js";

export async function evolvePokemonOperation(
  pokemon: PokemonEntity,
  pokeApi: PokeApiService,
  pokemonDataSource: PokemonDataSource,
  ownerId?: number,
  evolveCap: number = EVOLVE_CAP,
): Promise<PokemonEntity> {
  const evolvedPokemon = await pokeApi.evolvePokemon(pokemon);
  if (evolvedPokemon.name === pokemon.name) {
    return pokemon;
  }

  const remainingCaught = Math.max(0, pokemon.timesCaught - evolveCap);

  // If the trainer already owns the evolved form (same shiny variant), merge the
  // catch counter into that row and drop the pre-evolution duplicate instead of
  // ending up with two rows sharing the same name.
  if (ownerId !== undefined) {
    const existing = await pokemonDataSource.findUserPokemonByNameAndVariant(
      ownerId,
      evolvedPokemon.name,
      pokemon.isShiny,
    );

    if (existing && existing.id !== pokemon.id) {
      const merged = await pokemonDataSource.updatePokemon(existing, {
        timesCaught: existing.timesCaught + 1 + remainingCaught,
        ...(pokemon.isInParty && !existing.isInParty ? { isInParty: true } : {}),
      });
      if (pokemon.id !== null) {
        await pokemonDataSource.deletePokemon(pokemon);
      }
      return merged;
    }
  }

  return await pokemonDataSource.updatePokemon(pokemon, {
    name: evolvedPokemon.name,
    types: evolvedPokemon.types,
    ability: evolvedPokemon.ability,
    sprites: evolvedPokemon.sprites,
    isShiny: pokemon.isShiny,
    timesCaught: 1 + remainingCaught,
  });
}

export function formatTradePokemonLabel(pokemon: PokemonEntity): string {
  const base = pokemon.nickname ? `${pokemon.nickname} (${pokemon.name})` : pokemon.name;
  return `${base}${pokemon.isShiny ? " ✨" : ""}`;
}

export function findTradePokemon(
  pokemons: PokemonEntity[],
  rawQuery: string,
): PokemonEntity | undefined {
  const query = rawQuery.trim().toLowerCase();
  if (!query) return undefined;
  return (
    pokemons.find((el) => el.name.toLowerCase() === query) ??
    pokemons.find((el) => el.nickname?.toLowerCase() === query)
  );
}

export type CatchAttemptResult =
  | { status: "rate_limited" }
  | { status: "storage_full"; maxPokemons: number }
  | { status: "no_balls"; updatedUser: null }
  | { status: "resolved" }
  | {
      status: "caught";
      stacked: boolean;
      timesCaught?: number | undefined;
      isInParty?: boolean | undefined;
      partySize?: number | undefined;
      updatedUser: UserEntity;
    }
  | { status: "fled" | "missed"; updatedUser: UserEntity };

export interface ExecuteCatchAttemptParams {
  user: UserEntity;
  userId: number;
  pokemon: PokemonEntity;
  captureRate: number;
  ballType: BallType;
  fleeChance?: number | undefined;
  userDataSource: UserDataSource;
  pokemonDataSource: PokemonDataSource;
  rateLimiter?: RateLimiterService | undefined;
  metrics?: MetricsService | undefined;
  beforeDeduct?: (() => boolean) | undefined;
  onBeforeDeductSuccess?: (() => void) | undefined;
  onCaught?: (() => void) | undefined;
  onFled?: (() => void) | undefined;
}

/**
 * Shared catch resolution path for both solo and group encounters:
 * validates rate limit & inventory, atomically deducts a ball, rolls catch/flee,
 * and persists either a stacked catch or a new party/PC Box Pokémon.
 */
export async function executeCatchAttempt(
  params: ExecuteCatchAttemptParams,
): Promise<CatchAttemptResult> {
  const {
    user,
    userId,
    pokemon,
    captureRate,
    ballType,
    userDataSource,
    pokemonDataSource,
    rateLimiter,
    metrics,
  } = params;

  if (rateLimiter && !rateLimiter.isAllowed(userId, "catch")) {
    return { status: "rate_limited" };
  }

  if (getUserBallCount(user, ballType) <= 0) {
    return { status: "no_balls", updatedUser: null };
  }

  // Enforce collection storage cap BEFORE deducting any Pokéball for new species/variants.
  // Duplicate catches (same species + shiny variant) stack in the existing row and are allowed.
  let existingForStack: PokemonEntity | null = null;
  if (user.id !== null && user.pokemons.length >= MAX_USER_POKEMONS) {
    existingForStack = await pokemonDataSource.findUserPokemonByNameAndVariant(
      user.id,
      pokemon.name,
      pokemon.isShiny,
    );
    if (!existingForStack) {
      return { status: "storage_full", maxPokemons: MAX_USER_POKEMONS };
    }
  }

  if (rateLimiter) {
    rateLimiter.hit(userId, "catch");
  }

  if (params.beforeDeduct && !params.beforeDeduct()) {
    return { status: "resolved" };
  }

  const updatedUser = await userDataSource.decrementBall(user, ballType);
  if (!updatedUser) {
    return { status: "no_balls", updatedUser: null };
  }

  params.onBeforeDeductSuccess?.();

  const attempt = rollCatchAttempt(captureRate, ballType);
  if (attempt.caught) {
    const existing =
      existingForStack ??
      (await pokemonDataSource.findUserPokemonByNameAndVariant(
        user.id!,
        pokemon.name,
        pokemon.isShiny,
      ));

    if (existing) {
      const nextCount = existing.timesCaught + 1;
      await pokemonDataSource.updatePokemon(existing, { timesCaught: nextCount });
      params.onCaught?.();
      metrics?.recordEvent("catch.success");
      return {
        status: "caught",
        stacked: true,
        timesCaught: nextCount,
        updatedUser,
      };
    }

    const party = (user.pokemons ?? []).filter((p) => p.isInParty !== false);
    const goesToParty = party.length < MAX_PKMN_PARTY;
    pokemon.isInParty = goesToParty;
    try {
      const created = await pokemonDataSource.createPokemon(pokemon, user);
      params.onCaught?.();
      metrics?.recordEvent("catch.success");
      return {
        status: "caught",
        stacked: false,
        isInParty: created.isInParty,
        partySize: Math.min(MAX_PKMN_PARTY, party.length + 1),
        updatedUser,
      };
    } catch (error) {
      if (error instanceof PokemonStorageFullError) {
        const ballField = getBallUserField(ballType);
        await userDataSource.addBalls(userId, { [ballField]: 1 }).catch(() => {});
        return { status: "storage_full", maxPokemons: error.maxPokemons };
      }
      throw error;
    }
  }

  const fled = rollFlee(params.fleeChance ?? DEFAULT_FLEE_RATE);
  if (fled) {
    params.onFled?.();
    metrics?.recordEvent("catch.flee");
    return { status: "fled", updatedUser };
  }

  metrics?.recordEvent("catch.miss");
  return { status: "missed", updatedUser };
}
