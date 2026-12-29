export interface DonationConfig {
  starsEnabled: boolean;
}

export const STAR_PRESET_AMOUNTS = [25, 50, 150, 500, 1000] as const;
export const MIN_STAR_AMOUNT = 1;
export const MAX_STAR_AMOUNT = 10_000;
export const DONATE_PAYLOAD_PREFIX = "donate:stars:";

export function resolveDonationConfig(
  env: Record<string, string | undefined> = process.env,
): DonationConfig {
  const rawStars = env.DONATE_STARS_ENABLED?.trim().toLowerCase();
  const starsEnabled = rawStars === undefined || rawStars === "" ? true : rawStars !== "false";

  return { starsEnabled };
}

export function hasAnyDonationMethod(config: DonationConfig): boolean {
  return config.starsEnabled;
}

export function parseStarAmount(raw: string): number | null {
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const parsed = Number(trimmed);
  if (!Number.isSafeInteger(parsed) || parsed < MIN_STAR_AMOUNT || parsed > MAX_STAR_AMOUNT) {
    return null;
  }
  return parsed;
}

export function buildStarsPayload(amount: number, userId?: number): string {
  const userPart = userId ? String(userId) : "anon";
  return `${DONATE_PAYLOAD_PREFIX}${amount}:${userPart}`;
}

export function isValidStarsPayload(payload: string, expectedAmount: number): boolean {
  if (!payload.startsWith(DONATE_PAYLOAD_PREFIX)) return false;
  const rest = payload.slice(DONATE_PAYLOAD_PREFIX.length);
  const [amountStr] = rest.split(":");
  if (!amountStr) return false;
  const amount = parseStarAmount(amountStr);
  return amount !== null && amount === expectedAmount;
}
