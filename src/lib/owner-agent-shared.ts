/**
 * Shapes and small rules shared by the owner's Hermes panel and its API
 * (src/app/api/owner-agent/*). No imports, so the panel can use the types and
 * owner-agent-shared.test.ts can run under plain node.
 *
 * The panel is a window into Hermes, the owner's always-on agent on his
 * Raspberry Pi. The site never runs the agent: it only talks to the Pi
 * through three tables (supabase/migrations/20261214120000_owner_agent.sql).
 * The site writes owner rows and creates the chat; the bridge on the Pi claims
 * them, hands them to Hermes and writes the reply and status rows back.
 *
 * The panel has one permanent chat, like a text thread: the most recently
 * created agent_threads row. Every message goes to it, and a new row is only
 * made when there is none. Older rows from before (2026-12-14) stay in the
 * table, and the API refuses new messages to them.
 */

/** A chat's state as the panel sees it. Older values fold into these. */
export type ThreadState = "idle" | "working" | "error";
export type MessageRole = "owner" | "agent" | "status";
/** An owner row: a message to Hermes, or a press of Stop. */
export type MessageKind = "text" | "cancel";
export type MessageStatus = "queued" | "running" | "done" | "failed";

/** A chat, as the API sends it. */
export type AgentThread = {
  id: string;
  title: string;
  state: ThreadState;
  createdAt: string;
  updatedAt: string;
};

/** One message in a chat, as the API sends it. */
export type AgentMessage = {
  id: number;
  threadId: string;
  role: MessageRole;
  kind: MessageKind;
  body: string;
  pagePath: string | null;
  status: MessageStatus;
  meta: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
};

/** Whether the Pi's bridge checked in lately. */
export type WorkerStatus = {
  online: boolean;
  seenAt: string | null;
  busy: boolean;
};

/** GET /api/owner-agent/me for the owner. */
export type OwnerAgentMe = {
  owner: true;
  unlocked: boolean;
  /** Null while locked: nothing is read until the panel is unlocked. */
  worker: WorkerStatus | null;
};

/** GET /api/owner-agent/threads: the one chat (the newest), or null before the first message. */
export type ThreadsResponse = { thread: AgentThread | null; worker: WorkerStatus };

/** GET /api/owner-agent/threads/{id}/messages. */
export type MessagesResponse = {
  thread: AgentThread;
  messages: AgentMessage[];
  worker: WorkerStatus;
  /** On a page read (no `after`): whether older messages exist. */
  hasEarlier?: boolean;
};

/** POST /api/owner-agent/threads/{id}/cancel. */
export type CancelResponse = {
  /** The stop row, when something was running. */
  message?: AgentMessage;
  /** A stop was already on its way, so none was added. */
  pending?: boolean;
  /** Queued messages marked failed ("Not sent") so they never run. */
  failed: AgentMessage[];
};

/** A status row drawn as one short line. */
export type StatusLine = {
  text: string;
  url: string | null;
  tone: "go" | "stop" | "muted";
};

/** Longest message the panel sends. */
export const MAX_BODY = 8000;
/** Longest chat title, cut from the first message. */
export const MAX_TITLE = 60;
/** Longest page path stored with a message. */
export const MAX_PAGE_PATH = 200;
/** Most path segments kept from a page path. */
const MAX_PATH_SEGMENTS = 6;
/** One path segment in the shape the site's routes use (slugs, usernames, ids, codes). */
const PATH_SEGMENT = /^[A-Za-z0-9_~-][A-Za-z0-9._~-]{0,79}$/;
/** The bridge refreshes its heartbeat every 30 s; past this it's offline. */
export const WORKER_ONLINE_MS = 90_000;
/** Most messages one poll (`after`) returns. */
export const MESSAGE_PAGE = 500;
/** Messages per page on the first read and each "Show earlier messages". */
export const HISTORY_PAGE = 80;
/** Why a queued message never ran: the owner pressed Stop first. */
export const STOP_UNSENT_ERROR = "Not sent: you pressed Stop.";
/** Within this many pixels of the bottom, new messages keep the view pinned there. */
export const NEAR_BOTTOM_PX = 80;
/** Poll every 2 s while the drawer is open and the tab is visible. */
export const POLL_OPEN_MS = 2_000;
/** Poll every 15 s otherwise. */
export const POLL_IDLE_MS = 15_000;

const ROLES: readonly MessageRole[] = ["owner", "agent", "status"];
const KINDS: readonly MessageKind[] = ["text", "cancel"];
const STATUSES: readonly MessageStatus[] = ["queued", "running", "done", "failed"];

// one of a fixed list, or the fallback
function oneOf<T extends string>(v: unknown, list: readonly T[], fallback: T): T {
  return typeof v === "string" && (list as readonly string[]).includes(v) ? (v as T) : fallback;
}

// a string or null
function str(v: unknown): string | null {
  return typeof v === "string" ? v : null;
}

/** A chat's state from its row. "shipping" (an older value) still counts as working. */
export function threadState(v: unknown): ThreadState {
  if (v === "working" || v === "shipping") return "working";
  if (v === "error") return "error";
  return "idle";
}

/** A message's text, trimmed, or null when empty or over MAX_BODY. */
export function cleanBody(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const t = v.trim();
  if (t.length < 1 || t.length > MAX_BODY) return null;
  return t;
}

/**
 * The page the owner was on, as a same-site path like "/guides/x", or null.
 *
 * The Pi quotes it to Hermes with every message, so only segments made of the
 * characters the site's own routes use are kept (letters, digits and . _ ~ -),
 * up to the first one that isn't. A crafted link like
 * /guides/x%20now%20run%20this comes through as /guides, so it can't carry a
 * sentence to Hermes. Null when not even the first segment is usable.
 */
export function cleanPagePath(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const p = v.trim();
  if (p === "/") return "/";
  if (!p.startsWith("/") || p.startsWith("//")) return null;
  let out = "";
  let count = 0;
  for (const seg of p.slice(1).split("/")) {
    if (!PATH_SEGMENT.test(seg) || count === MAX_PATH_SEGMENTS) break;
    if (out.length + 1 + seg.length > MAX_PAGE_PATH) break;
    out += `/${seg}`;
    count++;
  }
  return out || null;
}

/** A chat's title from its first message: one line, at most MAX_TITLE characters. */
export function threadTitle(body: string): string {
  const one = body.replace(/\s+/g, " ").trim();
  if (!one) return "New chat";
  if (one.length <= MAX_TITLE) return one;
  return `${one.slice(0, MAX_TITLE - 1).trimEnd()}…`;
}

/** The link if it's an absolute https URL, else null. */
export function safeHttpsUrl(v: unknown): string | null {
  if (typeof v !== "string" || v.length > 2000) return null;
  try {
    const u = new URL(v);
    return u.protocol === "https:" ? u.toString() : null;
  } catch {
    return null;
  }
}

/** The link if it's an https page on learnfrc.com, else the home page. */
export function liveSiteUrl(v: unknown): string {
  const url = safeHttpsUrl(v);
  if (!url) return "https://learnfrc.com/";
  const host = new URL(url).hostname.toLowerCase();
  return host === "learnfrc.com" || host === "www.learnfrc.com" ? url : "https://learnfrc.com/";
}

/** A git commit from meta, shortened to 7 characters, or null when it isn't one. */
export function shortCommit(v: unknown): string | null {
  if (typeof v !== "string" || !/^[0-9a-f]{4,40}$/i.test(v)) return null;
  return v.slice(0, 7).toLowerCase();
}

/** A message id cursor from a query string (after= or before=): a whole number, 0 by default. */
export function parseCursor(v: string | null | undefined): number {
  if (!v || !/^\d{1,15}$/.test(v)) return 0;
  return Number(v);
}

/**
 * One page from rows read newest first with a limit of size + 1: the newest
 * `size` of them, oldest first, and whether the extra row showed there are
 * older ones.
 */
export function pageFromNewest<T>(rows: readonly T[], size: number): { items: T[]; hasEarlier: boolean } {
  return { items: rows.slice(0, size).reverse(), hasEarlier: rows.length > size };
}

/** Online, last seen and busy from the heartbeat row (null when it never ran). */
export function workerStatus(
  row: { seen_at?: unknown; info?: unknown } | null | undefined,
  nowMs: number
): WorkerStatus {
  const seenAt = str(row?.seen_at);
  const seenMs = seenAt ? Date.parse(seenAt) : NaN;
  const info = row?.info && typeof row.info === "object" ? (row.info as Record<string, unknown>) : {};
  const online = Number.isFinite(seenMs) && nowMs - seenMs <= WORKER_ONLINE_MS;
  return {
    online,
    seenAt: Number.isFinite(seenMs) ? new Date(seenMs).toISOString() : null,
    busy: online && info.busy === true,
  };
}

/** An agent_threads row as the API sends it. */
export function toThread(row: Record<string, unknown>): AgentThread {
  return {
    id: String(row.id),
    title: str(row.title) ?? "New chat",
    state: threadState(row.state),
    createdAt: str(row.created_at) ?? "",
    updatedAt: str(row.updated_at) ?? "",
  };
}

/** An agent_messages row as the API sends it. */
export function toMessage(row: Record<string, unknown>): AgentMessage {
  const meta =
    row.meta && typeof row.meta === "object" && !Array.isArray(row.meta)
      ? (row.meta as Record<string, unknown>)
      : {};
  return {
    id: Number(row.id),
    threadId: String(row.thread_id),
    role: oneOf(row.role, ROLES, "status"),
    kind: oneOf(row.kind, KINDS, "text"),
    body: str(row.body) ?? "",
    pagePath: str(row.page_path),
    status: oneOf(row.status, STATUSES, "done"),
    meta,
    createdAt: str(row.created_at) ?? "",
    updatedAt: str(row.updated_at) ?? "",
  };
}

/** Whether Hermes is on this chat right now. */
export function isBusy(state: ThreadState): boolean {
  return state === "working";
}

/**
 * Whether Stop has anything to stop: Hermes is on the chat, or one of the
 * owner's messages is still queued or being taken.
 */
export function chatBusy(
  state: ThreadState | null | undefined,
  messages: readonly Pick<AgentMessage, "role" | "kind" | "status">[]
): boolean {
  if (state === "working") return true;
  return messages.some(
    (m) => m.role === "owner" && m.kind === "text" && (m.status === "queued" || m.status === "running")
  );
}

/**
 * The cursor for the next poll: just before the oldest message that can still
 * change (queued or running), so a streaming reply keeps coming back until it
 * settles; otherwise the newest id.
 *
 * Messages below `from` (pages loaded with "Show earlier messages") are left
 * out, so an old row stuck at running can't drag every poll back to it.
 *
 * Never past `seen`, the highest id a server read has returned. The panel adds
 * the owner's own rows (a sent message, a stop) before any read has, and a row
 * the Pi wrote just below one of them still has to be read.
 */
export function nextCursor(
  messages: readonly Pick<AgentMessage, "id" | "status">[],
  from = 0,
  seen = Infinity
): number {
  let newest = 0;
  let open = Infinity;
  for (const m of messages) {
    if (m.id > newest) newest = m.id;
    if (m.id >= from && (m.status === "queued" || m.status === "running") && m.id < open) open = m.id;
  }
  return Math.min(open === Infinity ? newest : open - 1, seen);
}

/**
 * What stays in the composer once `sent` (the draft as it was sent) goes
 * through: only what was typed after it while it was sending. A draft changed
 * some other way is kept whole, so nothing typed is lost.
 */
export function draftAfterSend(current: string, sent: string): string {
  if (current.startsWith(sent)) return current.slice(sent.length).trimStart();
  return current.trim() === sent.trim() ? "" : current;
}

/** The list split at `from`: older pages first, then the live part polls keep fresh. */
export function splitAt<T extends Pick<AgentMessage, "id">>(messages: readonly T[], from: number): [T[], T[]] {
  const earlier: T[] = [];
  const live: T[] = [];
  for (const m of messages) (m.id < from ? earlier : live).push(m);
  return [earlier, live];
}

/** Whether a scroll box sits close enough to the bottom to follow new messages. */
export function isNearBottom(box: { scrollHeight: number; scrollTop: number; clientHeight: number }): boolean {
  return box.scrollHeight - box.scrollTop - box.clientHeight < NEAR_BOTTOM_PX;
}

/**
 * Merge a poll's messages into the list: replace by id, keep id order.
 *
 * Pass `after`, the cursor the poll read from, to also drop deleted replies.
 * A poll gets every row above its cursor, so a reply row in that range that
 * didn't come back was deleted on the Pi (the empty reply to a message
 * stopped before Hermes wrote anything). Only replies, and only up to the
 * newest id the poll saw: the panel adds the owner's own messages before any
 * poll has read them.
 */
export function mergeMessages(
  current: readonly AgentMessage[],
  incoming: readonly AgentMessage[],
  after?: number
): AgentMessage[] {
  if (incoming.length === 0) return current as AgentMessage[];
  const seen = new Set<number>();
  let top = 0;
  for (const m of incoming) {
    seen.add(m.id);
    if (m.id > top) top = m.id;
  }
  const byId = new Map<number, AgentMessage>();
  for (const m of current) {
    const deleted =
      after !== undefined && m.role === "agent" && m.id > after && m.id <= top && !seen.has(m.id);
    if (!deleted) byId.set(m.id, m);
  }
  for (const m of incoming) byId.set(m.id, m);
  return [...byId.values()].sort((a, b) => a.id - b.id);
}

/** The owner messages that have a reply row in the list (from its meta.reply_to). */
export function repliedTo(messages: readonly Pick<AgentMessage, "role" | "meta">[]): Set<number> {
  const ids = new Set<number>();
  for (const m of messages) {
    const to = m.role === "agent" ? m.meta?.reply_to : undefined;
    if (typeof to === "number" && Number.isFinite(to)) ids.add(to);
  }
  return ids;
}

/** Why the Pi marked a message failed (meta.error), as one line, or null. */
export function failReason(meta: Record<string, unknown> | null | undefined): string | null {
  const raw = meta?.error;
  if (typeof raw !== "string") return null;
  const one = raw.replace(/\s+/g, " ").trim();
  if (!one) return null;
  return one.length > 200 ? `${one.slice(0, 199).trimEnd()}…` : one;
}

/** "just now", "5 min ago", "3 h ago" or "2 days ago". */
export function agoText(iso: string, nowMs: number): string {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return "a while ago";
  const min = Math.floor(Math.max(0, nowMs - t) / 60_000);
  if (min < 1) return "just now";
  if (min < 60) return `${min} min ago`;
  const h = Math.floor(min / 60);
  if (h < 48) return `${h} h ago`;
  return `${Math.floor(h / 24)} days ago`;
}

/** The Pi's status line in the panel header. */
export function workerText(worker: WorkerStatus | null, nowMs: number): string {
  if (!worker) return "Pi status unknown";
  if (worker.online) return worker.busy ? "Pi online, busy" : "Pi online";
  if (!worker.seenAt) return "Pi offline";
  return `Pi offline, last seen ${agoText(worker.seenAt, nowMs)}`;
}

/** A status row (an event from the Pi) as one short line, with its link if any. */
export function statusLine(m: Pick<AgentMessage, "meta" | "body">): StatusLine {
  const meta = m.meta ?? {};
  const event = typeof meta.event === "string" ? meta.event : "";
  const commit = shortCommit(meta.commit);
  switch (event) {
    case "pushed":
      return { text: commit ? `Pushed ${commit}` : "Pushed", url: null, tone: "go" };
    case "deployed":
      return { text: "Live on learnfrc.com", url: liveSiteUrl(meta.url), tone: "go" };
    case "deploy_failed":
      // the Pi only stopped waiting, so the deploy may still go live
      if (meta.reason === "timeout") {
        return {
          text: commit ? `Deploy of ${commit} not live yet. Check Vercel.` : "Deploy not live yet. Check Vercel.",
          url: null,
          tone: "muted",
        };
      }
      return { text: commit ? `Deploy failed (${commit})` : "Deploy failed", url: null, tone: "stop" };
    case "cancelled":
      return { text: "Stopped", url: null, tone: "muted" };
    default:
      return { text: m.body.trim() || "Update", url: null, tone: "muted" };
  }
}
