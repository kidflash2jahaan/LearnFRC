import type { NextRequest } from "next/server";
import { isUuid } from "@/lib/app/http";
import { agentError, agentGuarded, agentJson, requireOwnerUnlocked } from "@/lib/owner-agent";
import { addOwnerMessage, getThread, hasOpenOwnerMessage } from "@/lib/owner-agent-db";
import { isBusy } from "@/lib/owner-agent-shared";

export const dynamic = "force-dynamic";

/**
 * POST /api/owner-agent/threads/{id}/cancel: "Stop". Queues a kind 'cancel'
 * row, which the Pi picks up ahead of everything else, even while Hermes is
 * mid-reply. 409 when nothing in the chat is running or queued. A second
 * press while one is pending answers 200 with { pending: true } and adds
 * nothing.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return agentGuarded(async () => {
    const owner = await requireOwnerUnlocked(req);
    if (owner instanceof Response) return owner;
    const { id } = await params;
    if (!isUuid(id)) return agentError(404, "That chat doesn't exist.", "not_found");
    const thread = await getThread(id.toLowerCase());
    if (!thread) return agentError(404, "That chat doesn't exist.", "not_found");
    if (await hasOpenOwnerMessage(thread.id, "cancel")) {
      return agentJson({ pending: true });
    }
    if (!isBusy(thread.state) && !(await hasOpenOwnerMessage(thread.id, "text"))) {
      return agentError(409, "Nothing is running in this chat.", "conflict");
    }
    const message = await addOwnerMessage(thread.id, "cancel", "Stop", null);
    return agentJson({ message }, 201);
  });
}
