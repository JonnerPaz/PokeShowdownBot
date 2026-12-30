/**
 * Normalizes a Telegram username/alias by trimming whitespace, stripping any
 * leading `@`, and lowercasing. Returns `null` when empty or unset.
 */
export function normalizeTelegramUsername(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const cleaned = raw.trim().replace(/^@+/, "").toLowerCase();
  return cleaned.length > 0 ? cleaned : null;
}
