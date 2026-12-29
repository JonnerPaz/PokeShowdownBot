import { isIP } from "node:net";

/**
 * Returns true only for public DNS domains (not IP literals or localhost).
 *
 * Telegram Mini Apps require a TLS-backed domain rather than a raw IP or loopback host.
 */
function isPublicDomain(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (isIP(host) !== 0) return false;
  return host.includes(".") && !host.endsWith(".localhost");
}

/**
 * Parses and validates an operator-configured public HTTPS base URL.
 *
 * Rejects malformed URLs, non-HTTPS schemes, embedded credentials, query/hash
 * fragments (which break downstream path/query concatenation), and non-public hosts.
 */
export function parsePublicHttpsUrl(raw: string | undefined): string | undefined {
  const value = raw?.trim();
  if (!value) return undefined;

  const url = URL.parse(value);
  if (!url || url.protocol !== "https:") return undefined;
  if (url.username || url.password || url.search || url.hash) return undefined;
  if (!isPublicDomain(url.hostname)) return undefined;

  return `${url.origin}${url.pathname.replace(/\/+$/, "")}`;
}
