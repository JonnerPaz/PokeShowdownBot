import type { UserDataSource } from "../../domain/datasource/user.datasource.js";
import type { UserEntity } from "../../domain/entities/users.entity.js";
import type { AppContext } from "../../presentation/data/types.js";

import { type BotLocale, type MessageKey, resolveLocale, t } from "./i18n.js";

/**
 * Checks whether `userId` is currently a creator or administrator in `chatId`.
 * Fails closed (`false`) if Telegram rejects the member lookup.
 */
export async function isGroupAdmin(
  ctx: AppContext,
  chatId: number,
  userId: number,
): Promise<boolean> {
  try {
    const member = await ctx.api.getChatMember(chatId, userId);
    return member.status === "creator" || member.status === "administrator";
  } catch {
    return false;
  }
}

export interface RequireRegisteredUserOptions {
  /** How to notify an unregistered caller: `"reply"` for commands, `"callback"` for inline buttons. */
  mode?: "reply" | "callback";
  /** Optional i18n key override; defaults to `"common.notRegistered"`. */
  messageKey?: MessageKey;
  locale?: BotLocale;
}

/**
 * Resolves the calling Telegram user from persistence or notifies them that
 * they need to register first. Returns `null` when the caller is missing or
 * unregistered so handlers can early-return cleanly.
 */
export async function requireRegisteredUser(
  ctx: AppContext,
  userDataSource: UserDataSource,
  options: RequireRegisteredUserOptions = {},
): Promise<UserEntity | null> {
  const userId = ctx.from?.id;
  if (!userId) return null;

  const user = await userDataSource.findUserByTelegramId(userId);
  if (user) return user;

  const locale = options.locale ?? resolveLocale(ctx);
  const message = t(locale, options.messageKey ?? "common.notRegistered");
  if (options.mode === "callback") {
    await ctx.answerCallbackQuery({ text: message, show_alert: true });
  } else {
    await ctx.reply(message);
  }
  return null;
}
