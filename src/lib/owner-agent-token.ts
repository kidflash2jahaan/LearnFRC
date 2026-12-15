import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * The pure parts of the owner's Hermes panel checks: the signed unlock
 * cookie, the owner id match and the Origin check. No "server-only" here so
 * owner-agent-token.test.ts can run them under plain node; the guards that use
 * them are in src/lib/owner-agent.ts.
 *
 * The unlock cookie is `<expiry>.<mac>`: the expiry in Unix seconds, and an
 * HMAC-SHA256 over "<user id>.<expiry>" keyed with AGENT_UNLOCK_SECRET, in
 * base64url. It proves the owner typed their password on this browser in the
 * last 12 hours. It only counts together with the owner's own session, since
 * the user id is inside the MAC.
 */

export const UNLOCK_COOKIE = "lf_agent_unlock";

/** How long an unlock lasts: 12 hours. */
export const UNLOCK_TTL_SECONDS = 12 * 60 * 60;

/** Shortest secret we accept, so a blank or toy value fails closed. */
const MIN_SECRET_LENGTH = 32;

// mac over the user id and expiry
function mac(userId: string, expiry: number, secret: string): string {
  return createHmac("sha256", secret).update(`${userId}.${expiry}`).digest("base64url");
}

// usable secret and user id
function usable(userId: string, secret: string | undefined): secret is string {
  return typeof secret === "string" && secret.length >= MIN_SECRET_LENGTH && userId.length > 0;
}

/** A fresh unlock cookie value, or null when the secret is missing or short. */
export function signUnlockToken(
  userId: string,
  secret: string | undefined,
  nowSeconds: number,
  ttlSeconds: number = UNLOCK_TTL_SECONDS
): string | null {
  if (!usable(userId, secret)) return null;
  const expiry = Math.floor(nowSeconds) + ttlSeconds;
  return `${expiry}.${mac(userId, expiry, secret)}`;
}

/**
 * Whether a cookie value is a live unlock for this user. False for anything
 * malformed, expired, too far in the future, signed for someone else, or when
 * the secret is missing. The MAC is compared in constant time.
 */
export function verifyUnlockToken(
  token: string | null | undefined,
  userId: string,
  secret: string | undefined,
  nowSeconds: number,
  ttlSeconds: number = UNLOCK_TTL_SECONDS
): boolean {
  if (!token || !usable(userId, secret)) return false;
  const m = /^(\d{1,12})\.([A-Za-z0-9_-]{43})$/.exec(token);
  if (!m) return false;
  const expiry = Number(m[1]);
  // expired, or later than any token we could have issued
  if (expiry <= nowSeconds || expiry > nowSeconds + ttlSeconds + 60) return false;
  const want = Buffer.from(mac(userId, expiry, secret), "utf8");
  const got = Buffer.from(m[2], "utf8");
  if (want.length !== got.length) return false;
  return timingSafeEqual(want, got);
}

/** Whether a user id is the configured owner. Never true when unset. */
export function isOwnerId(
  userId: string | null | undefined,
  ownerId: string | null | undefined
): boolean {
  const want = (ownerId ?? "").trim().toLowerCase();
  if (!want || !userId) return false;
  return userId.toLowerCase() === want;
}

/**
 * Whether a POST's Origin header names the host it was sent to. A missing or
 * unparsable Origin fails, so a request has to come from a page on this site.
 */
export function originMatchesHost(
  origin: string | null | undefined,
  host: string | null | undefined
): boolean {
  if (!origin || !host || origin === "null") return false;
  let parsed: URL;
  try {
    parsed = new URL(origin);
  } catch {
    return false;
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return false;
  return parsed.host.toLowerCase() === host.trim().toLowerCase();
}
