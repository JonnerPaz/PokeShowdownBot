import { InlineKeyboard, type Composer } from "grammy";

import { EVOLVE_CAP, SHINY_CAP } from "../../../domain/data/constants.js";
import type { GroupChatEntity } from "../../../domain/entities/groupChat.entity.js";
import type { PokemonEntity } from "../../../domain/entities/pokemon.entity.js";
import type { UserEntity } from "../../../domain/entities/users.entity.js";
import type { AppContext } from "../../../presentation/data/types.js";
import type { CommandKeys } from "../../../presentation/controllers/commands.js";
import { isGroupChat } from "../../common/chatHelper.js";
import { registerFeatureCommand } from "../../common/commandHelper.js";
import { dismissMenuMessage } from "../../common/menuLifecycle.js";
import { escapeMarkdown } from "../../common/stringHelper.js";
import { createEvolvePickKeyboard, createShinyPickKeyboard } from "../pokemon.keyboards.js";
import {
  EVOLVE_PAGE_SIZE,
  findEvolveCandidate,
  findShinyCandidate,
  formatEvolveMenuMessage,
  formatEvolveSuccessMessage,
  formatNoEvolvableMessage,
  formatNoShinyEligibleMessage,
  formatShinyMenuMessage,
  formatShinySuccessMessage,
  getEvolvablePokemons,
  getShinyEligiblePokemons,
  SHINY_PAGE_SIZE,
} from "../pokemon.upgrade.js";
import type { PokemonFeatureRuntime } from "./runtime.js";

type UpgradeExecuteOutcome =
  | {
      ok: true;
      alertText: string;
      statusLine: string;
      finalMessage: (refreshed: UserEntity) => string;
    }
  | { ok: false; commandReply: string; callbackAlert: string };

interface PagedUpgradeFlowConfig {
  commandKey: CommandKeys;
  callbackPrefix: "evolve" | "shiny";
  pageSize: number;
  inFlight: Set<number>;
  getCap: (group: GroupChatEntity | null) => number;
  getEligible: (user: UserEntity, cap: number) => PokemonEntity[];
  findCandidate: (
    pokemons: PokemonEntity[],
    query: string,
    cap: number,
  ) => PokemonEntity | undefined;
  isEligible: (pokemon: PokemonEntity, cap: number) => boolean;
  validateDirectCandidate: (pokemon: PokemonEntity, cap: number) => string | null;
  execute: (
    user: UserEntity,
    pokemon: PokemonEntity,
    cap: number,
  ) => Promise<UpgradeExecuteOutcome>;
  formatNoEligible: (user: UserEntity, cap: number) => string;
  formatMenu: (
    user: UserEntity,
    eligible: PokemonEntity[],
    page: number,
    statusLine: string | undefined,
    cap: number,
  ) => string;
  createKeyboard: (eligible: PokemonEntity[], page: number, userId: number) => InlineKeyboard;
  messages: {
    groupOnlyCommand: string;
    groupOnlyAlert: string;
    inFlightCommand: string;
    inFlightAlert: string;
    notFoundDirect: (escapedQuery: string) => string;
    notYoursMenu: string;
    notYoursClose: string;
    noLongerEligibleAlert: string;
    closedFallback: string;
  };
}

/**
 * Registers a stateless, group-only, paginated Pokémon upgrade flow (`/evolve`
 * or `/shiny`) with direct `<name>` shortcut, per-user concurrency lock,
 * inline pagination, and inactivity auto-delete.
 */
function registerPagedUpgradeFlow(
  feature: Composer<AppContext>,
  rt: PokemonFeatureRuntime,
  cfg: PagedUpgradeFlowConfig,
): void {
  const { deps, commandGroup, menuLifecycle } = rt;

  registerFeatureCommand(commandGroup, cfg.commandKey, async (ctx) => {
    const userId = ctx.from?.id;
    if (!userId) return;

    if (!isGroupChat(ctx)) {
      await ctx.reply(cfg.messages.groupOnlyCommand, { parse_mode: "Markdown" });
      return;
    }

    const user = await deps.userDataSource.findUserByTelegramId(userId);
    if (!user) {
      await ctx.reply("You are not registered! Use /start or /register to begin your journey.");
      return;
    }

    const cap = cfg.getCap(await rt.resolveGroup(ctx));
    const query = (ctx.message?.text ?? "").trim().split(/\s+/).slice(1).join(" ").trim();

    if (query) {
      if (cfg.inFlight.has(userId)) {
        await ctx.reply(cfg.messages.inFlightCommand);
        return;
      }

      const pokemon = cfg.findCandidate(user.pokemons, query, cap);
      if (!pokemon) {
        await ctx.reply(cfg.messages.notFoundDirect(escapeMarkdown(query)), {
          parse_mode: "Markdown",
        });
        return;
      }

      const validationError = cfg.validateDirectCandidate(pokemon, cap);
      if (validationError) {
        await ctx.reply(validationError, { parse_mode: "Markdown" });
        return;
      }

      cfg.inFlight.add(userId);
      try {
        const outcome = await cfg.execute(user, pokemon, cap);
        if (!outcome.ok) {
          await ctx.reply(outcome.commandReply, { parse_mode: "Markdown" });
          return;
        }
        await ctx.reply(outcome.finalMessage(user), { parse_mode: "Markdown" });
      } finally {
        cfg.inFlight.delete(userId);
      }
      return;
    }

    const eligible = cfg.getEligible(user, cap);
    if (eligible.length === 0) {
      await ctx.reply(cfg.formatNoEligible(user, cap), { parse_mode: "Markdown" });
      return;
    }

    const sent = await ctx.reply(cfg.formatMenu(user, eligible, 0, undefined, cap), {
      parse_mode: "Markdown",
      reply_markup: cfg.createKeyboard(eligible, 0, userId),
    });
    menuLifecycle.schedule(ctx.api, sent.chat.id, sent.message_id);
  });

  const pageRegex = new RegExp(`^pkmn:${cfg.callbackPrefix}:page:(\\d+):(\\d+)$`);
  feature.callbackQuery(pageRegex, async (ctx) => {
    const page = Number(ctx.match[1]);
    const callerId = Number(ctx.match[2]);
    if (!ctx.from) return;

    if (!isGroupChat(ctx)) {
      await ctx.answerCallbackQuery({ text: cfg.messages.groupOnlyAlert, show_alert: true });
      return;
    }

    if (ctx.from.id !== callerId) {
      await ctx.answerCallbackQuery({ text: cfg.messages.notYoursMenu, show_alert: true });
      return;
    }

    const user = await deps.userDataSource.findUserByTelegramId(callerId);
    if (!user) return;
    const cap = cfg.getCap(await rt.resolveGroup(ctx));
    const eligible = cfg.getEligible(user, cap);
    const msgChatId = ctx.callbackQuery.message?.chat.id;
    const msgId = ctx.callbackQuery.message?.message_id;

    if (eligible.length === 0) {
      if (msgChatId !== undefined && msgId !== undefined) {
        menuLifecycle.clear(msgChatId, msgId);
      }
      await ctx.answerCallbackQuery();
      await ctx
        .editMessageText(cfg.formatNoEligible(user, cap), {
          parse_mode: "Markdown",
          reply_markup: new InlineKeyboard(),
        })
        .catch(() => {});
      return;
    }

    const totalPages = Math.max(1, Math.ceil(eligible.length / cfg.pageSize));
    const safePage = Math.max(0, Math.min(page, totalPages - 1));
    if (msgChatId !== undefined && msgId !== undefined) {
      menuLifecycle.schedule(ctx.api, msgChatId, msgId);
    }

    await ctx.answerCallbackQuery();
    await ctx
      .editMessageText(cfg.formatMenu(user, eligible, safePage, undefined, cap), {
        parse_mode: "Markdown",
        reply_markup: cfg.createKeyboard(eligible, safePage, callerId),
      })
      .catch(() => {});
  });

  const goRegex = new RegExp(`^pkmn:${cfg.callbackPrefix}:go:(\\d+):(\\d+):(\\d+)$`);
  feature.callbackQuery(goRegex, async (ctx) => {
    const pokemonId = Number(ctx.match[1]);
    const page = Number(ctx.match[2]);
    const callerId = Number(ctx.match[3]);
    if (!ctx.from) return;

    if (!isGroupChat(ctx)) {
      await ctx.answerCallbackQuery({ text: cfg.messages.groupOnlyAlert, show_alert: true });
      return;
    }

    if (ctx.from.id !== callerId) {
      await ctx.answerCallbackQuery({ text: cfg.messages.notYoursMenu, show_alert: true });
      return;
    }

    if (cfg.inFlight.has(callerId)) {
      await ctx.answerCallbackQuery({ text: cfg.messages.inFlightAlert, show_alert: false });
      return;
    }

    cfg.inFlight.add(callerId);
    try {
      const user = await deps.userDataSource.findUserByTelegramId(callerId);
      if (!user) return;
      const cap = cfg.getCap(await rt.resolveGroup(ctx));

      const pokemon = user.pokemons.find((p) => p.id === pokemonId);
      if (!pokemon || !cfg.isEligible(pokemon, cap)) {
        await ctx.answerCallbackQuery({
          text: cfg.messages.noLongerEligibleAlert,
          show_alert: true,
        });
        return;
      }

      const outcome = await cfg.execute(user, pokemon, cap);
      if (!outcome.ok) {
        await ctx.answerCallbackQuery({ text: outcome.callbackAlert, show_alert: true });
        return;
      }

      await ctx.answerCallbackQuery({ text: outcome.alertText });

      const refreshed = (await deps.userDataSource.findUserByTelegramId(callerId)) ?? user;
      const remaining = cfg.getEligible(refreshed, cap);
      const msgChatId = ctx.callbackQuery.message?.chat.id;
      const msgId = ctx.callbackQuery.message?.message_id;

      if (remaining.length === 0) {
        if (msgChatId !== undefined && msgId !== undefined) {
          menuLifecycle.clear(msgChatId, msgId);
        }
        await ctx
          .editMessageText(outcome.finalMessage(refreshed), {
            parse_mode: "Markdown",
            reply_markup: new InlineKeyboard(),
          })
          .catch(() => {});
        return;
      }

      const totalPages = Math.max(1, Math.ceil(remaining.length / cfg.pageSize));
      const safePage = Math.max(0, Math.min(page, totalPages - 1));
      if (msgChatId !== undefined && msgId !== undefined) {
        menuLifecycle.schedule(ctx.api, msgChatId, msgId);
      }

      await ctx
        .editMessageText(cfg.formatMenu(refreshed, remaining, safePage, outcome.statusLine, cap), {
          parse_mode: "Markdown",
          reply_markup: cfg.createKeyboard(remaining, safePage, callerId),
        })
        .catch(() => {});
    } finally {
      cfg.inFlight.delete(callerId);
    }
  });

  const closeRegex = new RegExp(`^pkmn:${cfg.callbackPrefix}:close:(\\d+)$`);
  feature.callbackQuery(closeRegex, async (ctx) => {
    const callerId = Number(ctx.match[1]);
    if (!ctx.from) return;

    if (ctx.from.id !== callerId) {
      await ctx.answerCallbackQuery({ text: cfg.messages.notYoursClose, show_alert: true });
      return;
    }

    const msgChatId = ctx.callbackQuery.message?.chat.id;
    const msgId = ctx.callbackQuery.message?.message_id;
    if (msgChatId !== undefined && msgId !== undefined) {
      menuLifecycle.clear(msgChatId, msgId);
    }

    await ctx.answerCallbackQuery({ text: "Closed." });
    await dismissMenuMessage(ctx, cfg.messages.closedFallback);
  });
}

export function registerUpgradeHandlers(
  feature: Composer<AppContext>,
  rt: PokemonFeatureRuntime,
): void {
  registerPagedUpgradeFlow(feature, rt, {
    commandKey: "EVOLVE",
    callbackPrefix: "evolve",
    pageSize: EVOLVE_PAGE_SIZE,
    inFlight: rt.evolveInFlight,
    getCap: (group) => group?.evolveCap ?? EVOLVE_CAP,
    getEligible: getEvolvablePokemons,
    findCandidate: findEvolveCandidate,
    isEligible: (pokemon, cap) => pokemon.timesCaught >= cap,
    validateDirectCandidate: (pokemon, cap) =>
      pokemon.timesCaught < cap
        ? `❌ *${escapeMarkdown(pokemon.name)}* has ${pokemon.timesCaught}/${cap} catches — you need ${cap - pokemon.timesCaught} more to evolve it.`
        : null,
    execute: async (user, pokemon, cap) => {
      const outcome = await rt.executeEvolution(user, pokemon, cap);
      if (!outcome.evolved) {
        return {
          ok: false,
          commandReply: `ℹ️ *${escapeMarkdown(pokemon.name)}* can't evolve any further.`,
          callbackAlert: `${pokemon.name} can't evolve anymore!`,
        };
      }
      const fromCap = pokemon.name.charAt(0).toUpperCase() + pokemon.name.slice(1);
      const evolvedCap = outcome.result.name.charAt(0).toUpperCase() + outcome.result.name.slice(1);
      return {
        ok: true,
        alertText: `🧬 Evolved into ${evolvedCap}!`,
        statusLine: `✅ *${escapeMarkdown(fromCap)}* evolved into *${escapeMarkdown(evolvedCap)}*!`,
        finalMessage: (refreshed) => formatEvolveSuccessMessage(refreshed, pokemon, outcome.result),
      };
    },
    formatNoEligible: formatNoEvolvableMessage,
    formatMenu: formatEvolveMenuMessage,
    createKeyboard: createEvolvePickKeyboard,
    messages: {
      groupOnlyCommand:
        "🧬 *Evolution is only available in group chats!*\nUse /evolve inside a group to evolve your Pokémon.",
      groupOnlyAlert: "🧬 Evolution is only available in group chats!",
      inFlightCommand: "⏳ An evolution is already in progress for you. Please wait a moment.",
      inFlightAlert: "⏳ Evolution already in progress...",
      notFoundDirect: (escapedQuery) =>
        `❌ You don't have *${escapedQuery}* in your collection. Use /evolve to see eligible Pokémon.`,
      notYoursMenu:
        "🚫 This evolution menu belongs to another trainer! Use /evolve to open your own.",
      notYoursClose: "🚫 This evolution menu belongs to another trainer!",
      noLongerEligibleAlert: "This Pokémon is no longer eligible to evolve.",
      closedFallback: "🧬 Evolution menu closed.",
    },
  });

  registerPagedUpgradeFlow(feature, rt, {
    commandKey: "SHINY",
    callbackPrefix: "shiny",
    pageSize: SHINY_PAGE_SIZE,
    inFlight: rt.shinyInFlight,
    getCap: (group) => group?.shinyCap ?? SHINY_CAP,
    getEligible: getShinyEligiblePokemons,
    findCandidate: findShinyCandidate,
    isEligible: (pokemon, cap) => !pokemon.isShiny && pokemon.timesCaught >= cap,
    validateDirectCandidate: (pokemon, cap) => {
      if (pokemon.isShiny) {
        return `✨ *${escapeMarkdown(pokemon.name)}* is already Shiny!`;
      }
      if (pokemon.timesCaught < cap) {
        return `❌ *${escapeMarkdown(pokemon.name)}* has ${pokemon.timesCaught}/${cap} catches — you need ${cap - pokemon.timesCaught} more to unlock Shiny.`;
      }
      return null;
    },
    execute: async (_user, pokemon, cap) => {
      await rt.executeShinyUnlock(pokemon, cap);
      const capName = pokemon.name.charAt(0).toUpperCase() + pokemon.name.slice(1);
      return {
        ok: true,
        alertText: `✨ ${capName} is now Shiny!`,
        statusLine: `✨ *${escapeMarkdown(capName)}* is now Shiny!`,
        finalMessage: (refreshed) => formatShinySuccessMessage(refreshed, pokemon),
      };
    },
    formatNoEligible: formatNoShinyEligibleMessage,
    formatMenu: formatShinyMenuMessage,
    createKeyboard: createShinyPickKeyboard,
    messages: {
      groupOnlyCommand:
        "✨ *Shiny unlocking is only available in group chats!*\nUse /shiny inside a group to make a Pokémon Shiny.",
      groupOnlyAlert: "✨ Shiny unlocking is only available in group chats!",
      inFlightCommand: "⏳ A shiny transformation is already in progress for you. Please wait.",
      inFlightAlert: "⏳ Shiny unlock already in progress...",
      notFoundDirect: (escapedQuery) =>
        `❌ You don't have *${escapedQuery}* in your collection. Use /shiny to see eligible Pokémon.`,
      notYoursMenu: "🚫 This shiny menu belongs to another trainer! Use /shiny to open your own.",
      notYoursClose: "🚫 This shiny menu belongs to another trainer!",
      noLongerEligibleAlert: "This Pokémon is no longer eligible to turn Shiny.",
      closedFallback: "✨ Shiny menu closed.",
    },
  });
}
