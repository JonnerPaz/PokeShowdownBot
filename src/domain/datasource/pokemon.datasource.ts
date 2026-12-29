import type { PokemonEntity } from "../entities/pokemon.entity.js";
import type { UserEntity } from "../entities/users.entity.js";

export interface GiftPokemonResult {
  stacked: boolean;
  timesCaught: number;
  isInParty: boolean;
}

export interface PokemonDataSource {
  findUserPokemonByNameAndVariant(
    userId: number,
    name: string,
    isShiny: boolean,
  ): Promise<PokemonEntity | null>;
  updatePokemon(pokemon: PokemonEntity, data: Partial<PokemonEntity>): Promise<PokemonEntity>;
  createPokemon(pokemon: PokemonEntity, user?: UserEntity): Promise<PokemonEntity>;
  deletePokemon(target: PokemonEntity | number, userId?: number): Promise<boolean>;
  deletePokemonsBatch(pokemonIds: number[], userId: number): Promise<number>;
  tradePokemon(
    userA: UserEntity,
    pokemonA: PokemonEntity,
    userB: UserEntity,
    pokemonB: PokemonEntity,
  ): Promise<void>;
  giftPokemon(
    fromUser: UserEntity,
    pokemon: PokemonEntity,
    toUser: UserEntity,
  ): Promise<GiftPokemonResult>;
  setPokemonPartyStatus(
    pokemonId: number,
    isInParty: boolean,
    userId?: number,
  ): Promise<PokemonEntity>;
  swapPokemonPartyStatus(
    boxPokemonId: number,
    partyPokemonId: number,
    userId?: number,
  ): Promise<void>;
  applyPartyPreset(userId: number, pokemonIds: number[]): Promise<number[]>;
  countPokemons(): Promise<number>;
}
