import { InlineKeyboard } from "grammy";
import type { AppContext } from "../../presentation/data/types.js";

/**
 * Manages inactivity auto-delete timers for interactive inline menus
 * (e.g. Shop, Evolve, Shiny, Release, Team Builder).
 *
 * Timers are keyed by `${chatId}:${messageId}` and unref'd so open menus never
 * keep the Node.js event loop alive during graceful shutdown.
 */
export class MenuAutoDeleteManager {
  private readonly timers = new Map<string, ReturnType<typeof setTimeout>>();
  private readonly defaultTimeoutMs: number;

  constructor(defaultTimeoutMs: number) {
    this.defaultTimeoutMs = defaultTimeoutMs;
  }

  public clear(chatId: number, messageId: number): void {
    const key = `${chatId}:${messageId}`;
    const existing = this.timers.get(key);
    if (existing) {
      clearTimeout(existing);
      this.timers.delete(key);
    }
  }

  public schedule(
    api: AppContext["api"],
    chatId: number,
    messageId: number,
    timeoutMs: number = this.defaultTimeoutMs,
  ): void {
    this.clear(chatId, messageId);
    if (timeoutMs <= 0) return;

    const key = `${chatId}:${messageId}`;
    const timer = setTimeout(() => {
      this.timers.delete(key);
      void api.deleteMessage(chatId, messageId).catch(() => {});
    }, timeoutMs);
    timer.unref?.();
    this.timers.set(key, timer);
  }

  public clearAll(): void {
    for (const timer of this.timers.values()) {
      clearTimeout(timer);
    }
    this.timers.clear();
  }
}

/**
 * Deletes an interactive menu message cleanly, falling back to editing it into
 * a closed/dismissed notice when Telegram rejects deletion (e.g. missing rights
 * or message older than 48h).
 */
export async function dismissMenuMessage(ctx: AppContext, fallbackText: string): Promise<void> {
  try {
    await ctx.deleteMessage();
  } catch {
    await ctx
      .editMessageText(fallbackText, {
        parse_mode: "Markdown",
        reply_markup: new InlineKeyboard(),
      })
      .catch(() => {});
  }
}
