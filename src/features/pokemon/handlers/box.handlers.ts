import { InlineKeyboard, InputMediaBuilder, type Composer } from "grammy";

import type { UserEntity } from "../../../domain/entities/users.entity.js";
import type { AppContext } from "../../../presentation/data/types.js";
import { registerFeatureCommand } from "../../common/commandHelper.js";
import { resolveLocale, t, type BotLocale } from "../../common/i18n.js";
import { dismissMenuMessage } from "../../common/menuLifecycle.js";
import {
  buildBatchReleasePlan,
  decodeBoxFilter,
  filterBoxPokemons,
  formatBatchReleasePreview,
  formatBoxFilterSummary,
  hasActiveBoxFilter,
  parseBoxFilterArgs,
  type BoxFilter,
} from "../pokemon.boxFilter.js";
import { formatPokemonCarouselCard, getPokemonFrontSprite } from "../pokemon.carousel.js";
import {
  createBatchReleaseKeyboard,
  createBoxTypePickerKeyboard,
  createPokemonCarouselKeyboard,
} from "../pokemon.keyboards.js";
import { formatBallRewardParts, getReleaseReward } from "../pokemon.release.js";
import type { PokemonFeatureRuntime } from "./runtime.js";

function buildBoxView(
  user: UserEntity,
  filter: BoxFilter,
  targetIndex: number,
  locale: BotLocale = "en",
) {
  const filtered = filterBoxPokemons(user.box, filter);
  if (filtered.length === 0) return null;

  const safeIndex = ((targetIndex % filtered.length) + filtered.length) % filtered.length;
  const currentPokemon = filtered[safeIndex]!;
  const spriteUrl = getPokemonFrontSprite(currentPokemon);
  const filterSummary = formatBoxFilterSummary(filter, locale);
  const baseCaption = formatPokemonCarouselCard(
    currentPokemon,
    user,
    safeIndex,
    filtered.length,
    "box",
    locale,
  );
  const caption = filterSummary
    ? t(locale, "pokemon.filterPrefix", { summary: filterSummary, base: baseCaption })
    : baseCaption;
  const reply_markup = createPokemonCarouselKeyboard(
    user,
    safeIndex,
    "box",
    filter,
    filtered,
    locale,
  );
  return { spriteUrl, caption, reply_markup };
}

export function registerBoxHandlers(
  feature: Composer<AppContext>,
  rt: PokemonFeatureRuntime,
): void {
  const { deps, commandGroup } = rt;

  // Filtered Box Carousel Navigation
  feature.callbackQuery(/^pkmn:b:nav:(\d+):([^:]*):(\d+)$/, async (ctx) => {
    const locale = resolveLocale(ctx);
    const targetIndex = Number(ctx.match[1]);
    const filter = decodeBoxFilter(ctx.match[2] ?? "");
    const targetUserId = ctx.match[3]!;
    if (String(ctx.from?.id) !== targetUserId) {
      await ctx.answerCallbackQuery({
        text: t(locale, "pokemon.notYourStorageBox"),
        show_alert: true,
      });
      return;
    }

    // When triggered from a text-only `/release batch` prompt (no photo), dismiss
    // the prompt instead of attempting an invalid `editMessageMedia` call.
    if (!ctx.callbackQuery.message?.photo) {
      await ctx.answerCallbackQuery({ text: t(locale, "pokemon.releaseCancelledAlert") });
      await dismissMenuMessage(ctx, t(locale, "pokemon.releaseCancelledMsg"));
      return;
    }

    const user = await deps.userDataSource.findUserByTelegramId(ctx.from!.id);
    if (!user) return;

    const view = buildBoxView(user, filter, targetIndex, locale);
    if (!view) {
      await ctx.answerCallbackQuery({
        text: t(locale, "pokemon.noMatchFilterAlert"),
        show_alert: true,
      });
      return;
    }

    await ctx.answerCallbackQuery();
    await ctx
      .editMessageMedia(
        InputMediaBuilder.photo(view.spriteUrl, { caption: view.caption, parse_mode: "Markdown" }),
        { reply_markup: view.reply_markup },
      )
      .catch(() => {});
  });

  // Toggle Shiny Filter in Box
  feature.callbackQuery(/^pkmn:b:sh:([^:]*):(\d+)$/, async (ctx) => {
    const locale = resolveLocale(ctx);
    const filter = decodeBoxFilter(ctx.match[1] ?? "");
    const targetUserId = ctx.match[2]!;
    if (String(ctx.from?.id) !== targetUserId) {
      await ctx.answerCallbackQuery({
        text: t(locale, "pokemon.notYourStorage"),
        show_alert: true,
      });
      return;
    }

    const user = await deps.userDataSource.findUserByTelegramId(ctx.from!.id);
    if (!user) return;

    const nextFilter: BoxFilter = {
      ...filter,
      shiny: filter.shiny === true ? undefined : true,
    };
    const view = buildBoxView(user, nextFilter, 0, locale);
    if (!view) {
      await ctx.answerCallbackQuery({
        text: t(locale, "pokemon.noShinyMatchAlert"),
        show_alert: true,
      });
      return;
    }

    await ctx.answerCallbackQuery();
    await ctx
      .editMessageMedia(
        InputMediaBuilder.photo(view.spriteUrl, { caption: view.caption, parse_mode: "Markdown" }),
        { reply_markup: view.reply_markup },
      )
      .catch(() => {});
  });

  // Open Type Filter Picker in Box
  feature.callbackQuery(/^pkmn:b:types:([^:]*):(\d+)$/, async (ctx) => {
    const locale = resolveLocale(ctx);
    const filter = decodeBoxFilter(ctx.match[1] ?? "");
    const targetUserId = ctx.match[2]!;
    if (String(ctx.from?.id) !== targetUserId) {
      await ctx.answerCallbackQuery({
        text: t(locale, "pokemon.notYourStorage"),
        show_alert: true,
      });
      return;
    }

    const user = await deps.userDataSource.findUserByTelegramId(ctx.from!.id);
    if (!user) return;

    await ctx.answerCallbackQuery();
    await ctx
      .editMessageCaption({
        caption: t(locale, "pokemon.selectTypeCaption"),
        parse_mode: "Markdown",
        reply_markup: createBoxTypePickerKeyboard(user, filter, locale),
      })
      .catch(() => {});
  });

  // Apply Type Filter in Box
  feature.callbackQuery(/^pkmn:b:type:([^:]*):([^:]*):(\d+)$/, async (ctx) => {
    const locale = resolveLocale(ctx);
    const selectedType = ctx.match[1] ?? "";
    const filter = decodeBoxFilter(ctx.match[2] ?? "");
    const targetUserId = ctx.match[3]!;
    if (String(ctx.from?.id) !== targetUserId) {
      await ctx.answerCallbackQuery({
        text: t(locale, "pokemon.notYourStorage"),
        show_alert: true,
      });
      return;
    }

    const user = await deps.userDataSource.findUserByTelegramId(ctx.from!.id);
    if (!user) return;

    const nextFilter: BoxFilter = {
      ...filter,
      type: selectedType || undefined,
    };
    const view = buildBoxView(user, nextFilter, 0, locale);
    if (!view) {
      await ctx.answerCallbackQuery({
        text: t(locale, "pokemon.noTypeMatchAlert"),
        show_alert: true,
      });
      return;
    }

    await ctx.answerCallbackQuery();
    await ctx
      .editMessageMedia(
        InputMediaBuilder.photo(view.spriteUrl, { caption: view.caption, parse_mode: "Markdown" }),
        { reply_markup: view.reply_markup },
      )
      .catch(() => {});
  });

  // Reset Box Filters
  feature.callbackQuery(/^pkmn:b:clr:(\d+)$/, async (ctx) => {
    const locale = resolveLocale(ctx);
    const targetUserId = ctx.match[1]!;
    if (String(ctx.from?.id) !== targetUserId) {
      await ctx.answerCallbackQuery({
        text: t(locale, "pokemon.notYourStorage"),
        show_alert: true,
      });
      return;
    }

    const user = await deps.userDataSource.findUserByTelegramId(ctx.from!.id);
    if (!user) return;

    const view = buildBoxView(user, {}, 0, locale);
    if (!view) {
      await ctx.answerCallbackQuery({
        text: t(locale, "pokemon.boxEmptyAlert"),
        show_alert: true,
      });
      return;
    }

    await ctx.answerCallbackQuery({ text: t(locale, "pokemon.filtersClearedAlert") });
    if (ctx.callbackQuery.message?.photo) {
      await ctx
        .editMessageMedia(
          InputMediaBuilder.photo(view.spriteUrl, {
            caption: view.caption,
            parse_mode: "Markdown",
          }),
          { reply_markup: view.reply_markup },
        )
        .catch(() => {});
    } else {
      await ctx.replyWithPhoto(view.spriteUrl, {
        caption: view.caption,
        parse_mode: "Markdown",
        reply_markup: view.reply_markup,
      });
    }
  });

  // Batch Release Preview (Safe mode, excluding shinies) & Shiny-Included Prompt
  feature.callbackQuery(/^pkmn:b:(rel|relall):([^:]*):(\d+)$/, async (ctx) => {
    const locale = resolveLocale(ctx);
    const includeShinies = ctx.match[1] === "relall";
    const filter = decodeBoxFilter(ctx.match[2] ?? "");
    const targetUserId = ctx.match[3]!;
    if (String(ctx.from?.id) !== targetUserId) {
      await ctx.answerCallbackQuery({
        text: t(locale, "pokemon.notYourStorage"),
        show_alert: true,
      });
      return;
    }

    const user = await deps.userDataSource.findUserByTelegramId(ctx.from!.id);
    if (!user) return;

    const matchedBox = filterBoxPokemons(user.box, filter);
    const metadataMap = await rt.resolveReleaseMetadataMap(matchedBox);
    const plan = buildBatchReleasePlan(user, filter, includeShinies, metadataMap);
    if (plan.releasable.length === 0 && plan.skippedShinies.length === 0) {
      await ctx.answerCallbackQuery({
        text: t(locale, "pokemon.batchNoneEligibleAlert"),
        show_alert: true,
      });
      return;
    }

    const previewText = formatBatchReleasePreview(plan, filter, includeShinies, locale);
    const reply_markup = createBatchReleaseKeyboard(
      plan,
      filter,
      includeShinies,
      targetUserId,
      locale,
    );

    await ctx.answerCallbackQuery();
    if (ctx.callbackQuery.message?.photo) {
      await ctx
        .editMessageCaption({ caption: previewText, parse_mode: "Markdown", reply_markup })
        .catch(() => {});
    } else {
      await ctx
        .editMessageText(previewText, { parse_mode: "Markdown", reply_markup })
        .catch(() => {});
    }
  });

  // Execute Batch Release
  feature.callbackQuery(/^pkmn:b:reldo:(safe|all):([^:]*):(\d+)$/, async (ctx) => {
    const locale = resolveLocale(ctx);
    const includeShinies = ctx.match[1] === "all";
    const filter = decodeBoxFilter(ctx.match[2] ?? "");
    const targetUserId = ctx.match[3]!;
    if (String(ctx.from?.id) !== targetUserId) {
      await ctx.answerCallbackQuery({
        text: t(locale, "pokemon.notYourStorage"),
        show_alert: true,
      });
      return;
    }

    const user = await deps.userDataSource.findUserByTelegramId(ctx.from!.id);
    if (!user || user.id === null) return;

    const matchedBox = filterBoxPokemons(user.box, filter);
    const metadataMap = await rt.resolveReleaseMetadataMap(matchedBox);
    const plan = buildBatchReleasePlan(user, filter, includeShinies, metadataMap);
    if (plan.releasable.length === 0) {
      await ctx.answerCallbackQuery({
        text: t(locale, "pokemon.batchNoneLeftAlert"),
        show_alert: true,
      });
      return;
    }

    const ids = plan.releasable.map((p) => p.id!);
    const deletedCount = await deps.pokemonDataSource.deletePokemonsBatch(ids, user.id);
    if (deletedCount === 0) {
      await ctx.answerCallbackQuery({
        text: t(locale, "pokemon.alreadyReleasedAlert"),
        show_alert: true,
      });
      return;
    }

    const rewardedPokemon = plan.releasable.slice(0, deletedCount);
    let pokeballs = 0;
    let greatballs = 0;
    let ultraballs = 0;
    for (const p of rewardedPokemon) {
      const metadata = metadataMap?.get(p.name.trim().toLowerCase());
      const reward = getReleaseReward(p, locale, metadata);
      pokeballs += reward.pokeballs;
      greatballs += reward.greatballs;
      ultraballs += reward.ultraballs;
    }

    await deps.userDataSource.addBalls(ctx.from!.id, {
      pokeballs,
      greatballs,
      ultraballs,
    });

    const resultText = t(locale, "pokemon.batchCompleteText", {
      count: deletedCount,
      rewards: formatBallRewardParts({ pokeballs, greatballs, ultraballs }, locale),
    });

    await ctx.answerCallbackQuery({
      text: t(locale, "pokemon.batchCompleteAlert", { count: deletedCount }),
    });
    if (ctx.callbackQuery.message?.photo) {
      await ctx
        .editMessageCaption({
          caption: resultText,
          parse_mode: "Markdown",
          reply_markup: new InlineKeyboard(),
        })
        .catch(() => {});
    } else {
      await ctx
        .editMessageText(resultText, {
          parse_mode: "Markdown",
          reply_markup: new InlineKeyboard(),
        })
        .catch(() => {});
    }
  });

  // Mount /box PC Storage Box command (supports optional type/shiny/name filters)
  registerFeatureCommand(commandGroup, "BOX", async (ctx) => {
    const userId = ctx.from?.id;
    if (!userId) return;
    const locale = resolveLocale(ctx);

    const user = await deps.userDataSource.findUserByTelegramId(userId);
    if (!user) {
      await ctx.reply(t(locale, "pokemon.notRegisteredJourney"));
      return;
    }

    if (user.box.length === 0) {
      await ctx.reply(t(locale, "pokemon.boxEmptyMsg"), { parse_mode: "Markdown" });
      return;
    }

    const filter = parseBoxFilterArgs(ctx.message?.text ?? "");
    const view = buildBoxView(user, filter, 0, locale);
    if (!view) {
      const filterLabel = formatBoxFilterSummary(filter, locale);
      await ctx.reply(
        t(locale, "pokemon.boxNoFilterMatchMsg", {
          filterLabel: filterLabel || t(locale, "common.none"),
        }),
        {
          parse_mode: "Markdown",
          reply_markup: hasActiveBoxFilter(filter)
            ? new InlineKeyboard().text(
                t(locale, "pokemon.btnResetFilters"),
                `pkmn:b:clr:${userId}`,
              )
            : new InlineKeyboard(),
        },
      );
      return;
    }

    await ctx.replyWithPhoto(view.spriteUrl, {
      caption: view.caption,
      parse_mode: "Markdown",
      reply_markup: view.reply_markup,
    });
  });
}
