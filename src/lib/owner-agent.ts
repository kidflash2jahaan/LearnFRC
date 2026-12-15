import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { NO_STORE } from "@/lib/app/http";
import {
  UNLOCK_COOKIE,
  UNLOCK_TTL_SECONDS,
  isOwnerId,
  originMatchesHost,
  signUnlockToken,
  verifyUnlockToken,
} from "@/lib/owner-agent-token";

/**
 * The checks every /api/owner-agent/* route (the owner's Hermes panel) runs,
 * in this order:
 *
 *   1. A signed-in Supabase session (the site's cookie) whose user id is
 *      AGENT_OWNER_USER_ID. Anyone else gets a bare 404 and nothing is read.
 *      (The panel's client code is public like any chunk, so this hides the
 *      data, not the feature.)
 *   2. For a POST, an Origin header that names this host (CSRF).
 *   3. Except for me, unlock and lock: the lf_agent_unlock cookie, signed with
 *      AGENT_UNLOCK_SECRET for this user and not expired (12 hours after the
 *      owner last typed their password).
 *
 * Database reads and writes happen only after these, with the service-role
 * client (src/lib/owner-agent-db.ts). The pure sign and verify functions are
 * in owner-agent-token.ts so a node test can cover them.
 */

export type OwnerSession = { user: User };

/** Whether this user is the site owner. False when AGENT_OWNER_USER_ID is unset. */
export function isOwner(user: Pick<User, "id"> | null | undefined): boolean {
  return !!user && isOwnerId(user.id, process.env.AGENT_OWNER_USER_ID);
}

// unix seconds now
function nowSeconds(): number {
  return Math.floor(Date.now() / 1000);
}

/** A JSON answer that's never cached. */
export function agentJson(body: unknown, status = 200): NextResponse {
  return NextResponse.json(body, { status, headers: NO_STORE });
}

/** A JSON error: `{ error, code }` with the matching status. */
export function agentError(status: number, error: string, code: string): NextResponse {
  return NextResponse.json({ error, code }, { status, headers: NO_STORE });
}

/** The bare 404 everyone but the owner gets. */
export function hiddenNotFound(): NextResponse {
  return new NextResponse(null, { status: 404, headers: NO_STORE });
}

/** Anything thrown in a handler becomes a plain 500. */
export async function agentGuarded(run: () => Promise<Response>): Promise<Response> {
  try {
    return await run();
  } catch (e) {
    console.error("[api/owner-agent]", (e as Error)?.message ?? e);
    return agentError(500, "Something went wrong on our side. Try again in a moment.", "server");
  }
}

// cookie settings for the unlock cookie
function cookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict" as const,
    path: "/",
    maxAge,
  };
}

/** Whether the request carries a live unlock cookie for this user. */
export function isUnlocked(req: NextRequest, userId: string): boolean {
  return verifyUnlockToken(
    req.cookies.get(UNLOCK_COOKIE)?.value,
    userId,
    process.env.AGENT_UNLOCK_SECRET,
    nowSeconds()
  );
}

/** Sets a fresh 12 hour unlock cookie. False when the secret isn't configured. */
export function setUnlockCookie(res: NextResponse, userId: string): boolean {
  const token = signUnlockToken(userId, process.env.AGENT_UNLOCK_SECRET, nowSeconds());
  if (!token) return false;
  res.cookies.set(UNLOCK_COOKIE, token, cookieOptions(UNLOCK_TTL_SECONDS));
  return true;
}

/** Clears the unlock cookie. */
export function clearUnlockCookie(res: NextResponse): void {
  res.cookies.set(UNLOCK_COOKIE, "", cookieOptions(0));
}

/**
 * Whether a write came from a page on this site: the Origin header has to
 * name the host the request was sent to.
 */
export function sameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  return (
    originMatchesHost(origin, req.headers.get("host")) ||
    originMatchesHost(origin, req.headers.get("x-forwarded-host"))
  );
}

// a method that changes something
function isWrite(method: string): boolean {
  return method !== "GET" && method !== "HEAD";
}

/** The signed-in owner, or the response to send instead (404, or 403 for a bad Origin). */
export async function requireOwner(req: NextRequest): Promise<OwnerSession | NextResponse> {
  let user: User | null = null;
  try {
    const supabase = await createClient();
    const { data } = await supabase.auth.getUser();
    user = data.user ?? null;
  } catch {
    user = null;
  }
  if (!user || !isOwner(user)) return hiddenNotFound();
  if (isWrite(req.method) && !sameOrigin(req)) {
    return agentError(403, "That request didn't come from this site.", "origin");
  }
  return { user };
}

/** The owner with a live unlock, or the response to send instead (adds 401 "locked"). */
export async function requireOwnerUnlocked(req: NextRequest): Promise<OwnerSession | NextResponse> {
  const owner = await requireOwner(req);
  if (owner instanceof Response) return owner;
  if (!isUnlocked(req, owner.user.id)) {
    return agentError(401, "Unlock the panel to keep going.", "locked");
  }
  return owner;
}
