import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  MESSAGE_PAGE,
  threadTitle,
  toMessage,
  toThread,
  workerStatus,
  type AgentMessage,
  type AgentThread,
  type MessageKind,
  type WorkerStatus,
} from "@/lib/owner-agent-shared";

/**
 * Reads and writes for the owner's Hermes panel, with the service-role client
 * (the tables are closed to anon and authenticated). Only the
 * /api/owner-agent/* routes call these, and only after requireOwnerUnlocked
 * (src/lib/owner-agent.ts). Every function throws on a database error.
 */

const THREAD_COLS = "id,title,state,created_at,updated_at";
const MESSAGE_COLS = "id,thread_id,role,kind,body,page_path,status,meta,created_at,updated_at";

/** The Pi bridge's last heartbeat. */
export async function readWorker(): Promise<WorkerStatus> {
  const { data, error } = await createAdminClient()
    .from("agent_worker_heartbeat")
    .select("seen_at,info")
    .eq("id", 1)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return workerStatus(data, Date.now());
}

/** The most recently active chats. */
export async function listThreads(limit = 20): Promise<AgentThread[]> {
  const { data, error } = await createAdminClient()
    .from("agent_threads")
    .select(THREAD_COLS)
    .order("updated_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(error.message);
  return (data ?? []).map((r) => toThread(r));
}

/** One chat, or null. */
export async function getThread(id: string): Promise<AgentThread | null> {
  const { data, error } = await createAdminClient()
    .from("agent_threads")
    .select(THREAD_COLS)
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data ? toThread(data) : null;
}

/**
 * A chat's messages with ids above `after`, oldest first. Only the kinds the
 * panel draws: the table still allows 'approve' from an older design, and
 * such a row must not show up as something the owner typed.
 */
export async function listMessages(threadId: string, after: number): Promise<AgentMessage[]> {
  const { data, error } = await createAdminClient()
    .from("agent_messages")
    .select(MESSAGE_COLS)
    .eq("thread_id", threadId)
    .in("kind", ["text", "cancel"])
    .gt("id", after)
    .order("id", { ascending: true })
    .limit(MESSAGE_PAGE);
  if (error) throw new Error(error.message);
  return (data ?? []).map((r) => toMessage(r));
}

/** Whether the chat already has a queued or running owner row of this kind. */
export async function hasOpenOwnerMessage(threadId: string, kind: MessageKind): Promise<boolean> {
  const { data, error } = await createAdminClient()
    .from("agent_messages")
    .select("id")
    .eq("thread_id", threadId)
    .eq("role", "owner")
    .eq("kind", kind)
    .in("status", ["queued", "running"])
    .limit(1);
  if (error) throw new Error(error.message);
  return (data ?? []).length > 0;
}

/** Queues an owner row (a message or a stop) and bumps the chat. */
export async function addOwnerMessage(
  threadId: string,
  kind: MessageKind,
  body: string,
  pagePath: string | null
): Promise<AgentMessage> {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("agent_messages")
    .insert({
      thread_id: threadId,
      role: "owner",
      kind,
      body,
      page_path: pagePath,
      status: "queued",
    })
    .select(MESSAGE_COLS)
    .single();
  if (error || !data) throw new Error(error?.message ?? "insert failed");
  // keeps the chat at the top of the list; the Pi owns every other column
  await admin
    .from("agent_threads")
    .update({ updated_at: new Date().toISOString() })
    .eq("id", threadId);
  return toMessage(data);
}

/** Starts a chat with its first message. */
export async function createThreadWithMessage(
  body: string,
  pagePath: string | null
): Promise<{ thread: AgentThread; message: AgentMessage }> {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("agent_threads")
    .insert({ title: threadTitle(body) })
    .select(THREAD_COLS)
    .single();
  if (error || !data) throw new Error(error?.message ?? "insert failed");
  const thread = toThread(data);
  try {
    const message = await addOwnerMessage(thread.id, "text", body, pagePath);
    return { thread, message };
  } catch (e) {
    // no empty chat left behind
    await admin.from("agent_threads").delete().eq("id", thread.id);
    throw e;
  }
}
