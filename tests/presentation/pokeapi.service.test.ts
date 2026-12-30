import { describe, expect, it, vi } from "vitest";

import { PokemonEntity } from "../../src/domain/entities/pokemon.entity.js";
import { PokeApiService } from "../../src/infrastructure/pokeapi/pokeapi.service.js";
import {
  type PokeApiClientPort,
  PokenodeClientAdapter,
  type RawPokemonData,
  type RawPokemonSpeciesData,
} from "../../src/infrastructure/pokeapi/pokenode.adapter.js";

class MockNotFoundError extends Error {
  public readonly status = 404;
  constructor(message = "404 Not Found") {
    super(message);
  }
}

function makeRawPokemon(name: string, speciesName: string, id = 487): RawPokemonData {
  return {
    id,
    name,
    height: 45,
    weight: 7500,
    species: { name: speciesName, url: `https://pokeapi.co/api/v2/pokemon-species/${id}/` },
    types: [{ type: { name: "ghost" } }, { type: { name: "dragon" } }],
    abilities: [{ ability: { name: "pressure" } }],
    stats: [
      { stat: { name: "hp" }, base_stat: 150 },
      { stat: { name: "attack" }, base_stat: 100 },
      { stat: { name: "defense" }, base_stat: 120 },
      { stat: { name: "special-attack" }, base_stat: 100 },
      { stat: { name: "special-defense" }, base_stat: 120 },
      { stat: { name: "speed" }, base_stat: 90 },
    ],
    sprites: {
      front_default: `https://example.com/${name}.png`,
      front_shiny: `https://example.com/${name}-shiny.png`,
      back_default: `https://example.com/${name}-back.png`,
      back_shiny: `https://example.com/${name}-back-shiny.png`,
      other: {
        "official-artwork": {
          front_default: `https://example.com/${name}-art.png`,
        },
      },
    },
  };
}

function makeSpecies(
  overrides: Partial<RawPokemonSpeciesData> & { name: string },
): RawPokemonSpeciesData {
  return {
    capture_rate: 45,
    is_legendary: false,
    is_mythical: false,
    evolves_from_species: null,
    evolution_chain: null,
    varieties: [],
    flavor_text_entries: [],
    ...overrides,
  };
}

function createMockClient(overrides: Partial<PokeApiClientPort> = {}): {
  client: PokeApiClientPort;
  getPokemonByName: ReturnType<typeof vi.fn>;
  getPokemonById: ReturnType<typeof vi.fn>;
  getPokemonSpeciesByName: ReturnType<typeof vi.fn>;
  getEvolutionChainByUrl: ReturnType<typeof vi.fn>;
} {
  const getPokemonByName = vi.fn();
  const getPokemonById = vi.fn();
  const getPokemonSpeciesByName = vi.fn();
  const getEvolutionChainByUrl = vi.fn();

  const client: PokeApiClientPort = {
    getPokemonByName,
    getPokemonById,
    getPokemonSpeciesByName,
    getEvolutionChainByUrl,
    isNotFoundError: (err) => err instanceof MockNotFoundError,
    ...overrides,
  };

  return {
    client,
    getPokemonByName,
    getPokemonById,
    getPokemonSpeciesByName,
    getEvolutionChainByUrl,
  };
}

describe("PokeApiService via PokeApiClientPort", () => {
  it("resolves species name for form-suffixed legendaries on 404 in getPokemonCaptureRate", async () => {
    const mocks = createMockClient();
    mocks.getPokemonByName.mockResolvedValue(makeRawPokemon("giratina-altered", "giratina", 487));
    mocks.getPokemonSpeciesByName.mockImplementation(async (name: string) => {
      if (name !== "giratina") throw new MockNotFoundError();
      return makeSpecies({ name: "giratina", capture_rate: 3 });
    });

    const service = new PokeApiService({ client: mocks.client });
    const rate = await service.getPokemonCaptureRate("giratina-altered");

    expect(rate).toBe(3);
    expect(mocks.getPokemonSpeciesByName).toHaveBeenCalledWith("giratina");
  });

  it("fails fast without fallback lookup when species request fails with non-404 error", async () => {
    const mocks = createMockClient();
    mocks.getPokemonSpeciesByName.mockRejectedValue(new Error("503 Service Unavailable"));

    const service = new PokeApiService({ client: mocks.client });
    const rate = await service.getPokemonCaptureRate("giratina-altered");

    expect(rate).toBe(120);
    expect(mocks.getPokemonByName).not.toHaveBeenCalled();
  });

  it("evolves form-suffixed pre-evolutions via getEvolutionChainByUrl", async () => {
    const mocks = createMockClient();
    const chainUrl = "https://pokeapi.co/api/v2/evolution-chain/366/";

    mocks.getPokemonByName.mockImplementation(async (name: string) => {
      if (name === "pumpkaboo-average") {
        return makeRawPokemon("pumpkaboo-average", "pumpkaboo", 710);
      }
      if (name === "gourgeist-average") {
        return makeRawPokemon("gourgeist-average", "gourgeist", 711);
      }
      throw new MockNotFoundError(`404: ${name}`);
    });

    mocks.getPokemonSpeciesByName.mockImplementation(async (name: string) => {
      if (name === "pumpkaboo") {
        return makeSpecies({
          name: "pumpkaboo",
          evolution_chain: { url: chainUrl },
          varieties: [{ is_default: true, pokemon: { name: "pumpkaboo-average" } }],
        });
      }
      if (name === "gourgeist") {
        return makeSpecies({
          name: "gourgeist",
          evolution_chain: { url: chainUrl },
          varieties: [{ is_default: true, pokemon: { name: "gourgeist-average" } }],
        });
      }
      throw new MockNotFoundError(`404: ${name}`);
    });

    mocks.getEvolutionChainByUrl.mockResolvedValue({
      chain: {
        species: { name: "pumpkaboo" },
        evolves_to: [{ species: { name: "gourgeist" }, evolves_to: [] }],
      },
    });

    const service = new PokeApiService({ client: mocks.client });
    const pumpkaboo = new PokemonEntity({
      id: 1,
      name: "pumpkaboo-average",
      types: ["ghost", "grass"],
      ability: "pickup",
      isShiny: false,
      sprites: {
        frontDefault: "https://example.com/pumpkaboo.png",
        frontShiny: "https://example.com/pumpkaboo-shiny.png",
        backDefault: "https://example.com/pumpkaboo-back.png",
        backShiny: "https://example.com/pumpkaboo-back-shiny.png",
      },
      timesCaught: 5,
    });

    const evolved = await service.evolvePokemon(pumpkaboo);
    expect(evolved.name).toBe("gourgeist-average");
    expect(mocks.getEvolutionChainByUrl).toHaveBeenCalledWith(chainUrl);
  });

  it("resolves localized EN/ES flavor text and base species queries in getPokedexEntry", async () => {
    const mocks = createMockClient();
    const rawGiratina = makeRawPokemon("giratina-altered", "giratina", 487);

    mocks.getPokemonByName.mockImplementation(async (name: string) => {
      if (name === "giratina-altered") return rawGiratina;
      throw new MockNotFoundError(`404: ${name}`);
    });
    mocks.getPokemonById.mockResolvedValue(rawGiratina);
    mocks.getPokemonSpeciesByName.mockImplementation(async (name: string) => {
      if (name !== "giratina") throw new MockNotFoundError(`404: ${name}`);
      return makeSpecies({
        name: "giratina",
        is_legendary: true,
        varieties: [{ is_default: true, pokemon: { name: "giratina-altered" } }],
        flavor_text_entries: [
          {
            language: { name: "en" },
            flavor_text: "A Pokémon that lives in the Distortion World.",
          },
          {
            language: { name: "es" },
            flavor_text: "Vive en el Mundo Distorsión.",
          },
        ],
      });
    });

    const service = new PokeApiService({ client: mocks.client });

    const enEntry = await service.getPokedexEntry("giratina", "en");
    expect(enEntry?.name).toBe("giratina-altered");
    expect(enEntry?.isLegendary).toBe(true);
    expect(enEntry?.flavorText).toContain("Distortion World");

    const esEntry = await service.getPokedexEntry(487, "es");
    expect(esEntry?.flavorText).toContain("Mundo Distorsión");
  });

  it("resolves and caches evolution stage and legendary/mythical flags in getPokemonReleaseMetadata", async () => {
    const mocks = createMockClient();
    const chainUrl = "https://pokeapi.co/api/v2/evolution-chain/2/";

    mocks.getPokemonSpeciesByName.mockImplementation(async (name: string) => {
      if (name === "charmander") {
        return makeSpecies({
          name: "charmander",
          evolution_chain: { url: chainUrl },
        });
      }
      if (name === "charmeleon") {
        return makeSpecies({
          name: "charmeleon",
          evolves_from_species: { name: "charmander" },
          evolution_chain: { url: chainUrl },
        });
      }
      if (name === "charizard") {
        return makeSpecies({
          name: "charizard",
          evolves_from_species: { name: "charmeleon" },
          evolution_chain: { url: chainUrl },
        });
      }
      if (name === "mewtwo") {
        return makeSpecies({ name: "mewtwo", is_legendary: true });
      }
      if (name === "mew") {
        return makeSpecies({ name: "mew", is_mythical: true });
      }
      throw new MockNotFoundError(`404: ${name}`);
    });

    mocks.getPokemonByName.mockRejectedValue(new MockNotFoundError("404"));
    mocks.getEvolutionChainByUrl.mockResolvedValue({
      chain: {
        species: { name: "charmander" },
        evolves_to: [
          {
            species: { name: "charmeleon" },
            evolves_to: [{ species: { name: "charizard" }, evolves_to: [] }],
          },
        ],
      },
    });

    const service = new PokeApiService({ client: mocks.client });

    // Base stage fast-path skips evolution chain lookup
    const base = await service.getPokemonReleaseMetadata("charmander");
    expect(base).toEqual({ evolutionStage: 0, isLegendary: false, isMythical: false });
    expect(mocks.getEvolutionChainByUrl).not.toHaveBeenCalled();

    // Stage 1 loads and indexes the full chain once; Stage 2 reuses cached chain stages
    const stage1 = await service.getPokemonReleaseMetadata("charmeleon");
    expect(stage1).toEqual({ evolutionStage: 1, isLegendary: false, isMythical: false });
    expect(mocks.getEvolutionChainByUrl).toHaveBeenCalledTimes(1);

    const stage2 = await service.getPokemonReleaseMetadata("charizard");
    expect(stage2).toEqual({ evolutionStage: 2, isLegendary: false, isMythical: false });
    expect(mocks.getEvolutionChainByUrl).toHaveBeenCalledTimes(1);

    // Legendary & Mythical detection
    expect(await service.getPokemonReleaseMetadata("mewtwo")).toEqual({
      evolutionStage: 0,
      isLegendary: true,
      isMythical: false,
    });
    expect(await service.getPokemonReleaseMetadata("mew")).toEqual({
      evolutionStage: 0,
      isLegendary: false,
      isMythical: true,
    });

    // Batch lookup deduplicates and falls back safely on unknown species
    const callsBeforeCache = mocks.getPokemonSpeciesByName.mock.calls.length;
    const map = await service.getReleaseMetadataMap(["mewtwo", "MEWTWO", "charizard", "unknown"]);
    expect(map.get("mewtwo")?.isLegendary).toBe(true);
    expect(map.get("charizard")?.evolutionStage).toBe(2);
    expect(map.get("unknown")).toEqual({
      evolutionStage: 0,
      isLegendary: false,
      isMythical: false,
    });
    expect(mocks.getPokemonSpeciesByName.mock.calls.length).toBe(callsBeforeCache + 1);
  });
});

describe("PokenodeClientAdapter", () => {
  it("aborts hung HTTP requests via AbortSignal.timeout and logs non-404 errors", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      const hungFetch: typeof fetch = (_input, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            reject(init.signal?.reason ?? new Error("Request aborted"));
          });
        });

      const adapter = new PokenodeClientAdapter({
        requestTimeoutMs: 25,
        fetch: hungFetch,
      });

      await expect(adapter.getPokemonByName("pikachu")).rejects.toThrow();
      expect(warnSpy).toHaveBeenCalled();
    } finally {
      warnSpy.mockRestore();
    }
  });

  it("identifies 404 PokenodeError without noisy error logging, and distinguishes 503", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      const statusFetch: typeof fetch = async (input) => {
        const url = String(input);
        if (url.includes("missingno")) {
          return new Response("Not Found", { status: 404, statusText: "Not Found" });
        }
        return new Response("Unavailable", { status: 503, statusText: "Service Unavailable" });
      };

      const adapter = new PokenodeClientAdapter({ fetch: statusFetch });

      let err404: unknown;
      try {
        await adapter.getPokemonByName("missingno");
      } catch (err) {
        err404 = err;
      }
      expect(adapter.isNotFoundError(err404)).toBe(true);
      expect(warnSpy).not.toHaveBeenCalled();

      let err503: unknown;
      try {
        await adapter.getPokemonByName("pikachu");
      } catch (err) {
        err503 = err;
      }
      expect(adapter.isNotFoundError(err503)).toBe(false);
      expect(warnSpy).toHaveBeenCalledTimes(1);
    } finally {
      warnSpy.mockRestore();
    }
  });
});
