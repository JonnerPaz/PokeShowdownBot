import type { MiddlewareFn } from "grammy";

import type { UserDataSource } from "../domain/datasource/index.js";
import { logError, resolveLocale, t } from "../features/common/index.js";
import type { GroupSettingsService } from "../features/settings/groupSettings.service.js";

import type { AppContext } from "./data/types.js";
import type { MetricsService } from "./services/metrics.service.js";
import type { RateLimiterService } from "./services/rateLimiter.service.js";

const MEMBER_TOUCH_THROTTLE_MS = 5 * 60 * 1000;
const MAX_MEMBER_TOUCH_ENTRIES = 5_000;

const HEAVY_COMMANDS = new Set([
  "pokedex",
  "pokemonsummary",
  "resumen_pokemon",
  "evolve",
  "evolucionar",
  "battle",
  "batalla",
  "shiny",
  "brillante",
]);

/**
 * Hydrates cached per-group settings & group locale override for both normal
 * updates and grammY conversation replays, and opportunistically records
 * active group members for group leaderboards.
 */
export function createGroupHydrationMiddleware(deps: {
  groupSettingsService: GroupSettingsService;
  userDataSource: UserDataSource;
}): MiddlewareFn<AppContext> {
  const memberSeenAt = new Map<string, number>();

  return async (ctx, next) => {
    if (ctx.chat && (ctx.chat.type === "group" || ctx.chat.type === "supergroup")) {
      try {
        const settings = await deps.groupSettingsService.getSettings(BigInt(ctx.chat.id));
        ctx.groupSettings = settings;
        if (settings.language === "en" || settings.language === "es") {
          ctx.groupLocale = settings.language;
        }
      } catch (err) {
        logError("bot.group_settings.hydrate_failed", { chatId: ctx.chat.id, error: err });
      }

      if (ctx.from?.id) {
        const key = `${ctx.chat.id}:${ctx.from.id}`;
        const now = Date.now();
        const last = memberSeenAt.get(key) ?? 0;
        if (now - last >= MEMBER_TOUCH_THROTTLE_MS) {
          memberSeenAt.set(key, now);
          if (memberSeenAt.size > MAX_MEMBER_TOUCH_ENTRIES) {
            memberSeenAt.clear();
          }
          void deps.userDataSource
            .touchGroupMember(BigInt(ctx.chat.id), BigInt(ctx.from.id), new Date(now))
            .catch(() => {});
        }
      }
    }
    await next();
  };
}

/**
 * Enforces global per-user rate limits on Telegram commands and inline button
 * callbacks to protect Postgres, PokeAPI, and Telegram API throughput from
 * flood/spam bursts.
 */
export function createRateLimitMiddleware(deps: {
  rateLimiter: RateLimiterService;
  metrics: MetricsService;
}): MiddlewareFn<AppContext> {
  return async (ctx, next) => {
    const userId = ctx.from?.id;
    if (!userId) {
      await next();
      return;
    }

    if (ctx.callbackQuery) {
      const result = deps.rateLimiter.consume(userId, "callback");
      if (!result.allowed) {
        const locale = resolveLocale(ctx);
        deps.metrics.recordEvent("ratelimit.callback");
        await ctx
          .answerCallbackQuery({
            text: t(locale, "common.rateLimitedCallback", { seconds: result.retryAfterSec }),
            show_alert: true,
          })
          .catch(() => {});
        return;
      }
    } else if (ctx.message?.text?.startsWith("/")) {
      const rawCmd = ctx.message.text.trim().slice(1).split(/[\s@]/)[0]?.toLowerCase() ?? "";
      const cmdResult = deps.rateLimiter.consume(userId, "command");
      const heavyResult =
        cmdResult.allowed && HEAVY_COMMANDS.has(rawCmd)
          ? deps.rateLimiter.consume(userId, "heavy_command")
          : cmdResult;
      if (!heavyResult.allowed) {
        const locale = resolveLocale(ctx);
        deps.metrics.recordEvent("ratelimit.command");
        if (deps.rateLimiter.consume(userId, "rl_notice").allowed) {
          await ctx
            .reply(t(locale, "common.rateLimitedCommand", { seconds: heavyResult.retryAfterSec }))
            .catch(() => {});
        }
        return;
      }
    }

    await next();
  };
}
