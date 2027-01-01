import type { Server as HttpServer } from "node:http";

import type { Express, RequestHandler } from "express";
import express from "express";
import { type Bot, BotError, GrammyError, HttpError, webhookCallback } from "grammy";

import { logError, logInfo } from "../features/common/logger.js";

import type { AppContext } from "./data/types.js";

export type ServerMode = "webhook" | "polling";

export interface ServerOptions {
  port: number;
  bot: Bot<AppContext>;
  mode?: ServerMode | undefined;
  webhookUrl?: string | undefined;
  webhookSecret?: string | undefined;
  dropPendingUpdates?: boolean | undefined;
  /** Web layer (Mini App API). Mounted before the webhook so both can coexist. */
  webApp?: RequestHandler | undefined;
}

export interface AppServer {
  readonly app: Express;
  readonly httpServer: HttpServer | undefined;
  setup(): Promise<void>;
  close(): Promise<void>;
}

function logWebhookRegistrationError(error: unknown): void {
  if (error instanceof GrammyError) {
    logError("server.webhook.register_failed", { kind: "grammy", description: error.description });
  } else if (error instanceof HttpError) {
    logError("server.webhook.register_failed", { kind: "http", error });
  } else if (error instanceof BotError) {
    logError("server.webhook.register_failed", { kind: "bot", error });
  } else {
    logError("server.webhook.register_failed", { kind: "unknown", error });
  }
}

export function createServer(options: ServerOptions): AppServer {
  const { port, bot, webhookUrl, webhookSecret, dropPendingUpdates, webApp } = options;
  const mode: ServerMode = options.mode ?? (webhookUrl ? "webhook" : "polling");

  const app = express();
  // Respect X-Forwarded-For behind a single reverse proxy (Render/Cloudflare/Traefik)
  // so per-IP rate limiting identifies individual clients instead of the proxy IP.
  app.set("trust proxy", 1);

  let httpServer: HttpServer | undefined;

  return {
    app,
    get httpServer() {
      return httpServer;
    },

    async setup(): Promise<void> {
      app.use(express.json());

      // Health endpoint for container probes and uptime monitors.
      app.get("/health", (_req, res) => {
        res.status(200).json({ status: "ok" });
      });

      if (webApp) {
        app.use(webApp);
      }

      if (mode === "webhook") {
        if (!webhookUrl || !webhookSecret) {
          throw new Error("webhookUrl and webhookSecret are required in webhook mode");
        }

        let webhookPath: string;
        try {
          webhookPath = new URL(webhookUrl).pathname || "/";
        } catch {
          webhookPath = "/";
        }

        app.post(
          webhookPath,
          webhookCallback(bot, "express", {
            secretToken: webhookSecret,
            timeoutMilliseconds: 30_000,
            onTimeout: "return",
          }),
        );
      }

      // Bind HTTP (/health + webhook route) on 0.0.0.0 before calling Telegram's
      // setWebhook so PaaS health probes (Render) succeed immediately and incoming
      // webhook deliveries are accepted the instant setWebhook completes.
      await new Promise<void>((resolve, reject) => {
        httpServer = app.listen(port, "0.0.0.0", () => {
          logInfo("server.listening", { port, mode });
          resolve();
        });
        httpServer.once("error", reject);
      });

      if (mode === "webhook" && webhookUrl && webhookSecret) {
        try {
          await bot.api.setWebhook(webhookUrl, {
            secret_token: webhookSecret,
            ...(dropPendingUpdates ? { drop_pending_updates: true } : {}),
          });
        } catch (error) {
          logWebhookRegistrationError(error);
          await this.close().catch(() => {});
          throw error;
        }
      }
    },

    async close(): Promise<void> {
      const server = httpServer;
      if (!server) return;

      return new Promise((resolve, reject) => {
        server.close((err) => {
          if (err) reject(err);
          else resolve();
        });
        // SSE streams stay open forever; without this, close() waits for clients
        // that will never disconnect on their own.
        server.closeAllConnections?.();
      });
    },
  };
}
