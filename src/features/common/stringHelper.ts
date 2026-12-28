/**
 * Escapes HTML special characters for Telegram HTML parse_mode.
 * Reserved characters: &, <, >
 */
export function escapeHtml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/**
 * Normalizes a Telegram username/alias by trimming whitespace, stripping any
 * leading `@`, and lowercasing. Returns `null` when empty or unset.
 */
export function normalizeTelegramUsername(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const cleaned = raw.trim().replace(/^@+/, "").toLowerCase();
  return cleaned.length > 0 ? cleaned : null;
}

/**
 * Fail-closed authorization check matching a caller's Telegram username
 * against the configured developer username.
 */
export function isAllowedDeveloperUsername(
  callerUsername: string | null | undefined,
  allowedUsername: string | null | undefined,
): boolean {
  const normalizedAllowed = normalizeTelegramUsername(allowedUsername);
  if (!normalizedAllowed) return false;
  const normalizedCaller = normalizeTelegramUsername(callerUsername);
  return normalizedCaller !== null && normalizedCaller === normalizedAllowed;
}
