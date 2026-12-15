import type { NextRequest } from "next/server";
import { readJsonObject } from "@/lib/app/http";
import { rateLimitKey } from "@/lib/rate-limit";
import { agentError, agentGuarded, agentJson, requireOwnerUnlocked } from "@/lib/owner-agent";
import { newestThread, readWorker, sendToNewestThread } from "@/lib/owner-agent-db";
import { MAX_BODY, cleanBody, cleanPagePath, type ThreadsResponse } from "@/lib/owner-agent-shared";

export const dynamic = "force-dynamic";

/**
 * GET /api/owner-agent/threads: the one chat (the most recently created
 * thread, null before the first message) and the Pi's heartbeat.
 */
export async function GET(req: NextRequest) {
  return agentGuarded(async () => {
    const owner = await requireOwnerUnlocked(req);
    if (owner instanceof Response) return owner;
    const [thread, worker] = await Promise.all([newestThread(), readWorker()]);
    const body: ThreadsResponse = { thread, worker };
    return agentJson(body);
  });
}

/**
 * POST /api/owner-agent/threads { body, pagePath }: sends a message to the one
 * chat, queued for Hermes. It goes to the newest thread; a thread is only
 * created when none exists. Answers { thread, message } with 201.
 */
export async function POST(req: NextRequest) {
  return agentGuarded(async () => {
    const owner = await requireOwnerUnlocked(req);
    if (owner instanceof Response) return owner;
    const json = await readJsonObject(req);
    const body = cleanBody(json?.body);
    if (!body) {
      return agentError(400, `Write a message between 1 and ${MAX_BODY} characters.`, "validation");
    }
    if (!(await rateLimitKey("owner-agent-send", 40, 10 * 60, owner.user.id))) {
      return agentError(429, "That's a lot of messages at once. Wait a few minutes.", "rate_limited");
    }
    const sent = await sendToNewestThread(body, cleanPagePath(json?.pagePath));
    return agentJson(sent, 201);
  });
}
