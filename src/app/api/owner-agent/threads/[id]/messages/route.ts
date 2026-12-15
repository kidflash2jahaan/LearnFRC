import type { NextRequest } from "next/server";
import { isUuid, readJsonObject } from "@/lib/app/http";
import { rateLimitKey } from "@/lib/rate-limit";
import { agentError, agentGuarded, agentJson, requireOwnerUnlocked } from "@/lib/owner-agent";
import {
  addOwnerMessage,
  getThread,
  listMessagePage,
  listMessagesAfter,
  newestThread,
  readWorker,
} from "@/lib/owner-agent-db";
import {
  MAX_BODY,
  cleanBody,
  cleanPagePath,
  parseCursor,
  type MessagesResponse,
} from "@/lib/owner-agent-shared";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

/**
 * GET /api/owner-agent/threads/{id}/messages: the chat, a run of its messages
 * (oldest first) and the Pi's heartbeat, so one poll keeps the whole drawer
 * fresh. Which messages:
 *
 *   ?after=<id>   every message above that id, up to 500 (what a poll reads)
 *   ?before=<id>  the newest 80 below that id, plus hasEarlier ("Show earlier messages")
 *   neither       the newest 80, plus hasEarlier (the first read)
 *
 * after wins when both are given.
 */
export async function GET(req: NextRequest, { params }: Ctx) {
  return agentGuarded(async () => {
    const owner = await requireOwnerUnlocked(req);
    if (owner instanceof Response) return owner;
    const { id } = await params;
    if (!isUuid(id)) return agentError(404, "That chat doesn't exist.", "not_found");
    const thread = await getThread(id.toLowerCase());
    if (!thread) return agentError(404, "That chat doesn't exist.", "not_found");
    const query = req.nextUrl.searchParams;
    const after = query.get("after");
    const before = parseCursor(query.get("before"));
    if (after !== null) {
      const [messages, worker] = await Promise.all([
        listMessagesAfter(thread.id, parseCursor(after)),
        readWorker(),
      ]);
      const body: MessagesResponse = { thread, messages, worker };
      return agentJson(body);
    }
    const [page, worker] = await Promise.all([
      listMessagePage(thread.id, before > 0 ? before : null),
      readWorker(),
    ]);
    const body: MessagesResponse = { thread, messages: page.messages, hasEarlier: page.hasEarlier, worker };
    return agentJson(body);
  });
}

/**
 * POST /api/owner-agent/threads/{id}/messages { body, pagePath }: queues a
 * message to Hermes in this chat, even while Hermes is still on an earlier
 * one. The bridge holds it until the chat is free, then runs the queue in
 * order (claim_agent_job). Answers { message } with 201.
 *
 * Only the one chat (newestThread) takes messages. A tab opened before there
 * was one chat can still hold an older thread's id, and its messages would go
 * to a second Hermes session, so that answers 409 and asks for a reload. The
 * panel itself sends through POST /api/owner-agent/threads.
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
    const [thread, current] = await Promise.all([getThread(id.toLowerCase()), newestThread()]);
    if (!thread) return agentError(404, "That chat doesn't exist.", "not_found");
    if (current?.id !== thread.id) {
      return agentError(409, "Hermes has one chat now. Reload the page to use it.", "old_chat");
    }
    if (!(await rateLimitKey("owner-agent-send", 40, 10 * 60, owner.user.id))) {
      return agentError(429, "That's a lot of messages at once. Wait a few minutes.", "rate_limited");
    }
    const message = await addOwnerMessage(thread.id, "text", body, cleanPagePath(json?.pagePath));
    return agentJson({ message }, 201);
  });
}
