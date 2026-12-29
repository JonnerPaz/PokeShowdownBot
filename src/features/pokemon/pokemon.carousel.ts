import { EVOLVE_CAP } from "../../domain/data/constants.js";
import type { PokemonEntity } from "../../domain/entities/pokemon.entity.js";
import type { UserEntity } from "../../domain/entities/users.entity.js";
import type { BasePokemonStats } from "../../presentation/services/pokeapi.service.js";
import { type BotLocale, t } from "../common/i18n.js";
import { formatTypeBadges, renderStat, TYPE_BADGES } from "../common/pokemonFormat.js";
import { escapeHtml } from "../common/stringHelper.js";

/** @deprecated Alias kept for backward compatibility; prefer `TYPE_BADGES` from `pokemonFormat.ts`. */
export const TYPE_EMOJIS: Record<string, string> = TYPE_BADGES;

export function getPokemonTypeDisplay(types: string[]): string {
  return types
    .map((type) => {
      const lower = type.toLowerCase();
      return TYPE_BADGES[lower] ?? `🏷️ ${type.charAt(0).toUpperCase() + type.slice(1)}`;
    })
    .join(" / ");
}

export function getPokemonFrontSprite(pokemon: PokemonEntity): string {
  return pokemon.isShiny ? pokemon.sprites.frontShiny : pokemon.sprites.frontDefault;
}

/** Battle level derived from how many times the pokemon has been caught. */
export function getPokemonLevel(timesCaught: number): number {
  return Math.min(100, 20 + timesCaught * 5);
}

export function formatPokemonCarouselCard(
  pokemon: PokemonEntity,
  user: UserEntity,
  index: number,
  total: number,
  viewMode: "party" | "box" = "party",
  locale: BotLocale = "en",
): string {
  const isBuddy = user.buddyPokemonId === pokemon.id;
  const buddyPrefix = isBuddy ? "⭐ " : "";
  const shinyBadge = pokemon.isShiny ? " ✨" : "";
  const rawDisplayName = pokemon.nickname
    ? `${pokemon.nickname} (${pokemon.name.charAt(0).toUpperCase() + pokemon.name.slice(1)})`
    : pokemon.name.charAt(0).toUpperCase() + pokemon.name.slice(1);
  const displayName = escapeHtml(rawDisplayName);
  const level = getPokemonLevel(pokemon.timesCaught);
  const typesDisplay = getPokemonTypeDisplay(pokemon.types);
  const abilityDisplay = escapeHtml(
    pokemon.ability.charAt(0).toUpperCase() + pokemon.ability.slice(1),
  );

  const evolutionSection =
    pokemon.timesCaught >= EVOLVE_CAP
      ? t(locale, "pokemon.evolutionReady")
      : t(locale, "pokemon.evolutionProgress", {
          caught: pokemon.timesCaught,
          cap: EVOLVE_CAP,
          remaining: EVOLVE_CAP - pokemon.timesCaught,
        });

  const headerTitle =
    viewMode === "box" ? t(locale, "pokemon.headerBox") : t(locale, "pokemon.headerParty");
  const statusDisplay = isBuddy
    ? viewMode === "box"
      ? t(locale, "pokemon.statusBuddyBoxed")
      : t(locale, "pokemon.statusBuddy")
    : viewMode === "box"
      ? t(locale, "pokemon.statusBoxed")
      : t(locale, "pokemon.statusParty");

  return t(locale, "pokemon.carouselCard", {
    headerTitle,
    pos: index + 1,
    total,
    buddyPrefix,
    displayName,
    shinyBadge,
    lvLabel: locale === "es" ? "Nv." : "Lv.",
    level,
    types: typesDisplay,
    ability: abilityDisplay,
    timesCaught: pokemon.timesCaught,
    evolutionSection,
    statusDisplay,
  });
}

export function formatSwapPrompt(boxPokemon: PokemonEntity, locale: BotLocale = "en"): string {
  const pName = boxPokemon.nickname
    ? `${boxPokemon.nickname} (${boxPokemon.name.charAt(0).toUpperCase() + boxPokemon.name.slice(1)})`
    : boxPokemon.name.charAt(0).toUpperCase() + boxPokemon.name.slice(1);
  return t(locale, "pokemon.swapPrompt", { name: escapeHtml(pName) });
}

export function formatPartyRosterText(user: UserEntity, locale: BotLocale = "en"): string {
  const partyList = user.party.length > 0 ? user.party : user.pokemons;
  const total = partyList.length;
  const username = escapeHtml(user.username);
  const lvLabel = locale === "es" ? "Nv." : "Lv.";
  let text = t(locale, "pokemon.rosterHeader", { username, total });

  partyList.forEach((p, idx) => {
    const isBuddy = user.buddyPokemonId === p.id;
    const buddyStar = isBuddy ? "⭐ " : "";
    const shinyStar = p.isShiny ? " ✨" : "";
    const pName = p.nickname
      ? `${p.nickname} (${p.name.charAt(0).toUpperCase() + p.name.slice(1)})`
      : p.name.charAt(0).toUpperCase() + p.name.slice(1);
    const escapedName = escapeHtml(pName);
    const level = getPokemonLevel(p.timesCaught);
    const types = getPokemonTypeDisplay(p.types);
    const evolveBadge = p.timesCaught >= EVOLVE_CAP ? t(locale, "pokemon.rosterEvolveBadge") : "";

    text += `${idx + 1}. ${buddyStar}<b>${escapedName}</b>${shinyStar} (${lvLabel} ${level})${evolveBadge}\n`;
    text += `   ${types} | 🛡️ ${escapeHtml(p.ability)} (${t(locale, "pokemon.rosterCaught", { count: p.timesCaught })})\n\n`;
  });

  const buddy = user.pokemons.find((p) => p.id === user.buddyPokemonId) ?? partyList[0];
  const buddyName = buddy
    ? escapeHtml(buddy.nickname ? `${buddy.nickname} (${buddy.name})` : buddy.name)
    : t(locale, "common.none");

  const boxCount = user.box.length;
  const boxNotice = boxCount > 0 ? t(locale, "pokemon.rosterBoxNotice", { count: boxCount }) : "";

  text += t(locale, "pokemon.rosterFooter", {
    buddyName,
    wins: user.wins,
    losses: user.losses,
    boxNotice,
  });
  return text;
}

/** Builds the HTML caption used by `/pokemonsummary`. */
export function buildPokemonSummaryCaption(
  pokemon: PokemonEntity,
  baseStats: BasePokemonStats,
  locale: BotLocale = "en",
): string {
  const total =
    baseStats.hp +
    baseStats.attack +
    baseStats.defense +
    baseStats.specialAttack +
    baseStats.specialDefense +
    baseStats.speed;

  const statsLines = [
    renderStat(t(locale, "pokedex.statHp"), baseStats.hp),
    renderStat(t(locale, "pokedex.statAttack"), baseStats.attack),
    renderStat(t(locale, "pokedex.statDefense"), baseStats.defense),
    renderStat(t(locale, "pokedex.statSpAtk"), baseStats.specialAttack),
    renderStat(t(locale, "pokedex.statSpDef"), baseStats.specialDefense),
    renderStat(t(locale, "pokedex.statSpeed"), baseStats.speed),
  ]
    .map((line) => `<code>${escapeHtml(line)}</code>`)
    .join("\n");

  return [
    t(locale, "pokemon.summaryTitle"),
    "",
    "<blockquote>" +
      [
        t(locale, "pokemon.summaryName", { name: escapeHtml(pokemon.name.toUpperCase()) }),
        t(locale, "pokemon.summaryNickname", {
          nickname: pokemon.nickname ? escapeHtml(pokemon.nickname) : t(locale, "common.none"),
        }),
        t(locale, "pokemon.summaryShiny", {
          value: pokemon.isShiny
            ? t(locale, "pokemon.summaryShinyYes")
            : t(locale, "pokemon.summaryShinyNo"),
        }),
        t(locale, "pokemon.summaryType", { types: formatTypeBadges(pokemon.types) }),
        t(locale, "pokemon.summaryAbility", { ability: escapeHtml(pokemon.ability) }),
        t(locale, "pokemon.summaryCaught", { count: pokemon.timesCaught }),
        t(locale, "pokemon.summaryLevel", { level: getPokemonLevel(pokemon.timesCaught) }),
      ].join("\n") +
      "</blockquote>",
    "",
    t(locale, "pokemon.summaryBaseStats"),
    `<blockquote>${statsLines}\n${t(locale, "pokemon.summaryTotal", { total })}</blockquote>`,
  ].join("\n");
}
