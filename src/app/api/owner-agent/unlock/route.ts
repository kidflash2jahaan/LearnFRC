import type { NextRequest } from "next/server";
import { createTokenClient } from "@/lib/app/auth";
import { readJsonObject } from "@/lib/app/http";
import { rateLimitKey } from "@/lib/rate-limit";
import {
  agentError,
  agentGuarded,
  agentJson,
  requireOwner,
  setUnlockCookie,
} from "@/lib/owner-agent";

export const dynamic = "force-dynamic";

/**
 * POST /api/owner-agent/unlock { password }: unlocks the Hermes panel for 12
 * hours.
 *
 * The password is checked by signing in as the owner with a throwaway client
 * that keeps nothing (src/lib/app/auth.ts createTokenClient), and that one
 * session is revoked straight after with scope "local". The browser's own
 * session is never touched. 5 tries per 15 minutes per account.
 */
export async function POST(req: NextRequest) {
  return agentGuarded(async () => {
    const owner = await requireOwner(req);
    if (owner instanceof Response) return owner;
    const { user } = owner;

    if (!(await rateLimitKey("owner-agent-unlock", 5, 15 * 60, user.id))) {
      return agentError(429, "Too many tries. Wait 15 minutes and try again.", "rate_limited");
    }

    const body = await readJsonObject(req);
    const password = body?.password;
    if (typeof password !== "string" || password.length < 1 || password.length > 1024) {
      return agentError(400, "Type your password.", "validation");
    }
    if (!user.email) {
      return agentError(400, "This account has no email to check a password against.", "validation");
    }

    // throwaway sign-in, revoked right after
    const throwaway = createTokenClient();
    const { data, error } = await throwaway.auth.signInWithPassword({
      email: user.email,
      password,
    });
    const signedInAs = data?.user?.id ?? null;
    if (data?.session) {
      try {
        const { error: revokeError } = await throwaway.auth.signOut({ scope: "local" });
        if (revokeError) console.error("[api/owner-agent/unlock] revoke", revokeError.message);
      } catch (e) {
        console.error("[api/owner-agent/unlock] revoke", (e as Error)?.message ?? e);
      }
    }
    if (error || !data?.session || signedInAs !== user.id) {
      return agentError(401, "That password didn't work.", "bad_password");
    }

    const res = agentJson({ unlocked: true });
    if (!setUnlockCookie(res, user.id)) {
      console.error("[api/owner-agent/unlock] AGENT_UNLOCK_SECRET is missing or too short");
      return agentError(500, "The unlock isn't set up on the server.", "server");
    }
    return res;
  });
}
