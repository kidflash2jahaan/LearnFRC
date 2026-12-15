import type { NextRequest } from "next/server";
import { isUuid, readJsonObject } from "@/lib/app/http";
import { rateLimitKey } from "@/lib/rate-limit";
import { agentError, agentGuarded, agentJson, requireOwnerUnlocked } from "@/lib/owner-agent";
import { addOwnerMessage, getThread, listMessages, readWorker } from "@/lib/owner-agent-db";
import {
  MAX_BODY,
  cleanBody,
  cleanPagePath,
  isBusy,
  parseAfter,
  type MessagesResponse,
} from "@/lib/owner-agent-shared";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

/**
 * GET /api/owner-agent/threads/{id}/messages?after=<id>: the chat, its
 * messages with ids above `after` (0 for all), oldest first, and the Pi's
 * heartbeat, so one poll keeps the whole drawer fresh.
 */
export async function GET(req: NextRequest, { params }: Ctx) {
  return agentGuarded(async () => {
    const owner = await requireOwnerUnlocked(req);
    if (owner instanceof Response) return owner;
    const { id } = await params;
    if (!isUuid(id)) return agentError(404, "That chat doesn't exist.", "not_found");
    const thread = await getThread(id.toLowerCase());
    if (!thread) return agentError(404, "That chat doesn't exist.", "not_found");
    const [messages, worker] = await Promise.all([
      listMessages(thread.id, parseAfter(req.nextUrl.searchParams.get("after"))),
      readWorker(),
    ]);
    const body: MessagesResponse = { thread, messages, worker };
    return agentJson(body);
  });
}

/**
 * POST /api/owner-agent/threads/{id}/messages { body, pagePath }: queues a
 * message to Hermes in an existing chat. 409 while Hermes is still on it.
 */
export async function POST(req: NextRequest, { params }: Ctx) {
  return agentGuarded(async () => {
    const owner = await requireOwnerUnlocked(req);
    if (owner instanceof Response) return owner;
    const { id } = await params;
    if (!isUuid(id)) return agentError(404, "That chat doesn't exist.", "not_found");
    const json = await readJsonObject(req);
    const body = cleanBody(json?.body);
    if (!body) {
      return agentError(400, `Write a message between 1 and ${MAX_BODY} characters.`, "validation");
    }
    const thread = await getThread(id.toLowerCase());
    if (!thread) return agentError(404, "That chat doesn't exist.", "not_found");
    if (isBusy(thread.state)) {
      return agentError(409, "Hermes is still working on this chat. Wait for it, or press Stop.", "conflict");
    }
    if (!(await rateLimitKey("owner-agent-send", 40, 10 * 60, owner.user.id))) {
      return agentError(429, "That's a lot of messages at once. Wait a few minutes.", "rate_limited");
    }
    const message = await addOwnerMessage(thread.id, "text", body, cleanPagePath(json?.pagePath));
    return agentJson({ message }, 201);
  });
}
