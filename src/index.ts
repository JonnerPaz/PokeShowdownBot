import "dotenv/config";
import type { Bot } from "grammy";

import { prisma } from "./data/postgres/index.js";
import { logError } from "./features/common/logger.js";
import { ScheduledGroupSpawnService } from "./features/pokemon/scheduledSpawn.service.js";
import { loadRuntimeConfig, type RuntimeConfig } from "./presentation/config.js";
import type { AppContext } from "./presentation/data/types.js";
import { type AppContainer, createAppContainer } from "./presentation/deps.js";
import { MainBot } from "./presentation/mainbot.js";
import { type AppServer, createServer } from "./presentation/server.js";
import { createWebApp } from "./presentation/web/app.js";

async function registerArenaMenuButton(bot: Bot<AppContext>, url: string): Promise<void> {
  try {
    await bot.api.setChatMenuButton({
      menu_button: { type: "web_app", text: "Open Arena", web_app: { url } },
    });
    console.log(`Arena menu button registered for ${url}`);
  } catch (error) {
    // A failed menu button must never prevent the bot from starting.
    console.error("failed to register the arena menu button", { error });
  }
}

async function setupBot(apiKey: string, deps: AppContainer): Promise<MainBot> {
  const botInstance = new MainBot(apiKey, { deps });
  await botInstance.init();
  return botInstance;
}

async function startServer(
  bot: Bot<AppContext>,
  deps: AppContainer,
  config: RuntimeConfig,
): Promise<AppServer> {
  const { webhookUrl, webhookSecret, dropPendingUpdates, apiKey, port, mode } = config;
  const arena = deps.services.arena;

  let webApp: ReturnType<typeof createWebApp> | null = null;
  if (config.webAppUrl && arena) {
    webApp = createWebApp({
      deps,
      botToken: apiKey,
      botUsername: bot.botInfo.username,
      arena,
    });
  }

  const webAppProps = webApp ? { webApp } : {};
  const webhookProps = mode === "webhook" ? { webhookUrl, webhookSecret, dropPendingUpdates } : {};

  const server = createServer({
    port,
    bot,
    mode,
    ...webAppProps,
    ...webhookProps,
  });

  await server.setup();
  return server;
}

/**
 * Start the bot transport (polling or webhook) based on the runtime configuration.
 */
async function startBotTransport(bot: Bot<AppContext>, config: RuntimeConfig): Promise<void> {
  if (config.webAppUrl) {
    await registerArenaMenuButton(bot, config.webAppUrl);
  }

  if (config.mode !== "polling") return;

  // Drop any pending updates before starting polling to avoid processing stale messages.
  await bot.api.deleteWebhook({ drop_pending_updates: config.dropPendingUpdates });
  void bot
    .start({
      drop_pending_updates: config.dropPendingUpdates,
      onStart: (info) => {
        console.log(`Bot @${info.username} started in polling mode`);
      },
    })
    .catch((err) => {
      console.error("Bot polling failed:", err);
      process.exit(1);
    });
}

function startScheduledSpawns(
  bot: Bot<AppContext>,
  deps: AppContainer,
): ScheduledGroupSpawnService {
  const scheduledSpawns = new ScheduledGroupSpawnService({
    api: bot.api,
    groupChatDataSource: deps.data.groupChat,
    groupEncounterService: deps.services.groupEncounter,
    pokeApi: deps.services.pokeApi,
  });
  scheduledSpawns.start();
  return scheduledSpawns;
}

function registerGracefulShutdown(params: {
  mode: RuntimeConfig["mode"];
  bot: Bot<AppContext>;
  deps: AppContainer;
  server: AppServer;
  scheduledSpawns: ScheduledGroupSpawnService;
}): void {
  const { mode, bot, deps, server, scheduledSpawns } = params;

  // Guard against duplicate SIGINT/SIGTERM deliveries (e.g. container stop +
  // terminal Ctrl-C) and tear down timers, active encounters, polling, SSE
  // connections, and Prisma in dependency order so open streams never hang exit.
  let shuttingDown = false;
  const shutdown = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`\nReceived ${signal}. Shutting down gracefully...`);
    try {
      scheduledSpawns.stop();
      deps.services.groupEncounter.clearActiveEncounters();
      deps.services.tournament?.destroy();
      if (mode === "polling") {
        await bot.stop();
      }
      deps.services.arena?.destroy();
      await server.close();
      await prisma.$disconnect();
      console.log("Cleanup complete. Process exiting.");
      process.exit(0);
    } catch (err) {
      console.error("Error during graceful shutdown:", err);
      process.exit(1);
    }
  };

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
}

async function startup(): Promise<void> {
  process.on("unhandledRejection", (reason) => {
    logError("process.unhandled_rejection", { error: reason });
  });
  process.on("uncaughtException", (error) => {
    logError("process.uncaught_exception", { error });
    process.exit(1);
  });

  const config = loadRuntimeConfig(process.env);
  const deps = createAppContainer({
    config: {
      webAppUrl: config.webAppUrl,
      generateAllowedUsername: config.generateAllowedUsername,
      donation: config.donationConfig,
    },
  });

  const botInstance = await setupBot(config.apiKey, deps);
  const server = await startServer(botInstance.bot, deps, config);
  // Register localized Telegram command menus in the background so /health is
  // already serving 200 OK even if Telegram rate-limits menu updates on boot.
  void botInstance.registerBotMenuCommands().catch((error) => {
    logError("bot.commands.register_failed", { error });
  });
  await startBotTransport(botInstance.bot, config);
  const scheduledSpawns = startScheduledSpawns(botInstance.bot, deps);

  registerGracefulShutdown({
    mode: config.mode,
    bot: botInstance.bot,
    deps,
    server,
    scheduledSpawns,
  });
}

await startup();
