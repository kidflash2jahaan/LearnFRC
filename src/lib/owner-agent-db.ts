import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  HISTORY_PAGE,
  MESSAGE_PAGE,
  STOP_UNSENT_ERROR,
  pageFromNewest,
  threadTitle,
  toMessage,
  toThread,
  workerStatus,
  type AgentMessage,
  type AgentThread,
  type MessageKind,
  type MessageStatus,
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
// Only the kinds the panel draws: the table still allows 'approve' from an
// older design, and such a row must not show up as something the owner typed.
const PANEL_KINDS: MessageKind[] = ["text", "cancel"];
// The id the chat gets when the site makes it, so two first messages sent at
// once still end up in one chat (the second insert is a no-op).
const FIRST_CHAT_ID = "00000000-0000-4000-8000-000000000001";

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

/**
 * The one chat: the most recently created thread, or null before the first
 * message. By created_at, not updated_at: the site bumps updated_at with
 * every message and the Pi may too, and the chat must not flip to an older
 * thread when something writes to it. Threads are only made when there are
 * none, so this never moves.
 */
export async function newestThread(): Promise<AgentThread | null> {
  const { data, error } = await createAdminClient()
    .from("agent_threads")
    .select(THREAD_COLS)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data ? toThread(data) : null;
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

/** A chat's messages with ids above `after`, oldest first, up to MESSAGE_PAGE: what a poll reads. */
export async function listMessagesAfter(threadId: string, after: number): Promise<AgentMessage[]> {
  const { data, error } = await createAdminClient()
    .from("agent_messages")
    .select(MESSAGE_COLS)
    .eq("thread_id", threadId)
    .in("kind", PANEL_KINDS)
    .gt("id", after)
    .order("id", { ascending: true })
    .limit(MESSAGE_PAGE);
  if (error) throw new Error(error.message);
  return (data ?? []).map((r) => toMessage(r));
}

/**
 * The newest HISTORY_PAGE messages with ids below `before` (the newest of all
 * for null), oldest first, and whether older ones exist.
 */
export async function listMessagePage(
  threadId: string,
  before: number | null
): Promise<{ messages: AgentMessage[]; hasEarlier: boolean }> {
  let query = createAdminClient()
    .from("agent_messages")
    .select(MESSAGE_COLS)
    .eq("thread_id", threadId)
    .in("kind", PANEL_KINDS);
  if (before !== null) query = query.lt("id", before);
  // one extra row says whether there's an earlier page
  const { data, error } = await query.order("id", { ascending: false }).limit(HISTORY_PAGE + 1);
  if (error) throw new Error(error.message);
  const page = pageFromNewest((data ?? []).map((r) => toMessage(r)), HISTORY_PAGE);
  return { messages: page.items, hasEarlier: page.hasEarlier };
}

/** Whether the chat has an owner row of this kind that's queued or running (or just the given statuses). */
export async function hasOpenOwnerMessage(
  threadId: string,
  kind: MessageKind,
  statuses: MessageStatus[] = ["queued", "running"]
): Promise<boolean> {
  const { data, error } = await createAdminClient()
    .from("agent_messages")
    .select("id")
    .eq("thread_id", threadId)
    .eq("role", "owner")
    .eq("kind", kind)
    .in("status", statuses)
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
  // the chat's last activity; the Pi owns every other column
  await admin
    .from("agent_threads")
    .update({ updated_at: new Date().toISOString() })
    .eq("id", threadId);
  return toMessage(data);
}

/**
 * Marks the chat's queued messages failed with "Not sent: you pressed Stop.",
 * so nothing the owner already queued runs after a Stop. Answers the rows it
 * changed.
 *
 * Only rows still at 'queued' change, and the check is part of the update, so
 * a row the bridge claims at the same moment (now 'running') is left to the
 * stop itself. A queued owner row has the empty meta the site gave it (the Pi
 * only writes to rows it claimed), so the meta is set, not merged.
 */
export async function failQueuedMessages(threadId: string): Promise<AgentMessage[]> {
  const { data, error } = await createAdminClient()
    .from("agent_messages")
    .update({ status: "failed", meta: { error: STOP_UNSENT_ERROR }, updated_at: new Date().toISOString() })
    .eq("thread_id", threadId)
    .eq("role", "owner")
    .eq("kind", "text")
    .eq("status", "queued")
    .select(MESSAGE_COLS);
  if (error) throw new Error(error.message);
  return (data ?? []).map((r) => toMessage(r)).sort((a, b) => a.id - b.id);
}

/**
 * Sends a message to the one chat: appends it to the newest thread, and only
 * starts a thread when there is none.
 *
 * A new chat always gets FIRST_CHAT_ID and the insert skips a duplicate, so
 * two first messages sent at the same instant (the laptop and the phone) both
 * land in the one chat that wins. If the message insert then fails, the chat
 * stays: it's the one chat either way, and the other send may already be in it.
 */
export async function sendToNewestThread(
  body: string,
  pagePath: string | null
): Promise<{ thread: AgentThread; message: AgentMessage }> {
  const newest = await newestThread();
  if (newest) {
    const message = await addOwnerMessage(newest.id, "text", body, pagePath);
    return { thread: newest, message };
  }
  const { error } = await createAdminClient()
    .from("agent_threads")
    .upsert({ id: FIRST_CHAT_ID, title: threadTitle(body) }, { onConflict: "id", ignoreDuplicates: true });
  if (error) throw new Error(error.message);
  const thread = await newestThread();
  if (!thread) throw new Error("insert failed");
  const message = await addOwnerMessage(thread.id, "text", body, pagePath);
  return { thread, message };
}
