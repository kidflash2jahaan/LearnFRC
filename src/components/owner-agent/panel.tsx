"use client";

import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { usePathname } from "next/navigation";
import { CloseIcon } from "@/components/ui/icons";
import { Led } from "@/components/ui/led";
import { Field } from "@/components/ui/field";
import { ReplyMarkdown } from "./reply-markdown";
import {
  MAX_BODY,
  POLL_IDLE_MS,
  POLL_OPEN_MS,
  chatBusy,
  cleanPagePath,
  draftAfterSend,
  failReason,
  isNearBottom,
  mergeMessages,
  nextCursor,
  repliedTo,
  splitAt,
  statusLine,
  workerText,
  type AgentMessage,
  type AgentThread,
  type CancelResponse,
  type MessagesResponse,
  type OwnerAgentMe,
  type ThreadsResponse,
  type WorkerStatus,
} from "@/lib/owner-agent-shared";

/**
 * The owner's Hermes drawer: one permanent chat with Hermes, his always-on
 * agent on the Pi, like his text thread with it. There is no chat list and
 * no "New chat": the drawer shows the one thread the server calls the chat,
 * and every message goes there (the server picks it on each send, so a tab
 * can't drift to another one). The site only queues his messages and reads
 * the replies back (src/app/api/owner-agent/*); the Pi's bridge hands each
 * message to Hermes itself, so this chat and his texts reach the same agent.
 * Whatever Hermes changes goes straight to main and live, so there is no
 * preview or approval step here.
 *
 * He can send while Hermes is busy: the message shows "Queued" and runs after
 * the current one. Stop ends the running turn and marks the rest of the queue
 * "Not sent". It opens on the newest 80 messages, and "Show earlier messages"
 * pages back.
 *
 * It polls every 2 s while open on a visible tab and every 15 s otherwise
 * (closed, or the tab hidden), so the launcher's light still follows a
 * running job.
 */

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

// the messages URL for a chat
function messagesUrl(id: string, query = ""): string {
  return `/api/owner-agent/threads/${encodeURIComponent(id)}/messages${query}`;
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
  // the Pi's own reason, or "Not sent: you pressed Stop." from the site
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
  // the one chat, once known
  const [threadId, setThreadId] = React.useState<string | null>(null);
  const [thread, setThread] = React.useState<AgentThread | null>(null);
  const [messages, setMessages] = React.useState<AgentMessage[]>([]);
  // the first id of the first read: pages from "Show earlier messages" sit below it
  const [liveFrom, setLiveFrom] = React.useState(0);
  const [hasEarlier, setHasEarlier] = React.useState(false);
  const [loadingEarlier, setLoadingEarlier] = React.useState(false);
  // the first read is in, or there's no chat yet
  const [ready, setReady] = React.useState(false);
  const [draft, setDraft] = React.useState("");
  const [sending, setSending] = React.useState(false);
  const [stopping, setStopping] = React.useState(false);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [password, setPassword] = React.useState("");
  const [unlockError, setUnlockError] = React.useState<string | null>(null);
  const [unlocking, setUnlocking] = React.useState(false);
  const [now, setNow] = React.useState(() => Date.now());

  // what async results check against, so a late answer can't land in the wrong chat
  const threadRef = React.useRef<string | null>(null);
  const messagesRef = React.useRef<AgentMessage[]>([]);
  const liveFromRef = React.useRef(0);
  // the chat whose first read is in
  const loadedRef = React.useRef<string | null>(null);
  // bumps on every poll, and when a send or Stop lands, so an older poll's answer is dropped
  const pollRef = React.useRef(0);
  // the highest id a server read of this chat returned: polls never read from above it
  const seenTopRef = React.useRef(0);
  const earlierBusyRef = React.useRef(false);
  // polls in a row that came back as the bare 404 (signed out, or an auth blip)
  const missRef = React.useRef(0);
  // scrolling and focus
  const listRef = React.useRef<HTMLDivElement | null>(null);
  const stickRef = React.useRef(true);
  // a row's place on screen before older messages go in above it
  const anchorRef = React.useRef<{ node: Element; top: number } | null>(null);
  const earlierRef = React.useRef<HTMLButtonElement>(null);
  const inputRef = React.useRef<HTMLTextAreaElement>(null);
  const passwordRef = React.useRef<HTMLInputElement>(null);

  // replace the chat's messages
  const setChatMessages = (list: AgentMessage[]) => {
    messagesRef.current = list;
    setMessages(list);
  };

  // where the live part of the list starts
  const setLive = (from: number) => {
    liveFromRef.current = from;
    setLiveFrom(from);
  };

  // show this chat; `first` is the message just sent to it
  const adopt = (t: AgentThread, first: AgentMessage | null = null) => {
    setThread(t);
    if (threadRef.current === t.id) return;
    threadRef.current = t.id;
    loadedRef.current = null;
    seenTopRef.current = 0;
    setThreadId(t.id);
    setChatMessages(first ? [first] : []);
    setLive(0);
    setHasEarlier(false);
    setReady(first !== null);
    stickRef.current = true;
  };

  // forget the chat, so the next poll looks up the newest again
  const forgetChat = () => {
    threadRef.current = null;
    loadedRef.current = null;
    seenTopRef.current = 0;
    setThreadId(null);
    setThread(null);
    setChatMessages([]);
    setLive(0);
    setHasEarlier(false);
    setReady(false);
  };

  // forget everything read while unlocked
  const lockLocally = () => {
    setUnlocked(false);
    setWorker(null);
    forgetChat();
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
      // the chat's row is gone: the next poll finds the newest one
      forgetChat();
      if (!quiet) setNotice("That chat isn't there anymore. Try again.");
      return;
    }
    if (quiet) return;
    setNotice(
      r.error ??
        (r.status === 0 ? "Can't reach learnfrc.com. Check your connection." : "Something went wrong. Try again.")
    );
  };

  // the newest chat and the Pi's heartbeat, before a chat is known
  const loadNewest = async () => {
    const seq = ++pollRef.current;
    const r = await call<ThreadsResponse>("/api/owner-agent/threads");
    if (seq !== pollRef.current || threadRef.current !== null) return;
    if (!r.ok) return onFailure(r, true);
    missRef.current = 0;
    setWorker(r.data.worker);
    if (r.data.thread) adopt(r.data.thread);
    else setReady(true);
  };

  // the chat's newest page on the first read, then whatever changed since
  const loadMessages = async (id: string) => {
    const seq = ++pollRef.current;
    const fresh = loadedRef.current !== id;
    const after = fresh ? 0 : nextCursor(messagesRef.current, liveFromRef.current, seenTopRef.current);
    const r = await call<MessagesResponse>(messagesUrl(id, fresh ? "" : `?after=${after}`));
    if (seq !== pollRef.current || threadRef.current !== id) return;
    if (!r.ok) return onFailure(r, true);
    const { thread: t, messages: incoming, worker: w } = r.data;
    missRef.current = 0;
    const top = incoming.reduce((n, m) => Math.max(n, m.id), 0);
    if (fresh) {
      // a message sent while this read was out is newer than all of it
      loadedRef.current = id;
      seenTopRef.current = top;
      setChatMessages(mergeMessages(incoming, messagesRef.current.filter((m) => m.id > top)));
      setLive(incoming[0]?.id ?? 0);
      setHasEarlier(r.data.hasEarlier === true);
      setReady(true);
    } else {
      // with the cursor, so a reply the Pi deleted drops out too
      setChatMessages(mergeMessages(messagesRef.current, incoming, after));
      seenTopRef.current = Math.max(seenTopRef.current, top);
    }
    setThread(t);
    setWorker(w);
  };

  // one poll
  const tick = React.useEffectEvent(async () => {
    const id = threadRef.current;
    if (id) await loadMessages(id);
    else await loadNewest();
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
  }, [unlocked, gone, fast, threadId]);

  // the launcher's light
  const working = thread?.state === "working";
  React.useEffect(() => {
    onWorkingChange(working);
  }, [working, onWorkingChange]);

  // the scroll box opens at the bottom each time the drawer does
  const setListEl = React.useCallback((el: HTMLDivElement | null) => {
    listRef.current = el;
    if (!el) return;
    stickRef.current = true;
    el.scrollTop = el.scrollHeight;
  }, []);

  // older messages going in above don't move what's on screen; otherwise
  // follow the newest message, unless the owner scrolled up to read
  React.useLayoutEffect(() => {
    const el = listRef.current;
    const anchor = anchorRef.current;
    anchorRef.current = null;
    if (!el) return;
    if (anchor) {
      if (anchor.node.isConnected) el.scrollTop += anchor.node.getBoundingClientRect().top - anchor.top;
      return;
    }
    if (stickRef.current) el.scrollTop = el.scrollHeight;
  }, [messages, ready, hasEarlier]);

  const onScroll = () => {
    const el = listRef.current;
    if (el) stickRef.current = isNearBottom(el);
  };

  // older pages aren't polled, so only the live part decides Stop
  const [earlier, live] = splitAt(messages, liveFrom);
  const stopPending = live.some(
    (m) => m.role === "owner" && m.kind === "cancel" && (m.status === "queued" || m.status === "running")
  );
  const busy = chatBusy(thread?.state, live);
  const replying = live.some((m) => m.role === "agent" && m.status === "running");
  const workerOnline = worker?.online === true;
  const replied = repliedTo(messages);
  // the page as it's sent with a message
  const sentPath = cleanPagePath(pathname);

  // send the draft; it queues behind anything Hermes is still on
  const send = async () => {
    const sent = draft;
    const text = sent.trim();
    if (!text || sending) return;
    if (text.length > MAX_BODY) {
      setNotice(`Keep it under ${MAX_BODY.toLocaleString()} characters.`);
      return;
    }
    setSending(true);
    setNotice(null);
    // the server puts it in the one chat (or starts it) and says which that is
    const r = await call<{ thread: AgentThread; message: AgentMessage }>("/api/owner-agent/threads", "POST", {
      body: text,
      pagePath: sentPath,
    });
    if (r.ok) {
      const { thread: t, message } = r.data;
      // a poll that read before this landed would put the old rows back
      ++pollRef.current;
      if (threadRef.current === t.id) setChatMessages(mergeMessages(messagesRef.current, [message]));
      else adopt(t, message);
      // keep only what was typed while it was sending
      setDraft((d) => draftAfterSend(d, sent));
      stickRef.current = true;
    } else {
      onFailure(r, false);
    }
    setSending(false);
  };

  // stop the running turn; the server marks the rest of the queue not sent
  const stop = async () => {
    const id = threadRef.current;
    if (!id || stopping) return;
    setStopping(true);
    setNotice(null);
    const r = await call<CancelResponse>(`/api/owner-agent/threads/${encodeURIComponent(id)}/cancel`, "POST");
    if (r.ok) {
      const changed = [...(r.data.failed ?? []), ...(r.data.message ? [r.data.message] : [])];
      if (changed.length && threadRef.current === id) {
        // a poll that read before the Stop would put "Queued" back
        ++pollRef.current;
        setChatMessages(mergeMessages(messagesRef.current, changed));
      }
    } else if (r.status !== 409) {
      // 409: it already finished, which the next poll shows
      onFailure(r, false);
    }
    setStopping(false);
  };

  // the page of messages before the oldest one shown
  const loadEarlier = async () => {
    const id = threadRef.current;
    const oldest = messagesRef.current[0]?.id;
    if (!id || !oldest || earlierBusyRef.current) return;
    earlierBusyRef.current = true;
    setLoadingEarlier(true);
    const r = await call<MessagesResponse>(messagesUrl(id, `?before=${oldest}`));
    earlierBusyRef.current = false;
    setLoadingEarlier(false);
    if (threadRef.current !== id) return;
    if (!r.ok) return onFailure(r, false);
    const el = listRef.current;
    if (r.data.messages.length > 0) {
      // the top row now, to put it back in the same place once older ones are above it
      const node = el?.querySelector("li") ?? null;
      anchorRef.current = node ? { node, top: node.getBoundingClientRect().top } : null;
      setChatMessages(mergeMessages(messagesRef.current, r.data.messages));
    }
    const more = r.data.hasEarlier === true;
    setHasEarlier(more);
    // the button goes away with the last page, so keep focus in the chat
    if (!more && el && document.activeElement === earlierRef.current) el.focus({ preventScroll: true });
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

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
    if (!hasFinePointer() && !(e.metaKey || e.ctrlKey)) return;
    e.preventDefault();
    void send();
  };

  // one message in the list
  const row = (m: AgentMessage) => (
    <MessageRow key={m.id} m={m} workerOnline={workerOnline} replied={replied.has(m.id)} />
  );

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
              <p className="label mt-3 flex min-w-0 items-center gap-2">
                <Led on={worker !== null} pulse={worker?.busy === true} tone={workerOnline || !worker ? "go" : "stop"} size="sm" />
                <span className="truncate">{workerText(worker, now)}</span>
              </p>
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
          ) : (
            <div
              ref={setListEl}
              onScroll={onScroll}
              tabIndex={0}
              role="region"
              aria-label="Chat with Hermes"
              aria-busy={!ready || loadingEarlier}
              className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4"
            >
              {!ready ? (
                <p className="small">Loading messages</p>
              ) : messages.length === 0 ? (
                <div className="grid h-full place-content-center px-4 text-center">
                  <p className="font-display text-[20px] font-medium">Message Hermes</p>
                  <p className="small mx-auto mt-2 max-w-[34ch]">
                    It&apos;s the same Hermes you text, and it knows which page you&apos;re on.
                  </p>
                </div>
              ) : (
                <>
                  {hasEarlier && (
                    <div className="mb-5 flex justify-center">
                      <button
                        ref={earlierRef}
                        type="button"
                        className="btn btn--line btn--sm"
                        aria-disabled={loadingEarlier}
                        onClick={() => void loadEarlier()}
                      >
                        {loadingEarlier ? "Loading earlier messages" : "Show earlier messages"}
                      </button>
                    </div>
                  )}
                  {earlier.length > 0 && (
                    // outside the live log, so a page of old messages isn't read out as new
                    <ol aria-label="Earlier messages" className="mb-5 grid gap-5">
                      {earlier.map(row)}
                    </ol>
                  )}
                  {/* remade when the first read lands (liveFrom moves), so the history it
                      brings in under a message sent before it isn't read out as new */}
                  <div key={liveFrom} role="log" aria-label="Messages">
                    <ol className="grid gap-5">{live.map(row)}</ol>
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
                  </div>
                </>
              )}
            </div>
          )}

          {notice && !gone && (
            <p className="error flex-none px-5 pt-3" role="alert">
              {notice}
            </p>
          )}

          {unlocked && !gone && (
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
                <div className="flex flex-none items-center gap-2">
                  {busy && (
                    <button
                      type="button"
                      className="btn btn--danger btn--sm"
                      onClick={() => void stop()}
                      disabled={stopping || stopPending}
                    >
                      {stopPending ? "Stopping" : "Stop"}
                    </button>
                  )}
                  <button type="submit" className="btn btn--go btn--sm" disabled={sending || !draft.trim()}>
                    Send
                  </button>
                </div>
              </div>
            </form>
          )}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
