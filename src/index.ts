import "dotenv/config";
import type { Bot } from "grammy";

import { prisma } from "./data/postgres/index.js";
import { ScheduledGroupSpawnService } from "./features/pokemon/scheduledSpawn.service.js";
import { loadRuntimeConfig, type RuntimeConfig } from "./presentation/config.js";
import type { AppContext } from "./presentation/data/types.js";
import { MainBot } from "./presentation/mainbot.js";
import { Server } from "./presentation/server.js";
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

async function setupBot(config: RuntimeConfig): Promise<MainBot> {
  const botInstance = new MainBot(config.apiKey, {
    webAppUrl: config.webAppUrl,
    generateAllowedUsername: config.generateAllowedUsername,
    donationConfig: config.donationConfig,
  });
  await botInstance.registerControllers();
  return botInstance;
}

async function startServer(botInstance: MainBot, config: RuntimeConfig): Promise<Server> {
  const { webhookUrl, webhookSecret, webAppAuthMaxAgeSec, apiKey, port, mode } = config;

  const arena = botInstance.deps.arena;
  let webApp: ReturnType<typeof createWebApp> | null = null;
  if (config.webAppUrl && arena) {
    webApp = createWebApp({
      deps: botInstance.deps,
      botToken: apiKey,
      botUsername: botInstance.bot.botInfo.username,
      maxAgeSeconds: webAppAuthMaxAgeSec,
      arena,
    });
  }

  const webAppProps = webApp ? { webApp } : {};
  const webhookProps = mode === "webhook" ? { webhookUrl, webhookSecret } : {};

  const server = new Server({
    port: port,
    bot: botInstance.bot,
    mode: mode,
    ...webAppProps,
    ...webhookProps,
  });

  await server.setup();
  return server;
}

/**
 *  Start the bot transport (polling or webhook) based on the runtime configuration.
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
  botInstance: MainBot,
  config: RuntimeConfig,
): ScheduledGroupSpawnService {
  const scheduledSpawns = new ScheduledGroupSpawnService({
    api: botInstance.bot.api,
    groupChatDataSource: botInstance.deps.groupChatDataSource,
    groupEncounterService: botInstance.deps.groupEncounterService,
    pokeApi: botInstance.deps.pokeApi,
    ...config.scheduledSpawns,
  });
  scheduledSpawns.start();
  return scheduledSpawns;
}

function registerGracefulShutdown(params: {
  mode: RuntimeConfig["mode"];
  botInstance: MainBot;
  server: Server;
  scheduledSpawns: ScheduledGroupSpawnService;
}): void {
  const { mode, botInstance, server, scheduledSpawns } = params;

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
      botInstance.deps.groupEncounterService.clearActiveEncounters();
      botInstance.deps.tournamentService?.destroy();
      if (mode === "polling") {
        await botInstance.bot.stop();
      }
      botInstance.deps.arena?.destroy();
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
  const config = loadRuntimeConfig(process.env);
  const botInstance = await setupBot(config);
  const server = await startServer(botInstance, config);
  await startBotTransport(botInstance.bot, config);
  const scheduledSpawns = startScheduledSpawns(botInstance, config);

  registerGracefulShutdown({
    mode: config.mode,
    botInstance,
    server,
    scheduledSpawns,
  });
}

await startup();
