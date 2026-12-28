import { describe, expect, it, vi } from "vitest";
import { PokeApiService } from "../../src/presentation/services/pokeapi.service.js";
import { PokemonEntity } from "../../src/domain/entities/pokemon.entity.js";

function makeRawPokemon(name: string, speciesName: string, id = 487) {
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

describe("PokeApiService form-suffixed species resolution", () => {
  it("resolves species name for form-suffixed legendaries in getPokemonCaptureRate", async () => {
    const service = new PokeApiService();
    const internal = service as unknown as {
      api: {
        getPokemonByName: ReturnType<typeof vi.fn>;
        getPokemonSpeciesByName: ReturnType<typeof vi.fn>;
      };
    };

    internal.api.getPokemonByName = vi
      .fn()
      .mockResolvedValue(makeRawPokemon("giratina-altered", "giratina", 487));
    internal.api.getPokemonSpeciesByName = vi.fn().mockImplementation(async (name: string) => {
      if (name !== "giratina") throw new Error("404 Not Found");
      return { capture_rate: 3 };
    });

    const rate = await service.getPokemonCaptureRate("giratina-altered");
    expect(rate).toBe(3);
    expect(internal.api.getPokemonSpeciesByName).toHaveBeenCalledWith("giratina");
  });

  it("evolves form-suffixed pre-evolutions and resolves default variety for form-suffixed evolutions", async () => {
    const service = new PokeApiService();
    const internal = service as unknown as {
      api: {
        getPokemonByName: ReturnType<typeof vi.fn>;
        getPokemonSpeciesByName: ReturnType<typeof vi.fn>;
      };
      evolution: {
        getEvolutionChainById: ReturnType<typeof vi.fn>;
      };
    };

    internal.api.getPokemonByName = vi.fn().mockImplementation(async (name: string) => {
      if (name === "pumpkaboo-average") {
        return makeRawPokemon("pumpkaboo-average", "pumpkaboo", 710);
      }
      if (name === "gourgeist-average") {
        return makeRawPokemon("gourgeist-average", "gourgeist", 711);
      }
      throw new Error(`404 Not Found: ${name}`);
    });

    internal.api.getPokemonSpeciesByName = vi.fn().mockImplementation(async (name: string) => {
      if (name === "pumpkaboo") {
        return {
          name: "pumpkaboo",
          evolution_chain: { url: "https://pokeapi.co/api/v2/evolution-chain/366/" },
          varieties: [{ is_default: true, pokemon: { name: "pumpkaboo-average" } }],
        };
      }
      if (name === "gourgeist") {
        return {
          name: "gourgeist",
          evolution_chain: { url: "https://pokeapi.co/api/v2/evolution-chain/366/" },
          varieties: [{ is_default: true, pokemon: { name: "gourgeist-average" } }],
        };
      }
      throw new Error(`404 Not Found: ${name}`);
    });

    internal.evolution.getEvolutionChainById = vi.fn().mockResolvedValue({
      chain: {
        species: { name: "pumpkaboo" },
        evolves_to: [{ species: { name: "gourgeist" }, evolves_to: [] }],
      },
    });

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
  });

  it("resolves base species queries and species lore in getPokedexEntry", async () => {
    const service = new PokeApiService();
    const internal = service as unknown as {
      api: {
        getPokemonByName: ReturnType<typeof vi.fn>;
        getPokemonById: ReturnType<typeof vi.fn>;
        getPokemonSpeciesByName: ReturnType<typeof vi.fn>;
      };
    };

    const rawGiratina = makeRawPokemon("giratina-altered", "giratina", 487);
    internal.api.getPokemonByName = vi.fn().mockImplementation(async (name: string) => {
      if (name === "giratina-altered") return rawGiratina;
      throw new Error(`404 Not Found: ${name}`);
    });
    internal.api.getPokemonById = vi.fn().mockResolvedValue(rawGiratina);
    internal.api.getPokemonSpeciesByName = vi.fn().mockImplementation(async (name: string) => {
      if (name !== "giratina") throw new Error(`404 Not Found: ${name}`);
      return {
        is_legendary: true,
        is_mythical: false,
        varieties: [{ is_default: true, pokemon: { name: "giratina-altered" } }],
        flavor_text_entries: [
          {
            language: { name: "en" },
            flavor_text: "A Pokémon that lives in the Distortion World.",
          },
        ],
      };
    });

    const byBaseName = await service.getPokedexEntry("giratina");
    expect(byBaseName).not.toBeNull();
    expect(byBaseName?.name).toBe("giratina-altered");
    expect(byBaseName?.isLegendary).toBe(true);
    expect(byBaseName?.flavorText).toContain("Distortion World");

    const byId = await service.getPokedexEntry(487);
    expect(byId?.isLegendary).toBe(true);
    expect(byId?.flavorText).toContain("Distortion World");
  });

  it("rejects hung PokéAPI requests after the configured requestTimeoutMs", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      const service = new PokeApiService({ requestTimeoutMs: 25 });
      const internal = service as unknown as {
        api: {
          getPokemonByName: ReturnType<typeof vi.fn>;
        };
      };

      internal.api.getPokemonByName = vi.fn().mockImplementation(() => new Promise(() => {}));

      await expect(service.createPokemon("pikachu")).rejects.toThrow(/timed out/i);
      expect(warnSpy).toHaveBeenCalled();
    } finally {
      warnSpy.mockRestore();
    }
  });

  it("resolves and caches evolution stage and legendary/mythical flags in getPokemonReleaseMetadata", async () => {
    const service = new PokeApiService();
    const internal = service as unknown as {
      api: {
        getPokemonSpeciesByName: ReturnType<typeof vi.fn>;
      };
      evolution: {
        getEvolutionChainById: ReturnType<typeof vi.fn>;
      };
    };

    internal.api.getPokemonSpeciesByName = vi.fn().mockImplementation(async (name: string) => {
      if (name === "charmander") {
        return {
          name: "charmander",
          is_legendary: false,
          is_mythical: false,
          evolves_from_species: null,
          evolution_chain: { url: "https://pokeapi.co/api/v2/evolution-chain/2/" },
        };
      }
      if (name === "charmeleon") {
        return {
          name: "charmeleon",
          is_legendary: false,
          is_mythical: false,
          evolves_from_species: { name: "charmander" },
          evolution_chain: { url: "https://pokeapi.co/api/v2/evolution-chain/2/" },
        };
      }
      if (name === "charizard") {
        return {
          name: "charizard",
          is_legendary: false,
          is_mythical: false,
          evolves_from_species: { name: "charmeleon" },
          evolution_chain: { url: "https://pokeapi.co/api/v2/evolution-chain/2/" },
        };
      }
      if (name === "mewtwo") {
        return {
          name: "mewtwo",
          is_legendary: true,
          is_mythical: false,
          evolves_from_species: null,
          evolution_chain: { url: "https://pokeapi.co/api/v2/evolution-chain/77/" },
        };
      }
      if (name === "mew") {
        return {
          name: "mew",
          is_legendary: false,
          is_mythical: true,
          evolves_from_species: null,
          evolution_chain: { url: "https://pokeapi.co/api/v2/evolution-chain/78/" },
        };
      }
      throw new Error(`404: ${name}`);
    });

    internal.evolution.getEvolutionChainById = vi.fn().mockResolvedValue({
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

    // Base stage fast-path skips evolution chain lookup
    const base = await service.getPokemonReleaseMetadata("charmander");
    expect(base).toEqual({ evolutionStage: 0, isLegendary: false, isMythical: false });
    expect(internal.evolution.getEvolutionChainById).not.toHaveBeenCalled();

    // Stage 1 loads and indexes the full chain once; Stage 2 reuses cached chain stages
    const stage1 = await service.getPokemonReleaseMetadata("charmeleon");
    expect(stage1).toEqual({ evolutionStage: 1, isLegendary: false, isMythical: false });
    expect(internal.evolution.getEvolutionChainById).toHaveBeenCalledTimes(1);

    const stage2 = await service.getPokemonReleaseMetadata("charizard");
    expect(stage2).toEqual({ evolutionStage: 2, isLegendary: false, isMythical: false });
    expect(internal.evolution.getEvolutionChainById).toHaveBeenCalledTimes(1);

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
    const callsBeforeCache = internal.api.getPokemonSpeciesByName.mock.calls.length;
    const map = await service.getReleaseMetadataMap(["mewtwo", "MEWTWO", "charizard", "unknown"]);
    expect(map.get("mewtwo")?.isLegendary).toBe(true);
    expect(map.get("charizard")?.evolutionStage).toBe(2);
    expect(map.get("unknown")).toEqual({
      evolutionStage: 0,
      isLegendary: false,
      isMythical: false,
    });
    // Cached entries did not re-hit PokeAPI; only "unknown" triggered a lookup
    expect(internal.api.getPokemonSpeciesByName.mock.calls.length).toBe(callsBeforeCache + 1);
  });
});
