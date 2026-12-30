import type { PokemonEntity } from "../../domain/entities/pokemon.entity.js";
import type { UserEntity } from "../../domain/entities/users.entity.js";
import type { PokemonReleaseMetadata } from "../../infrastructure/pokeapi/pokeapi.service.js";
import { type BotLocale, t } from "../common/i18n.js";
import { escapeHtml } from "../common/stringHelper.js";

import { formatBallRewardParts, getReleaseReward } from "./pokemon.release.js";

export const KNOWN_POKEMON_TYPES = new Set([
  "normal",
  "fire",
  "water",
  "electric",
  "grass",
  "ice",
  "fighting",
  "poison",
  "ground",
  "flying",
  "psychic",
  "bug",
  "rock",
  "ghost",
  "dragon",
  "dark",
  "steel",
  "fairy",
]);

export interface BoxFilter {
  type?: string | undefined;
  shiny?: boolean | undefined;
  query?: string | undefined;
}

export function hasActiveBoxFilter(filter: BoxFilter): boolean {
  return Boolean(filter.type || filter.shiny !== undefined || filter.query);
}

export function parseBoxFilterTokens(tokens: string[]): BoxFilter {
  const filter: BoxFilter = {};
  const queryParts: string[] = [];

  for (const raw of tokens) {
    const token = raw.trim().toLowerCase();
    if (!token) continue;

    if (token === "shiny" || token === "variocolor") {
      filter.shiny = true;
      continue;
    }
    if (token === "nonshiny" || token === "non-shiny" || token === "regular") {
      filter.shiny = false;
      continue;
    }
    if (token.startsWith("type:") && token.length > 5) {
      const candidate = token.slice(5);
      if (KNOWN_POKEMON_TYPES.has(candidate)) {
        filter.type = candidate;
        continue;
      }
    }
    if (!filter.type && KNOWN_POKEMON_TYPES.has(token)) {
      filter.type = token;
      continue;
    }

    queryParts.push(token.replace(/[:~]/g, ""));
  }

  const joinedQuery = queryParts.join(" ").trim();
  if (joinedQuery) {
    filter.query = joinedQuery;
  }

  return filter;
}

export function parseBoxFilterArgs(rawText: string): BoxFilter {
  const tokens = rawText.trim().split(/\s+/).slice(1);
  return parseBoxFilterTokens(tokens);
}

export function filterBoxPokemons(box: PokemonEntity[], filter: BoxFilter): PokemonEntity[] {
  return box.filter((pokemon) => {
    if (filter.type) {
      const hasType = pokemon.types.some((t) => t.toLowerCase() === filter.type);
      if (!hasType) return false;
    }
    if (filter.shiny !== undefined && pokemon.isShiny !== filter.shiny) {
      return false;
    }
    if (filter.query) {
      const nameMatch = pokemon.name.toLowerCase().includes(filter.query);
      const nickMatch = pokemon.nickname?.toLowerCase().includes(filter.query) ?? false;
      if (!nameMatch && !nickMatch) return false;
    }
    return true;
  });
}

/**
 * Packs a `BoxFilter` into a compact `type~shiny~query` token suitable for
 * Telegram's strict 64-byte `callback_data` limit. Colons and tildes are
 * stripped and `query` is capped at 16 chars so pagination/action prefixes
 * plus caller ID always fit without overflowing.
 */
export function encodeBoxFilter(filter: BoxFilter): string {
  const typePart = filter.type ?? "";
  const shinyPart = filter.shiny === true ? "1" : filter.shiny === false ? "0" : "";
  const queryPart = (filter.query ?? "").replace(/[:~]/g, "").slice(0, 16);
  return `${typePart}~${shinyPart}~${queryPart}`;
}

export function decodeBoxFilter(token: string): BoxFilter {
  const [typePart = "", shinyPart = "", queryPart = ""] = token.split("~");
  const filter: BoxFilter = {};
  if (typePart && KNOWN_POKEMON_TYPES.has(typePart)) {
    filter.type = typePart;
  }
  if (shinyPart === "1") {
    filter.shiny = true;
  } else if (shinyPart === "0") {
    filter.shiny = false;
  }
  if (queryPart) {
    filter.query = queryPart;
  }
  return filter;
}

export function formatBoxFilterSummary(filter: BoxFilter, locale: BotLocale = "en"): string {
  const parts: string[] = [];
  if (filter.type) {
    parts.push(
      t(locale, "pokemon.filterType", {
        type: filter.type.charAt(0).toUpperCase() + filter.type.slice(1),
      }),
    );
  }
  if (filter.shiny === true) {
    parts.push(t(locale, "pokemon.filterShiny"));
  } else if (filter.shiny === false) {
    parts.push(t(locale, "pokemon.filterNonShiny"));
  }
  if (filter.query) {
    parts.push(t(locale, "pokemon.filterSearch", { query: escapeHtml(filter.query) }));
  }
  return parts.join(", ");
}

export interface BatchReleasePlan {
  releasable: PokemonEntity[];
  skippedShinies: PokemonEntity[];
  skippedBuddy: boolean;
  skippedLastGuard: boolean;
  totalReward: { pokeballs: number; greatballs: number; ultraballs: number };
}

/**
 * Computes which boxed Pokémon will be released for a given filter while
 * enforcing three safety invariants:
 *  1. The trainer's active Buddy is never batch-released.
 *  2. Shinies are skipped unless the trainer explicitly opts in (`includeShinies`).
 *  3. At least 1 Pokémon must remain across party + box (`maxReleasable = total - 1`)
 *     so a trainer can never soft-lock with an empty roster.
 */
export function buildBatchReleasePlan(
  user: UserEntity,
  filter: BoxFilter,
  includeShinies: boolean = false,
  metadataMap?: ReadonlyMap<string, PokemonReleaseMetadata>,
): BatchReleasePlan {
  const matched = filterBoxPokemons(user.box, filter);
  const skippedShinies: PokemonEntity[] = [];
  const releasable: PokemonEntity[] = [];
  let skippedBuddy = false;

  for (const pokemon of matched) {
    if (pokemon.id === null) continue;
    if (user.buddyPokemonId !== null && pokemon.id === user.buddyPokemonId) {
      skippedBuddy = true;
      continue;
    }
    if (!includeShinies && pokemon.isShiny) {
      skippedShinies.push(pokemon);
      continue;
    }
    releasable.push(pokemon);
  }

  let skippedLastGuard = false;
  const maxReleasable = Math.max(0, user.pokemons.length - 1);
  if (releasable.length > maxReleasable) {
    releasable.length = maxReleasable;
    skippedLastGuard = true;
  }

  let pokeballs = 0;
  let greatballs = 0;
  let ultraballs = 0;
  for (const pokemon of releasable) {
    const metadata = metadataMap?.get(pokemon.name.trim().toLowerCase());
    const reward = getReleaseReward(pokemon, "en", metadata);
    pokeballs += reward.pokeballs;
    greatballs += reward.greatballs;
    ultraballs += reward.ultraballs;
  }

  return {
    releasable,
    skippedShinies,
    skippedBuddy,
    skippedLastGuard,
    totalReward: { pokeballs, greatballs, ultraballs },
  };
}

export function formatBatchReleasePreview(
  plan: BatchReleasePlan,
  filter: BoxFilter,
  includeShinies: boolean,
  locale: BotLocale = "en",
): string {
  const filterLabel = formatBoxFilterSummary(filter, locale);
  const filterLine = filterLabel
    ? t(locale, "pokemon.batchScopeFilter", { filterLabel })
    : t(locale, "pokemon.batchScopeAll");

  const previewNames = plan.releasable.slice(0, 8).map((p) => {
    const cap = p.name.charAt(0).toUpperCase() + p.name.slice(1);
    const label = p.nickname ? `${p.nickname} (${cap})` : cap;
    return `• ${escapeHtml(label)}${p.isShiny ? " ✨" : ""}`;
  });
  if (plan.releasable.length > 8) {
    previewNames.push(t(locale, "pokemon.batchAndMore", { count: plan.releasable.length - 8 }));
  }

  const protectedNotes: string[] = [];
  if (plan.skippedBuddy) protectedNotes.push(t(locale, "pokemon.batchProtectedBuddy"));
  if (plan.skippedShinies.length > 0) {
    protectedNotes.push(
      t(locale, "pokemon.batchProtectedShinies", { count: plan.skippedShinies.length }),
    );
  }
  if (plan.skippedLastGuard) protectedNotes.push(t(locale, "pokemon.batchProtectedLast"));

  const rewardsText = formatBallRewardParts(plan.totalReward, locale);

  const shinyWarning = includeShinies ? t(locale, "pokemon.batchShinyWarning") : "";
  const protectedLine =
    protectedNotes.length > 0
      ? t(locale, "pokemon.batchProtectedLine", { notes: protectedNotes.join(", ") })
      : "";

  return t(locale, "pokemon.batchPreview", {
    count: plan.releasable.length,
    filterLine,
    previewNames: previewNames.join("\n"),
    protectedLine,
    rewards: rewardsText,
    shinyWarning,
  });
}
