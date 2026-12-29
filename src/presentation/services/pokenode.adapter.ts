import {
  MainClient,
  MemoryCache,
  PokenodeError,
  type EvolutionChain,
  type FetchLike,
  type Logger,
} from "pokenode-ts";

import { logWarn } from "../../features/common/logger.js";

/**
 * Minimal, SDK-agnostic PokéAPI payload contracts consumed by `PokeApiService`.
 *
 * Keeping these independent from `pokenode-ts` allows swapping the underlying
 * HTTP/SDK implementation without touching business or presentation logic.
 */
export interface RawPokemonData {
  id: number;
  name: string;
  height: number;
  weight: number;
  species?: { name: string; url?: string } | null | undefined;
  types: Array<{ type: { name: string } }>;
  abilities: Array<{ ability?: { name: string } | null | undefined }>;
  stats: Array<{ base_stat: number; stat: { name: string } }>;
  sprites: {
    front_default: string | null;
    front_shiny: string | null;
    back_default: string | null;
    back_shiny: string | null;
    other?: {
      "official-artwork"?: {
        front_default?: string | null | undefined;
      };
    };
  };
}

export interface RawPokemonSpeciesData {
  name: string;
  capture_rate?: number | null | undefined;
  is_legendary: boolean;
  is_mythical: boolean;
  evolves_from_species: { name: string } | null;
  evolution_chain?: { url: string } | null | undefined;
  varieties?: Array<{ is_default: boolean; pokemon?: { name: string } | null | undefined }>;
  flavor_text_entries: Array<{
    flavor_text: string;
    language: { name: string };
  }>;
}

export interface RawEvolutionChainLink {
  species: { name: string };
  evolves_to: RawEvolutionChainLink[];
}

export interface RawEvolutionChainData {
  chain: RawEvolutionChainLink;
}

export interface PokeApiClientPort {
  getPokemonByName(name: string): Promise<RawPokemonData>;
  getPokemonById(id: number): Promise<RawPokemonData>;
  getPokemonSpeciesByName(name: string): Promise<RawPokemonSpeciesData>;
  getEvolutionChainByUrl(url: string): Promise<RawEvolutionChainData>;
  isNotFoundError(error: unknown): boolean;
}

export interface PokenodeAdapterOptions {
  cacheTtlMs?: number | undefined;
  maxCacheEntries?: number | undefined;
  requestTimeoutMs?: number | undefined;
  fetch?: FetchLike | undefined;
}

const DEFAULT_CACHE_TTL_MS = 60 * 60 * 1000;
const DEFAULT_MAX_CACHE_ENTRIES = 1_500;
const DEFAULT_REQUEST_TIMEOUT_MS = 8_000;

function createTimeoutFetch(timeoutMs: number, baseFetch: FetchLike = globalThis.fetch): FetchLike {
  if (timeoutMs <= 0) return baseFetch;

  return (input, init) => {
    const timeoutSignal = AbortSignal.timeout(timeoutMs);
    const signal = init?.signal ? AbortSignal.any([init.signal, timeoutSignal]) : timeoutSignal;
    return baseFetch(input, { ...init, signal });
  };
}

function createErrorLogger(): Logger {
  return {
    debug() {
      // Keep normal request/response traffic silent
    },
    error({ url, error }) {
      if (PokenodeError.isPokenodeError(error) && error.status === 404) {
        return;
      }
      logWarn("pokeapi.error", {
        url,
        status: PokenodeError.isPokenodeError(error) ? error.status : undefined,
        error: error instanceof Error ? error.message : String(error),
      });
    },
  };
}

/**
 * `pokenode-ts` implementation of `PokeApiClientPort`.
 */
export class PokenodeClientAdapter implements PokeApiClientPort {
  private readonly client: MainClient;

  constructor(options: PokenodeAdapterOptions = {}) {
    const cache = new MemoryCache({
      ttl: options.cacheTtlMs ?? DEFAULT_CACHE_TTL_MS,
      maxEntries: options.maxCacheEntries ?? DEFAULT_MAX_CACHE_ENTRIES,
    });
    const timeoutMs = options.requestTimeoutMs ?? DEFAULT_REQUEST_TIMEOUT_MS;
    const timeoutFetch = createTimeoutFetch(timeoutMs, options.fetch);

    this.client = new MainClient({
      cache,
      fetch: timeoutFetch,
      logger: createErrorLogger(),
    });
  }

  public async getPokemonByName(name: string): Promise<RawPokemonData> {
    return this.client.pokemon.getPokemonByName(name);
  }

  public async getPokemonById(id: number): Promise<RawPokemonData> {
    return this.client.pokemon.getPokemonById(id);
  }

  public async getPokemonSpeciesByName(name: string): Promise<RawPokemonSpeciesData> {
    return this.client.pokemon.getPokemonSpeciesByName(name);
  }

  public async getEvolutionChainByUrl(url: string): Promise<RawEvolutionChainData> {
    return this.client.utility.getResourceByUrl<EvolutionChain>(url);
  }

  public isNotFoundError(error: unknown): boolean {
    return PokenodeError.isPokenodeError(error) && error.status === 404;
  }
}
