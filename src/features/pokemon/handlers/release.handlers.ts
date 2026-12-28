import { InlineKeyboard, type Composer } from "grammy";

import type { AppContext } from "../../../presentation/data/types.js";
import { registerFeatureCommand } from "../../common/commandHelper.js";
import { resolveLocale, t } from "../../common/i18n.js";
import { dismissMenuMessage } from "../../common/menuLifecycle.js";
import { escapeMarkdown } from "../../common/stringHelper.js";
import {
  buildBatchReleasePlan,
  filterBoxPokemons,
  formatBatchReleasePreview,
  parseBoxFilterTokens,
} from "../pokemon.boxFilter.js";
import {
  createBatchReleaseKeyboard,
  createReleaseConfirmKeyboard,
  createReleasePickKeyboard,
  type ReleaseOrigin,
} from "../pokemon.keyboards.js";
import {
  findReleaseCandidate,
  formatReleaseConfirmationPrompt,
  formatReleasePickPrompt,
  getReleaseReward,
} from "../pokemon.release.js";
import { RELEASE_PAGE_SIZE } from "../pokemon.upgrade.js";
import { editCarouselMedia } from "./carousel.handlers.js";
import type { PokemonFeatureRuntime } from "./runtime.js";

export function registerReleaseHandlers(
  feature: Composer<AppContext>,
  rt: PokemonFeatureRuntime,
): void {
  const { deps, commandGroup, menuLifecycle } = rt;

  // Cancel Release from /release text picker or direct /release <name>
  feature.callbackQuery(/^pkmn:rel:cancel:(\d+)$/, async (ctx) => {
    const locale = resolveLocale(ctx);
    const targetUserId = ctx.match[1]!;
    if (String(ctx.from?.id) !== targetUserId) {
      await ctx.answerCallbackQuery({
        text: t(locale, "pokemon.notYourParty"),
        show_alert: true,
      });
      return;
    }

    const msgChatId = ctx.callbackQuery.message?.chat.id;
    const msgId = ctx.callbackQuery.message?.message_id;
    if (msgChatId !== undefined && msgId !== undefined) {
      menuLifecycle.clear(msgChatId, msgId);
    }

    await ctx.answerCallbackQuery({ text: t(locale, "pokemon.releaseCancelledAlert") });
    await dismissMenuMessage(ctx, t(locale, "pokemon.releaseCancelledMsg"));
  });

  // Paginate /release picker
  feature.callbackQuery(/^pkmn:rel:page:(\d+):(\d+)$/, async (ctx) => {
    const locale = resolveLocale(ctx);
    const page = Number(ctx.match[1]);
    const targetUserId = ctx.match[2]!;
    if (String(ctx.from?.id) !== targetUserId) {
      await ctx.answerCallbackQuery({
        text: t(locale, "pokemon.notYourParty"),
        show_alert: true,
      });
      return;
    }

    const user = await deps.userDataSource.findUserByTelegramId(ctx.from!.id);
    if (!user || user.pokemons.length <= 1) {
      await ctx.answerCallbackQuery({
        text: t(locale, "pokemon.cannotReleaseOnlyShortAlert"),
        show_alert: true,
      });
      return;
    }

    const totalPages = Math.max(1, Math.ceil(user.pokemons.length / RELEASE_PAGE_SIZE));
    const safePage = Math.max(0, Math.min(page, totalPages - 1));
    const msgChatId = ctx.callbackQuery.message?.chat.id;
    const msgId = ctx.callbackQuery.message?.message_id;
    if (msgChatId !== undefined && msgId !== undefined) {
      menuLifecycle.schedule(ctx.api, msgChatId, msgId);
    }

    await ctx.answerCallbackQuery();
    await ctx
      .editMessageText(formatReleasePickPrompt(locale, safePage, totalPages), {
        parse_mode: "Markdown",
        reply_markup: createReleasePickKeyboard(user, locale, safePage),
      })
      .catch(() => {});
  });

  // Release Confirmation Prompt
  feature.callbackQuery(/^pkmn:rel:ask:(\d+):(\d+):(party|box|list|direct):(\d+)$/, async (ctx) => {
    const locale = resolveLocale(ctx);
    const pokemonId = Number(ctx.match[1]);
    const currentIndex = Number(ctx.match[2]);
    const viewMode = ctx.match[3] as ReleaseOrigin;
    const targetUserId = ctx.match[4]!;

    if (String(ctx.from?.id) !== targetUserId) {
      await ctx.answerCallbackQuery({
        text: t(locale, "pokemon.notYourPartyBoth"),
        show_alert: true,
      });
      return;
    }

    const user = await deps.userDataSource.findUserByTelegramId(ctx.from!.id);
    if (!user) return;

    if (user.pokemons.length <= 1) {
      await ctx.answerCallbackQuery({
        text: t(locale, "pokemon.cannotReleaseOnlyAlert"),
        show_alert: true,
      });
      return;
    }

    const targetPokemon = user.pokemons.find((p) => p.id === pokemonId);
    if (!targetPokemon) {
      await ctx.answerCallbackQuery({
        text: t(locale, "pokemon.notInCollectionAlert"),
        show_alert: true,
      });
      return;
    }

    const metadata = await rt.resolveReleaseMetadata(targetPokemon.name);
    const caption = formatReleaseConfirmationPrompt(targetPokemon, locale, metadata);
    const reply_markup = createReleaseConfirmKeyboard(
      pokemonId,
      currentIndex,
      viewMode,
      targetUserId,
      locale,
    );

    const msgChatId = ctx.callbackQuery.message?.chat.id;
    const msgId = ctx.callbackQuery.message?.message_id;
    if (
      (viewMode === "list" || viewMode === "direct") &&
      msgChatId !== undefined &&
      msgId !== undefined
    ) {
      menuLifecycle.schedule(ctx.api, msgChatId, msgId);
    }

    await ctx.answerCallbackQuery();
    if (viewMode === "list" || viewMode === "direct") {
      await ctx.editMessageText(caption, { parse_mode: "Markdown", reply_markup }).catch(() => {});
    } else {
      await ctx
        .editMessageCaption({ caption, parse_mode: "Markdown", reply_markup })
        .catch(() => {});
    }
  });

  // Execute Release and Grant Pokéball Rewards
  feature.callbackQuery(/^pkmn:rel:do:(\d+):(\d+):(party|box|list|direct):(\d+)$/, async (ctx) => {
    const locale = resolveLocale(ctx);
    const pokemonId = Number(ctx.match[1]);
    const currentIndex = Number(ctx.match[2]);
    const viewMode = ctx.match[3] as ReleaseOrigin;
    const targetUserId = ctx.match[4]!;

    if (String(ctx.from?.id) !== targetUserId) {
      await ctx.answerCallbackQuery({
        text: t(locale, "pokemon.notYourParty"),
        show_alert: true,
      });
      return;
    }

    const user = await deps.userDataSource.findUserByTelegramId(ctx.from!.id);
    if (!user || user.id === null) return;

    if (user.pokemons.length <= 1) {
      await ctx.answerCallbackQuery({
        text: t(locale, "pokemon.cannotReleaseOnlyShortAlert"),
        show_alert: true,
      });
      return;
    }

    const targetPokemon = user.pokemons.find((p) => p.id === pokemonId);
    if (!targetPokemon) {
      await ctx.answerCallbackQuery({
        text: t(locale, "pokemon.alreadyReleasedAlert"),
        show_alert: true,
      });
      return;
    }

    const deleted = await deps.pokemonDataSource.deletePokemon(pokemonId, user.id);
    if (!deleted) {
      await ctx.answerCallbackQuery({
        text: t(locale, "pokemon.alreadyReleasedAlert"),
        show_alert: true,
      });
      return;
    }

    const metadata = await rt.resolveReleaseMetadata(targetPokemon.name);
    const reward = getReleaseReward(targetPokemon, locale, metadata);
    await deps.userDataSource.addBalls(ctx.from!.id, {
      pokeballs: reward.pokeballs,
      greatballs: reward.greatballs,
      ultraballs: reward.ultraballs,
    });

    const pName =
      targetPokemon.nickname ??
      targetPokemon.name.charAt(0).toUpperCase() + targetPokemon.name.slice(1);

    await ctx.answerCallbackQuery({
      text: t(locale, "pokemon.releasedAlert", { name: pName, rewardText: reward.text }),
      show_alert: true,
    });

    const refreshed = await deps.userDataSource.findUserByTelegramId(ctx.from!.id);
    if (!refreshed || refreshed.pokemons.length === 0) return;

    if (viewMode === "list" || viewMode === "direct") {
      const msgChatId = ctx.callbackQuery.message?.chat.id;
      const msgId = ctx.callbackQuery.message?.message_id;
      if (viewMode === "direct" || refreshed.pokemons.length <= 1) {
        if (msgChatId !== undefined && msgId !== undefined) {
          menuLifecycle.clear(msgChatId, msgId);
        }
        await ctx
          .editMessageText(
            t(locale, "pokemon.releasedEditMsg", {
              name: escapeMarkdown(pName),
              rewardText: reward.text,
            }),
            { parse_mode: "Markdown", reply_markup: new InlineKeyboard() },
          )
          .catch(() => {});
      } else {
        const totalPages = Math.max(1, Math.ceil(refreshed.pokemons.length / RELEASE_PAGE_SIZE));
        const safePage = Math.max(0, Math.min(currentIndex, totalPages - 1));
        if (msgChatId !== undefined && msgId !== undefined) {
          menuLifecycle.schedule(ctx.api, msgChatId, msgId);
        }
        await ctx
          .editMessageText(formatReleasePickPrompt(locale, safePage, totalPages), {
            parse_mode: "Markdown",
            reply_markup: createReleasePickKeyboard(refreshed, locale, safePage),
          })
          .catch(() => {});
      }
      return;
    }

    const targetMode =
      viewMode === "party"
        ? refreshed.party.length > 0
          ? "party"
          : "box"
        : refreshed.box.length > 0
          ? "box"
          : "party";
    await editCarouselMedia(ctx, refreshed, targetMode, currentIndex, locale);
  });

  // Mount /release command (supports `/release` picker, `/release <name>`, and `/release batch [filters]`)
  registerFeatureCommand(commandGroup, "RELEASE", async (ctx) => {
    const userId = ctx.from?.id;
    if (!userId) return;
    const locale = resolveLocale(ctx);

    const user = await deps.userDataSource.findUserByTelegramId(userId);
    if (!user) {
      await ctx.reply(t(locale, "pokemon.notRegisteredJourney"));
      return;
    }

    if (user.pokemons.length <= 1) {
      await ctx.reply(t(locale, "pokemon.cannotReleaseOnlyMsg"), { parse_mode: "Markdown" });
      return;
    }

    const tokens = (ctx.message?.text ?? "").trim().split(/\s+/).slice(1);
    const firstToken = tokens[0]?.toLowerCase();
    if (firstToken === "batch" || firstToken === "lote") {
      if (user.box.length === 0) {
        await ctx.reply(t(locale, "pokemon.batchBoxEmptyMsg"), { parse_mode: "Markdown" });
        return;
      }

      const filter = parseBoxFilterTokens(tokens.slice(1));
      const matchedBox = filterBoxPokemons(user.box, filter);
      const metadataMap = await rt.resolveReleaseMetadataMap(matchedBox);
      const plan = buildBatchReleasePlan(user, filter, false, metadataMap);
      if (plan.releasable.length === 0 && plan.skippedShinies.length === 0) {
        await ctx.reply(t(locale, "pokemon.batchNoMatchMsg"), { parse_mode: "Markdown" });
        return;
      }

      const previewText = formatBatchReleasePreview(plan, filter, false, locale);
      const reply_markup = createBatchReleaseKeyboard(plan, filter, false, String(userId), locale);
      await ctx.reply(previewText, { parse_mode: "Markdown", reply_markup });
      return;
    }

    const query = tokens.join(" ").trim();
    if (query) {
      const targetPokemon = findReleaseCandidate(user.pokemons, query, user.buddyPokemonId);
      if (!targetPokemon || targetPokemon.id === null) {
        await ctx.reply(
          `❌ Could not find *${escapeMarkdown(query)}* in your collection. Use /release to browse your Pokémon.`,
          { parse_mode: "Markdown" },
        );
        return;
      }

      const metadata = await rt.resolveReleaseMetadata(targetPokemon.name);
      const caption = formatReleaseConfirmationPrompt(targetPokemon, locale, metadata);
      const reply_markup = createReleaseConfirmKeyboard(
        targetPokemon.id,
        0,
        "direct",
        String(userId),
        locale,
      );
      const sent = await ctx.reply(caption, { parse_mode: "Markdown", reply_markup });
      menuLifecycle.schedule(ctx.api, sent.chat.id, sent.message_id);
      return;
    }

    const totalPages = Math.max(1, Math.ceil(user.pokemons.length / RELEASE_PAGE_SIZE));
    const caption = formatReleasePickPrompt(locale, 0, totalPages);
    const reply_markup = createReleasePickKeyboard(user, locale, 0);

    const sent = await ctx.reply(caption, {
      parse_mode: "Markdown",
      reply_markup,
    });
    menuLifecycle.schedule(ctx.api, sent.chat.id, sent.message_id);
  });
}
