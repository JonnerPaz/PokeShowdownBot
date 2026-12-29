import type { Request, RequestHandler, Response } from "express";

import type { BattleFormat } from "../../domain/battle/types.js";
import { isBattleFormat } from "../../features/arena/arena.service.js";
import { ArenaError } from "../../features/arena/arena.types.js";

import { sendApiError } from "./errors.js";
import type { AuthenticatedLocals } from "./middleware/auth.js";
import { StreamTicketError } from "./streamTicket.js";

export type AsyncRouteHandler = (req: Request, res: Response) => Promise<void> | void;

/**
 * Wraps an async Express route handler so thrown `ArenaError` and
 * `StreamTicketError` instances are converted into structured JSON error
 * responses while unexpected errors forward to Express's error handler.
 */
export function asyncRoute(handler: AsyncRouteHandler): RequestHandler {
  return (req, res, next) => {
    Promise.resolve()
      .then(() => handler(req, res))
      .catch((error: unknown) => {
        if (error instanceof ArenaError || error instanceof StreamTicketError) {
          sendApiError(res, error.status, error.code, error.message);
          return;
        }
        next(error);
      });
  };
}

export function localsOf(res: Response): AuthenticatedLocals {
  return res.locals as AuthenticatedLocals;
}

export function bodyOf(req: Request): Record<string, unknown> {
  const body = req.body as unknown;
  return typeof body === "object" && body !== null ? (body as Record<string, unknown>) : {};
}

/**
 * Validates an optional `format` field from a request body.
 * Returns `"3v3"` when omitted, the validated `BattleFormat` when valid, or
 * `null` (after sending a 400 error response) when invalid.
 */
export function parseBattleFormatOrReject(rawFormat: unknown, res: Response): BattleFormat | null {
  if (rawFormat === undefined) {
    return "3v3";
  }
  if (!isBattleFormat(rawFormat)) {
    sendApiError(res, 400, "invalid_format", "format must be 3v3 or 6v6");
    return null;
  }
  return rawFormat;
}
