import { InputMediaBuilder } from "grammy";
import type { InputMediaPhoto } from "grammy/types";
import type { AppContext, AppConversation } from "../../presentation/data/types.js";
import type { GroupChatDataSource } from "../../domain/datasource/groupChat.datasource.js";
import type { TeamPresetDataSource } from "../../domain/datasource/teamPreset.datasource.js";
import type { UserDataSource } from "../../domain/datasource/user.datasource.js";
import type { PokemonDataSource } from "../../domain/datasource/pokemon.datasource.js";
import type { MetricsService } from "../../presentation/services/metrics.service.js";
import type { PokeApiService } from "../../presentation/services/pokeapi.service.js";
import type { RateLimiterService } from "../../presentation/services/rateLimiter.service.js";
import type { UserEntity } from "../../domain/entities/users.entity.js";
import { CONVERSATION_TIMEOUT_MS, MAX_PKMN_PARTY } from "../../domain/data/constants.js";
import { resolveLocale, t, type BotLocale } from "../common/i18n.js";
import { escapeMarkdown, isAllowedDeveloperUsername } from "../common/stringHelper.js";
import {
  buildPokemonSummaryCaption,
  executeCatchAttempt,
  getPokemonFrontSprite,
} from "./pokemon.service.js";
import type { GroupEncounterService } from "./groupEncounter.service.js";
import type { GroupSettingsService } from "../settings/groupSettings.service.js";
import { createCatchKeyboard } from "./pokemon.keyboards.js";
import {
  BALL_CONFIGS,
  type BallType,
  getBallUserField,
  getUserBallCount,
} from "../../domain/items/ballTypes.js";

export const GENERATE_RESTRICTED_MESSAGE =
  "This command is only available for developers. Please avoid using it";

export interface PokemonConversationDeps {
  userDataSource: UserDataSource;
  pokemonDataSource: PokemonDataSource;
  groupChatDataSource?: GroupChatDataSource | undefined;
  teamPresetDataSource?: TeamPresetDataSource | undefined;
  pokeApi: PokeApiService;
  rateLimiter: RateLimiterService;
  metrics?: MetricsService | undefined;
  groupEncounterService?: GroupEncounterService;
  groupSettingsService?: GroupSettingsService | undefined;
  generateAllowedUsername?: string | null | undefined;
}

export { getPokemonFrontSprite };

type PhotoId = { message_id: number };
export async function sendPokemonPhotos(
  ctx: AppContext,
  photos: InputMediaPhoto[],
): Promise<PhotoId[]> {
  if (photos.length === 0) {
    return [];
  }

  // Send one photo
  const singlePhoto = photos.at(0);
  if (photos.length === 1 && singlePhoto) {
    const photoSent = await ctx.api.sendPhoto(ctx.chat!.id, singlePhoto.media);
    return [photoSent];
  }

  // telegram prohibits sending more than 10 photos in a group
  // so it is sent in chunks
  const photoIds: PhotoId[] = [];
  const MAX_PER_GROUP_PHOTOS = 10;
  for (let i = 0; i < photos.length; i += MAX_PER_GROUP_PHOTOS) {
    const chunk = photos.slice(i, i + MAX_PER_GROUP_PHOTOS);
    const sentGroup = await ctx.api.sendMediaGroup(ctx.chat!.id, chunk);
    photoIds.push(...sentGroup);
  }

  return photoIds;
}

async function checkUserExists(
  userId: number,
  conv: AppConversation,
  ctx: AppContext,
  userDataSource: UserDataSource,
  locale: BotLocale,
): Promise<UserEntity | null> {
  const user = await conv.external(() => userDataSource.findUserByTelegramId(userId));
  if (!user) {
    await ctx.reply(t(locale, "common.notRegisteredShort"));
    return null;
  }
  return user;
}

export async function pokemonsConversation(
  conv: AppConversation,
  ctx: AppContext,
  deps: Pick<PokemonConversationDeps, "userDataSource">,
) {
  const locale = resolveLocale(ctx);
  const user = await conv.external(() => deps.userDataSource.findUserByTelegramId(ctx.from!.id));

  if (!user || user.pokemons.length === 0) {
    await ctx.reply(t(locale, "common.notRegisteredShort"));
    return;
  }

  const pokemonPhotos = user.pokemons.map((el) =>
    InputMediaBuilder.photo(getPokemonFrontSprite(el)),
  );

  await ctx.reply(t(locale, "pokemon.yourPokemonsAre"));
  await sendPokemonPhotos(ctx, pokemonPhotos);
  return;
}

export async function pokemonSummaryConversation(
  conv: AppConversation,
  ctx: AppContext,
  deps: Pick<PokemonConversationDeps, "userDataSource" | "pokeApi">,
) {
  const locale = resolveLocale(ctx);
  const user = await checkUserExists(ctx.from!.id, conv, ctx, deps.userDataSource, locale);
  if (!user || user.pokemons.length === 0) return;

  // gets the name of the pokemon when user sends its name alongside the command
  let target = (ctx.message?.text ?? "").split(/\s+/).slice(1).join(" ").trim();

  if (!target) {
    const roster = user.pokemons
      .map((el) => (el.nickname ? `${el.nickname} (${el.name})` : el.name))
      .join(", ");
    await ctx.reply(t(locale, "pokemon.summaryAsk", { roster }));

    const answer = await conv
      .waitFrom(ctx.from!.id, { maxMilliseconds: CONVERSATION_TIMEOUT_MS })
      .andFor(":text")
      .unless((c) => !!c.message?.text?.startsWith("/"), { next: true });

    target = answer.message?.text?.trim() ?? "";
  }

  if (!target) {
    await ctx.reply(t(locale, "pokemon.summaryCancelled"));
    return;
  }

  const query = target.toLowerCase();
  const pokemon = user.pokemons.find(
    (el) => el.name.toLowerCase() === query || el.nickname?.toLowerCase() === query,
  );

  if (!pokemon) {
    await ctx.reply(t(locale, "pokemon.summaryNotOwned", { target }));
    return;
  }

  const baseStats = await conv.external(() => deps.pokeApi.getPokemonBaseStats(pokemon.name));
  const caption = buildPokemonSummaryCaption(pokemon, baseStats, locale);

  try {
    const sprite = getPokemonFrontSprite(pokemon);
    if (sprite) {
      await ctx.api.sendPhoto(ctx.chat!.id, sprite, { caption, parse_mode: "Markdown" });
      return;
    }
  } catch {
    // Fall back to a text-only summary if the photo cannot be delivered.
  }

  await ctx.reply(caption, { parse_mode: "Markdown" });
}

export async function generatePokemonConversation(
  conv: AppConversation,
  ctx: AppContext,
  deps: PokemonConversationDeps,
) {
  const locale = resolveLocale(ctx);

  if (!isAllowedDeveloperUsername(ctx.from?.username, deps.generateAllowedUsername)) {
    await ctx.reply(t(locale, "pokemon.generateRestricted"));
    return;
  }

  const userId = ctx.from!.id;
  const canSpawn = await conv.external(() => {
    if (!deps.rateLimiter.isAllowed(userId, "spawn")) return false;
    deps.rateLimiter.hit(userId, "spawn");
    return true;
  });

  if (!canSpawn) {
    await ctx.reply(t(locale, "pokemon.spawnRateLimited"));
    return;
  }

  const user = await conv.external(() => deps.userDataSource.findUserByTelegramId(userId));
  if (!user || !user.id) {
    await ctx.reply(t(locale, "common.notRegisteredShort"));
    return;
  }

  const isGroup = ctx.chat?.type === "group" || ctx.chat?.type === "supergroup";
  if (isGroup && deps.groupEncounterService) {
    await conv.external(async () => {
      await deps.groupEncounterService!.spawnGroupPokemon(ctx.api, ctx.chat!.id, {
        pokeApi: deps.pokeApi,
      });
    });
    return;
  }

  const currentPokemon = await conv.external(() => deps.pokeApi.createPokemon());
  const captureRate = await conv.external(() =>
    deps.pokeApi.getPokemonCaptureRate(currentPokemon.name),
  );

  const timeoutSec = Math.round(CONVERSATION_TIMEOUT_MS / 1000);
  const escapedWildName = escapeMarkdown(currentPokemon.name);
  const spriteUrl = getPokemonFrontSprite(currentPokemon);
  const photoMsg = spriteUrl
    ? await ctx.api.sendPhoto(ctx.chat!.id, spriteUrl).catch(() => null)
    : null;
  const promptMsg = await ctx.reply(
    t(locale, "pokemon.wildAppearedSolo", { name: escapedWildName, timeoutSec }),
    {
      reply_markup: createCatchKeyboard(user, locale),
      parse_mode: "Markdown",
    },
  );

  while (true) {
    const choice = await conv
      .waitForCallbackQuery(/^catch(:.+)?$/, { maxMilliseconds: CONVERSATION_TIMEOUT_MS })
      .andFrom(ctx.from!);

    const data = choice.callbackQuery.data;
    if (data === "catch:run") {
      await choice.answerCallbackQuery({ text: t(locale, "pokemon.fledSafelyAlert") });
      if (photoMsg) {
        await ctx.api.deleteMessage(choice.chat!.id, photoMsg.message_id).catch(() => {});
      }
      await ctx.api.deleteMessage(choice.chat!.id, promptMsg.message_id).catch(() => {});
      await ctx.reply(t(locale, "pokemon.ranAwayMsg", { name: currentPokemon.name }));
      return;
    }

    const ballType: BallType =
      data === "catch" || data === "catch:pokeball"
        ? "pokeball"
        : (data.replace("catch:", "") as BallType);

    const count = getUserBallCount(user, ballType);
    if (count <= 0) {
      const ballConfig = BALL_CONFIGS[ballType];
      await choice.answerCallbackQuery({
        text: t(locale, "pokemon.noBallsLeftAlert", { ballName: ballConfig.name }),
        show_alert: true,
      });
      continue;
    }

    const field = getBallUserField(ballType);
    const result = await conv.external(() =>
      executeCatchAttempt({
        user,
        userId,
        pokemon: currentPokemon,
        captureRate,
        ballType,
        userDataSource: deps.userDataSource,
        pokemonDataSource: deps.pokemonDataSource,
        rateLimiter: deps.rateLimiter,
        metrics: deps.metrics,
      }),
    );

    if (result.status === "rate_limited") {
      await choice.answerCallbackQuery({
        text: t(locale, "pokemon.catchRateLimitedAlert"),
        show_alert: true,
      });
      continue;
    }

    if (result.status === "storage_full") {
      await choice.answerCallbackQuery({
        text: t(locale, "pokemon.storageFullAlert", { max: result.maxPokemons }),
        show_alert: true,
      });
      continue;
    }

    if (result.status === "no_balls") {
      user[field] = 0;
      await choice.answerCallbackQuery({
        text: t(locale, "pokemon.noBallsLeftAlert", { ballName: BALL_CONFIGS[ballType].name }),
        show_alert: true,
      });
      await ctx.api
        .editMessageReplyMarkup(choice.chat!.id, promptMsg.message_id, {
          reply_markup: createCatchKeyboard(user, locale),
        })
        .catch(() => {});
      continue;
    }

    if (result.status === "resolved") {
      continue;
    }

    user[field] = result.updatedUser[field];
    await choice.answerCallbackQuery();

    if (result.status === "caught") {
      if (photoMsg) {
        await ctx.api.deleteMessage(choice.chat!.id, photoMsg.message_id).catch(() => {});
      }
      await ctx.api.deleteMessage(choice.chat!.id, promptMsg.message_id).catch(() => {});

      const shinyPrefix = currentPokemon.isShiny ? t(locale, "pokemon.shinyAdjective") : "";
      const ballName = BALL_CONFIGS[ballType].name;

      if (result.stacked) {
        await ctx.reply(
          t(locale, "pokemon.caughtStackedMsg", {
            username: user.username,
            shinyPrefix,
            name: currentPokemon.name,
            ballName,
            timesCaught: result.timesCaught ?? 1,
          }),
        );
      } else if (result.isInParty) {
        await ctx.reply(
          t(locale, "pokemon.caughtPartyMsg", {
            username: user.username,
            shinyPrefix,
            name: currentPokemon.name,
            ballName,
            partySize: result.partySize ?? 1,
            maxParty: MAX_PKMN_PARTY,
          }),
        );
      } else {
        await ctx.reply(
          t(locale, "pokemon.caughtBoxMsg", {
            username: user.username,
            shinyPrefix,
            name: currentPokemon.name,
            ballName,
            maxParty: MAX_PKMN_PARTY,
          }),
        );
      }
      return;
    }

    if (result.status === "fled") {
      if (photoMsg) {
        await ctx.api.deleteMessage(choice.chat!.id, photoMsg.message_id).catch(() => {});
      }
      await ctx.api.deleteMessage(choice.chat!.id, promptMsg.message_id).catch(() => {});
      await ctx.reply(
        t(locale, "pokemon.fledSoloMsg", {
          name: currentPokemon.name,
          ballName: BALL_CONFIGS[ballType].name,
        }),
      );
      return;
    }

    // Broke free, but stayed!
    await ctx.api
      .editMessageText(
        choice.chat!.id,
        promptMsg.message_id,
        t(locale, "pokemon.brokeFreeSoloMsg", { name: escapedWildName, timeoutSec }),
        {
          reply_markup: createCatchKeyboard(user, locale),
          parse_mode: "Markdown",
        },
      )
      .catch(() => {});
  }
}

export async function nicknameConversation(
  conv: AppConversation,
  ctx: AppContext,
  deps: Pick<PokemonConversationDeps, "userDataSource" | "pokemonDataSource">,
) {
  const locale = resolveLocale(ctx);
  const user = await checkUserExists(ctx.from!.id, conv, ctx, deps.userDataSource, locale);
  if (!user) return;

  const pokemonNames = user.pokemons.map((el) => el.name);
  const pokemonPhotos = user.pokemons.map((el) =>
    InputMediaBuilder.photo(getPokemonFrontSprite(el)),
  );

  await sendPokemonPhotos(ctx, pokemonPhotos).catch(() => {});
  await ctx.reply(t(locale, "pokemon.nicknameAsk", { names: pokemonNames.join(", ") }));

  const choice = await conv
    .waitFrom(ctx.from!.id, { maxMilliseconds: CONVERSATION_TIMEOUT_MS })
    .andFor(":text")
    .unless((c) => Boolean(c.message?.text?.startsWith("/")), { next: true });
  const targetName = choice!.message!.text.trim().toLowerCase();
  const pokemon = user.pokemons.find((el) => el.name.toLowerCase() === targetName);

  if (!pokemon) {
    await ctx.reply(t(locale, "pokemon.dontHavePokemon"));
    return;
  }

  await ctx.reply(t(locale, "pokemon.nicknameEnter", { name: pokemon.name }));
  const nickname = await conv
    .waitFrom(ctx.from!.id, { maxMilliseconds: CONVERSATION_TIMEOUT_MS })
    .andFor(":text")
    .unless((c) => Boolean(c.message?.text?.startsWith("/")), { next: true });

  const newNick = nickname.message?.text?.trim();
  if (!newNick || newNick.length > 20) {
    await ctx.reply(t(locale, "pokemon.nicknameInvalid"));
    return;
  }

  await ctx.reply(t(locale, "pokemon.nicknameConfirm", { name: pokemon.name, nick: newNick }));

  const confirm = await conv
    .waitFrom(ctx.from!.id, { maxMilliseconds: CONVERSATION_TIMEOUT_MS })
    .andFor(":text")
    .unless((c) => Boolean(c.message?.text?.startsWith("/")), { next: true });
  const confirmVal = confirm.message?.text?.trim().toLowerCase() ?? "";
  if (confirmVal !== "yes" && confirmVal !== "si" && confirmVal !== "sí") {
    await ctx.reply(t(locale, "pokemon.nicknameNotChanged"));
    return;
  }

  await conv.external(() =>
    deps.pokemonDataSource.updatePokemon(pokemon, {
      nickname: newNick,
    }),
  );

  await ctx.reply(t(locale, "pokemon.nicknameSuccess", { name: pokemon.name, nick: newNick }));
}
