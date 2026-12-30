import type { PokemonEntity } from "../../domain/entities/pokemon.entity.js";
import type { PokemonReleaseMetadata } from "../../infrastructure/pokeapi/pokeapi.service.js";
import { type BotLocale, t } from "../common/i18n.js";
import { escapeHtml } from "../common/stringHelper.js";

import { getPokemonLevel } from "./pokemon.carousel.js";

export interface ReleaseReward {
  pokeballs: number;
  greatballs: number;
  ultraballs: number;
  tierLabel: string | null;
  text: string;
}

export function formatBallRewardParts(
  reward: { pokeballs: number; greatballs: number; ultraballs?: number },
  locale: BotLocale = "en",
): string {
  const parts: string[] = [];
  if (reward.pokeballs > 0) {
    parts.push(`+${reward.pokeballs} 🔴 ${reward.pokeballs === 1 ? "Pokéball" : "Pokéballs"}`);
  }
  if (reward.greatballs > 0) {
    parts.push(
      `+${reward.greatballs} 🔵 ${reward.greatballs === 1 ? "Great Ball" : "Great Balls"}`,
    );
  }
  const ultraballs = reward.ultraballs ?? 0;
  if (ultraballs > 0) {
    parts.push(`+${ultraballs} 🟡 ${ultraballs === 1 ? "Ultra Ball" : "Ultra Balls"}`);
  }

  if (parts.length <= 1) {
    return parts[0] ?? "+0 🔴 Pokéballs";
  }
  const joiner = locale === "es" ? " y " : " & ";
  if (parts.length === 2) {
    return `${parts[0]}${joiner}${parts[1]}`;
  }
  return `${parts.slice(0, -1).join(", ")}${joiner}${parts[parts.length - 1]}`;
}

export function getReleaseReward(
  pokemon: PokemonEntity,
  locale: BotLocale = "en",
  metadata?: PokemonReleaseMetadata,
): ReleaseReward {
  let pokeballs = 3;
  let greatballs = 0;
  let ultraballs = 0;
  let tierLabel: string | null = null;

  if (metadata?.isMythical) {
    pokeballs = 0;
    greatballs = 1;
    ultraballs = 2;
    tierLabel = t(locale, "pokemon.releaseTierMythical");
  } else if (metadata?.isLegendary) {
    pokeballs = 0;
    greatballs = 1;
    ultraballs = 2;
    tierLabel = t(locale, "pokemon.releaseTierLegendary");
  } else if (metadata?.evolutionStage === 2) {
    pokeballs = 0;
    greatballs = 2;
    tierLabel = t(locale, "pokemon.releaseTierStage2");
  } else if (metadata?.evolutionStage === 1) {
    pokeballs = 7;
    tierLabel = t(locale, "pokemon.releaseTierStage1");
  }

  if (pokemon.isShiny) {
    pokeballs += 2;
    greatballs += 1;
  }

  const baseText = formatBallRewardParts({ pokeballs, greatballs, ultraballs }, locale);
  const shinySuffix = pokemon.isShiny ? " ✨" : "";
  const tierSuffix = tierLabel ? ` (${tierLabel})` : "";

  return {
    pokeballs,
    greatballs,
    ultraballs,
    tierLabel,
    text: `${baseText}${shinySuffix}${tierSuffix}`,
  };
}

export function formatReleaseConfirmationPrompt(
  pokemon: PokemonEntity,
  locale: BotLocale = "en",
  metadata?: PokemonReleaseMetadata,
): string {
  const pName = pokemon.nickname
    ? `${pokemon.nickname} (${pokemon.name.charAt(0).toUpperCase() + pokemon.name.slice(1)})`
    : pokemon.name.charAt(0).toUpperCase() + pokemon.name.slice(1);
  const reward = getReleaseReward(pokemon, locale, metadata);
  const level = getPokemonLevel(pokemon.timesCaught);
  const shinyMark = pokemon.isShiny ? " ✨" : "";

  return t(locale, "pokemon.releaseConfirmPrompt", {
    name: escapeHtml(pName),
    shinyMark,
    lvLabel: locale === "es" ? "Nv." : "Lv.",
    level,
    rewardText: reward.text,
  });
}

export function formatReleasePickPrompt(
  locale: BotLocale = "en",
  page = 0,
  totalPages = 1,
): string {
  const base = t(locale, "pokemon.releasePickPrompt");
  const tip =
    locale === "es"
      ? "\n💡 <code>/release &lt;nombre&gt;</code> o <code>/release batch</code>"
      : "\n💡 <code>/release &lt;name&gt;</code> or <code>/release batch</code>";
  if (totalPages <= 1) {
    return `${base}${tip}`;
  }
  return `${base}\n📄 (${page + 1}/${totalPages})${tip}`;
}

export function findReleaseCandidate(
  pokemons: PokemonEntity[],
  rawQuery: string,
  buddyPokemonId?: number | null,
): PokemonEntity | undefined {
  const query = rawQuery.trim().toLowerCase();
  if (!query) return undefined;
  const matches = pokemons.filter(
    (p) => p.name.toLowerCase() === query || p.nickname?.toLowerCase() === query,
  );
  return (
    matches.find((p) => !p.isInParty && p.id !== buddyPokemonId) ??
    matches.find((p) => p.id !== buddyPokemonId) ??
    matches[0]
  );
}
