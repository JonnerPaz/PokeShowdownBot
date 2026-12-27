import type { PokemonEntity } from "../entities/pokemon.entity.js";
import type { UserEntity } from "../entities/users.entity.js";

export interface GiftPokemonResult {
  stacked: boolean;
  timesCaught: number;
  isInParty: boolean;
}

export abstract class PokemonDataSource {
  abstract findUserPokemonByNameAndVariant(
    userId: number,
    name: string,
    isShiny: boolean,
  ): Promise<PokemonEntity | null>;
  abstract updatePokemon(
    pokemon: PokemonEntity,
    data: Partial<PokemonEntity>,
  ): Promise<PokemonEntity>;
  abstract createPokemon(pokemon: PokemonEntity, user?: UserEntity): Promise<PokemonEntity>;
  abstract deletePokemon(target: PokemonEntity | number, userId?: number): Promise<boolean>;
  abstract deletePokemonsBatch(pokemonIds: number[], userId: number): Promise<number>;
  abstract tradePokemon(
    userA: UserEntity,
    pokemonA: PokemonEntity,
    userB: UserEntity,
    pokemonB: PokemonEntity,
  ): Promise<void>;
  abstract giftPokemon(
    fromUser: UserEntity,
    pokemon: PokemonEntity,
    toUser: UserEntity,
  ): Promise<GiftPokemonResult>;
  abstract setPokemonPartyStatus(
    pokemonId: number,
    isInParty: boolean,
    userId?: number,
  ): Promise<PokemonEntity>;
  abstract swapPokemonPartyStatus(
    boxPokemonId: number,
    partyPokemonId: number,
    userId?: number,
  ): Promise<void>;
  abstract applyPartyPreset(userId: number, pokemonIds: number[]): Promise<number[]>;
  abstract countPokemons(): Promise<number>;
}
