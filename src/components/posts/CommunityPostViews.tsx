import { useEffect, useState } from "react";
import { ArrowLeft, Camera, Image as ImageIcon, MoreHorizontal } from "lucide-react";
import { AuthorAvatar, SafeImage } from "@/components/ui/Primitives";
import { CountRow, PostAttachmentSkeleton, PostBodyText, PostTagStack } from "@/components/posts/TagVisuals";
import { AskAndExperienceFlow } from "@/components/sheets/AskAndExperienceFlow";
import {
  answerCommunityPost,
  fetchCommunityPost,
  reactToCommunityPost,
  type CommunityPostRecord,
  type ResolvedTag,
} from "@/services/communityPostService";
import { formatPostTimeAgo, postAudienceLabel, usedDurationChip } from "@/services/communityPostRules";
import { useUnmaskStore } from "@/store/useUnmaskStore";

export function CommunityFeedCard({ post }: { post: CommunityPostRecord }) {
  const navigateContext = useUnmaskStore((s) => s.navigateContext);

  const openTag = (tag: ResolvedTag) => {
    if (tag.available === false) return;
    if (tag.type === "product") navigateContext({ type: "product", id: tag.targetId });
    else if (tag.type === "journey") navigateContext({ type: "journey", id: tag.targetId });
    else if (tag.type === "circle") navigateContext({ type: "circle", id: tag.targetId });
    else if (tag.type === "user") navigateContext({ type: "creator", id: tag.targetId });
    else if (tag.type === "routine") navigateContext({ type: "post", id: post.id });
    else navigateContext({ type: "post", id: post.id });
  };

  return (
    <article
      className="rounded-[12px] border border-black/[0.08] dark:border-white/[0.08] bg-white dark:bg-[#120C0E] p-4 space-y-3"
      data-feed-card="true"
    >
      <span className="inline-flex min-h-[28px] items-center rounded-full bg-[#F8EFF1] dark:bg-[#2A1E22] px-2.5 text-[12px] font-semibold text-[#7D1A24] dark:text-[#C4949B]">
        {post.type === "question" ? "Question" : "Experience"}
      </span>

      <div className="flex items-start gap-2 min-w-0">
        <AuthorAvatar src={post.authorAvatar} name={post.authorName} />
        <div className="min-w-0 flex-1 cursor-pointer" onClick={() => navigateContext({ type: "post", id: post.id })}>
          <p className="text-[15px] font-semibold truncate text-[#111111] dark:text-[#F5F3F2]">
            {post.authorName}
          </p>
          <p className="text-[13px] text-[#6B6B6B] dark:text-[#A8A1A2] truncate">
            {post.authorHandle ? `@${post.authorHandle}` : "@"}
            <span aria-hidden="true"> · </span>
            {formatPostTimeAgo(post.publishedAt || post.createdAt)}
            <span aria-hidden="true"> · </span>
            {postAudienceLabel()}
          </p>
        </div>
        <button
          type="button"
          aria-label="More options"
          className="w-11 h-11 shrink-0 flex items-center justify-center text-[#6B6B6B] dark:text-[#A8A1A2]"
          onClick={(event) => event.stopPropagation()}
        >
          <MoreHorizontal size={20} />
        </button>
      </div>

      <div className="cursor-pointer" onClick={() => navigateContext({ type: "post", id: post.id })}>
        <PostBodyText body={post.body} tags={post.tags} interactive onTagClick={openTag} />
      </div>

      {post.tags.length ? (
        <div onClick={(event) => event.stopPropagation()}>
          <PostTagStack tags={post.tags} interactive onTagClick={openTag} />
        </div>
      ) : null}

      <CountRow
        answers={post.type === "question" ? post.answerCount : null}
        likes={post.likeCount}
        shares={post.shareCount}
      />
    </article>
  );
}

function UnavailablePanel({ onBack }: { onBack: () => void }) {
  return (
    <div className="space-y-4">
      <button type="button" onClick={onBack} className="min-h-[44px] text-[14px] font-semibold">
        Back
      </button>
      <div className="min-h-[88px] rounded-[16px] border border-[#E8E7E5] p-4">
        <p className="text-[16px] font-bold">Unavailable</p>
        <p className="text-[13px] text-[#6B6B6B]">This item is private, deleted, or hidden.</p>
      </div>
    </div>
  );
}

export function CommunityPostDetail({ id }: { id: string }) {
  const popContext = useUnmaskStore((s) => s.popContext);
  const navigateContext = useUnmaskStore((s) => s.navigateContext);
  const openProfile = useUnmaskStore((s) => s.navigateContext);
  const [post, setPost] = useState<CommunityPostRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [reply, setReply] = useState("");
  const [answerError, setAnswerError] = useState<string | null>(null);
  const [duration, setDuration] = useState("");
  const [skinCard, setSkinCard] = useState<string | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const [routineDetail, setRoutineDetail] = useState<ResolvedTag | null>(null);
  const [editing, setEditing] = useState(false);
  const profileId = useUnmaskStore((s) => s.profile.id);

  const reload = async () => {
    setLoading(true);
    try {
      const next = await fetchCommunityPost(id);
      setPost(next);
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
    else if (tag.type === "journey") navigateContext({ type: "journey", id: tag.targetId });
    else if (tag.type === "circle") navigateContext({ type: "circle", id: tag.targetId });
    else if (tag.type === "user") openProfile({ type: "creator", id: tag.targetId });
    else if (tag.type === "skin_type") setSkinCard(tag.name || tag.subtitle || "");
    else if (tag.type === "routine") setRoutineDetail(tag);
  };

  if (unavailable) return <UnavailablePanel onBack={() => setUnavailable(false)} />;
  if (routineDetail) {
    return (
      <div className="space-y-4">
        <button type="button" onClick={() => setRoutineDetail(null)} className="min-h-[44px] font-semibold">
          Back
        </button>
        <h1 className="text-[22px] font-bold">{routineDetail.name || "@myroutines"}</h1>
        <p className="text-[13px] font-bold text-[#690719] dark:text-[#E78796]">@myroutines</p>
        <p className="text-[14px] text-[#6B6B6B]">{routineDetail.subtitle}</p>
        <div className="flex gap-2">
          {(routineDetail.productThumbs || []).map((src) => (
            <SafeImage key={src} src={src} alt="" className="w-12 h-12 rounded-[10px] object-cover" />
          ))}
        </div>
      </div>
    );
  }
  if (skinCard) {
    return (
      <div className="space-y-4">
        <button type="button" onClick={() => setSkinCard(null)} className="min-h-[44px] font-semibold">
          Back
        </button>
        <div className="rounded-[16px] border border-[#E8E7E5] p-4">
          <p className="text-[12px] font-bold text-[#690719]">@skintype</p>
          <p className="text-[18px] font-bold mt-1">{skinCard}</p>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="max-w-2xl mx-auto space-y-3" aria-busy="true" aria-label="Loading post">
        <div className="h-8 w-40 rounded-full bg-[#EFEAEA] dark:bg-[#2A1E22] animate-pulse" />
        <div className="h-16 rounded-[16px] bg-[#EFEAEA] dark:bg-[#2A1E22] animate-pulse" />
        <PostAttachmentSkeleton />
      </div>
    );
  }
  if (!post) {
    return (
      <div className="space-y-3">
        <button type="button" onClick={popContext} className="min-h-[44px] inline-flex items-center gap-2">
          <ArrowLeft size={18} /> Back
        </button>
        <p>Post not found.</p>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto pb-40 space-y-4">
      <header className="flex items-center gap-2 min-w-0">
        <button type="button" onClick={popContext} aria-label="Go back" className="w-11 h-11 flex items-center justify-center shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#690719]">
          <ArrowLeft size={20} />
        </button>
        <h1 className="flex-1 text-center text-[17px] font-bold">{post.type === "question" ? "Question" : "Experience"}</h1>
        <button type="button" aria-label="More options" className="w-11 h-11 flex items-center justify-center shrink-0 text-[#5C5658] dark:text-[#C8C0C1]">
          <MoreHorizontal size={20} />
        </button>
      </header>

      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <AuthorAvatar src={post.authorAvatar} name={post.authorName} />
          <div className="min-w-0">
            <p className="text-[14px] font-bold truncate">{post.authorName}</p>
            <p className="text-[12px] text-[#5C5658] dark:text-[#C8C0C1] truncate">
              {post.authorHandle ? `@${post.authorHandle}` : "@"}
              <span aria-hidden="true"> · </span>
              {formatPostTimeAgo(post.publishedAt || post.createdAt)}
              <span aria-hidden="true"> · </span>
              {postAudienceLabel()}
            </p>
          </div>
        </div>
        {post.type === "experience" && usedDurationChip(post.tags.find((tag) => tag.usageDuration)?.usageDuration) ? (
          <span className="shrink-0 min-h-[32px] px-3 rounded-full bg-[#F8EFF1] dark:bg-[#2A1E22] inline-flex items-center text-[12px] font-bold text-[#690719] dark:text-[#F0B4BE]">
            {usedDurationChip(post.tags.find((tag) => tag.usageDuration)?.usageDuration)}
          </span>
        ) : null}
      </div>

      <PostBodyText body={post.body} tags={post.tags} interactive onTagClick={openTag} />
      {post.tags.length ? <PostTagStack tags={post.tags} interactive onTagClick={openTag} /> : null}
      {profileId && profileId === post.authorId ? (
        <button
          type="button"
          className="min-h-[44px] px-3 text-[13px] font-semibold text-[#690719]"
          onClick={() => setEditing(true)}
        >
          Edit
        </button>
      ) : null}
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
      <CountRow
        answers={post.type === "question" ? post.answerCount : null}
        likes={post.likeCount}
        shares={post.shareCount}
        onLike={() => void reactToCommunityPost(post.id, "like").then(setPost)}
        onShare={() => void reactToCommunityPost(post.id, "share").then(setPost)}
      />

      {post.type === "question" ? (
      <section className="space-y-3">
        {post.answers.map((answer) => (
          <article key={answer.id} className="border-b border-[#EFEAEA] pb-3 space-y-1">
            <div className="flex items-center gap-2">
              <AuthorAvatar src={answer.authorAvatar} name={answer.authorName} />
              <p className="text-[14px] font-bold">{answer.authorName}</p>
              {answer.isAuthor ? (
                <span className="px-2 py-0.5 rounded-full bg-[#F8EFF1] text-[#690719] text-[11px] font-bold">Author</span>
              ) : null}
              {usedDurationChip(answer.usageDuration) ? (
                <span className="min-h-[28px] px-2 rounded-full border border-[#F0DFE2] text-[11px] font-bold text-[#690719]">
                  {usedDurationChip(answer.usageDuration)}
                </span>
              ) : null}
            </div>
            <p className="text-[14px] leading-relaxed">{answer.body}</p>
          </article>
        ))}
      </section>
      ) : null}

      {post.type === "question" ? (
      <form
        className="fixed bottom-0 left-0 right-0 bg-white dark:bg-[#0A0607] border-t border-[#E8E7E5] p-3 space-y-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (reply.trim().length < 2) return;
          setAnswerError(null);
          void answerCommunityPost({ postId: post.id, body: reply, usageDuration: duration || null })
            .then((next) => {
              setPost(next);
              setReply("");
            })
            .catch((err: unknown) => {
              setAnswerError(err instanceof Error ? err.message : "Could not post that answer.");
            });
        }}
      >
        {answerError ? <p className="text-[12.5px] font-semibold text-[#690719]">{answerError}</p> : null}
        <div className="flex items-center gap-2">
          <button type="button" aria-label="Add image" className="w-11 h-11 flex items-center justify-center text-[#690719]">
            <ImageIcon size={18} />
          </button>
          <button type="button" aria-label="Open camera" className="w-11 h-11 flex items-center justify-center text-[#690719]">
            <Camera size={18} />
          </button>
          <input
            value={reply}
            onChange={(e) => setReply(e.target.value)}
            placeholder="Add an answer..."
            className="flex-1 min-w-0 h-11 px-3 rounded-full bg-[#F4F1F1] dark:bg-[#1B1316] outline-none"
          />
          <button
            type="submit"
            disabled={reply.trim().length < 2}
            className="min-h-[44px] px-3 rounded-full bg-[#690719] text-white text-[13px] font-semibold disabled:opacity-40"
          >
            Send
          </button>
        </div>
        <input
          value={duration}
          onChange={(e) => setDuration(e.target.value)}
          placeholder="Days used"
          aria-label="Days used"
          className="w-full h-11 px-3 rounded-full bg-[#F4F1F1] text-[12px] outline-none"
        />
      </form>
      ) : null}
    </div>
  );
}
