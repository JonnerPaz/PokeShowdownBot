// ---------------------------------------------------------------------------
// Core Game Rules (shared across domain, infrastructure, features, and web)
// ---------------------------------------------------------------------------

/** Total National Pokédex species count supported for wild spawns (Gen 1–9). */
export const TOTAL_OF_POKEMON = 1025;
/** Maximum number of Pokémon allowed in a trainer's active battle party. */
export const MAX_PKMN_PARTY = 6;
/** Maximum distinct species/shiny variants a trainer can own across party + PC Box. */
export const MAX_USER_POKEMONS = 100;
/** Default duplicate catches required to evolve a Pokémon (configurable per group). */
export const EVOLVE_CAP = 3;
/** Default duplicate catches required to convert a Pokémon to shiny (configurable per group). */
export const SHINY_CAP = 10;
/** Natural wild shiny odds expressed as `1 / SHINY_ODDS` (~0.195%). */
export const SHINY_ODDS = 512;
