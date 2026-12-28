import { InputMediaBuilder, type Composer } from "grammy";

import { MAX_PKMN_PARTY } from "../../../domain/data/constants.js";
import type { UserEntity } from "../../../domain/entities/users.entity.js";
import type { AppContext } from "../../../presentation/data/types.js";
import { registerFeatureCommand } from "../../common/commandHelper.js";
import { resolveLocale, t, type BotLocale } from "../../common/i18n.js";
import {
  formatPartyRosterText,
  formatPokemonCarouselCard,
  formatSwapPrompt,
  getPokemonFrontSprite,
} from "../pokemon.carousel.js";
import {
  createPartyRosterKeyboard,
  createPokemonCarouselKeyboard,
  createSwapPartyKeyboard,
} from "../pokemon.keyboards.js";
import type { PokemonFeatureRuntime } from "./runtime.js";

/**
 * Renders and edits a carousel photo message for either the active Party or PC
 * Storage Box. Shared by navigation, mode switching, deposit, withdraw, swap,
 * and carousel release handlers.
 */
export async function editCarouselMedia(
  ctx: AppContext,
  user: UserEntity,
  viewMode: "party" | "box",
  targetIndex: number,
  locale: BotLocale,
): Promise<boolean> {
  const list =
    viewMode === "party" ? (user.party.length > 0 ? user.party : user.pokemons) : user.box;
  if (list.length === 0) return false;

  const safeIndex = ((targetIndex % list.length) + list.length) % list.length;
  const currentPokemon = list[safeIndex]!;
  const spriteUrl = getPokemonFrontSprite(currentPokemon);
  const caption = formatPokemonCarouselCard(
    currentPokemon,
    user,
    safeIndex,
    list.length,
    viewMode,
    locale,
  );
  const reply_markup = createPokemonCarouselKeyboard(
    user,
    safeIndex,
    viewMode,
    undefined,
    undefined,
    locale,
  );

  await ctx
    .editMessageMedia(InputMediaBuilder.photo(spriteUrl, { caption, parse_mode: "Markdown" }), {
      reply_markup,
    })
    .catch(() => {});
  return true;
}

export function registerCarouselHandlers(
  feature: Composer<AppContext>,
  rt: PokemonFeatureRuntime,
): void {
  const { deps, commandGroup } = rt;

  // Carousel Navigation & View Mode Switch (Party <-> Box)
  feature.callbackQuery(/^pkmn:(nav|switch):(?:(party|box):)?(\d+):(\d+)$/, async (ctx) => {
    const locale = resolveLocale(ctx);
    const action = ctx.match[1] as "nav" | "switch";
    const viewMode = (ctx.match[2] as "party" | "box") ?? "party";
    const targetIndex = Number(ctx.match[3]);
    const targetUserId = ctx.match[4]!;

    if (String(ctx.from?.id) !== targetUserId) {
      await ctx.answerCallbackQuery({
        text:
          action === "switch"
            ? t(locale, "pokemon.notYourStorageBoth")
            : t(locale, "pokemon.notYourPartyBoth"),
        show_alert: true,
      });
      return;
    }

    const user = await deps.userDataSource.findUserByTelegramId(ctx.from!.id);
    if (!user) {
      if (action === "nav") {
        await ctx.answerCallbackQuery({
          text: t(locale, "pokemon.userNotRegisteredAlert"),
          show_alert: true,
        });
      }
      return;
    }

    const list =
      viewMode === "party" ? (user.party.length > 0 ? user.party : user.pokemons) : user.box;
    if (list.length === 0) {
      await ctx.answerCallbackQuery({
        text:
          viewMode === "box"
            ? action === "switch"
              ? t(locale, "pokemon.boxEmptyCurrentlyAlert")
              : t(locale, "pokemon.boxEmptyShortAlert")
            : t(locale, "pokemon.partyEmptyAlert"),
        show_alert: true,
      });
      return;
    }

    await ctx.answerCallbackQuery();
    await editCarouselMedia(ctx, user, viewMode, targetIndex, locale);
  });

  // Carousel Buddy Set
  feature.callbackQuery(/^pkmn:buddy:(\d+):(\d+)(?::(party|box))?:(\d+)$/, async (ctx) => {
    const locale = resolveLocale(ctx);
    const pokemonId = Number(ctx.match[1]);
    const currentIndex = Number(ctx.match[2]);
    const viewMode = (ctx.match[3] as "party" | "box") ?? "party";
    const targetUserId = ctx.match[4]!;

    if (String(ctx.from?.id) !== targetUserId) {
      await ctx.answerCallbackQuery({
        text: t(locale, "pokemon.notYourPartyPokemons"),
        show_alert: true,
      });
      return;
    }

    const user = await deps.userDataSource.findUserByTelegramId(ctx.from!.id);
    if (!user || user.pokemons.length === 0) return;

    const targetPokemon = user.pokemons.find((p) => p.id === pokemonId);
    if (!targetPokemon) {
      await ctx.answerCallbackQuery({
        text: t(locale, "pokemon.notInCollectionAlert"),
        show_alert: true,
      });
      return;
    }

    user.buddyPokemonId = pokemonId;
    await deps.userDataSource.updateUser(user, { buddyPokemonId: pokemonId });

    const effectiveMode: "party" | "box" =
      viewMode === "box" && user.box.length === 0 ? "party" : viewMode;
    const list =
      effectiveMode === "party" ? (user.party.length > 0 ? user.party : user.pokemons) : user.box;
    if (list.length === 0) return;

    const safeIndex = ((currentIndex % list.length) + list.length) % list.length;
    const currentPokemon = list[safeIndex]!;
    const caption = formatPokemonCarouselCard(
      currentPokemon,
      user,
      safeIndex,
      list.length,
      effectiveMode,
      locale,
    );
    const reply_markup = createPokemonCarouselKeyboard(
      user,
      safeIndex,
      effectiveMode,
      undefined,
      undefined,
      locale,
    );

    const pName =
      targetPokemon.nickname ??
      targetPokemon.name.charAt(0).toUpperCase() + targetPokemon.name.slice(1);

    await ctx.answerCallbackQuery({
      text: t(locale, "pokemon.buddyNowAlert", { name: pName }),
      show_alert: false,
    });
    await ctx.editMessageCaption({ caption, parse_mode: "Markdown", reply_markup }).catch(() => {});
  });

  // Deposit party Pokémon into PC Storage Box
  feature.callbackQuery(/^pkmn:deposit:(\d+):(\d+)$/, async (ctx) => {
    const locale = resolveLocale(ctx);
    const pokemonId = Number(ctx.match[1]);
    const targetUserId = ctx.match[2]!;

    if (String(ctx.from?.id) !== targetUserId) {
      await ctx.answerCallbackQuery({
        text: t(locale, "pokemon.notYourParty"),
        show_alert: true,
      });
      return;
    }

    const user = await deps.userDataSource.findUserByTelegramId(ctx.from!.id);
    if (!user || user.id === null) return;

    const targetPokemon = user.party.find((p) => p.id === pokemonId);
    if (!targetPokemon) {
      await ctx.answerCallbackQuery({
        text: t(locale, "pokemon.notInPartyAlert"),
        show_alert: true,
      });
      return;
    }

    if (user.party.length <= 1) {
      await ctx.answerCallbackQuery({
        text: t(locale, "pokemon.cannotDepositLastAlert"),
        show_alert: true,
      });
      return;
    }

    await deps.pokemonDataSource.setPokemonPartyStatus(pokemonId, false, user.id);
    // Update the already-loaded entity in memory to avoid a redundant DB round-trip.
    targetPokemon.isInParty = false;
    if (user.party.length === 0) return;

    await ctx.answerCallbackQuery({
      text: t(locale, "pokemon.depositedAlert"),
      show_alert: false,
    });
    await editCarouselMedia(ctx, user, "party", 0, locale);
  });

  // Withdraw boxed Pokémon into active Battle Party
  feature.callbackQuery(/^pkmn:withdraw:(\d+):(\d+)$/, async (ctx) => {
    const locale = resolveLocale(ctx);
    const pokemonId = Number(ctx.match[1]);
    const targetUserId = ctx.match[2]!;

    if (String(ctx.from?.id) !== targetUserId) {
      await ctx.answerCallbackQuery({
        text: t(locale, "pokemon.notYourBox"),
        show_alert: true,
      });
      return;
    }

    const user = await deps.userDataSource.findUserByTelegramId(ctx.from!.id);
    if (!user || user.id === null) return;

    const targetPokemon = user.box.find((p) => p.id === pokemonId);
    if (!targetPokemon) {
      await ctx.answerCallbackQuery({
        text: t(locale, "pokemon.boxedNotFoundAlert"),
        show_alert: true,
      });
      return;
    }

    if (user.party.length >= MAX_PKMN_PARTY) {
      await ctx.answerCallbackQuery({
        text: t(locale, "pokemon.partyFullSwapAlert"),
        show_alert: true,
      });
      return;
    }

    await deps.pokemonDataSource.setPokemonPartyStatus(pokemonId, true, user.id);
    targetPokemon.isInParty = true;

    await ctx.answerCallbackQuery({
      text: t(locale, "pokemon.withdrawnAlert"),
      show_alert: false,
    });
    await editCarouselMedia(ctx, user, user.box.length > 0 ? "box" : "party", 0, locale);
  });

  // Pick party member to swap with boxed Pokémon
  feature.callbackQuery(/^pkmn:swap:pick:(\d+):(\d+)$/, async (ctx) => {
    const locale = resolveLocale(ctx);
    const boxPokemonId = Number(ctx.match[1]);
    const targetUserId = ctx.match[2]!;

    if (String(ctx.from?.id) !== targetUserId) {
      await ctx.answerCallbackQuery({
        text: t(locale, "pokemon.notYourBox"),
        show_alert: true,
      });
      return;
    }

    const user = await deps.userDataSource.findUserByTelegramId(ctx.from!.id);
    if (!user) return;

    const boxPokemon = user.box.find((p) => p.id === boxPokemonId);
    if (!boxPokemon) {
      await ctx.answerCallbackQuery({
        text: t(locale, "pokemon.boxedNotFoundAlert"),
        show_alert: true,
      });
      return;
    }

    const caption = formatSwapPrompt(boxPokemon, locale);
    const reply_markup = createSwapPartyKeyboard(boxPokemonId, user.party, targetUserId, locale);

    await ctx.answerCallbackQuery();
    await ctx.editMessageCaption({ caption, parse_mode: "Markdown", reply_markup }).catch(() => {});
  });

  // Execute atomic swap between boxed Pokémon and party Pokémon
  feature.callbackQuery(/^pkmn:swap:do:(\d+):(\d+):(\d+)$/, async (ctx) => {
    const locale = resolveLocale(ctx);
    const boxPokemonId = Number(ctx.match[1]);
    const partyPokemonId = Number(ctx.match[2]);
    const targetUserId = ctx.match[3]!;

    if (String(ctx.from?.id) !== targetUserId) {
      await ctx.answerCallbackQuery({
        text: t(locale, "pokemon.notYourBox"),
        show_alert: true,
      });
      return;
    }

    const user = await deps.userDataSource.findUserByTelegramId(ctx.from!.id);
    if (!user || user.id === null) return;

    const boxPokemon = user.box.find((p) => p.id === boxPokemonId);
    const partyPokemon = user.party.find((p) => p.id === partyPokemonId);
    if (!boxPokemon || !partyPokemon) {
      await ctx.answerCallbackQuery({
        text: t(locale, "pokemon.swapSlotsChangedAlert"),
        show_alert: true,
      });
      return;
    }

    await deps.pokemonDataSource.swapPokemonPartyStatus(boxPokemonId, partyPokemonId, user.id);
    boxPokemon.isInParty = true;
    partyPokemon.isInParty = false;

    await ctx.answerCallbackQuery({
      text: t(locale, "pokemon.swappedAlert"),
      show_alert: false,
    });

    const targetIdx = user.party.findIndex((p) => p.id === boxPokemonId);
    await editCarouselMedia(ctx, user, "party", targetIdx !== -1 ? targetIdx : 0, locale);
  });

  // Carousel Roster Overview
  feature.callbackQuery(/^pkmn:roster:(\d+):(\d+)$/, async (ctx) => {
    const locale = resolveLocale(ctx);
    const currentIndex = Number(ctx.match[1]);
    const targetUserId = ctx.match[2]!;

    if (String(ctx.from?.id) !== targetUserId) {
      await ctx.answerCallbackQuery({
        text: t(locale, "pokemon.notYourPartyPokemons"),
        show_alert: true,
      });
      return;
    }

    const user = await deps.userDataSource.findUserByTelegramId(ctx.from!.id);
    if (!user || user.pokemons.length === 0) return;

    const rosterCaption = formatPartyRosterText(user, locale);
    const reply_markup = createPartyRosterKeyboard(user, currentIndex, locale);

    await ctx.answerCallbackQuery();
    await ctx
      .editMessageCaption({
        caption: rosterCaption,
        parse_mode: "Markdown",
        reply_markup,
      })
      .catch(() => {});
  });

  // No-op callback listener (e.g. for page indicator buttons)
  feature.callbackQuery("pkmn:noop", async (ctx) => {
    await ctx.answerCallbackQuery();
  });

  // Mount /pokemons interactive carousel command
  registerFeatureCommand(commandGroup, "MY_POKEMONS", async (ctx) => {
    const userId = ctx.from?.id;
    if (!userId) return;
    const locale = resolveLocale(ctx);

    const user = await deps.userDataSource.findUserByTelegramId(userId);
    if (!user) {
      await ctx.reply(t(locale, "pokemon.notRegisteredJourney"));
      return;
    }

    if (user.pokemons.length === 0) {
      await ctx.reply(t(locale, "pokemon.noPokemonsYetGenerate"));
      return;
    }

    const party = user.party.length > 0 ? user.party : user.pokemons;
    const buddyIndex =
      user.buddyPokemonId !== null && user.buddyPokemonId !== undefined
        ? party.findIndex((p) => p.id === user.buddyPokemonId)
        : -1;
    const initialIndex = buddyIndex !== -1 ? buddyIndex : 0;
    const currentPokemon = party[initialIndex]!;

    const spriteUrl = getPokemonFrontSprite(currentPokemon);
    const caption = formatPokemonCarouselCard(
      currentPokemon,
      user,
      initialIndex,
      party.length,
      "party",
      locale,
    );
    const reply_markup = createPokemonCarouselKeyboard(
      user,
      initialIndex,
      "party",
      undefined,
      undefined,
      locale,
    );

    await ctx.replyWithPhoto(spriteUrl, {
      caption,
      parse_mode: "Markdown",
      reply_markup,
    });
  });
}
