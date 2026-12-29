import { createHash } from "node:crypto";

import { normalizeTelegramUsername } from "../features/common/stringHelper.js";
import { parsePublicHttpsUrl } from "../features/common/urlHelper.js";
import { type DonationConfig, resolveDonationConfig } from "../features/donate/donate.config.js";

const DEFAULT_PORT = 5000;

export interface RuntimeConfig {
  apiKey: string;
  port: number;
  mode: "polling" | "webhook";
  webhookUrl: string | undefined;
  webhookSecret: string | undefined;
  dropPendingUpdates: boolean;
  webAppUrl: string | undefined;
  generateAllowedUsername: string | null;
  donationConfig: DonationConfig;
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

function readPort(raw: string | undefined): number {
  const trimmed = raw?.trim();
  if (!trimmed) return DEFAULT_PORT;
  const value = Math.floor(Number(trimmed));
  return Number.isFinite(value) && value > 0 ? value : DEFAULT_PORT;
}

/**
 * Parses and validates all process environment variables required to boot the
 * bot, Express server, and Mini App Arena.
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
    port: readPort(env.PORT),
    mode,
    webhookUrl,
    webhookSecret,
    dropPendingUpdates: env.DROP_PENDING_UPDATES === "true",
    webAppUrl: resolveWebAppUrl(env.WEBAPP_URL),
    generateAllowedUsername: normalizeTelegramUsername(env.GENERATE_ALLOWED_USERNAME),
    donationConfig: resolveDonationConfig(env),
  };
}
