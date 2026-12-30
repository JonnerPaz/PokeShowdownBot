import { type Composer, InlineKeyboard } from "grammy";

import { EVOLVE_CAP } from "../../../domain/data/constants.js";
import type { PokemonEntity } from "../../../domain/entities/index.js";
import { getPokemonLevel } from "../../../domain/pokemon/helpers.js";
import type { AppContext } from "../../../presentation/data/types.js";
import {
  type BotLocale,
  escapeHtml,
  isGroupChat,
  registerFeatureCommand,
  resolveLocale,
  t,
} from "../../common/index.js";
import * as inventory from "../inventory.service.js";

import type { InventoryFeatureRuntime } from "./runtime.js";

export function registerUseItemHandlers(
  feature: Composer<AppContext>,
  rt: InventoryFeatureRuntime,
): void {
  const { deps, commandGroup, candyInFlight, incenseInFlight } = rt;

  async function applyRareCandyToPokemon(
    userId: number,
    pokemon: PokemonEntity,
    locale: BotLocale,
  ): Promise<{ text: string }> {
    if (!deps.pokemonDataSource) {
      return { text: t(locale, "common.genericError") };
    }
    if (candyInFlight.has(userId)) {
      return { text: t(locale, "common.genericError") };
    }

    candyInFlight.add(userId);
    try {
      const consumed = await deps.userDataSource.consumeItem(userId, "rareCandies");
      if (!consumed) {
        return { text: t(locale, "inventory.useNoCandy") };
      }

      const nextCaught = pokemon.timesCaught + 1;
      await deps.pokemonDataSource.updatePokemon(pokemon, { timesCaught: nextCaught });
      const displayName = escapeHtml(
        pokemon.nickname
          ? `${pokemon.nickname} (${pokemon.name.charAt(0).toUpperCase() + pokemon.name.slice(1)})`
          : pokemon.name.charAt(0).toUpperCase() + pokemon.name.slice(1),
      );
      const evolveNote = nextCaught >= EVOLVE_CAP ? t(locale, "inventory.useCandyEvolveNote") : "";
      return {
        text: t(locale, "inventory.useCandySuccess", {
          name: displayName,
          level: getPokemonLevel(nextCaught),
          timesCaught: nextCaught,
          evolveNote,
        }),
      };
    } finally {
      candyInFlight.delete(userId);
    }
  }

  async function triggerIncenseInGroup(
    ctx: AppContext,
    userId: number,
    username: string,
    locale: BotLocale,
  ): Promise<{ ok: boolean; message: string }> {
    if (!isGroupChat(ctx) || !ctx.chat) {
      return { ok: false, message: t(locale, "inventory.useIncenseGroupOnly") };
    }
    if (!deps.groupEncounterService || !deps.pokeApi) {
      return { ok: false, message: t(locale, "common.genericError") };
    }

    const chatId = ctx.chat.id;
    if (incenseInFlight.has(chatId) || deps.groupEncounterService.hasActiveEncounter(chatId)) {
      return { ok: false, message: t(locale, "inventory.useIncenseActiveEncounter") };
    }

    const remainingMs = deps.groupEncounterService.getIncenseCooldownRemainingMs(chatId);
    if (remainingMs > 0) {
      return {
        ok: false,
        message: t(locale, "inventory.useIncenseCooldown", {
          remaining: inventory.formatShortDuration(remainingMs),
        }),
      };
    }

    incenseInFlight.add(chatId);
    try {
      const consumed = await deps.userDataSource.consumeItem(userId, "incenses");
      if (!consumed) {
        return { ok: false, message: t(locale, "inventory.useNoIncense") };
      }

      const spawnLocale =
        ctx.groupSettings?.language === "es" || ctx.groupSettings?.language === "en"
          ? ctx.groupSettings.language
          : locale;
      const timeoutMs = ctx.groupSettings
        ? ctx.groupSettings.encounterTimeoutMinutes * 60 * 1000
        : undefined;

      try {
        await deps.groupEncounterService.spawnGroupPokemon(
          ctx.api,
          chatId,
          { pokeApi: deps.pokeApi },
          {
            source: "incense",
            locale: spawnLocale,
            timeoutMs,
            triggeredByUsername: username,
          },
        );
      } catch (error) {
        // Refund the consumed Incense if spawning fails so trainers never lose paid items.
        await deps.userDataSource
          .updateUser(consumed, { incenses: consumed.incenses + 1 })
          .catch(() => {});
        throw error;
      }

      deps.groupEncounterService.recordIncenseUse(chatId);
      return { ok: true, message: t(locale, "inventory.useIncenseSuccess") };
    } finally {
      incenseInFlight.delete(chatId);
    }
  }

  // /use (/usar) command for Rare Candy & Incense
  registerFeatureCommand(commandGroup, "USE_ITEM", async (ctx) => {
    const userId = ctx.from?.id;
    if (!userId) return;
    const locale = resolveLocale(ctx);

    const user = await deps.userDataSource.findUserByTelegramId(userId);
    if (!user) {
      await ctx.reply(t(locale, "common.notRegistered"));
      return;
    }

    const tokens = (ctx.message?.text ?? "").trim().split(/\s+/).slice(1);
    const sub = tokens[0]?.toLowerCase() ?? "";
    const argRest = tokens.slice(1).join(" ").trim();

    if (sub === "incense" || sub === "lure" || sub === "incienso") {
      if (user.incenses <= 0) {
        await ctx.reply(t(locale, "inventory.useNoIncense"));
        return;
      }
      const res = await triggerIncenseInGroup(ctx, userId, user.username, locale);
      if (!res.ok) {
        await ctx.reply(res.message, { parse_mode: "HTML" });
      }
      return;
    }

    if (sub === "candy" || sub === "rarecandy" || sub === "caramelo") {
      if (user.rareCandies <= 0) {
        await ctx.reply(t(locale, "inventory.useNoCandy"));
        return;
      }
      if (user.pokemons.length === 0) {
        await ctx.reply(t(locale, "inventory.useCandyNoPokemon"));
        return;
      }

      if (!argRest) {
        await ctx.reply(t(locale, "inventory.useCandyPickPrompt", { count: user.rareCandies }), {
          parse_mode: "HTML",
          reply_markup: inventory.buildCandyPokemonKeyboard(user, userId, 0, locale),
        });
        return;
      }

      const lower = argRest.toLowerCase();
      const targetPokemon = user.pokemons.find(
        (p) => p.name.toLowerCase() === lower || p.nickname?.toLowerCase() === lower,
      );
      if (!targetPokemon) {
        await ctx.reply(t(locale, "inventory.useCandyNotFound", { query: argRest }));
        return;
      }

      const res = await applyRareCandyToPokemon(userId, targetPokemon, locale);
      await ctx.reply(res.text, { parse_mode: "HTML" });
      return;
    }

    await ctx.reply(t(locale, "inventory.useUsage"), { parse_mode: "HTML" });
  });

  // Quick-use buttons from /bag
  feature.callbackQuery(/^inv:use:(candy|incense):(\d+)$/, async (ctx) => {
    const kind = ctx.match[1] as "candy" | "incense";
    const callerId = Number(ctx.match[2]);
    if (!ctx.from) return;
    const locale = resolveLocale(ctx);

    if (ctx.from.id !== callerId) {
      await ctx.answerCallbackQuery({
        text: t(locale, "inventory.useNotYoursAlert"),
        show_alert: true,
      });
      return;
    }

    const user = await deps.userDataSource.findUserByTelegramId(ctx.from.id);
    if (!user) return;

    if (kind === "incense") {
      if (user.incenses <= 0) {
        await ctx.answerCallbackQuery({
          text: t(locale, "inventory.useNoIncense"),
          show_alert: true,
        });
        return;
      }
      const res = await triggerIncenseInGroup(ctx, ctx.from.id, user.username, locale);
      await ctx.answerCallbackQuery({
        text: res.message.replace(/[*_`]/g, ""),
        show_alert: !res.ok,
      });
      return;
    }

    if (user.rareCandies <= 0) {
      await ctx.answerCallbackQuery({ text: t(locale, "inventory.useNoCandy"), show_alert: true });
      return;
    }
    if (user.pokemons.length === 0) {
      await ctx.answerCallbackQuery({
        text: t(locale, "inventory.useCandyNoPokemon"),
        show_alert: true,
      });
      return;
    }

    await ctx.answerCallbackQuery();
    await ctx.reply(t(locale, "inventory.useCandyPickPrompt", { count: user.rareCandies }), {
      parse_mode: "HTML",
      reply_markup: inventory.buildCandyPokemonKeyboard(user, ctx.from.id, 0, locale),
    });
  });

  feature.callbackQuery(/^inv:candy:page:(\d+):(\d+)$/, async (ctx) => {
    const page = Number(ctx.match[1]);
    const callerId = Number(ctx.match[2]);
    if (!ctx.from) return;
    const locale = resolveLocale(ctx);

    if (ctx.from.id !== callerId) {
      await ctx.answerCallbackQuery({
        text: t(locale, "inventory.useNotYoursAlert"),
        show_alert: true,
      });
      return;
    }

    const user = await deps.userDataSource.findUserByTelegramId(ctx.from.id);
    if (!user) return;

    await ctx.answerCallbackQuery();
    await ctx
      .editMessageReplyMarkup({
        reply_markup: inventory.buildCandyPokemonKeyboard(user, ctx.from.id, page, locale),
      })
      .catch(() => {});
  });

  feature.callbackQuery(/^inv:candy:pick:(\d+):(\d+)$/, async (ctx) => {
    const pokemonId = Number(ctx.match[1]);
    const callerId = Number(ctx.match[2]);
    if (!ctx.from) return;
    const locale = resolveLocale(ctx);

    if (ctx.from.id !== callerId) {
      await ctx.answerCallbackQuery({
        text: t(locale, "inventory.useNotYoursAlert"),
        show_alert: true,
      });
      return;
    }

    const user = await deps.userDataSource.findUserByTelegramId(ctx.from.id);
    if (!user) return;

    const pokemon = user.pokemons.find((p) => p.id === pokemonId);
    if (!pokemon) {
      await ctx.answerCallbackQuery({
        text: t(locale, "pokemon.notInCollectionAlert"),
        show_alert: true,
      });
      return;
    }

    const res = await applyRareCandyToPokemon(ctx.from.id, pokemon, locale);
    await ctx.answerCallbackQuery();
    await ctx
      .editMessageText(res.text, {
        parse_mode: "HTML",
        reply_markup: new InlineKeyboard(),
      })
      .catch(() => {});
  });

  feature.callbackQuery(/^inv:candy:cancel:(\d+)$/, async (ctx) => {
    const callerId = Number(ctx.match[1]);
    if (!ctx.from) return;
    const locale = resolveLocale(ctx);

    if (ctx.from.id !== callerId) {
      await ctx.answerCallbackQuery({
        text: t(locale, "inventory.useNotYoursAlert"),
        show_alert: true,
      });
      return;
    }

    await ctx.answerCallbackQuery();
    await ctx
      .editMessageText(t(locale, "inventory.useCandyCancelled"), {
        reply_markup: new InlineKeyboard(),
      })
      .catch(() => {});
  });
}
