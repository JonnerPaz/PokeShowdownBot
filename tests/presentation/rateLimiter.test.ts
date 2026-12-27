import { describe, it, expect, beforeEach, vi } from "vitest";
import {
  CALLBACK_RATE_LIMIT_MAX,
  COMMAND_RATE_LIMIT_MAX,
  HEAVY_COMMAND_RATE_LIMIT_MAX,
  MEMORY_PRUNE_INTERVAL,
} from "../../src/domain/data/constants.js";
import { RateLimiterService } from "../../src/presentation/services/rateLimiter.service.js";
import { createTestBot } from "../harness/testHarness.js";

describe("RateLimiterService", () => {
  let rateLimiter: RateLimiterService;

  beforeEach(() => {
    rateLimiter = new RateLimiterService();
  });

  it("should allow first spawn action", () => {
    expect(rateLimiter.isAllowed(12345, "spawn")).toBe(true);
  });

  it("should reject spawn action immediately after hitting limit", () => {
    rateLimiter.hit(12345, "spawn");
    expect(rateLimiter.isAllowed(12345, "spawn")).toBe(false);
  });

  it("should isolate rate limits per user", () => {
    rateLimiter.hit(12345, "spawn");
    expect(rateLimiter.isAllowed(12345, "spawn")).toBe(false);
    expect(rateLimiter.isAllowed(67890, "spawn")).toBe(true);
  });

  it("should isolate rate limits between spawn and catch actions", () => {
    rateLimiter.hit(12345, "spawn");
    expect(rateLimiter.isAllowed(12345, "spawn")).toBe(false);
    expect(rateLimiter.isAllowed(12345, "catch")).toBe(true);
  });

  it("prunes stale user entries so the map cannot grow unbounded", () => {
    const nowSpy = vi.spyOn(Date, "now").mockReturnValue(1_000_000);

    for (let userId = 0; userId < MEMORY_PRUNE_INTERVAL + 10; userId += 1) {
      rateLimiter.hit(userId, "spawn");
    }
    expect(rateLimiter.trackedUserCount).toBe(MEMORY_PRUNE_INTERVAL + 10);

    // Jump past every window, then trigger another prune cycle with fresh users.
    nowSpy.mockReturnValue(1_000_000 + 10 * 60 * 1000);
    for (let userId = 5000; userId < 5000 + MEMORY_PRUNE_INTERVAL; userId += 1) {
      rateLimiter.hit(userId, "spawn");
    }

    expect(rateLimiter.trackedUserCount).toBe(MEMORY_PRUNE_INTERVAL);
    nowSpy.mockRestore();
  });

  it("enforces consume() sliding windows for commands, heavy commands, and callbacks", () => {
    for (let i = 0; i < COMMAND_RATE_LIMIT_MAX; i += 1) {
      expect(rateLimiter.consume(42, "command").allowed).toBe(true);
    }
    const blockedCmd = rateLimiter.consume(42, "command");
    expect(blockedCmd.allowed).toBe(false);
    expect(blockedCmd.retryAfterSec).toBeGreaterThanOrEqual(1);

    for (let i = 0; i < HEAVY_COMMAND_RATE_LIMIT_MAX; i += 1) {
      expect(rateLimiter.consume(99, "heavy_command").allowed).toBe(true);
    }
    expect(rateLimiter.consume(99, "heavy_command").allowed).toBe(false);

    for (let i = 0; i < CALLBACK_RATE_LIMIT_MAX; i += 1) {
      expect(rateLimiter.consume(77, "callback").allowed).toBe(true);
    }
    expect(rateLimiter.consume(77, "callback").allowed).toBe(false);
  });

  it("throttles flooded bot commands with at most one slow-down notice per window", async () => {
    const botCtx = await createTestBot();
    for (let i = 0; i < COMMAND_RATE_LIMIT_MAX + 5; i += 1) {
      await botCtx.dispatchCommand("/help", { fromId: 8080, username: "flooder" });
    }

    const warnings = botCtx.client.getSentMessages().filter((m) => m.text?.includes("Slow down!"));
    expect(warnings).toHaveLength(1);
    expect(botCtx.client.getSentMessages().length).toBe(COMMAND_RATE_LIMIT_MAX + 1);
  });
});
