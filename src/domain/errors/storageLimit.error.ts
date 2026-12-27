export class PokemonStorageFullError extends Error {
  public readonly maxPokemons: number;

  constructor(maxPokemons: number) {
    super(`Pokemon storage limit reached (${maxPokemons}/${maxPokemons})`);
    this.name = "PokemonStorageFullError";
    this.maxPokemons = maxPokemons;
  }
}
