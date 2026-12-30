import { existsSync } from "node:fs";
import path from "node:path";

import type { ErrorRequestHandler } from "express";
import express, { Router } from "express";

import type { ArenaService } from "../../features/arena/arena.service.js";
import { logError } from "../../features/common/logger.js";
import type { AppDataSources, AppFeatureConfig, AppServices } from "../deps.js";

import { sendApiError } from "./errors.js";
import { requireTelegramUser } from "./middleware/auth.js";
import { createWebRateLimiter } from "./middleware/rateLimit.js";
import { createAdminRouter, renderAdminDashboardHtml } from "./routes/admin.js";
import { createBattleEventsHandler, createBattlesRouter } from "./routes/battles.js";
import { createMeRouter } from "./routes/me.js";
import { deriveStreamTicketKey } from "./streamTicket.js";

/** Built by `pnpm run build:web`; also present in the production image. */
export const DEFAULT_WEB_ROOT = path.resolve(process.cwd(), "dist", "web");

/**
 * Minimal slice of the application container required by the Mini App & Admin
 * HTTP routers. `AppContainer` satisfies this interface structurally so the web
 * layer stays decoupled from Telegram-only services (`pokeApi`, `rateLimiter`,
 * `groupEncounter`, `groupSettings`).
 */
export interface WebAppDeps {
  data: AppDataSources;
  services: Pick<AppServices, "metrics" | "roomAudit" | "tournament">;
  config: Pick<AppFeatureConfig, "generateAllowedUsername">;
}

/** Options accepted by `createWebApp` to mount Mini App API, SSE, and `/admin`. */
export interface WebAppOptions {
  deps: WebAppDeps;
  botToken: string;
  botUsername?: string | undefined;
  maxAgeSeconds?: number | undefined;
  arena: ArenaService;
  sseHeartbeatMs?: number | undefined;
  /** Overridable for tests; defaults to `dist/web`. */
  staticDir?: string | undefined;
  /** Overridable global API rate limit for tests; defaults to 120 req/min. */
  rateLimitMax?: number | undefined;
  rateLimitWindowMs?: number | undefined;
}

/**
 * Telegram renders Mini Apps inside an iframe, so the page must be allowed to
 * be framed by Telegram and only by Telegram. Never send `X-Frame-Options`.
 */
export const TELEGRAM_FRAME_ANCESTORS =
  "frame-ancestors https://web.telegram.org https://*.telegram.org";

export function createWebApp(options: WebAppOptions): Router {
  const router = Router();
  const staticDir = path.resolve(options.staticDir ?? DEFAULT_WEB_ROOT);
  const indexPath = path.join(staticDir, "index.html");
  const ticketKey = deriveStreamTicketKey(options.botToken);

  router.use((_req, res, next) => {
    // Everything here is per-user and authenticated: never cache at the edge.
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader("Content-Security-Policy", TELEGRAM_FRAME_ANCESTORS);
    next();
  });

  router.get("/api/health", (_req, res) => {
    res.status(200).json({ status: "ok" });
  });

  router.get("/admin", (_req, res) => {
    res.status(200).type("html").send(renderAdminDashboardHtml());
  });

  const apiWindowMs = options.rateLimitWindowMs ?? 60_000;
  const apiMax = options.rateLimitMax ?? 120;
  router.use(
    "/api",
    createWebRateLimiter({
      windowMs: apiWindowMs,
      max: apiMax * 2,
      onLimit: (key, req) =>
        options.deps.services.roomAudit.recordRateLimitHit(key, req.originalUrl),
    }),
  );

  // Public shell and assets: the app authenticates every API call with the
  // signed init data header, so static files never need credentials.
  router.use(
    express.static(staticDir, {
      index: "index.html",
      cacheControl: false,
      dotfiles: "ignore",
      etag: true,
    }),
  );

  // Native EventSource cannot attach custom headers; the stream authenticates
  // with a short-lived HMAC ticket in the query string instead of hitting DB.
  router.get(
    "/api/battles/:code/events",
    createBattleEventsHandler({
      arena: options.arena,
      ticketKey,
      heartbeatMs: options.sseHeartbeatMs,
    }),
  );

  router.use(
    "/api",
    requireTelegramUser({
      botToken: options.botToken,
      userDataSource: options.deps.data.user,
      maxAgeSeconds: options.maxAgeSeconds,
    }),
  );

  router.use(
    "/api",
    createWebRateLimiter({
      windowMs: apiWindowMs,
      max: apiMax,
      onLimit: (key, req) =>
        options.deps.services.roomAudit.recordRateLimitHit(key, req.originalUrl),
    }),
  );

  router.use(
    "/api/admin",
    createAdminRouter({
      userDataSource: options.deps.data.user,
      pokemonDataSource: options.deps.data.pokemon,
      groupChatDataSource: options.deps.data.groupChat,
      metrics: options.deps.services.metrics,
      roomAudit: options.deps.services.roomAudit,
      arena: options.arena,
      tournamentService: options.deps.services.tournament,
      generateAllowedUsername: options.deps.config.generateAllowedUsername,
    }),
  );

  router.use(
    "/api",
    createMeRouter({
      botUsername: options.botUsername,
      battleMatchDataSource: options.deps.data.battleMatch,
      teamPresetDataSource: options.deps.data.teamPreset,
    }),
  );

  router.use(
    "/api/battles",
    createBattlesRouter({
      arena: options.arena,
      ticketKey,
      roomAudit: options.deps.services.roomAudit,
    }),
  );

  router.use("/api", (_req, res) => {
    sendApiError(res, 404, "not_found", "Unknown API route");
  });

  // Single-page app fallback. In production the built bundle is immutable, so
  // cache the existence check once to avoid synchronous `existsSync` syscalls
  // on the event loop; keep live checks in dev for `vite build --watch`.
  const isProd = process.env.NODE_ENV === "production";
  const cachedIndexExists = isProd ? existsSync(indexPath) : null;
  router.get(/.*/, (req, res, next) => {
    const indexExists = cachedIndexExists ?? existsSync(indexPath);
    if (path.extname(req.path) || !indexExists) {
      next();
      return;
    }
    res.sendFile(indexPath, { cacheControl: false }, (error) => {
      if (error) next(error);
    });
  });

  const errorHandler: ErrorRequestHandler = (error, _req, res, next) => {
    if (res.headersSent) {
      next(error);
      return;
    }
    logError("web.request.failed", { error });
    sendApiError(res, 500, "internal_error", "Unexpected server error");
  };
  router.use(errorHandler);

  return router;
}
