"use client";

import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { usePathname } from "next/navigation";
import { CloseIcon } from "@/components/ui/icons";
import { Led } from "@/components/ui/led";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/field";
import { ReplyMarkdown } from "./reply-markdown";
import {
  MAX_BODY,
  POLL_IDLE_MS,
  POLL_OPEN_MS,
  agoText,
  cleanPagePath,
  failReason,
  mergeMessages,
  nextCursor,
  repliedTo,
  statusLine,
  workerText,
  type AgentMessage,
  type AgentThread,
  type MessagesResponse,
  type OwnerAgentMe,
  type ThreadsResponse,
  type WorkerStatus,
} from "@/lib/owner-agent-shared";

/**
 * The owner's Hermes drawer: a chat with Hermes, his always-on agent on the
 * Pi. The site only queues his messages and reads the replies back
 * (src/app/api/owner-agent/*); the Pi's bridge hands each message to Hermes
 * itself, so this chat and his texts reach the same agent. Whatever Hermes
 * changes goes straight to main and live, so there is no preview or approval
 * step here.
 *
 * It polls every 2 s while open on a visible tab and every 15 s otherwise
 * (closed, or the tab hidden), so the launcher's light still follows a
 * running job.
 */

/** The chat this browser had open last. */
const STORED_CHAT = "lf-hermes-chat";

type Failure = { ok: false; status: number; code: string | null; error: string | null };
type Result<T> = { ok: true; data: T } | Failure;

// one call to the panel's API; never throws
async function call<T>(url: string, method: "GET" | "POST" = "GET", body?: unknown): Promise<Result<T>> {
  try {
    const res = await fetch(url, {
      method,
      cache: "no-store",
      credentials: "same-origin",
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    let json: unknown = null;
    try {
      json = await res.json();
    } catch {
      json = null;
    }
    if (res.ok) return { ok: true, data: json as T };
    const e = (json ?? {}) as { error?: unknown; code?: unknown };
    return {
      ok: false,
      status: res.status,
      code: typeof e.code === "string" ? e.code : null,
      error: typeof e.error === "string" ? e.error : null,
    };
  } catch {
    return { ok: false, status: 0, code: "network", error: null };
  }
}

// the stored chat id
function readStoredChat(): string | null {
  try {
    return window.localStorage.getItem(STORED_CHAT);
  } catch {
    return null;
  }
}

// remember or forget the open chat
function writeStoredChat(id: string | null): void {
  try {
    if (id) window.localStorage.setItem(STORED_CHAT, id);
    else window.localStorage.removeItem(STORED_CHAT);
  } catch {
    // private mode: just don't remember
  }
}

// tab visibility changes
function subscribeVisibility(onChange: () => void) {
  document.addEventListener("visibilitychange", onChange);
  return () => document.removeEventListener("visibilitychange", onChange);
}

// whether this tab is in front
function useTabVisible(): boolean {
  return React.useSyncExternalStore(
    subscribeVisibility,
    () => document.visibilityState !== "hidden",
    () => true
  );
}

// a keyboard and mouse, so Enter sends (on a phone it's a new line)
function hasFinePointer(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(pointer: fine)").matches;
}

// why an owner message failed, unless its reply row below already says
function ownerFailure(m: AgentMessage, replied: boolean): string | null {
  if (m.status !== "failed" || replied) return null;
  // the Pi's own reason: it knows whether Hermes ever started it
  return failReason(m.meta) ?? "Hermes didn't finish this";
}

// the small line under one of the owner's messages
function ownerMeta(m: AgentMessage, workerOnline: boolean, failure: string | null): string | null {
  const parts: string[] = [];
  if (m.pagePath) parts.push(`On ${m.pagePath}`);
  if (m.status === "queued") parts.push(workerOnline ? "Queued" : "Waiting for the Pi");
  if (failure) parts.push(failure);
  return parts.length ? parts.join(" · ") : null;
}

/** One row of the chat. */
function MessageRow({ m, workerOnline, replied }: { m: AgentMessage; workerOnline: boolean; replied: boolean }) {
  if (m.role === "status") {
    const s = statusLine(m);
    return (
      <li className="flex items-center gap-2 text-[13.5px] leading-snug text-muted">
        <Led on={s.tone !== "muted"} tone={s.tone === "stop" ? "stop" : "go"} size="sm" />
        {s.url ? (
          <a className="link" href={s.url} target="_blank" rel="noopener noreferrer">
            {s.text}
          </a>
        ) : (
          <span className={s.tone === "stop" ? "text-[var(--stop-text)]" : undefined}>{s.text}</span>
        )}
      </li>
    );
  }

  if (m.role === "owner" && m.kind === "cancel") {
    // the Pi's "Stopped" line takes over once it's handled
    if (m.status !== "queued" && m.status !== "running") return null;
    return <li className="text-[13.5px] text-muted">Stopping</li>;
  }

  if (m.role === "owner") {
    const failure = ownerFailure(m, replied);
    const meta = ownerMeta(m, workerOnline, failure);
    return (
      <li className="flex flex-col items-end">
        <div className="max-w-[88%] whitespace-pre-wrap rounded-m bg-sunk px-3.5 py-2.5 text-[15px] leading-[1.5] [overflow-wrap:anywhere]">
          {m.body}
        </div>
        {meta && (
          <p className={failure ? "mt-1 text-[13px] text-[var(--stop-text)]" : "label mt-1"}>
            {meta}
          </p>
        )}
      </li>
    );
  }

  return (
    <li>
      {m.body ? <ReplyMarkdown content={m.body} /> : null}
      {m.status === "running" && (
        <p className={`label flex items-center gap-2${m.body ? " mt-2" : ""}`}>
          <Led on pulse size="sm" />
          {m.body ? "Still writing" : "Hermes is working"}
        </p>
      )}
      {m.status === "failed" && (
        <p className="mt-2 text-[13.5px] text-[var(--stop-text)]">This reply stopped early.</p>
      )}
    </li>
  );
}

/** The drawer. Mounted by the launcher on first open, then kept. */
export function OwnerAgentPanel({
  open,
  onOpenChange,
  initialMe,
  onWorkingChange,
  returnFocusTo,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialMe: OwnerAgentMe;
  onWorkingChange: (working: boolean) => void;
  returnFocusTo: React.RefObject<HTMLButtonElement | null>;
}) {
  const pathname = usePathname();
  const visible = useTabVisible();

  const [unlocked, setUnlocked] = React.useState(initialMe.unlocked);
  const [gone, setGone] = React.useState(false);
  const [worker, setWorker] = React.useState<WorkerStatus | null>(initialMe.worker);
  const [threads, setThreads] = React.useState<AgentThread[] | null>(null);
  const [activeId, setActiveId] = React.useState<string | null>(readStoredChat);
  const [thread, setThread] = React.useState<AgentThread | null>(null);
  const [messages, setMessages] = React.useState<AgentMessage[]>([]);
  const [view, setView] = React.useState<"chat" | "list">("chat");
  const [draft, setDraft] = React.useState("");
  const [sending, setSending] = React.useState(false);
  const [stopping, setStopping] = React.useState(false);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [password, setPassword] = React.useState("");
  const [unlockError, setUnlockError] = React.useState<string | null>(null);
  const [unlocking, setUnlocking] = React.useState(false);
  const [now, setNow] = React.useState(() => Date.now());

  // what async results check against, so a late answer can't land in the wrong chat
  const activeRef = React.useRef<string | null>(activeId);
  const messagesRef = React.useRef<AgentMessage[]>([]);
  const loadedRef = React.useRef<string | null>(null);
  const messagePollRef = React.useRef(0);
  const threadPollRef = React.useRef(0);
  // polls in a row that came back as the bare 404 (signed out, or an auth blip)
  const missRef = React.useRef(0);
  // scrolling and focus
  const listRef = React.useRef<HTMLDivElement>(null);
  const stickRef = React.useRef(true);
  const inputRef = React.useRef<HTMLTextAreaElement>(null);
  const passwordRef = React.useRef<HTMLInputElement>(null);

  // replace the open chat's messages
  const setChatMessages = (list: AgentMessage[]) => {
    messagesRef.current = list;
    setMessages(list);
  };

  // open a chat, or a blank one for null
  const showChat = (id: string | null, known: AgentThread | null = null) => {
    activeRef.current = id;
    loadedRef.current = id;
    setActiveId(id);
    writeStoredChat(id);
    setThread(known);
    setChatMessages([]);
    setView("chat");
    setNotice(null);
    stickRef.current = true;
  };

  // forget everything read while unlocked
  const lockLocally = () => {
    setUnlocked(false);
    setThreads(null);
    setThread(null);
    setWorker(null);
    loadedRef.current = null;
    setChatMessages([]);
  };

  // a failed call: locked, signed out, a missing chat, or a message to show
  const onFailure = (r: Failure, quiet: boolean) => {
    if (r.status === 401 && r.code === "locked") return lockLocally();
    if (r.status === 404 && r.code === null) {
      // a poll gets two more tries before the drawer gives up
      if (quiet && ++missRef.current < 3) return;
      return setGone(true);
    }
    if (r.status === 404 && r.code === "not_found") {
      showChat(null);
      setNotice("That chat isn't there anymore.");
      return;
    }
    if (quiet) return;
    setNotice(
      r.error ??
        (r.status === 0 ? "Can't reach learnfrc.com. Check your connection." : "Something went wrong. Try again.")
    );
  };

  // the chat list and the Pi's heartbeat
  const loadThreads = async () => {
    const seq = ++threadPollRef.current;
    const r = await call<ThreadsResponse>("/api/owner-agent/threads");
    if (seq !== threadPollRef.current) return;
    if (!r.ok) return onFailure(r, true);
    missRef.current = 0;
    setThreads(r.data.threads);
    setWorker(r.data.worker);
  };

  // new and changed messages in a chat
  const loadMessages = async (id: string) => {
    const seq = ++messagePollRef.current;
    const fresh = loadedRef.current !== id;
    const after = fresh ? 0 : nextCursor(messagesRef.current);
    const r = await call<MessagesResponse>(
      `/api/owner-agent/threads/${encodeURIComponent(id)}/messages?after=${after}`
    );
    if (seq !== messagePollRef.current || activeRef.current !== id) return;
    if (!r.ok) return onFailure(r, true);
    const { thread: t, messages: incoming, worker: w } = r.data;
    missRef.current = 0;
    loadedRef.current = id;
    // with the cursor, so a reply the Pi deleted drops out too
    setChatMessages(fresh ? mergeMessages([], incoming) : mergeMessages(messagesRef.current, incoming, after));
    setThread(t);
    setWorker(w);
    setThreads((prev) => (prev ? prev.map((x) => (x.id === t.id ? t : x)) : prev));
  };

  // one poll
  const tick = React.useEffectEvent(async () => {
    const id = activeRef.current;
    if (open && view === "chat" && id) await loadMessages(id);
    else await loadThreads();
    setNow(Date.now());
  });

  // the poll loop: fast while open on a visible tab, slow otherwise
  const fast = open && visible;
  React.useEffect(() => {
    if (!unlocked || gone) return;
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const run = async () => {
      await tick();
      if (alive) timer = setTimeout(run, fast ? POLL_OPEN_MS : POLL_IDLE_MS);
    };
    void run();
    return () => {
      alive = false;
      if (timer) clearTimeout(timer);
    };
  }, [unlocked, gone, fast, activeId, view]);

  // the launcher's light
  const working = thread?.state === "working" || (threads ?? []).some((t) => t.state === "working");
  React.useEffect(() => {
    onWorkingChange(working);
  }, [working, onWorkingChange]);

  // follow the newest message unless the owner scrolled up to read
  React.useLayoutEffect(() => {
    const el = listRef.current;
    if (el && stickRef.current) el.scrollTop = el.scrollHeight;
  }, [messages, view, open, activeId]);

  const onScroll = () => {
    const el = listRef.current;
    if (el) stickRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
  };

  const queued = messages.some((m) => m.role === "owner" && m.kind === "text" && m.status === "queued");
  const stopPending = messages.some(
    (m) => m.role === "owner" && m.kind === "cancel" && (m.status === "queued" || m.status === "running")
  );
  const busy = thread?.state === "working" || queued;
  const replying = messages.some((m) => m.role === "agent" && m.status === "running");
  const workerOnline = worker?.online === true;
  const replied = repliedTo(messages);
  // the page as it's sent with a message
  const sentPath = cleanPagePath(pathname);

  // send the draft, starting a chat if none is open
  const send = async () => {
    const text = draft.trim();
    if (!text || sending || busy) return;
    if (text.length > MAX_BODY) {
      setNotice(`Keep it under ${MAX_BODY.toLocaleString()} characters.`);
      return;
    }
    setSending(true);
    setNotice(null);
    const pagePath = sentPath;
    const id = activeRef.current;
    if (id) {
      const r = await call<{ message: AgentMessage }>(
        `/api/owner-agent/threads/${encodeURIComponent(id)}/messages`,
        "POST",
        { body: text, pagePath }
      );
      if (r.ok) {
        if (activeRef.current === id) setChatMessages(mergeMessages(messagesRef.current, [r.data.message]));
        setDraft("");
        stickRef.current = true;
      } else {
        onFailure(r, false);
      }
    } else {
      const r = await call<{ thread: AgentThread; message: AgentMessage }>("/api/owner-agent/threads", "POST", {
        body: text,
        pagePath,
      });
      if (r.ok) {
        const t = r.data.thread;
        showChat(t.id, t);
        setChatMessages([r.data.message]);
        setThreads((prev) => [t, ...(prev ?? []).filter((x) => x.id !== t.id)]);
        setDraft("");
      } else {
        onFailure(r, false);
      }
    }
    setSending(false);
  };

  // ask the Pi to stop this chat
  const stop = async () => {
    const id = activeRef.current;
    if (!id || stopping) return;
    setStopping(true);
    setNotice(null);
    const r = await call<{ message?: AgentMessage; pending?: boolean }>(
      `/api/owner-agent/threads/${encodeURIComponent(id)}/cancel`,
      "POST"
    );
    if (r.ok) {
      if (r.data.message && activeRef.current === id) {
        setChatMessages(mergeMessages(messagesRef.current, [r.data.message]));
      }
    } else if (r.status !== 409) {
      // 409: it already finished, which the next poll shows
      onFailure(r, false);
    }
    setStopping(false);
  };

  // check the password and open the drawer for 12 hours
  const unlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (unlocking) return;
    if (!password) {
      setUnlockError("Type your password.");
      return;
    }
    setUnlocking(true);
    setUnlockError(null);
    const r = await call<{ unlocked: boolean }>("/api/owner-agent/unlock", "POST", { password });
    setUnlocking(false);
    if (r.ok) {
      setPassword("");
      setUnlocked(true);
      setTimeout(() => inputRef.current?.focus(), 0);
      return;
    }
    if (r.status === 404 && r.code === null) return setGone(true);
    setUnlockError(r.error ?? "That didn't work. Try again.");
  };

  // lock the drawer on this browser
  const lock = async () => {
    await call("/api/owner-agent/lock", "POST");
    lockLocally();
    setTimeout(() => passwordRef.current?.focus(), 0);
  };

  // Chats toggles the list, and loads it fresh
  const toggleList = () => {
    if (view === "list") {
      setView("chat");
      return;
    }
    setView("list");
    void loadThreads();
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
    if (!hasFinePointer() && !(e.metaKey || e.ctrlKey)) return;
    e.preventDefault();
    void send();
  };

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="palette-backdrop print:hidden" />
        <DialogPrimitive.Content
          onOpenAutoFocus={(e) => {
            const target = unlocked ? (hasFinePointer() ? inputRef.current : null) : passwordRef.current;
            if (!target) return;
            e.preventDefault();
            target.focus();
          }}
          onCloseAutoFocus={(e) => {
            e.preventDefault();
            returnFocusTo.current?.focus();
          }}
          className="fixed inset-y-0 right-0 z-[61] flex w-full flex-col border-l border-line bg-surface text-ink shadow-overlay data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:slide-in-from-right-8 print:hidden sm:w-[440px]"
        >
          <header className="flex-none border-b border-line px-5 pt-4 pb-3">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 pt-1">
                <DialogPrimitive.Title className="font-display text-[22px] leading-tight font-medium tracking-[-0.01em]">
                  Hermes
                </DialogPrimitive.Title>
                <DialogPrimitive.Description className="small mt-1">
                  Hermes tests changes on a preview, then puts them live on learnfrc.com.
                </DialogPrimitive.Description>
              </div>
              <div className="flex flex-none items-center gap-1">
                {unlocked && !gone && (
                  <button type="button" className="btn btn--ghost btn--sm" onClick={() => void lock()}>
                    Lock
                  </button>
                )}
                <DialogPrimitive.Close asChild>
                  <button type="button" className="btn btn--ghost btn--icon" aria-label="Close Hermes">
                    <CloseIcon />
                  </button>
                </DialogPrimitive.Close>
              </div>
            </div>
            {unlocked && !gone && (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
                <p className="label flex min-w-0 items-center gap-2">
                  <Led on={worker !== null} pulse={worker?.busy === true} tone={workerOnline || !worker ? "go" : "stop"} size="sm" />
                  <span className="truncate">{workerText(worker, now)}</span>
                </p>
                <div className="flex flex-none gap-2">
                  <button
                    type="button"
                    className="btn btn--line btn--sm"
                    aria-pressed={view === "list"}
                    onClick={toggleList}
                  >
                    Chats
                  </button>
                  <button type="button" className="btn btn--line btn--sm" onClick={() => showChat(null)}>
                    New chat
                  </button>
                </div>
              </div>
            )}
          </header>

          {gone ? (
            <p className="px-5 py-6 text-[15px]">Your sign-in ended. Reload the page to use Hermes again.</p>
          ) : !unlocked ? (
            <form onSubmit={unlock} className="px-5 py-6" noValidate>
              <p className="text-[15px] leading-[1.55]">
                Type your LearnFRC password to open Hermes on this browser for 12 hours.
              </p>
              <Field id="hermes-password" label="Password" error={unlockError} className="mt-5">
                {(aria) => (
                  <input
                    id="hermes-password"
                    ref={passwordRef}
                    type="password"
                    autoComplete="current-password"
                    className="input"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    {...aria}
                  />
                )}
              </Field>
              <button type="submit" className="btn btn--go btn--full mt-4" disabled={unlocking}>
                {unlocking ? "Checking" : "Unlock"}
              </button>
            </form>
          ) : view === "list" ? (
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
              {threads === null ? (
                <p className="small px-5 py-6">Loading chats</p>
              ) : threads.length === 0 ? (
                <div className="p-5">
                  <EmptyState title="No chats yet">Send a message to start one.</EmptyState>
                </div>
              ) : (
                <ul aria-label="Chats" className="divide-y divide-line">
                  {threads.map((t) => (
                    <li key={t.id}>
                      <button
                        type="button"
                        onClick={() => showChat(t.id, t)}
                        className="flex min-h-14 w-full items-center gap-3 px-5 py-2.5 text-left transition-colors duration-[var(--m-out)] hover:bg-sunk focus-visible:bg-sunk"
                      >
                        <Led
                          on={t.state !== "idle"}
                          pulse={t.state === "working"}
                          tone={t.state === "error" ? "stop" : "go"}
                          size="sm"
                        />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[15px] font-medium">{t.title}</span>
                          <span className="label block">
                            {t.state === "working" ? "Working · " : t.state === "error" ? "Hit an error · " : ""}
                            {agoText(t.updatedAt, now)}
                            {t.id === activeId ? " · Open" : ""}
                          </span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : (
            <div
              ref={listRef}
              onScroll={onScroll}
              tabIndex={0}
              role="log"
              aria-label="Chat with Hermes"
              className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4"
            >
              {!activeId ? (
                <div className="grid h-full place-content-center px-4 text-center">
                  <p className="font-display text-[20px] font-medium">Message Hermes</p>
                  <p className="small mx-auto mt-2 max-w-[34ch]">
                    It&apos;s the same Hermes you text. Each message tells it which page you&apos;re on.
                  </p>
                </div>
              ) : (
                <>
                  {thread && <p className="label mb-4 truncate">{thread.title}</p>}
                  <ol className="grid gap-5">
                    {messages.map((m) => (
                      <MessageRow key={m.id} m={m} workerOnline={workerOnline} replied={replied.has(m.id)} />
                    ))}
                  </ol>
                  {thread?.state === "working" && !replying && (
                    <p className="label mt-5 flex items-center gap-2">
                      <Led on pulse size="sm" />
                      Hermes is working
                    </p>
                  )}
                  {thread?.state === "error" && (
                    <p className="mt-5 text-[13.5px] text-[var(--stop-text)]">
                      Hermes hit an error. It may have done part of the work, so check before asking again.
                    </p>
                  )}
                </>
              )}
            </div>
          )}

          {notice && !gone && (
            <p className="error flex-none px-5 pt-3" role="alert">
              {notice}
            </p>
          )}

          {unlocked && !gone && view === "chat" && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void send();
              }}
              className="flex-none border-t border-line px-5 pt-3 pb-[max(16px,env(safe-area-inset-bottom))]"
            >
              <label htmlFor="hermes-message" className="vh">
                Message Hermes
              </label>
              <textarea
                id="hermes-message"
                ref={inputRef}
                rows={2}
                maxLength={MAX_BODY}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={onKeyDown}
                placeholder="Message Hermes"
                className="input max-h-48 min-h-[52px] resize-none [field-sizing:content]"
              />
              <div className="mt-2.5 flex items-center justify-between gap-3">
                <p className="label min-w-0 truncate">{sentPath ? `On ${sentPath}` : null}</p>
                {busy ? (
                  <button
                    type="button"
                    className="btn btn--danger btn--sm"
                    onClick={() => void stop()}
                    disabled={stopping || stopPending}
                  >
                    {stopPending ? "Stopping" : "Stop"}
                  </button>
                ) : (
                  <button type="submit" className="btn btn--go btn--sm" disabled={sending || !draft.trim()}>
                    Send
                  </button>
                )}
              </div>
            </form>
          )}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
