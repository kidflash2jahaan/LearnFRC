import type { NextRequest } from "next/server";
import { agentGuarded, agentJson, clearUnlockCookie, requireOwner } from "@/lib/owner-agent";

export const dynamic = "force-dynamic";

/** POST /api/owner-agent/lock: clears the unlock cookie. */
export async function POST(req: NextRequest) {
  return agentGuarded(async () => {
    const owner = await requireOwner(req);
    if (owner instanceof Response) return owner;
    const res = agentJson({ unlocked: false });
    clearUnlockCookie(res);
    return res;
  });
}
