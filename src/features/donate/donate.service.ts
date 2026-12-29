import { InlineKeyboard } from "grammy";

import type { AppContext } from "../../presentation/data/types.js";
import { type BotLocale, resolveLocale } from "../common/i18n.js";
import { escapeHtml } from "../common/stringHelper.js";

import {
  buildStarsPayload,
  type DonationConfig,
  hasAnyDonationMethod,
  MAX_STAR_AMOUNT,
  MIN_STAR_AMOUNT,
  STAR_PRESET_AMOUNTS,
} from "./donate.config.js";

export type DonateLocale = BotLocale;

export function resolveDonateLocale(ctx: AppContext): DonateLocale {
  return resolveLocale(ctx);
}

export function formatDonateMainMessage(locale: DonateLocale, config: DonationConfig): string {
  if (!hasAnyDonationMethod(config)) {
    return locale === "es"
      ? "💖 Las donaciones no están habilitadas en este momento. ¡Gracias igualmente por jugar a PokeBotShowdown!"
      : "💖 Donations are currently disabled. Thank you for playing PokeBotShowdown!";
  }

  if (locale === "es") {
    return (
      `💖 <b>Apoya a PokeBotShowdown</b> ⚡\n\n` +
      `PokeBotShowdown es un proyecto independiente, gratuito y sin anuncios.\n\n` +
      `🛠️ <b>¿Para qué se usan los fondos?</b>\n` +
      `<blockquote>🖥️ Servidores 24/7 y base de datos PostgreSQL\n` +
      `⚔️ Infraestructura de la Battle Arena (Mini App)\n` +
      `🔧 Mantenimiento continuo y nuevas funciones</blockquote>\n\n` +
      `📜 <b>Transparencia</b>\n` +
      `<blockquote>Todas las donaciones son <b>100% voluntarias</b> y <b>no otorgan ninguna ventaja, objeto ni Pokémon</b>. Todo el contenido sigue siendo gratuito.</blockquote>\n\n` +
      `<i>Elige abajo el método que prefieras:</i>`
    );
  }

  return (
    `💖 <b>Support PokeBotShowdown</b> ⚡\n\n` +
    `PokeBotShowdown is an independent, free, ad-free project.\n\n` +
    `🛠️ <b>Where do donations go?</b>\n` +
    `<blockquote>🖥️ 24/7 server hosting and PostgreSQL database\n` +
    `⚔️ Battle Arena (Mini App) infrastructure\n` +
    `🔧 Ongoing maintenance and new features</blockquote>\n\n` +
    `📜 <b>Transparency</b>\n` +
    `<blockquote>All donations are <b>100% voluntary</b> and <b>grant no in-game advantage, items, or Pokémon</b>. Every feature stays free for all trainers.</blockquote>\n\n` +
    `<i>Choose your preferred method below:</i>`
  );
}

export function formatDonateStarsMenuMessage(locale: DonateLocale): string {
  if (locale === "es") {
    return (
      `⭐ <b>Donar con Telegram Stars</b>\n\n` +
      `<blockquote>• 100% voluntario — sin ventajas ni recompensas.\n` +
      `• También puedes escribir <code>/donar &lt;cantidad&gt;</code> (${MIN_STAR_AMOUNT}–${MAX_STAR_AMOUNT} ⭐).</blockquote>\n\n` +
      `<i>Selecciona una cantidad:</i>`
    );
  }

  return (
    `⭐ <b>Donate with Telegram Stars</b>\n\n` +
    `<blockquote>• 100% voluntary — no in-game perks or advantages.\n` +
    `• You can also send <code>/donate &lt;amount&gt;</code> (${MIN_STAR_AMOUNT}–${MAX_STAR_AMOUNT} ⭐).</blockquote>\n\n` +
    `<i>Select an amount:</i>`
  );
}

export function formatDonateGroupDmSentMessage(
  locale: DonateLocale,
  username: string | undefined,
): string {
  const mention = username ? ` @${escapeHtml(username)}` : "";
  if (locale === "es") {
    return `💖 Te envié las opciones de donación por mensaje privado,${mention}. ¡Gracias por apoyar el proyecto!`;
  }
  return `💖 I sent you the donation options in a private message,${mention}. Thank you for supporting the project!`;
}

export function formatDonateGroupDmFailedMessage(
  locale: DonateLocale,
  username: string | undefined,
): string {
  const mention = username ? ` @${escapeHtml(username)}` : "";
  if (locale === "es") {
    return (
      `💖 No pude enviarte un mensaje privado,${mention}.\n` +
      `Abre primero el chat privado del bot con el botón de abajo y vuelve a intentar /donar.`
    );
  }
  return (
    `💖 I couldn't send you a private message,${mention}.\n` +
    `Please open a private chat with the bot using the button below and try /donate there.`
  );
}

export function formatDonationThankYouMessage(locale: DonateLocale, stars: number): string {
  if (locale === "es") {
    return (
      `💖 <b>¡Muchísimas gracias por tu donación de ${stars} ⭐!</b>\n\n` +
      `Tu apoyo voluntario ayuda directamente a mantener los servidores y el desarrollo de PokeBotShowdown. ¡A atraparlos todos! ⚡`
    );
  }

  return (
    `💖 <b>Thank you so much for your ${stars} ⭐ donation!</b>\n\n` +
    `Your voluntary support directly helps cover server hosting and keep PokeBotShowdown running. Catch 'em all! ⚡`
  );
}

export function formatDonationAdminNotice(params: {
  username?: string | undefined;
  userId?: number | undefined;
  stars: number;
  chargeId: string;
}): string {
  const donor = params.username
    ? `@${escapeHtml(params.username)}`
    : `ID <code>${params.userId ?? "unknown"}</code>`;
  return (
    `⭐ <b>New Telegram Stars Donation</b>\n\n` +
    `<blockquote>Donor: ${donor} (<code>${params.userId ?? "unknown"}</code>)\n` +
    `Amount: <b>${params.stars} XTR</b>\n` +
    `Charge ID: <code>${escapeHtml(params.chargeId)}</code></blockquote>`
  );
}

export function createDonateMainKeyboard(
  locale: DonateLocale,
  config: DonationConfig,
): InlineKeyboard {
  const kb = new InlineKeyboard();

  if (config.starsEnabled) {
    kb.text(locale === "es" ? "⭐ Telegram Stars" : "⭐ Telegram Stars", "donate:stars:menu");
  }

  return kb;
}

export function createDonateStarsKeyboard(locale: DonateLocale): InlineKeyboard {
  const kb = new InlineKeyboard();

  kb.text(`⭐ ${STAR_PRESET_AMOUNTS[0]}`, `donate:stars:${STAR_PRESET_AMOUNTS[0]}`)
    .text(`⭐ ${STAR_PRESET_AMOUNTS[1]}`, `donate:stars:${STAR_PRESET_AMOUNTS[1]}`)
    .text(`⭐ ${STAR_PRESET_AMOUNTS[2]}`, `donate:stars:${STAR_PRESET_AMOUNTS[2]}`)
    .row();

  kb.text(`⭐ ${STAR_PRESET_AMOUNTS[3]}`, `donate:stars:${STAR_PRESET_AMOUNTS[3]}`)
    .text(`⭐ ${STAR_PRESET_AMOUNTS[4]}`, `donate:stars:${STAR_PRESET_AMOUNTS[4]}`)
    .text(locale === "es" ? "✏️ Otro" : "✏️ Custom", "donate:stars:custom")
    .row();

  kb.text(locale === "es" ? "⬅️ Volver" : "⬅️ Back", "donate:menu");

  return kb;
}

export function createDonateGroupKeyboard(
  locale: DonateLocale,
  botUsername: string,
): InlineKeyboard {
  return new InlineKeyboard().url(
    locale === "es" ? "💖 Abrir chat privado" : "💖 Open Private Chat",
    `https://t.me/${botUsername}?start=donate`,
  );
}

export async function sendStarsDonationInvoice(
  ctx: AppContext,
  locale: DonateLocale,
  amount: number,
): Promise<void> {
  const title =
    locale === "es"
      ? `Apoyo voluntario a PokeBotShowdown (${amount} ⭐)`
      : `Voluntary Support for PokeBotShowdown (${amount} ⭐)`;
  const description =
    locale === "es"
      ? "Donación 100% voluntaria para servidores y mantenimiento. No otorga ventajas ni objetos en el bot."
      : "100% voluntary donation for server hosting and maintenance. Grants no in-game items or advantages.";
  const label = locale === "es" ? "Donación voluntaria" : "Voluntary Donation";
  const payload = buildStarsPayload(amount, ctx.from?.id);

  await ctx.replyWithInvoice(title, description, payload, "XTR", [{ label, amount }], {
    provider_token: "",
  });
}
