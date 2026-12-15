import type { NextRequest } from "next/server";
import { agentGuarded, agentJson, isUnlocked, requireOwner } from "@/lib/owner-agent";
import { readWorker } from "@/lib/owner-agent-db";
import type { OwnerAgentMe } from "@/lib/owner-agent-shared";

export const dynamic = "force-dynamic";

/**
 * GET /api/owner-agent/me: whether the Hermes panel is unlocked and whether
 * the Pi is online. A bare 404 for anyone but the owner. The heartbeat is only
 * read once unlocked.
 */
export async function GET(req: NextRequest) {
  return agentGuarded(async () => {
    const owner = await requireOwner(req);
    if (owner instanceof Response) return owner;
    const unlocked = isUnlocked(req, owner.user.id);
    const body: OwnerAgentMe = {
      owner: true,
      unlocked,
      worker: unlocked ? await readWorker() : null,
    };
    return agentJson(body);
  });
}
