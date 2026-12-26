import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type TouchEvent,
} from "react";
import {
  Flag,
  Heart,
  MessageCircle,
  MoreHorizontal,
  Send,
  Smile,
  X,
} from "lucide-react";
import { useModerationStore } from "@/store/useModerationStore";
import { useNavigationStore } from "@/store/useNavigationStore";
import {
  getTotalCommentsCount,
  useVideoCommentsStore,
} from "@/store/useVideoCommentsStore";
import type {
  ReplyingToTarget,
  VideoCommentSheetProps,
} from "@/types/videoComments";

const QUICK_EMOJIS = [
  "❤️",
  "✨",
  "🔥",
  "😍",
  "🙌",
  "💧",
  "☀️",
  "👏",
  "💯",
  "🥹",
];

const EMPTY_COMMENTS: never[] = [];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function formatTimeAgo(timestamp: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSec < 45) return "Just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  const diffWeek = Math.floor(diffDay / 7);
  return `${diffWeek}w ago`;
}

function InitialAvatar({
  name,
  size = "md",
  highlight = false,
}: {
  name: string;
  size?: "sm" | "md";
  highlight?: boolean;
}) {
  const dims = size === "sm" ? "w-7 h-7 text-[10px]" : "w-9 h-9 text-[12px]";
  return (
    <span
      aria-hidden="true"
      className={`${dims} rounded-full shrink-0 flex items-center justify-center font-bold tracking-tight select-none ${
        highlight
          ? "bg-[#FEE2E2] text-[#B91C1C]"
          : "bg-[#F3F4F6] text-[#374151] border border-[#E5E7EB]"
      }`}
    >
      {getInitials(name)}
    </span>
  );
}

export function VideoCommentSheet({
  videoId,
  currentUserId,
  currentUserName,
  open,
  onClose,
}: VideoCommentSheetProps) {
  const [draft, setDraft] = useState("");
  const [replyTarget, setReplyTarget] = useState<ReplyingToTarget | null>(null);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [openMenuCommentId, setOpenMenuCommentId] = useState<string | null>(
    null,
  );
  const [mounted, setMounted] = useState(open);
  const [visible, setVisible] = useState(false);
  const [dragY, setDragY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);
  const listScrollRef = useRef<HTMLDivElement>(null);
  const prevOpenRef = useRef(open);
  const swipeStateRef = useRef<{
    active: boolean;
    fromHandle: boolean;
    startY: number;
    startTime: number;
  }>({
    active: false,
    fromHandle: false,
    startY: 0,
    startTime: 0,
  });

  const commentsVideoId = useNavigationStore((s) => s.commentsVideoId);
  const openCommentsNav = useNavigationStore((s) => s.openComments);
  const closeCommentsNav = useNavigationStore((s) => s.closeComments);

  const openReportSheet = useModerationStore((s) => s.openReportSheet);
  const removedContentIds = useModerationStore((s) => s.removedContentIds);

  const comments = useVideoCommentsStore(
    (state) => state.commentsByVideo[videoId] ?? EMPTY_COMMENTS,
  );
  const loadComments = useVideoCommentsStore((state) => state.loadComments);
  const addComment = useVideoCommentsStore((state) => state.addComment);
  const addReply = useVideoCommentsStore((state) => state.addReply);
  const toggleLike = useVideoCommentsStore((state) => state.toggleLike);

  const sortedComments = useMemo(
    () => [...comments].sort((a, b) => b.createdAt - a.createdAt),
    [comments],
  );
  const totalCount = useMemo(
    () => getTotalCommentsCount(sortedComments),
    [sortedComments],
  );

  // Animate sheet mount/unmount smoothly (280ms)
  useEffect(() => {
    if (open) void loadComments(videoId);
  }, [open, videoId, loadComments]);

  useEffect(() => {
    if (open) {
      setMounted(true);
      setDragY(0);
      setIsDragging(false);
      const raf = window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => {
          setVisible(true);
        });
      });
      return () => window.cancelAnimationFrame(raf);
    } else {
      setVisible(false);
      setDragY(0);
      setIsDragging(false);
      const timer = window.setTimeout(() => {
        setMounted(false);
      }, 280);
      return () => window.clearTimeout(timer);
    }
  }, [open]);

  const prevCommentsVideoIdRef = useRef(commentsVideoId);

  // Sync open/close with Zustand navigation stack so Back closes comments sheet first
  useEffect(() => {
    if (open && !prevOpenRef.current) {
      openCommentsNav(videoId);
    } else if (!open && prevOpenRef.current) {
      if (useNavigationStore.getState().commentsVideoId === videoId) {
        closeCommentsNav();
      }
    }
    prevOpenRef.current = open;
  }, [open, videoId, openCommentsNav, closeCommentsNav]);

  useEffect(() => {
    const wasThisVideoOpen = prevCommentsVideoIdRef.current === videoId;
    prevCommentsVideoIdRef.current = commentsVideoId;
    if (open && wasThisVideoOpen && commentsVideoId === null) {
      // Closed externally via Android/browser Back gesture
      onClose();
    }
  }, [commentsVideoId, open, videoId, onClose]);

  const requestClose = useCallback(() => {
    setVisible(false);
    setDragY(0);
    setIsDragging(false);
    if (useNavigationStore.getState().commentsVideoId === videoId) {
      closeCommentsNav();
    }
    onClose();
  }, [closeCommentsNav, onClose, videoId]);

  useEffect(() => {
    if (!open) {
      setReplyTarget(null);
      setEmojiOpen(false);
      return;
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        requestClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, requestClose]);

  useEffect(() => {
    setReplyTarget(null);
    setEmojiOpen(false);
    setOpenMenuCommentId(null);
    setDraft("");
  }, [videoId]);

  const handleTouchStart = (
    e: TouchEvent<HTMLElement>,
    fromHandle: boolean,
  ) => {
    if (e.touches.length !== 1) return;
    if (!fromHandle && (listScrollRef.current?.scrollTop ?? 0) > 2) {
      return;
    }
    swipeStateRef.current = {
      active: true,
      fromHandle,
      startY: e.touches[0].clientY,
      startTime: performance.now(),
    };
  };

  const handleTouchMove = (e: TouchEvent<HTMLElement>) => {
    const state = swipeStateRef.current;
    if (!state.active || e.touches.length !== 1) return;
    const dy = e.touches[0].clientY - state.startY;
    if (dy <= 0) {
      if (isDragging) setDragY(0);
      return;
    }
    if (!state.fromHandle && (listScrollRef.current?.scrollTop ?? 0) > 2) {
      state.active = false;
      setIsDragging(false);
      setDragY(0);
      return;
    }
    setIsDragging(true);
    setDragY(dy);
  };

  const handleTouchEnd = () => {
    const state = swipeStateRef.current;
    if (!state.active) return;
    state.active = false;
    setIsDragging(false);

    const elapsed = Math.max(1, performance.now() - state.startTime);
    const velocity = dragY / elapsed;
    if (dragY > 96 || (dragY > 42 && velocity > 0.35)) {
      requestClose();
    } else {
      setDragY(0);
    }
  };

  if (!mounted) return null;

  const focusInput = () => {
    window.requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
  };

  const handleReplyClick = (parentCommentId: string, authorName: string) => {
    setReplyTarget({ parentCommentId, authorName });
    focusInput();
  };

  const handleInsertEmoji = (emoji: string) => {
    setDraft((prev) => `${prev}${emoji}`);
    focusInput();
  };

  const handleSubmit = (e?: FormEvent) => {
    if (e) e.preventDefault();
    const clean = draft.trim();
    if (!clean) return;

    if (replyTarget) {
      addReply(videoId, replyTarget.parentCommentId, {
        authorId: currentUserId,
        authorName: currentUserName,
        text: clean,
      });
      setReplyTarget(null);
    } else {
      addComment(videoId, {
        authorId: currentUserId,
        authorName: currentUserName,
        text: clean,
      });
    }

    setDraft("");
    setEmojiOpen(false);
  };

  const dragProgress = Math.min(1, dragY / 360);
  const backdropOpacity = visible ? Math.max(0, 0.5 * (1 - dragProgress)) : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center"
      role="dialog"
      aria-modal="true"
      aria-label="Comments"
      onClick={requestClose}
    >
      <div
        aria-hidden="true"
        style={{
          opacity: backdropOpacity,
          transition: isDragging
            ? "none"
            : "opacity 280ms cubic-bezier(0.22, 1, 0.36, 1)",
        }}
        className="absolute inset-0 bg-black backdrop-blur-[1px]"
      />
      <section
        onClick={(e) => e.stopPropagation()}
        onTouchStart={(e) => handleTouchStart(e, false)}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchEnd}
        style={{
          transform: visible
            ? `translate3d(0, ${dragY}px, 0)`
            : "translate3d(0, 100%, 0)",
          transition: isDragging
            ? "none"
            : "transform 280ms cubic-bezier(0.22, 1, 0.36, 1)",
          willChange: "transform",
        }}
        className="relative z-10 w-full max-w-[480px] h-[75dvh] rounded-t-[24px] bg-white text-[#111111] shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Drag Handle */}
        <div
          onTouchStart={(e) => {
            e.stopPropagation();
            handleTouchStart(e, true);
          }}
          className="pt-2.5 pb-1 flex justify-center shrink-0 touch-none"
        >
          <span className="w-10 h-1 rounded-full bg-[#E5E7EB]" />
        </div>

        {/* Header */}
        <header
          onTouchStart={(e) => {
            e.stopPropagation();
            handleTouchStart(e, true);
          }}
          className="px-4 pb-3 pt-1 flex items-center justify-between border-b border-[#F3F4F6] shrink-0 touch-none"
        >
          <span className="w-10" aria-hidden="true" />
          <h2 className="text-[14px] font-bold text-[#111111] tabular-nums">
            {totalCount} {totalCount === 1 ? "comment" : "comments"}
          </h2>
          <button
            type="button"
            onClick={requestClose}
            aria-label="Close comments"
            className="w-11 h-11 -mr-2 rounded-full flex items-center justify-center text-[#6B7280] hover:bg-[#F3F4F6] hover:text-[#111111] transition-colors cursor-pointer"
          >
            <X size={20} />
          </button>
        </header>

        {/* Scrollable Comments List (Newest First) */}
        <div ref={listScrollRef} className="flex-1 overflow-y-auto px-4 py-3 space-y-4">
          {sortedComments.length === 0 ? (
            <div className="h-full min-h-[200px] flex flex-col items-center justify-center text-center px-6 space-y-2">
              <span className="w-12 h-12 rounded-full bg-[#F3F4F6] text-[#6B7280] flex items-center justify-center">
                <MessageCircle size={22} />
              </span>
              <p className="text-[14px] font-semibold text-[#111111]">
                No comments yet
              </p>
              <p className="text-[13px] text-[#6B7280]">
                Start the conversation about this routine.
              </p>
            </div>
          ) : (
            sortedComments
              .filter((comment) => !removedContentIds[comment.id])
              .map((comment) => {
                const likedByMe = comment.likedBy.includes(currentUserId);
                const likeCount = comment.likedBy.length;
                const isOwnComment = comment.authorId === currentUserId;
                const commentMenuOpen = openMenuCommentId === comment.id;

                return (
                  <div key={comment.id} className="space-y-2.5">
                    {/* Top-Level Comment */}
                    <div className="flex items-start gap-2.5">
                      <InitialAvatar
                        name={comment.authorName}
                        highlight={isOwnComment}
                      />

                      <div className="flex-1 min-w-0 space-y-1">
                        <p className="text-[12.5px] font-semibold text-[#374151] truncate">
                          {comment.authorName}
                        </p>
                        <p className="text-[14px] leading-snug text-[#111111] break-words">
                          {comment.text}
                        </p>
                        <div className="flex items-center gap-3.5 pt-0.5 text-[12px] text-[#6B7280]">
                          <span className="tabular-nums">
                            {formatTimeAgo(comment.createdAt)}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              handleReplyClick(comment.id, comment.authorName)
                            }
                            className="font-semibold text-[#4B5563] hover:text-[#B91C1C] cursor-pointer py-0.5"
                          >
                            Reply
                          </button>
                        </div>
                      </div>

                      <div className="flex items-start gap-0.5 shrink-0">
                        {!isOwnComment ? (
                          <div className="relative">
                            <button
                              type="button"
                              aria-label={`Comment options for ${comment.authorName}`}
                              aria-expanded={commentMenuOpen}
                              onClick={() =>
                                setOpenMenuCommentId(
                                  commentMenuOpen ? null : comment.id,
                                )
                              }
                              className="w-8 h-8 rounded-full flex items-center justify-center text-[#9CA3AF] hover:text-[#111111] hover:bg-[#F3F4F6] cursor-pointer"
                            >
                              <MoreHorizontal size={15} />
                            </button>

                            {commentMenuOpen ? (
                              <div className="absolute right-0 mt-1 w-32 rounded-[12px] bg-white border border-[#E5E7EB] shadow-lg py-1 z-30">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuCommentId(null);
                                    openReportSheet({
                                      targetId: comment.id,
                                      targetType: "comment",
                                      creatorId: comment.authorId,
                                      creatorName: comment.authorName,
                                      creatorHandle: `@${comment.authorName.toLowerCase().replace(/[^a-z0-9]+/g, ".")}`,
                                      contentPreview: comment.text,
                                      fullContent: comment.text,
                                      contextLabel: "Comment on video",
                                    });
                                  }}
                                  className="w-full px-3 py-2 text-left text-[12.5px] font-semibold text-[#B91C1C] hover:bg-[#FEF2F2] flex items-center gap-2 cursor-pointer"
                                >
                                  <Flag size={13} />
                                  <span>Report</span>
                                </button>
                              </div>
                            ) : null}
                          </div>
                        ) : null}

                        <button
                          type="button"
                          onClick={() =>
                            toggleLike(videoId, comment.id, currentUserId)
                          }
                          aria-label={
                            likedByMe ? "Unlike comment" : "Like comment"
                          }
                          aria-pressed={likedByMe}
                          className="min-w-[40px] min-h-[40px] -mr-1.5 flex flex-col items-center justify-center gap-0.5 cursor-pointer shrink-0 group"
                        >
                          <Heart
                            size={17}
                            className={
                              likedByMe
                                ? "fill-[#B91C1C] text-[#B91C1C]"
                                : "text-[#9CA3AF] group-hover:text-[#B91C1C]"
                            }
                          />
                          <span
                            className={`text-[11px] font-medium tabular-nums ${
                              likedByMe ? "text-[#B91C1C]" : "text-[#6B7280]"
                            }`}
                          >
                            {likeCount}
                          </span>
                        </button>
                      </div>
                    </div>

                    {/* Indented Replies (Strictly 1 Level) */}
                    {comment.replies.filter((r) => !removedContentIds[r.id])
                      .length > 0 ? (
                      <div className="pl-11 space-y-2.5">
                        {comment.replies
                          .filter((r) => !removedContentIds[r.id])
                          .map((reply) => {
                            const replyLikedByMe =
                              reply.likedBy.includes(currentUserId);
                            const replyLikeCount = reply.likedBy.length;
                            const isOwnReply =
                              reply.authorId === currentUserId;
                            const replyMenuOpen =
                              openMenuCommentId === reply.id;

                            return (
                              <div
                                key={reply.id}
                                className="flex items-start gap-2.5 rounded-[14px] bg-[#F9FAFB] px-2.5 py-2"
                              >
                                <InitialAvatar
                                  name={reply.authorName}
                                  size="sm"
                                  highlight={isOwnReply}
                                />

                                <div className="flex-1 min-w-0 space-y-0.5">
                                  <p className="text-[12px] font-semibold text-[#374151] truncate">
                                    {reply.authorName}
                                  </p>
                                  <p className="text-[13.5px] leading-snug text-[#111111] break-words">
                                    {reply.text}
                                  </p>
                                  <div className="flex items-center gap-3 pt-0.5 text-[11.5px] text-[#6B7280]">
                                    <span className="tabular-nums">
                                      {formatTimeAgo(reply.createdAt)}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleReplyClick(
                                          comment.id,
                                          reply.authorName,
                                        )
                                      }
                                      className="font-semibold text-[#4B5563] hover:text-[#B91C1C] cursor-pointer py-0.5"
                                    >
                                      Reply
                                    </button>
                                  </div>
                                </div>

                                <div className="flex items-start gap-0.5 shrink-0">
                                  {!isOwnReply ? (
                                    <div className="relative">
                                      <button
                                        type="button"
                                        aria-label={`Reply options for ${reply.authorName}`}
                                        aria-expanded={replyMenuOpen}
                                        onClick={() =>
                                          setOpenMenuCommentId(
                                            replyMenuOpen ? null : reply.id,
                                          )
                                        }
                                        className="w-7 h-7 rounded-full flex items-center justify-center text-[#9CA3AF] hover:text-[#111111] hover:bg-white cursor-pointer"
                                      >
                                        <MoreHorizontal size={14} />
                                      </button>

                                      {replyMenuOpen ? (
                                        <div className="absolute right-0 mt-1 w-32 rounded-[12px] bg-white border border-[#E5E7EB] shadow-lg py-1 z-30">
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setOpenMenuCommentId(null);
                                              openReportSheet({
                                                targetId: reply.id,
                                                targetType: "comment",
                                                creatorId: reply.authorId,
                                                creatorName: reply.authorName,
                                                creatorHandle: `@${reply.authorName.toLowerCase().replace(/[^a-z0-9]+/g, ".")}`,
                                                contentPreview: reply.text,
                                                fullContent: reply.text,
                                                contextLabel:
                                                  "Reply on video comment",
                                              });
                                            }}
                                            className="w-full px-3 py-2 text-left text-[12.5px] font-semibold text-[#B91C1C] hover:bg-[#FEF2F2] flex items-center gap-2 cursor-pointer"
                                          >
                                            <Flag size={13} />
                                            <span>Report</span>
                                          </button>
                                        </div>
                                      ) : null}
                                    </div>
                                  ) : null}

                                  <button
                                    type="button"
                                    onClick={() =>
                                      toggleLike(
                                        videoId,
                                        reply.id,
                                        currentUserId,
                                        comment.id,
                                      )
                                    }
                                    aria-label={
                                      replyLikedByMe
                                        ? "Unlike reply"
                                        : "Like reply"
                                    }
                                    aria-pressed={replyLikedByMe}
                                    className="min-w-[36px] min-h-[36px] -mr-1 flex flex-col items-center justify-center gap-0.5 cursor-pointer shrink-0 group"
                                  >
                                    <Heart
                                      size={15}
                                      className={
                                        replyLikedByMe
                                          ? "fill-[#B91C1C] text-[#B91C1C]"
                                          : "text-[#9CA3AF] group-hover:text-[#B91C1C]"
                                      }
                                    />
                                    <span
                                      className={`text-[10.5px] font-medium tabular-nums ${
                                        replyLikedByMe
                                          ? "text-[#B91C1C]"
                                          : "text-[#6B7280]"
                                      }`}
                                    >
                                      {replyLikeCount}
                                    </span>
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                      </div>
                    ) : null}
                  </div>
                );
              })
          )}
        </div>

        {/* Bottom Docked Reply Context + Emoji Tray + Input Bar */}
        <div className="border-t border-[#F3F4F6] bg-white px-4 pt-2.5 pb-4 space-y-2 shrink-0">
          {replyTarget ? (
            <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-[12px] bg-[#F3F4F6] text-[12px]">
              <span className="text-[#374151] font-medium truncate">
                Replying to{" "}
                <strong className="font-semibold text-[#B91C1C]">
                  @{replyTarget.authorName}
                </strong>
              </span>
              <button
                type="button"
                onClick={() => setReplyTarget(null)}
                aria-label="Cancel reply"
                className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#6B7280] hover:text-[#111111] cursor-pointer shrink-0"
              >
                <span>Cancel</span>
                <X size={13} />
              </button>
            </div>
          ) : null}

          {emojiOpen ? (
            <div
              role="region"
              aria-label="Emoji picker"
              className="flex items-center justify-between gap-1 px-2.5 py-2 rounded-[16px] bg-[#F3F4F6]"
            >
              {QUICK_EMOJIS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => handleInsertEmoji(emoji)}
                  className="w-8 h-8 rounded-full hover:bg-white text-[18px] flex items-center justify-center transition-transform hover:scale-110 cursor-pointer"
                >
                  {emoji}
                </button>
              ))}
            </div>
          ) : null}

          <form onSubmit={handleSubmit} className="flex items-center gap-2.5">
            <InitialAvatar name={currentUserName} highlight />

            <div className="flex-1 flex items-center gap-1.5 rounded-full bg-[#F3F4F6] pl-4 pr-1.5 py-1 border border-transparent focus-within:border-[#B91C1C]/35 transition-colors">
              <input
                ref={inputRef}
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder={
                  replyTarget
                    ? `Reply to @${replyTarget.authorName}...`
                    : "Add comment..."
                }
                className="flex-1 min-w-0 bg-transparent py-1.5 text-[14px] text-[#111111] placeholder:text-[#6B7280] outline-none"
              />

              <button
                type="button"
                onClick={() => setEmojiOpen((v) => !v)}
                aria-label="Toggle emoji tray"
                aria-expanded={emojiOpen}
                className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                  emojiOpen
                    ? "bg-white text-[#B91C1C]"
                    : "text-[#6B7280] hover:text-[#111111]"
                }`}
              >
                <Smile size={19} />
              </button>

              <button
                type="submit"
                disabled={!draft.trim()}
                aria-label="Send comment"
                className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors shrink-0 ${
                  draft.trim()
                    ? "bg-[#B91C1C] hover:bg-[#991B1B] text-white cursor-pointer"
                    : "bg-[#E5E7EB] text-[#9CA3AF] cursor-not-allowed"
                }`}
              >
                <Send size={16} />
              </button>
            </div>
          </form>
        </div>
      </section>
    </div>
  );
}
