import type { NextRequest } from "next/server";
import { isUuid } from "@/lib/app/http";
import { agentError, agentGuarded, agentJson, requireOwnerUnlocked } from "@/lib/owner-agent";
import { addOwnerMessage, failQueuedMessages, getThread, hasOpenOwnerMessage } from "@/lib/owner-agent-db";
import { isBusy, type CancelResponse } from "@/lib/owner-agent-shared";

export const dynamic = "force-dynamic";

/**
 * POST /api/owner-agent/threads/{id}/cancel: "Stop".
 *
 * First every message still queued in the chat is marked failed with
 * "Not sent: you pressed Stop.", so nothing the owner lined up runs after it.
 * Then, if Hermes is on something, a kind 'cancel' row is queued, which the Pi
 * picks up ahead of everything else, even mid-reply. Answers
 * { message?, pending?, failed }: failed lists the rows marked not sent.
 *
 * 201 with the stop row when one was added. 200 with { pending: true } when a
 * stop was already on its way, and 200 with no message when only queued
 * messages were waiting. 409 when nothing in the chat was running or queued.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return agentGuarded(async () => {
    const owner = await requireOwnerUnlocked(req);
    if (owner instanceof Response) return owner;
    const { id } = await params;
    if (!isUuid(id)) return agentError(404, "That chat doesn't exist.", "not_found");
    const thread = await getThread(id.toLowerCase());
    if (!thread) return agentError(404, "That chat doesn't exist.", "not_found");
    const failed = await failQueuedMessages(thread.id);
    if (await hasOpenOwnerMessage(thread.id, "cancel")) {
      const body: CancelResponse = { pending: true, failed };
      return agentJson(body);
    }
    // read after the queue is cleared, so a message the bridge took in that
    // moment (now 'running') still gets stopped
    const running = isBusy(thread.state) || (await hasOpenOwnerMessage(thread.id, "text", ["running"]));
    if (!running) {
      if (failed.length === 0) return agentError(409, "Nothing is running in this chat.", "conflict");
      const body: CancelResponse = { failed };
      return agentJson(body);
    }
    const message = await addOwnerMessage(thread.id, "cancel", "Stop", null);
    const body: CancelResponse = { message, failed };
    return agentJson(body, 201);
  });
}
