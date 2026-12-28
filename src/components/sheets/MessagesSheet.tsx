import { useEffect, useRef, useState } from "react";
import { ArrowLeft, MessageSquare } from "lucide-react";
import { SafeImage } from "@/components/ui/Primitives";
import { MOCK_MESSAGE_THREADS, type MessageThread } from "@/data/runtimeData";
import { useUnmaskStore } from "@/store/useUnmaskStore";

function initialsFor(name: string) {
  return (
    name
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || "U"
  );
}

function unreadCount(thread: MessageThread) {
  const count = Number(thread.unreadCount ?? (thread.unread ? 1 : 0));
  return Number.isFinite(count) && count > 0 ? count : 0;
}

function formatUnread(count: number) {
  return count > 99 ? "99+" : String(count);
}

function formatMessageTime(value: unknown) {
  if (typeof value !== "string" || !value.trim()) return "";
  const raw = value.trim();
  if (/^(now|just now)$/i.test(raw)) return "now";
  if (/^\d+[mhwd]$/i.test(raw)) return raw.toLowerCase();
  if (/^\d+\s*(minutes?|hours?|days?|weeks?)$/i.test(raw)) {
    const match = raw.match(/\d+/);
    const amount = match ? Number(match[0]) : 0;
    if (/minute/i.test(raw)) return amount < 1 ? "now" : `${amount}m`;
    if (/hour/i.test(raw)) return `${amount}h`;
    if (/day/i.test(raw)) return `${amount}d`;
    return `${amount}w`;
  }

  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return raw;

  const diffMs = Date.now() - date.getTime();
  const minute = 60_000;
  const hour = 60 * minute;
  const day = 24 * hour;
  const week = 7 * day;

  if (diffMs < minute) return "now";
  if (diffMs < hour) return `${Math.floor(diffMs / minute)}m`;
  if (diffMs < day) return `${Math.floor(diffMs / hour)}h`;
  if (diffMs < week) return `${Math.floor(diffMs / day)}d`;
  if (diffMs < 5 * week) return `${Math.floor(diffMs / week)}w`;

  const sameYear = date.getFullYear() === new Date().getFullYear();
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    ...(sameYear ? {} : { year: "numeric" }),
  }).format(date);
}

function previewFor(thread: MessageThread) {
  const type = String(thread.lastMessageType ?? thread.messageType ?? "").toLowerCase();
  const deleted = Boolean(thread.deleted ?? thread.lastMessageDeleted);
  if (deleted) return "Message deleted";

  if (type === "image" || type === "photo" || type === "media" || type === "attachment") {
    const count = Number(thread.mediaCount ?? thread.attachmentCount ?? 1);
    return count > 1 ? "Photos" : "Photo";
  }
  if (type === "post") return "Shared a post";
  if (type === "product") return "Shared a product";
  if (type === "routine") return "Shared a routine";
  if (type === "journey") return "Shared a journey";
  if (type && type !== "text") return "Shared something";

  const text = String(thread.lastMessageText ?? thread.lastMessage ?? "").trim();
  if (text) {
    const sentByViewer = Boolean(thread.lastMessageByViewer ?? thread.isMine);
    return sentByViewer && !/^You:\\s/i.test(text) ? `You: ${text}` : text;
  }

  const firstName = String(thread.name ?? "them").trim().split(/\s+/)[0] || "them";
  return `Say hi to ${firstName}`;
}

export function MessagesSheet() {
  const open = useUnmaskStore((s) => s.messagesOpen);
  const setOpen = useUnmaskStore((s) => s.setMessagesOpen);
  const setRoute = useUnmaskStore((s) => s.setRoute);

  const [threads, setThreads] = useState<MessageThread[]>(MOCK_MESSAGE_THREADS);
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");
  const [scrolled, setScrolled] = useState(false);
  const listRef = useRef<HTMLDivElement | null>(null);
  const historyEntryRef = useRef(false);
  const returnScrollYRef = useRef(0);
  const previousBodyOverflowRef = useRef("");

  const activeThread = threads.find((t) => t.id === activeThreadId);

  useEffect(() => {
    if (!open) return;

    returnScrollYRef.current = window.scrollY;
    previousBodyOverflowRef.current = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    window.history.pushState({ ...(window.history.state ?? {}), unmaskMessages: true }, "", window.location.href);
    historyEntryRef.current = true;

    const onPopState = () => {
      historyEntryRef.current = false;
      setActiveThreadId(null);
      setOpen(false);
      window.setTimeout(() => window.scrollTo(0, returnScrollYRef.current), 0);
    };

    window.addEventListener("popstate", onPopState);
    return () => {
      window.removeEventListener("popstate", onPopState);
      document.body.style.overflow = previousBodyOverflowRef.current;
    };
  }, [open, setOpen]);

  useEffect(() => {
    if (!open) return;
    setScrolled(false);
    listRef.current?.scrollTo({ top: 0, behavior: "auto" });
  }, [open]);

  const closeMessages = () => {
    setActiveThreadId(null);
    setOpen(false);
    window.setTimeout(() => window.scrollTo(0, returnScrollYRef.current), 0);
    if (historyEntryRef.current) {
      historyEntryRef.current = false;
      window.history.back();
    }
  };

  const handleSend = () => {
    if (!replyText.trim() || !activeThreadId) return;
    const text = replyText.trim();
    setThreads((prev) =>
      prev.map((t) =>
        t.id === activeThreadId
          ? { ...t, lastMessage: `You: ${text}`, timeAgo: "Just now", unread: false }
          : t,
      ),
    );
    setReplyText("");
  };

  if (!open) return null;

  const hasThreads = threads.length > 0;

  return (
    <div
      className="fixed inset-0 z-[60] h-[100dvh] bg-[var(--bg)] text-[var(--text)] pt-[env(safe-area-inset-top)] unmask-messages-screen"
      role="dialog"
      aria-modal="true"
      aria-label="Messages"
    >
      <div className="flex h-full min-h-0 flex-col">
        <header
          className={`sticky top-0 z-20 h-14 shrink-0 bg-[var(--bg)] transition-[border-color] duration-150 motion-reduce:transition-none ${
            scrolled ? "border-b border-[var(--border)]" : "border-b border-transparent"
          }`}
        >
          <div className="grid h-full grid-cols-[44px_1fr_44px] items-center px-2">
            <button
              type="button"
              onClick={activeThread ? () => setActiveThreadId(null) : closeMessages}
              aria-label="Back"
              className="flex h-11 w-11 items-center justify-center text-[var(--text)] cursor-pointer rounded-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tag)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg)]"
            >
              <ArrowLeft size={24} strokeWidth={2} />
            </button>
            <h1 className="truncate text-center text-[20px] font-bold leading-6 text-[var(--text)]">
              Messages
            </h1>
            <span aria-hidden="true" className="h-11 w-11" />
          </div>
        </header>

        <main
          ref={listRef}
          onScroll={(event) => setScrolled(event.currentTarget.scrollTop > 4)}
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-[calc(24px+env(safe-area-inset-bottom,0px))]"
        >
          {activeThread ? (
            <div className="space-y-4 p-4">
              <div className="flex items-center gap-3 pb-3 border-b border-[var(--border)]">
                <button
                  type="button"
                  onClick={() => setActiveThreadId(null)}
                  aria-label="Back to messages"
                  className="flex h-11 w-11 items-center justify-center text-[var(--text)] cursor-pointer rounded-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tag)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg)]"
                >
                  <ArrowLeft size={18} />
                </button>
                {activeThread.avatar ? (
                  <SafeImage
                    src={activeThread.avatar}
                    alt={activeThread.name}
                    className="h-9 w-9 shrink-0 rounded-full object-cover border border-[var(--border)]"
                  />
                ) : (
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--rose-bg)] text-[var(--tag)] text-[12px] font-semibold">
                    {initialsFor(activeThread.name)}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] font-bold text-[var(--text)]">
                    {activeThread.name}
                  </p>
                  <p className="truncate text-[12px] text-[var(--text-2)]">
                    @{activeThread.handle}
                  </p>
                </div>
              </div>

              <div className="min-h-[180px] max-h-[260px] space-y-3 overflow-y-auto py-4">
                <div className="flex items-start gap-2.5">
                  {activeThread.avatar ? (
                    <SafeImage
                      src={activeThread.avatar}
                      alt={activeThread.name}
                      className="mt-0.5 h-7 w-7 shrink-0 rounded-full object-cover"
                    />
                  ) : (
                    <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--rose-bg)] text-[var(--tag)] text-[10px] font-semibold">
                      {initialsFor(activeThread.name)}
                    </div>
                  )}
                  <div className="max-w-[82%] rounded-[16px] border border-[var(--border)] bg-[var(--surface)] p-3 text-[13.5px] text-[var(--text)]">
                    {activeThread.lastMessage}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 border-t border-[var(--border)] pt-2">
                <input
                  type="text"
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleSend();
                  }}
                  placeholder={`Reply to ${activeThread.name}...`}
                  className="h-11 min-w-0 flex-1 rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 text-[14px] text-[var(--text)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--tag)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg)]"
                />
                <button
                  type="button"
                  onClick={handleSend}
                  aria-label="Send message"
                  className="h-11 w-11 shrink-0 rounded-full bg-[var(--brand)] text-white flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tag)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg)]"
                >
                  <span aria-hidden="true">↑</span>
                </button>
              </div>
            </div>
          ) : (
            <div>
              {hasThreads ? (
                <div className="space-y-0">
                  {threads.map((thread) => {
                    const count = unreadCount(thread);
                    const preview = previewFor(thread);
                    const time = formatMessageTime(thread.lastMessageAt ?? thread.timeAgo);
                    const muted = Boolean(thread.muted);
                    return (
                      <button
                        key={thread.id}
                        type="button"
                        onClick={() => setActiveThreadId(thread.id)}
                        aria-label={`Conversation with ${thread.name}, last message: ${preview}${time ? `, ${time}` : ""}${count ? `, ${count} unread` : ""}`}
                        className="flex min-h-[72px] w-full items-center gap-3 px-4 py-2 text-left cursor-pointer transition-colors duration-150 hover:bg-[var(--fill)] active:bg-[var(--fill)]/50 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--tag)]"
                      >
                        <div className="shrink-0">
                          {thread.avatar ? (
                            <SafeImage
                              src={thread.avatar}
                              alt={thread.name}
                              className="h-14 w-14 rounded-full border border-[var(--border)] object-cover"
                            />
                          ) : (
                            <div className="flex h-14 w-14 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--rose-bg)] text-[var(--tag)] text-[18px] font-semibold">
                              {initialsFor(thread.name)}
                            </div>
                          )}
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex min-w-0 items-center gap-1">
                            <p className={`truncate text-[16px] font-semibold text-[var(--text)]${count ? " font-semibold" : ""}`}>
                              {thread.name}
                            </p>
                            {thread.verified ? (
                              <span aria-label="Verified" className="shrink-0 text-[14px] text-[var(--text-2)]">
                                ✓
                              </span>
                            ) : null}
                            {muted ? (
                              <span aria-hidden="true" className="ml-1 shrink-0 text-[14px] text-[var(--text-2)]">
                                ♧
                              </span>
                            ) : null}
                          </div>
                          <div className="mt-0.5 flex min-w-0 items-center gap-1 text-[15px] leading-5">
                            <span className={`min-w-0 truncate ${count ? "font-semibold text-[var(--text)]" : "font-normal text-[var(--text-2)]"}`}>
                              {preview}
                            </span>
                            {time ? (
                              <span className="shrink-0 whitespace-nowrap text-[14px] text-[var(--text-2)]">
                                · {time}
                              </span>
                            ) : null}
                          </div>
                        </div>

                        {count ? (
                          <span
                            className="mr-0 flex h-5 min-w-5 shrink-0 items-center justify-center rounded-[10px] bg-[var(--brand)] px-1.5 text-[12px] font-semibold leading-none text-white"
                            aria-label={`${count} unread`}
                          >
                            {formatUnread(count)}
                          </span>
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="flex min-h-[calc(100dvh-56px)] flex-col items-center justify-center px-6 pb-10 pt-12 text-center">
                  <div className="flex h-20 w-20 items-center justify-center rounded-full bg-[var(--rose-bg)] text-[var(--tag)]">
                    <MessageSquare size={36} strokeWidth={1.7} />
                  </div>
                  <h2 className="mt-4 text-[17px] font-semibold text-[var(--text)]">
                    No messages yet
                  </h2>
                  <p className="mt-1.5 max-w-[280px] text-[14px] leading-5 text-[var(--text-2)]">
                    Direct conversations with creators and Circle members will show up here.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      closeMessages();
                      setRoute("discover");
                    }}
                    className="mt-4 min-h-11 rounded-[22px] bg-[var(--brand)] px-6 text-[15px] font-semibold text-white cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tag)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg)]"
                  >
                    Find people
                  </button>
                </div>
              )}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
