import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Bookmark,
  Camera,
  Check,
  EyeOff,
  Flag,
  Heart,
  Image as ImageIcon,
  MessageSquare,
  MoreHorizontal,
  Share2,
} from "lucide-react";
import { AuthorAvatar, SafeImage } from "@/components/ui/Primitives";
import { PostAttachmentSkeleton, PostBodyText, PostTagStack } from "@/components/posts/TagVisuals";
import { AskAndExperienceFlow } from "@/components/sheets/AskAndExperienceFlow";
import {
  answerCommunityPost,
  fetchCommunityPost,
  reactToCommunityPost,
  type CommunityPostRecord,
  type ResolvedTag,
} from "@/services/communityPostService";
import { formatPostTimeAgo, postAudienceLabel, sharedSkinChip, usedDurationChip } from "@/services/communityPostRules";
import { useUnmaskStore } from "@/store/useUnmaskStore";
import { CirclePostMediaGrid } from "@/components/circles/CirclePostMediaGrid";
import { hashtagLabel } from "@/lib/tagLabel";
import { navigateToJourney } from "@/lib/circleJourneyNavigation";

export function CommunityFeedCard({ post }: { post: CommunityPostRecord }) {
  const navigateContext = useUnmaskStore((s) => s.navigateContext);
  const [liked, setLiked] = useState(false);
  const [likeCount, setLikeCount] = useState(post.likeCount);
  const [shareCount, setShareCount] = useState(post.shareCount);
  const [menuOpen, setMenuOpen] = useState(false);
  const [saved, setSaved] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [copied, setCopied] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setMenuOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [menuOpen]);

  const showNotice = (message: string) => {
    setNotice(message);
    window.setTimeout(() => setNotice(null), 2200);
  };

  if (hidden || (post.status as string) === "deleted" || (post.status as string) === "hidden") {
    return (
      <article
        className="rounded-[20px] border border-black/[0.07] dark:border-white/[0.08] bg-white dark:bg-[#1C1C1C] px-4 py-5 text-center"
        data-feed-card="unavailable"
      >
        <p className="text-[14px] font-semibold text-[#7D1A24] dark:text-[#FFFFFF]">Unavailable</p>
        <p className="text-[12.5px] text-[#8E8E93] mt-0.5">
          This item is private, deleted, or hidden.
        </p>
        {hidden ? (
          <button
            type="button"
            onClick={() => setHidden(false)}
            className="mt-2.5 min-h-[36px] px-4 rounded-full bg-[#FAF7F7] dark:bg-[#1C1C1C] text-[12.5px] font-semibold text-[#7D1A24] dark:text-[#C4949B] cursor-pointer"
          >
            Undo
          </button>
        ) : null}
      </article>
    );
  }

  const handleLike = (e: React.MouseEvent) => {
    e.stopPropagation();
    const nextLiked = !liked;
    setLiked(nextLiked);
    setLikeCount((c) => (nextLiked ? c + 1 : Math.max(0, c - 1)));
    void reactToCommunityPost(post.id, "like").catch(() => undefined);
  };

  const handleShare = (e: React.MouseEvent) => {
    e.stopPropagation();
    const shareUrl = `${window.location.origin}/post/${post.id}`;
    void navigator.clipboard?.writeText(shareUrl).catch(() => undefined);
    setShareCount((c) => c + 1);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
    void reactToCommunityPost(post.id, "share").catch(() => undefined);
  };

  const openTag = (tag: ResolvedTag) => {
    if (!tag.available) return;
    if (tag.type === "journey") void navigateToJourney(tag.targetId, navigateContext);
    else if (tag.type === "circle") navigateContext({ type: "circle", id: tag.targetId });
    else if (tag.type === "product") navigateContext({ type: "product", id: tag.targetId });
    else if (tag.type === "user") navigateContext({ type: "creator", id: tag.targetId });
  };

  const plainLen = (post.body || "").replace(/\{\{tag:\d+\}\}/g, "").length;
  const mayTruncate = plainLen > 190 || (post.body || "").split("\n").length > 4;

  return (
    <article
      className="flex cursor-pointer gap-3 rounded-[12px] border border-black/[0.07] dark:border-white/[0.08] bg-white dark:bg-[#1C1C1C] shadow-[0_4px_16px_rgba(0,0,0,0.06)] dark:shadow-none p-4 text-[#111] dark:text-[#F5F3F2] transition-colors"
      data-feed-card="true"
      onClick={() => navigateContext({ type: "post", id: post.id })}
    >
      <div className="shrink-0 pt-0.5">
        <AuthorAvatar
          src={post.authorAvatar}
          name={post.authorName}
          className="h-10 w-10"
        />
      </div>
      <div className="min-w-0 flex-1 space-y-3">
        <div className="flex items-center gap-1.5 min-w-0">
          <div className="min-w-0 flex-1">
            <p className="truncate text-[15px] font-semibold leading-tight text-[#111] dark:text-[#F5F3F2]">{post.authorName}</p>
            {post.shareSkinType && post.skinTypeSnapshot ? <p className="mt-0.5 text-[12px] font-medium text-[#8E8E93]">{sharedSkinChip(post.skinTypeSnapshot)}</p> : null}
          </div>
          <span className="shrink-0 truncate text-[13px] text-[#8E8E93]">
            {post.authorHandle ? `@${post.authorHandle}` : "@member"}
            <span aria-hidden="true"> · </span>
            {formatPostTimeAgo(post.publishedAt || post.createdAt)}
          </span>

          <div ref={menuRef} className="relative shrink-0" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              aria-label="More options"
              aria-expanded={menuOpen}
              className="flex h-10 w-10 items-center justify-center rounded-full text-[#8E8E93] hover:bg-black/[0.04] dark:hover:bg-white/[0.06] hover:text-[#7D1A24] dark:hover:text-[#F5F3F2] cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B1E2B]"
              onClick={() => setMenuOpen((prev) => !prev)}
            >
              <MoreHorizontal size={18} strokeWidth={1.9} />
            </button>

            {menuOpen ? (
              <div
                role="menu"
                aria-label="Post actions"
                className="absolute right-1 top-[calc(100%+4px)] z-30 w-48 rounded-[16px] bg-white dark:bg-[#1C1C1C] border border-black/[0.08] dark:border-white/[0.1] shadow-[0_12px_32px_rgba(0,0,0,0.14)] py-1.5 text-[14px]"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    const next = !saved;
                    setSaved(next);
                    setMenuOpen(false);
                    showNotice(next ? "Saved to your profile" : "Removed from saved");
                  }}
                  className="w-full min-h-[42px] px-4 text-left flex items-center gap-2.5 text-[#7D1A24] dark:text-[#FFFFFF] hover:bg-[#FAF7F7] dark:hover:bg-white/[0.06] cursor-pointer"
                >
                  <Bookmark size={16} strokeWidth={1.8} className={saved ? "fill-[#8B1E2B] text-[#8B1E2B]" : ""} />
                  <span>{saved ? "Saved" : "Save"}</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    const shareUrl = `${window.location.origin}/post/${post.id}`;
                    void navigator.clipboard?.writeText(shareUrl).catch(() => undefined);
                    setMenuOpen(false);
                    showNotice("Link copied");
                  }}
                  className="w-full min-h-[42px] px-4 text-left flex items-center gap-2.5 text-[#7D1A24] dark:text-[#FFFFFF] hover:bg-[#FAF7F7] dark:hover:bg-white/[0.06] cursor-pointer"
                >
                  <Share2 size={16} strokeWidth={1.8} />
                  <span>Copy link</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    showNotice("Reported for review");
                  }}
                  className="w-full min-h-[42px] px-4 text-left flex items-center gap-2.5 text-[#8B1E2B] dark:text-[#C4949B] hover:bg-[#FAF7F7] dark:hover:bg-white/[0.06] cursor-pointer"
                >
                  <Flag size={16} strokeWidth={1.8} />
                  <span>Report</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setHidden(true);
                    setMenuOpen(false);
                  }}
                  className="w-full min-h-[42px] px-4 text-left flex items-center gap-2.5 text-[#8E8E93] hover:bg-[#FAF7F7] dark:hover:bg-white/[0.06] cursor-pointer"
                >
                  <EyeOff size={16} strokeWidth={1.8} />
                  <span>Hide post</span>
                </button>
              </div>
            ) : null}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center rounded-full bg-[#FF4FA0] px-2.5 py-0.5 text-[11px] font-semibold text-white">
            {hashtagLabel(post.type === "question" ? "Question" : "Experience")}
          </span>
          <span className="inline-flex items-center rounded-full bg-[#8B1E2B]/[0.08] dark:bg-[#C4949B]/[0.14] px-2.5 py-0.5 text-[11px] font-semibold text-[#7D1A24] dark:text-[#C4949B]">
            {postAudienceLabel()}
          </span>
        </div>

      {/* 3. Body Text (max 4 lines with rose More... link) */}
      <div className="mt-1.5 space-y-1 text-[15px] leading-relaxed">
        <PostBodyText
          body={post.body}
          tags={post.tags}
          interactive={false}
          clampLines={mayTruncate && !expanded}
        />
        {mayTruncate && !expanded ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setExpanded(true);
            }}
            className="text-[14px] font-semibold text-[#7D1A24] dark:text-[#C4949B] hover:underline cursor-pointer"
          >
            More...
          </button>
        ) : null}
      </div>

      {post.media?.length ? (
        <div onClick={(event) => event.stopPropagation()}>
          <CirclePostMediaGrid media={post.media} />
        </div>
      ) : null}

      {/* 5. Attachments */}
      {post.tags.length ? (
        <div onClick={(e) => e.stopPropagation()}>
          <PostTagStack tags={post.tags} interactive onTagClick={openTag} />
        </div>
      ) : null}

      {/* Inline Toast Notice */}
      {notice ? (
        <p
          role="status"
          className="text-[12px] font-medium text-[#7D1A24] dark:text-[#C4949B] pt-0.5"
        >
          {notice}
        </p>
      ) : null}

      <div
        className="mt-3 flex items-center gap-5 text-[#6B575A] dark:text-[#A8A1A2]"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          aria-label={`Like, ${likeCount}`}
          aria-pressed={liked}
          onClick={handleLike}
          className={`flex min-h-11 items-center gap-1 text-[13px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B1E2B] rounded-full ${liked ? "text-[#8B1E2B] dark:text-[#FF4FA0]" : ""}`}
        >
          <Heart size={20} fill={liked ? "currentColor" : "none"} aria-hidden="true" />
          {likeCount || ""}
        </button>

        <button
          type="button"
          aria-label={`Comment, ${post.answerCount}`}
          onClick={() => navigateContext({ type: "post", id: post.id })}
          className="flex min-h-11 items-center gap-1 text-[13px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B1E2B] rounded-full"
        >
          <MessageSquare size={20} aria-hidden="true" />
          {post.answerCount || ""}
        </button>

        <button
          type="button"
          aria-label={`Share, ${shareCount}`}
          onClick={handleShare}
          className="ml-auto flex min-h-11 items-center gap-1 text-[13px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B1E2B] rounded-full"
        >
          {copied ? <Check size={20} aria-hidden="true" /> : <Share2 size={20} aria-hidden="true" />}
          {shareCount || ""}
        </button>
      </div>
      </div>
    </article>
  );
}

function UnavailablePanel({ onBack }: { onBack: () => void }) {
  return (
    <div className="max-w-2xl mx-auto space-y-4">
      <button
        type="button"
        onClick={onBack}
        className="min-h-[44px] inline-flex items-center gap-1.5 text-[14px] font-semibold text-[#7D1A24] dark:text-[#FFFFFF] cursor-pointer"
      >
        <ArrowLeft size={18} />
        <span>Back</span>
      </button>
      <div className="min-h-[88px] rounded-[20px] border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-[#1C1C1C] p-5">
        <p className="text-[16px] font-semibold text-[#7D1A24] dark:text-[#FFFFFF]">Unavailable</p>
        <p className="text-[13.5px] text-[#8E8E93] mt-1">
          This item is private, deleted, or hidden.
        </p>
      </div>
    </div>
  );
}

export function CommunityPostDetail({ id }: { id: string }) {
  const popContext = useUnmaskStore((s) => s.popContext);
  const navigateContext = useUnmaskStore((s) => s.navigateContext);
  const [post, setPost] = useState<CommunityPostRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [reply, setReply] = useState("");
  const [answerError, setAnswerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [duration, setDuration] = useState("");
  const [skinCard, setSkinCard] = useState<string | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const [routineDetail, setRoutineDetail] = useState<ResolvedTag | null>(null);
  const [editing, setEditing] = useState(false);
  const [liked, setLiked] = useState(false);
  const profileId = useUnmaskStore((s) => s.profile.id);

  const reload = async () => {
    setLoading(true);
    setLoadError(false);
    try {
      const next = await fetchCommunityPost(id);
      setPost(next);
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void reload();
  }, [id]);

  const openTag = (tag: ResolvedTag) => {
    if (tag.available === false) {
      setUnavailable(true);
      return;
    }
    if (tag.type === "product") navigateContext({ type: "product", id: tag.targetId });
    else if (tag.type === "journey") void navigateToJourney(tag.targetId, navigateContext);
    else if (tag.type === "circle") navigateContext({ type: "circle", id: tag.targetId });
    else if (tag.type === "user") navigateContext({ type: "creator", id: tag.targetId });
    else if (tag.type === "skin_type") setSkinCard(tag.name || tag.subtitle || "");
    else if (tag.type === "routine") setRoutineDetail(tag);
  };

  if (unavailable) return <UnavailablePanel onBack={() => setUnavailable(false)} />;
  if (routineDetail) {
    return (
      <div className="max-w-2xl mx-auto space-y-4">
        <button
          type="button"
          onClick={() => setRoutineDetail(null)}
          className="min-h-[44px] inline-flex items-center gap-1.5 font-semibold cursor-pointer"
        >
          <ArrowLeft size={18} />
          <span>Back</span>
        </button>
        <div className="rounded-[20px] bg-white dark:bg-[#1C1C1C] border border-black/[0.08] dark:border-white/[0.08] p-5 space-y-3">
          <h1 className="text-[20px] font-semibold text-[#7D1A24] dark:text-[#FFFFFF]">@myroutines</h1>
          {routineDetail.subtitle ? (
            <p className="text-[14px] text-[#8E8E93]">{routineDetail.subtitle}</p>
          ) : null}
          <div className="flex gap-2 flex-wrap">
            {(routineDetail.productThumbs || []).map((src) => (
              <SafeImage key={src} src={src} alt="Routine product" className="w-12 h-12 rounded-[10px] object-cover" />
            ))}
          </div>
        </div>
      </div>
    );
  }
  if (skinCard) {
    return (
      <div className="max-w-2xl mx-auto space-y-4">
        <button
          type="button"
          onClick={() => setSkinCard(null)}
          className="min-h-[44px] inline-flex items-center gap-1.5 font-semibold cursor-pointer"
        >
          <ArrowLeft size={18} />
          <span>Back</span>
        </button>
        <div className="rounded-[20px] border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-[#1C1C1C] p-5">
          <p className="text-[12px] font-semibold text-[#7D1A24] dark:text-[#C4949B]">@skintype</p>
          <p className="text-[18px] font-semibold mt-1 text-[#7D1A24] dark:text-[#FFFFFF]">{skinCard}</p>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="max-w-2xl mx-auto space-y-3 pt-2" aria-busy="true" aria-label="Loading post">
        <div className="h-9 w-32 rounded-full bg-black/[0.06] dark:bg-white/[0.08] animate-pulse" />
        <div className="rounded-[20px] bg-white dark:bg-[#1C1C1C] p-5 space-y-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-full bg-black/[0.06] dark:bg-white/[0.08] animate-pulse" />
            <div className="space-y-1.5 flex-1">
              <div className="w-32 h-4 rounded-full bg-black/[0.06] dark:bg-white/[0.08] animate-pulse" />
              <div className="w-44 h-3 rounded-full bg-black/[0.05] dark:bg-white/[0.06] animate-pulse" />
            </div>
          </div>
          <div className="h-16 rounded-[12px] bg-black/[0.04] dark:bg-white/[0.05] animate-pulse" />
          <PostAttachmentSkeleton />
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="max-w-2xl mx-auto space-y-4">
        <button type="button" onClick={popContext} className="min-h-[44px] inline-flex items-center gap-1.5 cursor-pointer">
          <ArrowLeft size={18} />
          <span>Back</span>
        </button>
        <div className="rounded-[20px] bg-white dark:bg-[#1C1C1C] border border-black/[0.08] dark:border-white/[0.08] p-5 flex items-center justify-between gap-3">
          <p className="text-[14px] text-[#7D1A24] dark:text-[#FFFFFF]">Could not load this post.</p>
          <button
            type="button"
            onClick={() => void reload()}
            className="min-h-[40px] px-4 rounded-full bg-[#8B1E2B] text-white text-[13px] font-semibold cursor-pointer"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  if (!post) {
    return (
      <div className="max-w-2xl mx-auto space-y-3">
        <button type="button" onClick={popContext} className="min-h-[44px] inline-flex items-center gap-1.5 cursor-pointer">
          <ArrowLeft size={18} />
          <span>Back</span>
        </button>
        <div className="rounded-[20px] bg-white dark:bg-[#1C1C1C] border border-black/[0.08] dark:border-white/[0.08] p-5">
          <p className="text-[14px] text-[#8E8E93]">Post not found.</p>
        </div>
      </div>
    );
  }

  const experienceDuration =
    post.type === "experience"
      ? usedDurationChip(post.tags.find((tag) => tag.usageDuration)?.usageDuration)
      : null;

  return (
    <div className="max-w-2xl mx-auto pb-40 space-y-4">
      <header className="flex items-center justify-between gap-2 min-w-0">
        <button
          type="button"
          onClick={popContext}
          aria-label="Go back"
          className="w-11 h-11 rounded-full flex items-center justify-center shrink-0 text-[#7D1A24] dark:text-[#FFFFFF] hover:bg-black/[0.05] dark:hover:bg-white/[0.06] cursor-pointer"
        >
          <ArrowLeft size={20} />
        </button>
        <h1 className="text-[16px] font-semibold text-[#7D1A24] dark:text-[#FFFFFF]">
          {hashtagLabel(post.type === "question" ? "Question" : "Experience")}
        </h1>
        <span className="w-11 h-11 shrink-0" aria-hidden="true" />
      </header>

      <article className="rounded-[20px] border border-black/[0.07] dark:border-white/[0.08] bg-white dark:bg-[#1C1C1C] shadow-[0_4px_16px_rgba(0,0,0,0.06)] dark:shadow-none p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <AuthorAvatar src={post.authorAvatar} name={post.authorName} className="w-11 h-11" />
            <div className="min-w-0">
              <p className="text-[17px] font-semibold tracking-[-0.01em] text-[#7D1A24] dark:text-[#FFFFFF] truncate">{post.authorName}</p>
              {post.shareSkinType && post.skinTypeSnapshot ? <p className="mt-0.5 text-[12px] font-medium text-[#8E8E93]">{sharedSkinChip(post.skinTypeSnapshot)}</p> : null}
              <p className="text-[13px] text-[#8E8E93] truncate">
                {post.authorHandle ? `@${post.authorHandle}` : "@member"}
                <span aria-hidden="true"> · </span>
                {formatPostTimeAgo(post.publishedAt || post.createdAt)}
                <span aria-hidden="true"> · </span>
                {postAudienceLabel()}
              </p>
            </div>
          </div>
          {experienceDuration ? (
            <span className="shrink-0 h-7 px-3 rounded-full bg-[#8B1E2B]/[0.08] dark:bg-[#C4949B]/[0.14] inline-flex items-center text-[12px] font-semibold text-[#7D1A24] dark:text-[#C4949B]">
              {experienceDuration}
            </span>
          ) : null}
        </div>

        <PostBodyText body={post.body} tags={post.tags} interactive onTagClick={openTag} />
        {post.tags.length ? <PostTagStack tags={post.tags} interactive onTagClick={openTag} /> : null}

        <div className="pt-1 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label={`Like, ${post.likeCount}`}
              onClick={() => {
                setLiked((v) => !v);
                void reactToCommunityPost(post.id, "like").then(setPost).catch(() => undefined);
              }}
              className="h-9 px-3.5 rounded-full bg-[#F3EFEF] dark:bg-[#262628] inline-flex items-center gap-1.5 text-[13px] font-semibold tabular-nums cursor-pointer"
            >
              <Heart
                size={15.5}
                className={liked ? "fill-[#8B1E2B] text-[#8B1E2B]" : "text-[#8E8E93]"}
              />
              <span>{post.likeCount}</span>
            </button>
            <span className="h-9 px-3.5 rounded-full bg-[#F3EFEF] dark:bg-[#262628] inline-flex items-center gap-1.5 text-[13px] font-semibold tabular-nums">
              <MessageSquare size={15.5} className="text-[#8E8E93]" />
              <span>{post.answerCount}</span>
            </span>
          </div>
          <button
            type="button"
            aria-label={`Share, ${post.shareCount}`}
            onClick={() => {
              void navigator.clipboard?.writeText(`${window.location.origin}/post/${post.id}`).catch(() => undefined);
              void reactToCommunityPost(post.id, "share").then(setPost).catch(() => undefined);
            }}
            className="h-9 px-3.5 rounded-full bg-[#F3EFEF] dark:bg-[#262628] inline-flex items-center gap-1.5 text-[13px] font-semibold tabular-nums cursor-pointer"
          >
            <Share2 size={15.5} className="text-[#8E8E93]" />
            <span>{post.shareCount}</span>
          </button>
        </div>

        {profileId && profileId === post.authorId ? (
          <button
            type="button"
            className="min-h-[40px] px-4 rounded-full border border-black/[0.08] dark:border-white/[0.08] text-[13px] font-semibold text-[#7D1A24] dark:text-[#C4949B] cursor-pointer"
            onClick={() => setEditing(true)}
          >
            Edit post
          </button>
        ) : null}
      </article>

      {editing ? (
        <AskAndExperienceFlow
          mode={post.type}
          open={editing}
          initialPostId={post.id}
          onClose={() => {
            setEditing(false);
            void reload();
          }}
        />
      ) : null}

      {post.type === "question" ? (
        <section className="space-y-2.5">
          <h2 className="text-[15px] font-semibold text-[#7D1A24] dark:text-[#FFFFFF] px-1">
            Answers · {post.answers.length}
          </h2>
          {post.answers.length === 0 ? (
            <div className="rounded-[16px] border border-black/[0.06] dark:border-white/[0.08] bg-white/70 dark:bg-[#1C1C1C]/70 p-4 text-[13.5px] text-[#8E8E93]">
              No answers yet. Share your experience below.
            </div>
          ) : (
            post.answers.map((answer) => (
              <article
                key={answer.id}
                className="rounded-[16px] border border-black/[0.06] dark:border-white/[0.08] bg-white/85 dark:bg-[#1C1C1C] p-4 space-y-2"
              >
                <div className="flex items-center gap-2.5">
                  <AuthorAvatar src={answer.authorAvatar} name={answer.authorName} className="w-9 h-9" />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[14.5px] font-semibold text-[#7D1A24] dark:text-[#FFFFFF]">
                        {answer.authorName}
                      </span>
                      {answer.isAuthor ? (
                        <span className="px-2 py-0.5 rounded-full bg-[#8B1E2B]/[0.08] dark:bg-[#C4949B]/[0.14] text-[#7D1A24] dark:text-[#C4949B] text-[11px] font-semibold">
                          Author
                        </span>
                      ) : null}
                    </div>
                    <span className="text-[12px] text-[#8E8E93]">
                      {formatPostTimeAgo(answer.createdAt)}
                    </span>
                  </div>
                  {usedDurationChip(answer.usageDuration) ? (
                    <span className="shrink-0 h-6 px-2.5 rounded-full bg-[#8B1E2B]/[0.08] dark:bg-[#C4949B]/[0.14] inline-flex items-center text-[11px] font-semibold text-[#7D1A24] dark:text-[#C4949B]">
                      {usedDurationChip(answer.usageDuration)}
                    </span>
                  ) : null}
                </div>
                <p className="text-[14.5px] leading-[1.5] text-[#7D1A24] dark:text-[#FFFFFF]">{answer.body}</p>
              </article>
            ))
          )}
        </section>
      ) : null}

      {post.type === "question" ? (
        <form
          className="fixed bottom-0 left-0 right-0 lg:left-64 xl:left-72 bg-white/95 dark:bg-[#121212]/95 backdrop-blur-md border-t border-black/[0.08] dark:border-white/[0.08] px-4 py-3 z-30 pb-[calc(12px+env(safe-area-inset-bottom,0px))]"
          onSubmit={(event) => {
            event.preventDefault();
            if (reply.trim().length < 2 || submitting) return;
            setAnswerError(null);
            setSubmitting(true);
            void answerCommunityPost({ postId: post.id, body: reply, usageDuration: duration || null })
              .then((next) => {
                setPost(next);
                setReply("");
                setDuration("");
              })
              .catch(() => {
                setAnswerError("Could not post that answer. Please try again.");
              })
              .finally(() => setSubmitting(false));
          }}
        >
          <div className="max-w-2xl mx-auto space-y-2">
            {answerError ? (
              <p className="text-[12.5px] font-medium text-[#8B1E2B] dark:text-[#C4949B]">{answerError}</p>
            ) : null}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-label="Add image"
                className="w-11 h-11 shrink-0 rounded-full flex items-center justify-center text-[#7D1A24] dark:text-[#C4949B] hover:bg-black/[0.04] dark:hover:bg-white/[0.06] cursor-pointer"
              >
                <ImageIcon size={18} strokeWidth={1.85} />
              </button>
              <button
                type="button"
                aria-label="Open camera"
                className="w-11 h-11 shrink-0 rounded-full flex items-center justify-center text-[#7D1A24] dark:text-[#C4949B] hover:bg-black/[0.04] dark:hover:bg-white/[0.06] cursor-pointer"
              >
                <Camera size={18} strokeWidth={1.85} />
              </button>
              <input
                value={reply}
                onChange={(e) => setReply(e.target.value)}
                placeholder="Add an answer..."
                className="flex-1 min-w-0 h-11 px-4 rounded-full bg-[#FAF7F7] dark:bg-[#1C1C1C] border border-black/[0.08] dark:border-white/[0.08] text-[14px] text-[#7D1A24] dark:text-[#FFFFFF] placeholder:text-[#66666B] dark:placeholder:text-[#8E8E93] outline-none focus:ring-2 focus:ring-[#8B1E2B]/40"
              />
              <button
                type="submit"
                disabled={reply.trim().length < 2 || submitting}
                className="min-h-[44px] px-4 rounded-full bg-[#8B1E2B] text-white text-[13.5px] font-semibold disabled:opacity-40 cursor-pointer shrink-0"
              >
                Send
              </button>
            </div>
          </div>
        </form>
      ) : null}
    </div>
  );
}
