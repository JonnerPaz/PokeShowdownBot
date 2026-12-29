import { describe, expect, it, vi } from "vitest";

import {
  GROUP_SCHEDULED_ENCOUNTER_TIMEOUT_MS,
  GROUP_SCHEDULED_MAX_MISSED,
  GROUP_SCHEDULED_SPAWN_INTERVAL_MS,
} from "../../src/domain/data/constants.js";
import { loadRuntimeConfig, normalizeWebhookSecret } from "../../src/presentation/config.js";

describe("loadRuntimeConfig", () => {
  it("throws when API_KEY is missing", () => {
    expect(() => loadRuntimeConfig({})).toThrow("API_KEY is not defined");
  });

  it("defaults to polling mode with sensible defaults when optional vars are omitted", () => {
    const config = loadRuntimeConfig({ API_KEY: "bot-token" });

    expect(config.apiKey).toBe("bot-token");
    expect(config.mode).toBe("polling");
    expect(config.port).toBe(5000);
    expect(config.dropPendingUpdates).toBe(false);
    expect(config.webAppUrl).toBeUndefined();
    expect(config.scheduledSpawns).toEqual({
      intervalMs: GROUP_SCHEDULED_SPAWN_INTERVAL_MS,
      encounterTimeoutMs: GROUP_SCHEDULED_ENCOUNTER_TIMEOUT_MS,
      maxConsecutiveMissed: GROUP_SCHEDULED_MAX_MISSED,
    });
  });

  it("infers webhook mode when WEBHOOK_URL is provided and validates WEBHOOK_SECRET", () => {
    expect(() =>
      loadRuntimeConfig({
        API_KEY: "bot-token",
        WEBHOOK_URL: "https://bot.example.com/webhook",
      }),
    ).toThrow("WEBHOOK_SECRET is not defined");

    const config = loadRuntimeConfig({
      API_KEY: "bot-token",
      WEBHOOK_URL: "https://bot.example.com/webhook",
      WEBHOOK_SECRET: "safe_secret-123",
      PORT: "8080",
      DROP_PENDING_UPDATES: "true",
    });

    expect(config.mode).toBe("webhook");
    expect(config.webhookUrl).toBe("https://bot.example.com/webhook");
    expect(config.webhookSecret).toBe("safe_secret-123");
    expect(config.port).toBe(8080);
    expect(config.dropPendingUpdates).toBe(true);
  });

  it("requires WEBHOOK_URL when BOT_MODE is explicitly set to webhook", () => {
    expect(() =>
      loadRuntimeConfig({
        API_KEY: "bot-token",
        BOT_MODE: "webhook",
        WEBHOOK_SECRET: "secret",
      }),
    ).toThrow("WEBHOOK_URL is not defined");
  });

  it("honors explicit BOT_MODE=polling even when WEBHOOK_URL is set", () => {
    const config = loadRuntimeConfig({
      API_KEY: "bot-token",
      BOT_MODE: "polling",
      WEBHOOK_URL: "https://bot.example.com/webhook",
    });

    expect(config.mode).toBe("polling");
  });

  it("normalizes non-Telegram-safe webhook secrets deterministically to hex", () => {
    const base64Secret = "jp6LvKHLpvr6da1ZfXP+s7OIMddzm36bNQCNhwwlCU4=";
    const hashed = normalizeWebhookSecret(base64Secret);

    expect(hashed).toMatch(/^[a-f0-9]{64}$/);
    expect(normalizeWebhookSecret(base64Secret)).toBe(hashed);
    expect(normalizeWebhookSecret("already-valid_123")).toBe("already-valid_123");
    expect(normalizeWebhookSecret("   ")).toBeUndefined();
  });

  it("parses numeric overrides, allows 0 for zero-permitted settings, and ignores invalid values", () => {
    const config = loadRuntimeConfig({
      API_KEY: "bot-token",
      WEBAPP_AUTH_MAX_AGE_SEC: "0",
      GROUP_SPAWN_INTERVAL_HOURS: "0",
      GROUP_SCHEDULED_TIMEOUT_MIN: "10",
      GROUP_SCHEDULED_MAX_MISSED: "5",
      PORT: "not-a-number",
    });

    expect(config.port).toBe(5000);
    expect(config.webAppAuthMaxAgeSec).toBe(0);
    expect(config.scheduledSpawns).toEqual({
      intervalMs: 0,
      encounterTimeoutMs: 600_000,
      maxConsecutiveMissed: 5,
    });
  });

  it("accepts clean https WEBAPP_URL and rejects non-https URLs", () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const valid = loadRuntimeConfig({
        API_KEY: "bot-token",
        WEBAPP_URL: "https://arena.example.com/",
      });
      expect(valid.webAppUrl).toBe("https://arena.example.com");

      const invalid = loadRuntimeConfig({
        API_KEY: "bot-token",
        WEBAPP_URL: "http://arena.example.com",
      });
      expect(invalid.webAppUrl).toBeUndefined();
      expect(errorSpy).toHaveBeenCalledOnce();
    } finally {
      errorSpy.mockRestore();
    }
  });
});
