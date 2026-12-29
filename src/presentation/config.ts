import { createHash } from "node:crypto";

import {
  GROUP_SCHEDULED_ENCOUNTER_TIMEOUT_MS,
  GROUP_SCHEDULED_MAX_MISSED,
  GROUP_SCHEDULED_SPAWN_INTERVAL_MS,
} from "../domain/data/constants.js";
import { normalizeTelegramUsername } from "../features/common/stringHelper.js";
import { parsePublicHttpsUrl } from "../features/common/urlHelper.js";
import { resolveDonationConfig, type DonationConfig } from "../features/donate/donate.config.js";

export interface ScheduledSpawnConfig {
  intervalMs: number;
  encounterTimeoutMs: number;
  maxConsecutiveMissed: number;
}

export interface RuntimeConfig {
  apiKey: string;
  port: number;
  mode: "polling" | "webhook";
  webhookUrl: string | undefined;
  webhookSecret: string | undefined;
  dropPendingUpdates: boolean;
  webAppUrl: string | undefined;
  webAppAuthMaxAgeSec: number | undefined;
  generateAllowedUsername: string | null;
  donationConfig: DonationConfig;
  scheduledSpawns: ScheduledSpawnConfig;
}

/**
 * Normalizes `WEBHOOK_SECRET` for Telegram's `setWebhook` API.
 * Auto-generated PaaS secrets (e.g. Render base64) may contain `+`, `/`, or `=`
 * which Telegram rejects; those are deterministically hashed to a 64-char hex token.
 */
export function normalizeWebhookSecret(raw: string | undefined): string | undefined {
  const value = raw?.trim();
  if (!value) return undefined;

  // Telegram's webhook secret must be 1-256 chars of A-Z, a-z, 0-9, `_`, or `-`.
  const tlgSecretPattern = /^[A-Za-z0-9_-]{1,256}$/;
  if (tlgSecretPattern.test(value)) {
    return value;
  }
  return createHash("sha256").update(value).digest("hex");
}

function resolveWebAppUrl(raw: string | undefined): string | undefined {
  const value = raw?.trim();
  if (!value) return undefined;
  const parsedUrl = parsePublicHttpsUrl(value);
  if (!parsedUrl) {
    console.error("WEBAPP_URL must be a clean public https:// URL; the web layer stays disabled");
  }
  return parsedUrl;
}

function readEnvNumber(
  raw: string | undefined,
  options: { allowZero?: boolean; multiplier?: number } = {},
): number | undefined {
  const trimmed = raw?.trim();
  if (!trimmed) return undefined;
  const value = Number(trimmed);
  if (!Number.isFinite(value)) return undefined;
  const scaled = Math.floor(value * (options.multiplier ?? 1));
  if (options.allowZero ? scaled < 0 : scaled <= 0) return undefined;
  return scaled;
}

/**
 * Parses and validates all process environment variables required to boot the
 * bot, Express server, Mini App Arena, and scheduled group spawns.
 */
export function loadRuntimeConfig(env: NodeJS.ProcessEnv = process.env): RuntimeConfig {
  const apiKey = env.API_KEY;
  if (!apiKey) throw new Error("API_KEY is not defined");

  const webhookUrl = env.WEBHOOK_URL;
  const webhookSecret = normalizeWebhookSecret(env.WEBHOOK_SECRET);
  const normMode = env.BOT_MODE?.toLowerCase();
  const isWebhook = normMode === "webhook" || (normMode !== "polling" && !!webhookUrl);
  const mode = isWebhook ? "webhook" : "polling";

  if (mode === "webhook") {
    if (!webhookUrl) throw new Error("WEBHOOK_URL is not defined");
    if (!webhookSecret) throw new Error("WEBHOOK_SECRET is not defined");
  }

  return {
    apiKey,
    port: readEnvNumber(env.PORT) ?? 5000,
    mode: mode,
    webhookUrl,
    webhookSecret,
    dropPendingUpdates: env.DROP_PENDING_UPDATES === "true",
    webAppUrl: resolveWebAppUrl(env.WEBAPP_URL),
    webAppAuthMaxAgeSec: readEnvNumber(env.WEBAPP_AUTH_MAX_AGE_SEC, { allowZero: true }),
    generateAllowedUsername: normalizeTelegramUsername(env.GENERATE_ALLOWED_USERNAME),
    donationConfig: resolveDonationConfig(env),
    scheduledSpawns: {
      intervalMs:
        readEnvNumber(env.GROUP_SPAWN_INTERVAL_HOURS, {
          allowZero: true,
          multiplier: 60 * 60 * 1_000,
        }) ?? GROUP_SCHEDULED_SPAWN_INTERVAL_MS,
      encounterTimeoutMs:
        readEnvNumber(env.GROUP_SCHEDULED_TIMEOUT_MIN, { multiplier: 60_000 }) ??
        GROUP_SCHEDULED_ENCOUNTER_TIMEOUT_MS,
      maxConsecutiveMissed:
        readEnvNumber(env.GROUP_SCHEDULED_MAX_MISSED) ?? GROUP_SCHEDULED_MAX_MISSED,
    },
  };
}
