import { PokemonBuilder } from "../../domain/entities/PokemonBuilder.entity.js";
import { SHINY_ODDS, TOTAL_OF_POKEMON } from "../../domain/data/constants.js";
import { PokemonEntity } from "../../domain/entities/pokemon.entity.js";
import {
  PokenodeClientAdapter,
  type PokeApiClientPort,
  type PokenodeAdapterOptions,
  type RawEvolutionChainLink,
  type RawPokemonData,
  type RawPokemonSpeciesData,
} from "./pokenode.adapter.js";

interface EncounterConfig {
  shinyOdds: number;
  spawnPoolSize: number;
}

export interface BasePokemonStats {
  hp: number;
  attack: number;
  defense: number;
  specialAttack: number;
  specialDefense: number;
  speed: number;
}

export interface PokedexEntryData {
  id: number;
  name: string;
  types: string[];
  heightM: number;
  weightKg: number;
  ability: string;
  flavorText: string;
  spriteUrl: string;
  stats: BasePokemonStats;
  isLegendary: boolean;
  isMythical: boolean;
}

export interface PokemonReleaseMetadata {
  evolutionStage: 0 | 1 | 2;
  isLegendary: boolean;
  isMythical: boolean;
}

export const DEFAULT_POKEMON_RELEASE_METADATA: PokemonReleaseMetadata = {
  evolutionStage: 0,
  isLegendary: false,
  isMythical: false,
};

export interface PokeApiServiceOptions {
  requestTimeoutMs?: number | undefined;
  client?: PokeApiClientPort | undefined;
  adapterOptions?: PokenodeAdapterOptions | undefined;
}

export class PokeApiService {
  /**
   * Upper bound on in-memory metadata caches so arbitrary/misspelled query
   * strings cannot grow the maps indefinitely over long-running uptime.
   */
  private static readonly MAX_METADATA_CACHE_ENTRIES = 1_500;
  private readonly client: PokeApiClientPort;
  private readonly encounterConfig: EncounterConfig;
  private readonly releaseMetadataCache = new Map<string, PokemonReleaseMetadata>();
  private readonly evolutionStageCache = new Map<string, 0 | 1 | 2>();

  constructor(options: PokeApiServiceOptions = {}) {
    this.client =
      options.client ??
      new PokenodeClientAdapter({
        ...options.adapterOptions,
        requestTimeoutMs: options.requestTimeoutMs ?? options.adapterOptions?.requestTimeoutMs,
      });
    this.encounterConfig = PokeApiService.resolveEncounterConfig();
  }

  public async createStarterPokemon(): Promise<[PokemonEntity, PokemonEntity, PokemonEntity]> {
    const starterList = [
      "bulbasaur",
      "charmander",
      "squirtle",
      "chikorita",
      "cyndaquil",
      "totodile",
      "treecko",
      "torchic",
      "mudkip",
      "turtwig",
      "chimchar",
      "piplup",
      "snivy",
      "tepig",
      "oshawott",
      "chespin",
      "fennekin",
      "froakie",
      "rowlet",
      "litten",
      "popplio",
    ];

    const uniqueNames = new Set<string>();
    const SELECTION_SIZE = 3;
    while (uniqueNames.size < SELECTION_SIZE) {
      const pokemonName = this.randomizer(starterList);
      if (typeof pokemonName === "string" && !uniqueNames.has(pokemonName)) {
        uniqueNames.add(pokemonName);
      }
    }

    const [p1, p2, p3] = [...uniqueNames].map((name) => this.createPokemon(name));
    const [starter, starter2, starter3] = (await Promise.all([p1, p2, p3])) as [
      PokemonEntity,
      PokemonEntity,
      PokemonEntity,
    ];

    return [starter, starter2, starter3];
  }

  public async createPokemon(pokemon?: string | number): Promise<PokemonEntity> {
    if (pokemon && typeof pokemon === "string") {
      const requestPokemon = await this.client.getPokemonByName(pokemon);
      return this.buildPokemon(requestPokemon);
    }

    if (pokemon && typeof pokemon === "number") {
      const requestPokemon = await this.client.getPokemonById(pokemon);
      return this.buildPokemon(requestPokemon);
    }

    const randomId = this.randomizer() as number;
    const requestPokemon = await this.client.getPokemonById(randomId);
    return this.buildPokemon(requestPokemon, this.rollForShiny());
  }

  public async evolvePokemon(pokemon: PokemonEntity): Promise<PokemonEntity> {
    const pokemonToEvolve = await this.resolveSpecies(pokemon.name);
    if (!pokemonToEvolve.evolution_chain?.url) {
      return pokemon;
    }

    const { chain } = await this.client.getEvolutionChainByUrl(pokemonToEvolve.evolution_chain.url);
    const currentSpeciesName = pokemonToEvolve.name;

    let nextSpeciesName: string | undefined;

    if (currentSpeciesName === chain.species.name || pokemon.name === chain.species.name) {
      if (chain.evolves_to.length > 0) {
        const branch = chain.evolves_to[Math.floor(Math.random() * chain.evolves_to.length)];
        nextSpeciesName = branch?.species.name;
      }
    } else {
      const currentBranch = chain.evolves_to.find(
        (e) => e.species.name === currentSpeciesName || e.species.name === pokemon.name,
      );
      if (currentBranch && currentBranch.evolves_to.length > 0) {
        const nextBranch =
          currentBranch.evolves_to[Math.floor(Math.random() * currentBranch.evolves_to.length)];
        nextSpeciesName = nextBranch?.species.name;
      }
    }

    if (!nextSpeciesName) {
      return pokemon;
    }

    const targetVarietyName = await this.resolveDefaultVarietyName(nextSpeciesName);
    return await this.createPokemon(targetVarietyName);
  }

  /**
   * Extracts normalized base stats directly from an already-fetched PokéAPI
   * payload so callers like `getPokedexEntry` avoid a second lookup.
   */
  private extractBaseStats(pokemon: RawPokemonData, fallback: BasePokemonStats): BasePokemonStats {
    const statsMap = new Map<string, number>();
    for (const s of pokemon.stats) {
      statsMap.set(s.stat.name, s.base_stat);
    }

    return {
      hp: statsMap.get("hp") ?? fallback.hp,
      attack: statsMap.get("attack") ?? fallback.attack,
      defense: statsMap.get("defense") ?? fallback.defense,
      specialAttack: statsMap.get("special-attack") ?? fallback.specialAttack,
      specialDefense: statsMap.get("special-defense") ?? fallback.specialDefense,
      speed: statsMap.get("speed") ?? fallback.speed,
    };
  }

  public async getPokemonBaseStats(name: string): Promise<BasePokemonStats> {
    const fallbackStats: BasePokemonStats = {
      hp: 60,
      attack: 60,
      defense: 60,
      specialAttack: 60,
      specialDefense: 60,
      speed: 60,
    };

    try {
      const pokemon = await this.client.getPokemonByName(name.toLowerCase());
      return this.extractBaseStats(pokemon, fallbackStats);
    } catch {
      return fallbackStats;
    }
  }

  public async getPokedexEntry(
    pokemonNameOrId: string | number,
    locale: "en" | "es" = "en",
  ): Promise<PokedexEntryData | null> {
    try {
      const query =
        typeof pokemonNameOrId === "string"
          ? pokemonNameOrId.trim().toLowerCase()
          : pokemonNameOrId;
      let pokemon: RawPokemonData;
      if (typeof query === "string") {
        try {
          pokemon = await this.client.getPokemonByName(query);
        } catch (error) {
          if (!this.client.isNotFoundError(error)) {
            throw error;
          }
          const defaultVariety = await this.resolveDefaultVarietyName(query);
          pokemon = await this.client.getPokemonByName(defaultVariety);
        }
      } else {
        pokemon = await this.client.getPokemonById(query);
      }

      const stats = this.extractBaseStats(pokemon, {
        hp: 60,
        attack: 60,
        defense: 60,
        specialAttack: 60,
        specialDefense: 60,
        speed: 60,
      });

      let flavorText =
        locale === "es" ? "Sin datos de Pokédex registrados." : "No Pokédex data recorded.";
      let isLegendary = false;
      let isMythical = false;

      try {
        const speciesName = pokemon.species?.name ?? pokemon.name;
        const species = await this.client.getPokemonSpeciesByName(speciesName);
        isLegendary = species.is_legendary;
        isMythical = species.is_mythical;
        const preferredEntry =
          species.flavor_text_entries.find((entry) => entry.language.name === locale) ??
          species.flavor_text_entries.find((entry) => entry.language.name === "en");
        if (preferredEntry?.flavor_text) {
          flavorText = preferredEntry.flavor_text.replace(/[\n\f]/g, " ").trim();
        }
      } catch {
        // species lookup fallback
      }

      const spriteUrl =
        pokemon.sprites.other?.["official-artwork"]?.front_default ??
        pokemon.sprites.front_default ??
        "";

      return {
        id: pokemon.id,
        name: pokemon.name,
        types: pokemon.types.map((t) => t.type.name),
        heightM: pokemon.height / 10,
        weightKg: pokemon.weight / 10,
        ability: pokemon.abilities[0]?.ability?.name ?? "unknown",
        flavorText,
        spriteUrl,
        stats,
        isLegendary,
        isMythical,
      };
    } catch {
      return null;
    }
  }

  public async getPokemonCaptureRate(name: string): Promise<number> {
    try {
      const species = await this.resolveSpecies(name);
      return species.capture_rate ?? 120;
    } catch {
      return 120;
    }
  }

  public async getPokemonReleaseMetadata(name: string): Promise<PokemonReleaseMetadata> {
    const normalized = name.trim().toLowerCase();
    if (!normalized) {
      return { ...DEFAULT_POKEMON_RELEASE_METADATA };
    }

    const cached = this.releaseMetadataCache.get(normalized);
    if (cached) {
      return cached;
    }

    try {
      const species = await this.resolveSpecies(normalized);
      const isLegendary = Boolean(species.is_legendary);
      const isMythical = Boolean(species.is_mythical);
      let evolutionStage: 0 | 1 | 2 = 0;

      if (species.evolves_from_species !== null) {
        const cachedStage =
          this.evolutionStageCache.get(species.name) ?? this.evolutionStageCache.get(normalized);
        if (cachedStage !== undefined) {
          evolutionStage = cachedStage;
        } else if (species.evolution_chain?.url) {
          const { chain } = await this.client.getEvolutionChainByUrl(species.evolution_chain.url);
          this.indexEvolutionChainStages(chain, 0);
          evolutionStage =
            this.evolutionStageCache.get(species.name) ??
            this.evolutionStageCache.get(normalized) ??
            1;
        } else {
          evolutionStage = 1;
        }
      }

      const metadata: PokemonReleaseMetadata = { evolutionStage, isLegendary, isMythical };
      this.setBoundedCacheEntry(this.releaseMetadataCache, normalized, metadata);
      this.setBoundedCacheEntry(this.releaseMetadataCache, species.name, metadata);
      return metadata;
    } catch {
      return { ...DEFAULT_POKEMON_RELEASE_METADATA };
    }
  }

  public async getReleaseMetadataMap(
    names: string[],
  ): Promise<Map<string, PokemonReleaseMetadata>> {
    const result = new Map<string, PokemonReleaseMetadata>();
    const unique = [...new Set(names.map((n) => n.trim().toLowerCase()).filter(Boolean))];
    const CHUNK_SIZE = 5;

    for (let i = 0; i < unique.length; i += CHUNK_SIZE) {
      const chunk = unique.slice(i, i + CHUNK_SIZE);
      const entries = await Promise.all(
        chunk.map(async (name) => [name, await this.getPokemonReleaseMetadata(name)] as const),
      );
      for (const [name, meta] of entries) {
        result.set(name, meta);
      }
    }

    return result;
  }

  private setBoundedCacheEntry<V>(cache: Map<string, V>, key: string, value: V): void {
    if (!cache.has(key) && cache.size >= PokeApiService.MAX_METADATA_CACHE_ENTRIES) {
      const oldestKey = cache.keys().next().value;
      if (oldestKey !== undefined) {
        cache.delete(oldestKey);
      }
    }
    cache.set(key, value);
  }

  private indexEvolutionChainStages(node: RawEvolutionChainLink, depth: number): void {
    const clamped: 0 | 1 | 2 = depth <= 0 ? 0 : depth === 1 ? 1 : 2;
    this.evolutionStageCache.set(node.species.name, clamped);
    for (const child of node.evolves_to) {
      this.indexEvolutionChainStages(child, depth + 1);
    }
  }

  private async resolveSpecies(name: string): Promise<RawPokemonSpeciesData> {
    const normalized = name.trim().toLowerCase();
    try {
      return await this.client.getPokemonSpeciesByName(normalized);
    } catch (error) {
      if (!this.client.isNotFoundError(error)) {
        throw error;
      }
      const apiPokemon = await this.client.getPokemonByName(normalized);
      const speciesName = apiPokemon.species?.name ?? normalized;
      return await this.client.getPokemonSpeciesByName(speciesName);
    }
  }

  private async resolveDefaultVarietyName(speciesName: string): Promise<string> {
    const normalized = speciesName.trim().toLowerCase();
    try {
      const species = await this.client.getPokemonSpeciesByName(normalized);
      return species.varieties?.find((v) => v.is_default)?.pokemon?.name ?? normalized;
    } catch {
      return normalized;
    }
  }

  /**
   * Rolls a random number to determine if the pokemon is shiny
   */
  private rollForShiny(): boolean {
    return Math.floor(Math.random() * this.encounterConfig.shinyOdds) === 0;
  }

  private buildPokemon(pokemon: RawPokemonData, isShiny = false): PokemonEntity {
    const builder = new PokemonBuilder();
    const frontDefault =
      pokemon.sprites.other?.["official-artwork"]?.front_default ??
      pokemon.sprites.front_default ??
      "";
    const frontShiny = pokemon.sprites.front_shiny ?? frontDefault;
    const backDefault = pokemon.sprites.back_default ?? frontDefault;
    const backShiny = pokemon.sprites.back_shiny ?? frontShiny;

    return builder
      .setName(pokemon.name)
      .setTypes(pokemon.types.map((type) => type.type.name))
      .setAbility(pokemon.abilities[0]?.ability?.name ?? "unknown")
      .setShiny(isShiny)
      .setSprite({
        frontShiny,
        frontDefault,
        backShiny,
        backDefault,
      })
      .build();
  }

  private randomizer<T>(array?: T[]): T | number {
    if (Array.isArray(array) && array.length > 0) {
      return array.at(Math.floor(Math.random() * array.length)) ?? 0;
    }
    return Math.floor(Math.random() * this.encounterConfig.spawnPoolSize + 1);
  }

  private static resolveEncounterConfig(): EncounterConfig {
    return {
      shinyOdds: PokeApiService.readPositiveInt(process.env.SHINY_ODDS, SHINY_ODDS),
      spawnPoolSize: PokeApiService.readPositiveInt(process.env.SPAWN_POOL_SIZE, TOTAL_OF_POKEMON),
    };
  }

  private static readPositiveInt(raw: string | undefined, fallback: number): number {
    if (raw === undefined) return fallback;
    const parsed = Number(raw);
    return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
  }
}
