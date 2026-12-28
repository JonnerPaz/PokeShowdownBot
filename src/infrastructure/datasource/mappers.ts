import { PokemonEntity } from "../../domain/entities/pokemon.entity.js";
import type { Sprites } from "../../domain/entities/sprites.interface.js";

export interface PrismaPokemonRow {
  id: number;
  name: string;
  types: string[];
  ability: string;
  sprites: unknown;
  isShiny: boolean;
  timesCaught: number;
  nickname: string | null;
  isInParty: boolean;
}

/**
 * Extracts a plain `Sprites` object directly from a Prisma JSON column value.
 *
 * Prisma already deserializes PostgreSQL `JSON` columns into plain JS objects,
 * so copying the four known string fields directly avoids the synchronous
 * `JSON.parse(JSON.stringify(...))` round-trip that previously ran once per
 * owned Pokémon (up to 100 times per `findUserByTelegramId` call).
 */
export function extractSprites(raw: unknown): Sprites {
  if (!raw || typeof raw !== "object") {
    throw new Error("Invalid sprites payload stored on Pokemon row");
  }
  const obj = raw as Record<string, unknown>;
  return {
    frontDefault: String(obj.frontDefault ?? ""),
    backDefault: String(obj.backDefault ?? ""),
    frontShiny: String(obj.frontShiny ?? ""),
    backShiny: String(obj.backShiny ?? ""),
  };
}

/**
 * Hydrates a Prisma `Pokemon` row into a validated `PokemonEntity` domain object.
 *
 * Centralizes row-to-entity mapping across `PokemonDataSourceImpl` and
 * `UserDataSourceImpl` so sprite normalization and optional nickname handling
 * stay consistent in one place.
 */
export function hydratePokemonRow(row: PrismaPokemonRow): PokemonEntity {
  const { nickname, sprites, ...rest } = row;
  return PokemonEntity.fromObject({
    ...rest,
    sprites: extractSprites(sprites),
    ...(nickname ? { nickname } : {}),
  });
}
