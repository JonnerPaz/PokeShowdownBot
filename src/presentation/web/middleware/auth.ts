import type { RequestHandler } from "express";

import type { UserDataSource } from "../../../domain/datasource/user.datasource.js";
import type { UserEntity } from "../../../domain/entities/users.entity.js";
import { sendApiError } from "../errors.js";
import { deriveInitDataSecret, InitDataError, validateInitData } from "../initData.js";

export const INIT_DATA_HEADER = "x-telegram-init-data";

export interface AuthMiddlewareOptions {
  botToken: string;
  userDataSource: UserDataSource;
  maxAgeSeconds?: number | undefined;
}

export interface AuthenticatedLocals {
  telegramId: number;
  user: UserEntity;
  /**
   * Lazily loads the trainer's full `UserEntity` including their `pokemons`
   * collection. Memoized per request so routes that only need identity/stats
   * never pay for joining up to 100 Pokémon rows.
   */
  loadFullUser: () => Promise<UserEntity>;
}

/**
 * Resolves the caller from the `X-Telegram-Init-Data` header.
 *
 * Mini Apps run inside an iframe, where third-party cookies are blocked, so
 * the signed payload travels in a header on every request instead of a session
 * cookie. The header is never echoed back nor logged.
 */
export function requireTelegramUser(options: AuthMiddlewareOptions): RequestHandler {
  // Derive the static HMAC secret once at router initialization instead of
  // hashing `options.botToken` on every incoming API request.
  const initDataSecret = deriveInitDataSecret(options.botToken);

  return async (req, res, next) => {
    const header = req.header(INIT_DATA_HEADER);
    if (!header) {
      sendApiError(res, 401, "missing_init_data", "X-Telegram-Init-Data header is required");
      return;
    }

    let telegramId: number;
    try {
      const initData = validateInitData(header, initDataSecret, {
        ...(options.maxAgeSeconds !== undefined && { maxAgeSeconds: options.maxAgeSeconds }),
      });
      telegramId = initData.user.id;
    } catch (error) {
      if (error instanceof InitDataError) {
        sendApiError(res, 401, error.code, "Telegram authentication failed");
        return;
      }
      next(error);
      return;
    }

    // Load lightweight user metadata for auth; routes that actually need the
    // Pokémon collection call `res.locals.loadFullUser()` on demand.
    const user = await options.userDataSource.findUserByTelegramId(telegramId, {
      includePokemons: false,
    });
    if (!user) {
      sendApiError(res, 404, "user_not_registered", "Start the bot in Telegram first");
      return;
    }

    let fullUserPromise: Promise<UserEntity> | null = null;
    const locals = res.locals as AuthenticatedLocals;
    locals.telegramId = telegramId;
    locals.user = user;
    locals.loadFullUser = () => {
      if (!fullUserPromise) {
        fullUserPromise = options.userDataSource
          .findUserByTelegramId(telegramId, { includePokemons: true })
          .then((full) => full ?? user);
      }
      return fullUserPromise;
    };
    next();
  };
}
