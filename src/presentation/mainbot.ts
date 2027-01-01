import { autoRetry } from "@grammyjs/auto-retry";
import { commands, LanguageCodes } from "@grammyjs/commands";
import { conversations } from "@grammyjs/conversations";
import { Bot, type BotConfig } from "grammy";

import { logError, logInfo, logWarn, t } from "../features/common/index.js";
import {
  createAdminFeature,
  createAuthFeature,
  createBattleFeature,
  createDonateFeature,
  createInlineFeature,
  createInventoryFeature,
  createPokedexFeature,
  createPokemonFeature,
  createProfileFeature,
  createSettingsFeature,
  createSystemFeature,
  createTournamentFeature,
} from "../features/index.js";

import { createGroupHydrationMiddleware, createRateLimitMiddleware } from "./botMiddleware.js";
import { getCommandRegistrations } from "./controllers/commands.js";
import type { AppContext } from "./data/types.js";
import { type AppContainer, createAppContainer } from "./deps.js";
import { wireArenaCallbacks, wireTournamentCallbacks } from "./tournamentWiring.js";

/** Configuration accepted by `MainBot` (grammY bot config + injected container). */
export interface MainBotOptions {
  botConfig?: BotConfig<AppContext> | undefined;
  deps?: AppContainer | undefined;
}

export class MainBot {
  public readonly bot: Bot<AppContext>;
  public readonly deps: AppContainer;

  constructor(apiKey: string = process.env.API_KEY as string, options: MainBotOptions = {}) {
    this.bot = new Bot<AppContext>(apiKey, options.botConfig);
    this.bot.api.config.use(
      autoRetry({
        maxRetryAttempts: 3,
        maxDelaySeconds: 15,
      }),
    );
    this.setupErrorHandler();

    const deps = options.deps ?? createAppContainer();
    this.deps = deps;

    const { data, services, config } = deps;

    if (services.arena) {
      wireArenaCallbacks(this.bot, services.arena, {
        tournament: services.tournament,
        metrics: services.metrics,
        groupSettings: services.groupSettings,
      });
    }
    if (services.tournament) {
      wireTournamentCallbacks(this.bot, services.tournament);
    }

    const hydrateGroupSettings = createGroupHydrationMiddleware({
      groupSettingsService: services.groupSettings,
      userDataSource: data.user,
    });
    this.bot.use(hydrateGroupSettings);
    this.bot.use(
      createRateLimitMiddleware({
        rateLimiter: services.rateLimiter,
        metrics: services.metrics,
      }),
    );

    // Setup core plugins
    this.bot.use(commands());
    this.bot.use(conversations({ plugins: [hydrateGroupSettings] }));

    this.setupObservabilityMiddleware();

    // Setup feature composers
    this.bot.use(createSystemFeature({ generateAllowedUsername: config.generateAllowedUsername }));
    this.bot.use(createSettingsFeature({ groupSettingsService: services.groupSettings }));
    this.bot.use(
      createTournamentFeature({
        userDataSource: data.user,
        teamPresetDataSource: data.teamPreset,
        tournamentService: services.tournament,
        webAppUrl: config.webAppUrl,
      }),
    );
    this.bot.use(
      createAuthFeature({
        userDataSource: data.user,
        pokeApi: services.pokeApi,
        webAppUrl: config.webAppUrl,
        showDonate: config.donation.starsEnabled,
      }),
    );
    this.bot.use(
      createDonateFeature({
        donationConfig: config.donation,
        userDataSource: data.user,
        metrics: services.metrics,
        generateAllowedUsername: config.generateAllowedUsername,
      }),
    );
    this.bot.use(
      createBattleFeature({
        userDataSource: data.user,
        arena: services.arena,
        webAppUrl: config.webAppUrl,
      }),
    );
    this.bot.use(
      createPokemonFeature({
        userDataSource: data.user,
        pokemonDataSource: data.pokemon,
        groupChatDataSource: data.groupChat,
        teamPresetDataSource: data.teamPreset,
        pokeApi: services.pokeApi,
        rateLimiter: services.rateLimiter,
        metrics: services.metrics,
        groupEncounterService: services.groupEncounter,
        groupSettingsService: services.groupSettings,
        generateAllowedUsername: config.generateAllowedUsername,
      }),
    );
    this.bot.use(createPokedexFeature({ pokeApi: services.pokeApi, userDataSource: data.user }));
    this.bot.use(
      createInventoryFeature({
        userDataSource: data.user,
        pokemonDataSource: data.pokemon,
        pokeApi: services.pokeApi,
        groupEncounterService: services.groupEncounter,
      }),
    );
    this.bot.use(createProfileFeature({ userDataSource: data.user }));
    this.bot.use(createInlineFeature({ pokeApi: services.pokeApi, userDataSource: data.user }));
    this.bot.use(
      createAdminFeature({
        userDataSource: data.user,
        pokemonDataSource: data.pokemon,
        groupChatDataSource: data.groupChat,
        pokeApi: services.pokeApi,
        groupEncounterService: services.groupEncounter,
        metrics: services.metrics,
        arena: services.arena,
        webAppUrl: config.webAppUrl,
        generateAllowedUsername: config.generateAllowedUsername,
      }),
    );
  }

  private setupObservabilityMiddleware(): void {
    this.bot.use(async (ctx, next) => {
      if (ctx.myChatMember && ctx.chat) {
        logInfo("bot.group_membership", {
          chatId: ctx.chat.id,
          chatType: ctx.chat.type,
          oldStatus: ctx.myChatMember.old_chat_member.status,
          newStatus: ctx.myChatMember.new_chat_member.status,
        });
      }

      const commandEntity = ctx.message?.entities?.find((e) => e.type === "bot_command");
      const rawText = ctx.message?.text;
      const commandName =
        commandEntity && rawText
          ? rawText.slice(commandEntity.offset, commandEntity.offset + commandEntity.length)
          : undefined;
      const isInline = Boolean(ctx.inlineQuery);

      if (!commandName && !isInline) {
        await next();
        return;
      }

      const start = Date.now();
      let ok = true;
      try {
        await next();
      } catch (err) {
        ok = false;
        throw err;
      } finally {
        const durationMs = Date.now() - start;
        if (commandName) {
          this.deps.services.metrics.recordCommand(commandName, ok, durationMs);
          logInfo("bot.command", {
            command: commandName.split("@")[0],
            chatType: ctx.chat?.type ?? "unknown",
            durationMs,
            ok,
          });
        } else if (isInline) {
          this.deps.services.metrics.recordEvent("inline.query");
          logInfo("bot.inline", { durationMs, ok });
        }
      }
    });
  }

  private setupErrorHandler() {
    this.bot.use(async (ctx, next) => {
      try {
        await next();
      } catch (err) {
        this.deps.services.metrics.recordError();
        const username = ctx.from?.username ?? ctx.chat?.id?.toString() ?? "unknown";
        logError("bot.middleware.error", {
          username,
          chatId: ctx.chat?.id,
          chatType: ctx.chat?.type,
          error: err,
        });
        if (ctx.chat) {
          await ctx.reply(t(ctx, "common.genericError")).catch((replyError) => {
            logError("bot.middleware.reply_failed", {
              username,
              chatId: ctx.chat?.id,
              error: replyError,
            });
          });
        }
      }
    });

    this.bot.catch(({ error, ctx }) => {
      this.deps.services.metrics.recordError();
      const username = ctx.from?.username ?? ctx.chat?.id?.toString() ?? "unknown";
      logError("bot.catch.error", {
        username,
        chatId: ctx.chat?.id,
        chatType: ctx.chat?.type,
        error,
      });

      if (ctx.chat) {
        ctx.reply(t(ctx, "common.genericError")).catch((replyError) => {
          logError("bot.catch.reply_failed", {
            username,
            chatId: ctx.chat?.id,
            error: replyError,
          });
        });
      }
    });
  }

  public async init(): Promise<void> {
    await this.bot.init();
  }

  public async registerControllers() {
    await this.init();
    await this.registerBotMenuCommands();
  }

  public async registerBotMenuCommands(): Promise<void> {
    const scopesToClean = [
      { type: "all_private_chats" as const },
      { type: "all_group_chats" as const },
      { type: "all_chat_administrators" as const },
    ];

    for (const scope of scopesToClean) {
      await this.bot.api.deleteMyCommands({ scope }).catch(() => {});
      await this.bot.api
        .deleteMyCommands({ scope, language_code: LanguageCodes.Spanish })
        .catch(() => {});
    }

    let developerChatId: number | null = null;
    if (this.deps.config.generateAllowedUsername) {
      const devUser = await this.deps.data.user
        .findUserByUsername(this.deps.config.generateAllowedUsername)
        .catch(() => null);
      if (devUser?.telegramId !== null && devUser?.telegramId !== undefined) {
        const numericId = Number(devUser.telegramId);
        if (Number.isInteger(numericId) && numericId > 0) {
          developerChatId = numericId;
        }
      }
    }

    for (const registration of getCommandRegistrations({ developerChatId })) {
      const call = this.bot.api.setMyCommands(registration.commands, {
        scope: registration.scope,
        ...(registration.language_code ? { language_code: registration.language_code } : {}),
      });
      // Command menu updates are best-effort: a transient Telegram 429 or
      // uninitiated dev chat must never crash bot startup or trigger 502 loops.
      await call.catch((error) => {
        logWarn("bot.commands.menu_failed", {
          scope: registration.scope.type,
          ...(registration.scope.type === "chat" ? { chatId: registration.scope.chat_id } : {}),
          error,
        });
      });
    }
  }
}
