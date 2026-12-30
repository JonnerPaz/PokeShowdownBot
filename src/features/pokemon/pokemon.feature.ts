import { CommandGroup } from "@grammyjs/commands";
import { createConversation } from "@grammyjs/conversations";
import { Composer, InlineKeyboard } from "grammy";

import type { AppContext } from "../../presentation/data/types.js";
import { registerFeatureConversationCommand } from "../common/commandHelper.js";
import { resolveLocale, t } from "../common/i18n.js";

import { registerBoxHandlers } from "./handlers/box.handlers.js";
import { registerCarouselHandlers } from "./handlers/carousel.handlers.js";
import { registerGiftHandlers } from "./handlers/gift.handlers.js";
import { registerGroupSpawnsHandlers } from "./handlers/groupSpawns.handlers.js";
import { registerReleaseHandlers } from "./handlers/release.handlers.js";
import { createPokemonFeatureRuntime } from "./handlers/runtime.js";
import { registerTeamHandlers } from "./handlers/team.handlers.js";
import { registerTradeHandlers } from "./handlers/trade.handlers.js";
import { registerUpgradeHandlers } from "./handlers/upgrade.handlers.js";
import {
  generatePokemonConversation,
  nicknameConversation,
  type PokemonConversationDeps,
  pokemonSummaryConversation,
} from "./pokemon.conversations.js";

/**
 * Orchestrates the Pokémon vertical slice by composing its 8 focused domain
 * handler modules (`handlers/*.handlers.ts`), parallel conversations, and
 * orphaned callback fallbacks.
 */
export function createPokemonFeature(deps: PokemonConversationDeps): Composer<AppContext> {
  const feature = new Composer<AppContext>();
  const commandGroup = new CommandGroup<AppContext>();
  const runtime = createPokemonFeatureRuntime(deps, commandGroup);

  // 1. Group spawns, PC Box filters/batch release, Party/Box carousel, and Release flows
  registerGroupSpawnsHandlers(feature, runtime);
  registerBoxHandlers(feature, runtime);
  registerCarouselHandlers(feature, runtime);
  registerReleaseHandlers(feature, runtime);

  // 2. Parallel grammY conversations (mounted before private-chat text listeners)
  feature.use(
    createConversation<AppContext, AppContext>(
      (conv, ctx) => pokemonSummaryConversation(conv, ctx, runtime.deps),
      { id: "pokemonSummary", parallel: true },
    ),
  );
  feature.use(
    createConversation<AppContext, AppContext>(
      (conv, ctx) => generatePokemonConversation(conv, ctx, runtime.deps),
      { id: "generatePokemon", parallel: true },
    ),
  );
  feature.use(
    createConversation<AppContext, AppContext>(
      (conv, ctx) => nicknameConversation(conv, ctx, runtime.deps),
      { id: "nickname", parallel: true },
    ),
  );

  registerFeatureConversationCommand(commandGroup, "POKEMON_SUMMARY", "pokemonSummary");
  registerFeatureConversationCommand(commandGroup, "NICKNAME", "nickname");

  // 3. Fallback handlers for expired/orphaned catch and legacy trade buttons
  feature.callbackQuery(/^catch(:.+)?$/, async (ctx) => {
    const locale = resolveLocale(ctx);
    await ctx.answerCallbackQuery({
      text: t(locale, "pokemon.catchExpiredAlert"),
      show_alert: true,
    });
    await ctx.editMessageReplyMarkup({ reply_markup: new InlineKeyboard() }).catch(() => {});
  });

  feature.callbackQuery(/^trade-(accept|confirm|reject):.+$/, async (ctx) => {
    const locale = resolveLocale(ctx);
    await ctx.answerCallbackQuery({
      text: t(locale, "pokemon.tradeExpiredAlert"),
      show_alert: true,
    });
    await ctx.editMessageReplyMarkup({ reply_markup: new InlineKeyboard() }).catch(() => {});
  });

  // 4. Stateless Upgrade (/evolve & /shiny), Trade, Gift, and DM Team Builder flows
  registerUpgradeHandlers(feature, runtime);
  registerTradeHandlers(feature, runtime);
  registerGiftHandlers(feature, runtime);
  registerTeamHandlers(feature, runtime);

  feature.use(commandGroup.middleware());
  return feature;
}
