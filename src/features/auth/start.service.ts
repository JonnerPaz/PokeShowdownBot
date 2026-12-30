import { InlineKeyboard } from "grammy";

import type { UserEntity } from "../../domain/entities/users.entity.js";
import type { AppContext } from "../../presentation/data/types.js";
import { type BotLocale, resolveLocale } from "../common/i18n.js";
import { escapeHtml } from "../common/stringHelper.js";

export type StartLocale = BotLocale;

export function resolveStartLocale(ctx: AppContext): StartLocale {
  return resolveLocale(ctx);
}

export function formatPrivateStartMessage(
  locale: StartLocale,
  user: UserEntity | null,
  botUsername: string,
): string {
  const botTag = `@${escapeHtml(botUsername)}`;

  if (!user) {
    if (locale === "es") {
      return (
        `🎮 <b>¡Bienvenido a PokeBotShowdown!</b> ⚡\n` +
        `Captura, entrena, intercambia y combate con tus Pokémon en Telegram.\n\n` +
        `⚠️ <b>Requisito importante</b>\n` +
        `<blockquote>Para que el bot funcione correctamente, debes <b>añadirlo a un grupo de Telegram</b> y otorgarle <b>permisos de administrador</b> en ese grupo (necesarios para detectar actividad y generar apariciones salvajes).</blockquote>\n\n` +
        `✨ <b>Características</b>\n` +
        `<blockquote expandable>` +
        `🌿 <b>Capturas en grupos:</b> Atrapa Pokémon salvajes con Pokéballs, Great, Ultra y Master Balls.\n` +
        `🎒 <b>Equipo y Caja PC:</b> Gestiona tu equipo (/pokemons), Caja (/box), evoluciones (/evolve) y Shinies (/shiny).\n` +
        `🎁 <b>Economía diaria:</b> Reclama con /daily y mejora en /shop.\n` +
        `⚔️ <b>Battle Arena (Mini App):</b> Combates <code>3v3</code> / <code>6v6</code>, Quick Match, CPU y <b>Torneos Grupales</b> (/tournament).\n` +
        `🔄 <b>Intercambios y Pokédex:</b> Intercambia (/trade), regala (/gift) o consulta con <code>${botTag} pikachu</code>.` +
        `</blockquote>\n\n` +
        `🚀 <b>Guía Rápida</b>\n` +
        `<blockquote>` +
        `1️⃣ Pulsa <b>Registrarme</b> (o /register) para elegir tu inicial y recibir <b>10 🔴 + 2 🔵</b>.\n` +
        `2️⃣ Reclama tus suministros con /daily.\n` +
        `3️⃣ Añádeme a un grupo <b>con permisos de administrador</b> para capturar, intercambiar o combatir (/battle).` +
        `</blockquote>\n\n` +
        `💖 <i>¿Te gusta el proyecto? Apoya los servidores con /donar.</i>`
      );
    }

    return (
      `🎮 <b>Welcome to PokeBotShowdown!</b> ⚡\n` +
      `Catch, train, trade, and battle Pokémon right inside Telegram.\n\n` +
      `⚠️ <b>Important Requirement</b>\n` +
      `<blockquote>To work properly, this bot must be <b>added to a Telegram group</b> with <b>Administrator permissions</b> (required to track group activity and trigger wild spawns).</blockquote>\n\n` +
      `✨ <b>Core Features</b>\n` +
      `<blockquote expandable>` +
      `🌿 <b>Wild Group Spawns:</b> Catch wild Pokémon in groups with Pokéballs, Great, Ultra, and Master Balls.\n` +
      `🎒 <b>Party &amp; PC Box:</b> Manage your party (/pokemons), PC Box (/box), evolutions (/evolve), and Shinies (/shiny).\n` +
      `🎁 <b>Daily &amp; Shop:</b> Claim with /daily and upgrade in /shop.\n` +
      `⚔️ <b>Battle Arena (Mini App):</b> Real-time <code>3v3</code> / <code>6v6</code> duels, Quick Match, CPU, and <b>Group Tournaments</b> (/tournament).\n` +
      `🔄 <b>Trades &amp; Pokédex:</b> Trade (/trade), gift (/gift), or look up stats with <code>${botTag} pikachu</code>.` +
      `</blockquote>\n\n` +
      `🚀 <b>Quick Start</b>\n` +
      `<blockquote>` +
      `1️⃣ Tap <b>Register &amp; Pick Starter</b> (or /register) to get <b>10 🔴 + 2 🔵</b>.\n` +
      `2️⃣ Claim your daily supplies with /daily.\n` +
      `3️⃣ Add me to a group <b>with Administrator permissions</b> to catch wild spawns, trade, or battle (/battle).` +
      `</blockquote>\n\n` +
      `💖 <i>Enjoying the bot? Voluntarily support hosting with /donate.</i>`
    );
  }

  const trainer = escapeHtml(user.username);
  const partyCount = user.party.length;
  const totalCount = user.pokemons.length;

  if (locale === "es") {
    return (
      `👋 <b>¡Hola de nuevo, @${trainer}!</b> ⚡\n\n` +
      `<blockquote>🐾 <b>Equipo:</b> ${partyCount}/6 (${totalCount} en total)\n` +
      `🔴 <b>${user.pokeballs}</b>   🔵 <b>${user.greatballs}</b>   🟡 <b>${user.ultraballs}</b>   🟣 <b>${user.masterballs}</b>\n` +
      `🏆 <b>Récord:</b> ${user.wins}V - ${user.losses}D</blockquote>\n\n` +
      `🚀 <b>Accesos rápidos</b>\n` +
      `<blockquote>/daily — Pokéballs diarias\n` +
      `/pokemons y /box — Equipo, /team y Caja\n` +
      `/battle — Sala <code>3v3</code> / <code>6v6</code> en la Arena\n` +
      `/pokedex <code>&lt;nombre&gt;</code> — Stats y lore</blockquote>\n\n` +
      `⚠️ <i>Recuerda: el bot requiere estar en un grupo con permisos de administrador para funcionar.</i>\n` +
      `<i>Usa los botones de abajo, /help o /donar.</i>`
    );
  }

  return (
    `👋 <b>Welcome back, @${trainer}!</b> ⚡\n\n` +
    `<blockquote>🐾 <b>Party:</b> ${partyCount}/6 (${totalCount} owned)\n` +
    `🔴 <b>${user.pokeballs}</b>   🔵 <b>${user.greatballs}</b>   🟡 <b>${user.ultraballs}</b>   🟣 <b>${user.masterballs}</b>\n` +
    `🏆 <b>Record:</b> ${user.wins}W - ${user.losses}L</blockquote>\n\n` +
    `🚀 <b>Quick Actions</b>\n` +
    `<blockquote>/daily — Daily Pokéballs &amp; streak\n` +
    `/pokemons &amp; /box — Party, /team &amp; PC Box\n` +
    `/battle — Open a <code>3v3</code> / <code>6v6</code> Arena room\n` +
    `/pokedex <code>&lt;name&gt;</code> — Base stats &amp; lore</blockquote>\n\n` +
    `⚠️ <i>Reminder: the bot must be in a group with Administrator permissions to work properly.</i>\n` +
    `<i>Use the buttons below, /help, or /donate.</i>`
  );
}

export function formatGroupStartMessage(locale: StartLocale): string {
  if (locale === "es") {
    return (
      `🎮 <b>¡PokeBotShowdown está listo en este grupo!</b> ⚡\n\n` +
      `<blockquote>🌿 Aparecerán Pokémon salvajes mientras conversan.\n` +
      `⚔️ Reta con /battle, organiza torneos con /tournament o intercambia con /trade.\n` +
      `⚠️ <b>Importante:</b> Asegúrate de que el bot tenga <b>permisos de administrador</b> en este grupo para funcionar correctamente.</blockquote>\n\n` +
      `👉 <i>¿Nuevo? Abre el chat privado abajo y usa /register.</i>`
    );
  }

  return (
    `🎮 <b>PokeBotShowdown is ready in this group!</b> ⚡\n\n` +
    `<blockquote>🌿 Wild Pokémon spawn as trainers chat here.\n` +
    `⚔️ Challenge with /battle, host brackets with /tournament, or trade with /trade.\n` +
    `⚠️ <b>Important:</b> Make sure the bot has <b>Administrator permissions</b> in this group to work properly.</blockquote>\n\n` +
    `👉 <i>New trainer? Open a private chat below and send /register!</i>`
  );
}

export function createPrivateStartKeyboard(
  locale: StartLocale,
  options: { isRegistered: boolean; webAppUrl?: string | undefined; showDonate?: boolean },
): InlineKeyboard {
  const kb = new InlineKeyboard();

  if (!options.isRegistered) {
    kb.text(
      locale === "es" ? "🎮 Registrarme y elegir inicial" : "🎮 Register & Pick Starter",
      "start:register",
    ).row();
    kb.text(locale === "es" ? "📖 Comandos" : "📖 Commands", "start:help");
    if (options.showDonate) {
      kb.text(locale === "es" ? "💖 Apoyar" : "💖 Support", "start:donate");
    }
    return kb;
  }

  kb.text(locale === "es" ? "🎁 Diario" : "🎁 Daily", "start:daily")
    .text(locale === "es" ? "🎒 Mochila" : "🎒 Bag", "start:bag")
    .row();

  if (options.webAppUrl) {
    kb.webApp(locale === "es" ? "⚔️ Arena" : "⚔️ Arena", options.webAppUrl);
  }
  kb.text(locale === "es" ? "📖 Comandos" : "📖 Commands", "start:help");

  if (options.showDonate) {
    kb.row().text(
      locale === "es" ? "💖 Apoyar el proyecto" : "💖 Support the Project",
      "start:donate",
    );
  }

  return kb;
}

export function createGroupStartKeyboard(locale: StartLocale, botUsername: string): InlineKeyboard {
  return new InlineKeyboard().url(
    locale === "es" ? "🚀 Ir al chat privado" : "🚀 Start in Private Chat",
    `https://t.me/${botUsername}?start=quickstart`,
  );
}
