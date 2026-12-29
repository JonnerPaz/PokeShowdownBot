import { EVOLVE_CAP, SHINY_CAP } from "../../domain/data/constants.js";
import type { PokemonEntity } from "../../domain/entities/pokemon.entity.js";
import type { UserEntity } from "../../domain/entities/users.entity.js";
import { escapeHtml } from "../common/stringHelper.js";

import { getPokemonLevel } from "./pokemon.carousel.js";

export const EVOLVE_PAGE_SIZE = 6;
export const SHINY_PAGE_SIZE = 6;
export const RELEASE_PAGE_SIZE = 6;
export const POKEMON_MENU_TIMEOUT_MS = 2 * 60 * 1000;

function formatPokemonDisplayName(pokemon: PokemonEntity): string {
  const capitalized = pokemon.name.charAt(0).toUpperCase() + pokemon.name.slice(1);
  return pokemon.nickname ? `${pokemon.nickname} (${capitalized})` : capitalized;
}

export function getEvolvablePokemons(
  user: UserEntity,
  evolveCap: number = EVOLVE_CAP,
): PokemonEntity[] {
  return user.pokemons
    .filter((p) => p.timesCaught >= evolveCap)
    .sort((a, b) => Number(b.isInParty) - Number(a.isInParty) || b.timesCaught - a.timesCaught);
}

export function findEvolveCandidate(
  pokemons: PokemonEntity[],
  rawQuery: string,
  evolveCap: number = EVOLVE_CAP,
): PokemonEntity | undefined {
  const query = rawQuery.trim().toLowerCase();
  if (!query) return undefined;
  const matches = pokemons.filter(
    (p) => p.name.toLowerCase() === query || p.nickname?.toLowerCase() === query,
  );
  return matches.find((p) => p.timesCaught >= evolveCap) ?? matches[0];
}

export function formatNoEvolvableMessage(user: UserEntity, evolveCap: number = EVOLVE_CAP): string {
  const closest = [...user.pokemons].sort((a, b) => b.timesCaught - a.timesCaught)[0];
  const closestLine = closest
    ? `\nClosest: <b>${escapeHtml(formatPokemonDisplayName(closest))}</b> (${closest.timesCaught}/${evolveCap} catches)`
    : "";
  return (
    `🧬 <b>No Pokémon ready to evolve yet.</b>\n` +
    `Catch the same Pokémon at least <b>${evolveCap}</b> times to unlock evolution.${closestLine}`
  );
}

export function formatEvolveMenuMessage(
  user: UserEntity,
  eligible: PokemonEntity[],
  page: number,
  statusLine?: string,
  evolveCap: number = EVOLVE_CAP,
): string {
  const totalPages = Math.max(1, Math.ceil(eligible.length / EVOLVE_PAGE_SIZE));
  const safePage = Math.max(0, Math.min(page, totalPages - 1));
  const slice = eligible.slice(safePage * EVOLVE_PAGE_SIZE, (safePage + 1) * EVOLVE_PAGE_SIZE);
  const pageTag = totalPages > 1 ? ` (${safePage + 1}/${totalPages})` : "";

  const lines = slice.map((p) => {
    const label = escapeHtml(formatPokemonDisplayName(p));
    const shiny = p.isShiny ? " ✨" : "";
    const level = getPokemonLevel(p.timesCaught);
    const loc = p.isInParty ? "" : " [Box]";
    return `• <b>${label}</b>${shiny} (Lv. ${level}, ${p.timesCaught}x${loc})`;
  });

  const statusBlock = statusLine ? `\n${statusLine}\n` : "";

  return (
    `🧬 <b>Evolve Pokémon</b>${pageTag}\n` +
    `<i>@${escapeHtml(user.username)} — costs ${evolveCap} catches</i>\n\n` +
    `<blockquote>${lines.join("\n")}</blockquote>` +
    `${statusBlock}\n` +
    `💡 <code>/evolve &lt;name&gt;</code>`
  );
}

export function formatEvolveSuccessMessage(
  user: UserEntity,
  previous: PokemonEntity,
  evolved: PokemonEntity,
): string {
  const fromName = escapeHtml(formatPokemonDisplayName(previous));
  const toName = escapeHtml(evolved.name.charAt(0).toUpperCase() + evolved.name.slice(1));
  const shiny = evolved.isShiny ? " ✨" : "";
  return (
    `🧬 <b>Evolution Complete!</b> — @${escapeHtml(user.username)}\n` +
    `<b>${fromName}</b> evolved into <b>${toName}</b>${shiny}!`
  );
}

export function getShinyEligiblePokemons(
  user: UserEntity,
  shinyCap: number = SHINY_CAP,
): PokemonEntity[] {
  return user.pokemons
    .filter((p) => !p.isShiny && p.timesCaught >= shinyCap)
    .sort((a, b) => Number(b.isInParty) - Number(a.isInParty) || b.timesCaught - a.timesCaught);
}

export function findShinyCandidate(
  pokemons: PokemonEntity[],
  rawQuery: string,
  shinyCap: number = SHINY_CAP,
): PokemonEntity | undefined {
  const query = rawQuery.trim().toLowerCase();
  if (!query) return undefined;
  const matches = pokemons.filter(
    (p) => p.name.toLowerCase() === query || p.nickname?.toLowerCase() === query,
  );
  return (
    matches.find((p) => !p.isShiny && p.timesCaught >= shinyCap) ??
    matches.find((p) => !p.isShiny) ??
    matches[0]
  );
}

export function formatNoShinyEligibleMessage(
  user: UserEntity,
  shinyCap: number = SHINY_CAP,
): string {
  const nonShinies = user.pokemons.filter((p) => !p.isShiny);
  if (nonShinies.length === 0) {
    return "✨ <b>All your Pokémon are already Shiny!</b>";
  }
  const closest = [...nonShinies].sort((a, b) => b.timesCaught - a.timesCaught)[0];
  const closestLine = closest
    ? `\nClosest: <b>${escapeHtml(formatPokemonDisplayName(closest))}</b> (${closest.timesCaught}/${shinyCap} catches)`
    : "";
  return (
    `✨ <b>No Pokémon ready to turn Shiny yet.</b>\n` +
    `You need at least <b>${shinyCap}</b> catches of a non-Shiny Pokémon.${closestLine}`
  );
}

export function formatShinyMenuMessage(
  user: UserEntity,
  eligible: PokemonEntity[],
  page: number,
  statusLine?: string,
  shinyCap: number = SHINY_CAP,
): string {
  const totalPages = Math.max(1, Math.ceil(eligible.length / SHINY_PAGE_SIZE));
  const safePage = Math.max(0, Math.min(page, totalPages - 1));
  const slice = eligible.slice(safePage * SHINY_PAGE_SIZE, (safePage + 1) * SHINY_PAGE_SIZE);
  const pageTag = totalPages > 1 ? ` (${safePage + 1}/${totalPages})` : "";

  const lines = slice.map((p) => {
    const label = escapeHtml(formatPokemonDisplayName(p));
    const level = getPokemonLevel(p.timesCaught);
    const loc = p.isInParty ? "" : " [Box]";
    return `• <b>${label}</b> (Lv. ${level}, ${p.timesCaught}x${loc})`;
  });

  const statusBlock = statusLine ? `\n${statusLine}\n` : "";

  return (
    `✨ <b>Unlock Shiny</b>${pageTag}\n` +
    `<i>@${escapeHtml(user.username)} — costs ${shinyCap} catches</i>\n\n` +
    `<blockquote>${lines.join("\n")}</blockquote>` +
    `${statusBlock}\n` +
    `💡 <code>/shiny &lt;name&gt;</code>`
  );
}

export function formatShinySuccessMessage(user: UserEntity, pokemon: PokemonEntity): string {
  const label = escapeHtml(formatPokemonDisplayName(pokemon));
  return `✨ <b>Shiny Unlocked!</b> — @${escapeHtml(user.username)}\n<b>${label}</b> is now Shiny! ✨`;
}
