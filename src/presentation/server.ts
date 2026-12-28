import type { Server as HttpServer } from "node:http";

import express from "express";
import type { Express, RequestHandler } from "express";
import { Bot, BotError, GrammyError, HttpError, webhookCallback } from "grammy";
import type { AppContext } from "./data/types.js";
import { logError, logInfo } from "../features/common/logger.js";

export type ServerMode = "webhook" | "polling";

export interface ServerOptions {
  port: number;
  bot: Bot<AppContext>;
  mode?: ServerMode | undefined;
  webhookUrl?: string | undefined;
  webhookSecret?: string | undefined;
  /** Web layer (Mini App API). Mounted before the webhook so both can coexist. */
  webApp?: RequestHandler | undefined;
}

export class Server {
  public app: Express;
  public readonly bot: Bot<AppContext>;
  public readonly port: number;
  public readonly mode: ServerMode;
  public readonly webhookUrl?: string | undefined;
  public readonly webhookSecret?: string | undefined;
  public readonly webApp?: RequestHandler | undefined;
  public httpServer?: HttpServer;

  constructor(options: ServerOptions) {
    this.app = express();
    // Respect X-Forwarded-For behind a single reverse proxy (Render/Cloudflare/Traefik)
    // so per-IP rate limiting identifies individual clients instead of the proxy IP.
    this.app.set("trust proxy", 1);
    this.port = options.port;
    this.bot = options.bot;
    this.mode = options.mode ?? (options.webhookUrl ? "webhook" : "polling");
    this.webhookUrl = options.webhookUrl;
    this.webhookSecret = options.webhookSecret;
    this.webApp = options.webApp;
  }

  public async setup() {
    this.app.use(express.json());

    // to ping the bot on a regular basis
    this.app.get("/health", (_req, res) => {
      res.status(200).json({ status: "ok" });
    });

    if (this.webApp) {
      this.app.use(this.webApp);
    }

    if (this.mode === "webhook") {
      if (!this.webhookUrl || !this.webhookSecret) {
        throw new Error("webhookUrl and webhookSecret are required in webhook mode");
      }

      try {
        await this.bot.api.setWebhook(this.webhookUrl, {
          secret_token: this.webhookSecret,
        });
      } catch (error) {
        if (error instanceof GrammyError) {
          logError("server.webhook.register_failed", {
            kind: "grammy",
            description: error.description,
          });
        } else if (error instanceof HttpError) {
          logError("server.webhook.register_failed", { kind: "http", error });
        } else if (error instanceof BotError) {
          logError("server.webhook.register_failed", { kind: "bot", error });
        } else {
          logError("server.webhook.register_failed", { kind: "unknown", error });
        }
        throw error;
      }

      let webhookPath: string;
      try {
        webhookPath = new URL(this.webhookUrl).pathname || "/";
      } catch {
        webhookPath = "/";
      }

      this.app.post(
        webhookPath,
        webhookCallback(this.bot, "express", {
          secretToken: this.webhookSecret,
          timeoutMilliseconds: 30_000,
          onTimeout: "return",
        }),
      );
    }

    await new Promise<void>((resolve, reject) => {
      this.httpServer = this.app.listen(this.port, () => {
        logInfo("server.listening", { port: this.port, mode: this.mode });
        resolve();
      });
      this.httpServer.once("error", reject);
    });
  }

  public async close(): Promise<void> {
    const server = this.httpServer;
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
  }
}
