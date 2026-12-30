import type { PokemonEntity } from "../entities/pokemon.entity.js";

/** Battle level derived from how many times a Pokémon species has been caught. */
export function getPokemonLevel(timesCaught: number): number {
  return Math.min(100, 20 + timesCaught * 5);
}

/** Returns the shiny or standard front sprite URL for a Pokémon entity. */
export function getPokemonFrontSprite(pokemon: Pick<PokemonEntity, "isShiny" | "sprites">): string {
  return pokemon.isShiny ? pokemon.sprites.frontShiny : pokemon.sprites.frontDefault;
}
