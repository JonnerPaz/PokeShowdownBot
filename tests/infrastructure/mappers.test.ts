import { describe, expect, it } from "vitest";

import { extractSprites, hydratePokemonRow } from "../../src/infrastructure/datasource/mappers.js";

describe("datasource mappers", () => {
  it("extracts sprite URLs directly into a fresh plain object", () => {
    const raw = {
      frontDefault: "https://example.com/front.png",
      backDefault: "https://example.com/back.png",
      frontShiny: "https://example.com/front-shiny.png",
      backShiny: "https://example.com/back-shiny.png",
      extraIgnored: "should-not-leak",
    };

    const sprites = extractSprites(raw);
    expect(sprites).toEqual({
      frontDefault: "https://example.com/front.png",
      backDefault: "https://example.com/back.png",
      frontShiny: "https://example.com/front-shiny.png",
      backShiny: "https://example.com/back-shiny.png",
    });
    expect(sprites).not.toBe(raw);
  });

  it("rejects non-object sprites payloads", () => {
    expect(() => extractSprites(null)).toThrow("Invalid sprites payload");
    expect(() => extractSprites("not-an-object")).toThrow("Invalid sprites payload");
  });

  it("hydrates a Prisma Pokemon row with and without nickname", () => {
    const baseRow = {
      id: 42,
      name: "pikachu",
      types: ["electric"],
      ability: "static",
      sprites: {
        frontDefault: "https://example.com/f.png",
        backDefault: "https://example.com/b.png",
        frontShiny: "https://example.com/fs.png",
        backShiny: "https://example.com/bs.png",
      },
      isShiny: true,
      timesCaught: 3,
      nickname: null,
      isInParty: true,
    };

    const withoutNick = hydratePokemonRow(baseRow);
    expect(withoutNick.id).toBe(42);
    expect(withoutNick.name).toBe("pikachu");
    expect(withoutNick.isShiny).toBe(true);
    expect(withoutNick.nickname).toBeUndefined();

    const withNick = hydratePokemonRow({ ...baseRow, nickname: "Sparky" });
    expect(withNick.nickname).toBe("Sparky");
  });
});
