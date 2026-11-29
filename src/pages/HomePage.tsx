import { useMemo, useState } from "react";
import {
  Bookmark,
  Camera,
  CheckCircle2,
  Heart,
  MessageCircle,
  Send,
  Share2,
  Sparkles,
  X,
} from "lucide-react";
import { StoryRail } from "@/components/StoryRail";
import { useUnmaskStore } from "@/store/useUnmaskStore";
import type { HomeFeedTab, PulseMoment } from "@/types/unmask";

const TABS: { id: HomeFeedTab; label: string }[] = [
  { id: "for-you", label: "For You" },
  { id: "following", label: "Following" },
  { id: "routines", label: "Routines" },
  { id: "products", label: "Products" },
];

function formatCount(n: number): string {
  if (n >= 1000) return `${(n / 1000).toFixed(1).replace(/\.0$/, "")}k`;
  return String(n);
}

export function HomePage() {
  const [tab, setTab] = useState<HomeFeedTab>("for-you");
  const [commentMomentId, setCommentMomentId] = useState<string | null>(null);
  const [commentDraft, setCommentDraft] = useState("");

  const moments = useUnmaskStore((s) => s.moments);
  const likedMoments = useUnmaskStore((s) => s.likedMoments);
  const savedMoments = useUnmaskStore((s) => s.savedMoments);
  const toggleLikeMoment = useUnmaskStore((s) => s.toggleLikeMoment);
  const toggleSaveMoment = useUnmaskStore((s) => s.toggleSaveMoment);
  const addMomentComment = useUnmaskStore((s) => s.addMomentComment);
  const openMomentComposer = useUnmaskStore((s) => s.openMomentComposer);
  const setSelectedProductId = useUnmaskStore((s) => s.setSelectedProductId);
  const profile = useUnmaskStore((s) => s.profile);
  const dark = useUnmaskStore((s) => s.themeMode === "dark");

  const filteredMoments = useMemo(() => {
    if (tab === "routines") {
      return moments.filter(
        (m) =>
          m.momentBeat ||
          (m.stickers ?? []).some((s) => /GRWM|Morning|Evening/i.test(s)),
      );
    }
    if (tab === "products") {
      return moments.filter((m) => m.product || m.productTags?.length);
    }
    if (tab === "following") {
      return moments.filter((m) => m.isYours || ["m-zuri", "m-malik", "m-nene", "m-tunde"].includes(m.id));
    }
    return moments;
  }, [moments, tab]);

  const activeCommentMoment: PulseMoment | undefined = moments.find(
    (m) => m.id === commentMomentId,
  );

  const handleSendComment = () => {
    if (!activeCommentMoment || !commentDraft.trim()) return;
    addMomentComment(activeCommentMoment.id, commentDraft);
    setCommentDraft("");
  };

  return (
    <div className={dark ? "bg-[#0B0909] min-h-screen" : "bg-[#F5ECEF] min-h-screen"}>
      {/* Wine Gradient Feed Tabs */}
      <div
        className="px-4 pb-3 pt-1"
        style={{
          background:
            "linear-gradient(180deg, #3D0F15 0%, #5C2834 78%, rgba(92,40,52,0) 100%)",
        }}
      >
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1">
          {TABS.map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`px-4 py-2 rounded-full text-sm transition cursor-pointer whitespace-nowrap ${
                  active
                    ? "bg-[#FFD6E4]/95 text-[#3D0F15] font-semibold shadow-sm"
                    : "text-[#FFF8F4]/90 hover:bg-white/10 font-medium"
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Story Status Rail */}
      <StoryRail />

      {/* Quick Share Bar */}
      <div className="px-4 pt-2 pb-3">
        <button
          type="button"
          onClick={() => openMomentComposer("My Morning ☀️")}
          className={`w-full rounded-[24px] p-3.5 flex items-center gap-3 border text-left cursor-pointer transition hover:shadow-md ${
            dark
              ? "bg-[#181113] border-white/10 text-[#FFF8F4]"
              : "bg-white/90 border-[#3D0F15]/10 text-[#2D1B1B]"
          }`}
        >
          <img
            src={profile.avatarUrl}
            alt={profile.displayName}
            className="w-10 h-10 rounded-full object-cover shrink-0"
          />
          <span className={`flex-1 text-sm ${dark ? "text-white/65" : "text-[#746B66]"}`}>
            Share your Unmask… routine, day 1, or what changed
          </span>
          <span className="px-3 py-1.5 rounded-full bg-[#FF6B9D]/15 text-[#FF6B9D] text-xs font-semibold flex items-center gap-1.5">
            <Camera size={14} />
            Moment
          </span>
        </button>
      </div>

      {/* Feed Cards */}
      <div className="px-4 pb-32 space-y-5">
        {filteredMoments.map((item) => {
          const loved = !!likedMoments[item.id];
          const saved = !!savedMoments[item.id];
          const routineTitle =
            item.timeline && /Week|Day|Month/i.test(item.timeline)
              ? `My timeline · ${item.timeline}`
              : item.product
                ? "My routine"
                : null;
          const metaLine = [item.timeLabel || "2h", item.momentBeat]
            .filter(Boolean)
            .join(" • ");

          return (
            <article
              key={item.id}
              className={`rounded-[30px] overflow-hidden border shadow-[0_8px_28px_rgba(61,15,21,0.08)] ${
                dark
                  ? "bg-[#151010] border-white/10 text-[#F4EEE9]"
                  : "bg-white border-[#3D0F15]/10 text-[#2D1B1B]"
              }`}
            >
              {/* Card Header */}
              <div className="px-4 pt-4 pb-2.5 flex items-center gap-3">
                <img
                  src={item.face}
                  alt={item.name}
                  className="w-10 h-10 rounded-full object-cover shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="font-semibold text-[15px]">
                      {item.name} {item.id === "m-tiana" ? "❤️" : ""}
                    </span>
                    {item.verified ? (
                      <CheckCircle2 size={15} className="text-[#FF6B9D] shrink-0" />
                    ) : null}
                  </div>
                  <p className={`text-xs ${dark ? "text-white/60" : "text-[#746B66]"}`}>
                    {metaLine}
                    {item.skin ? ` · ${item.skin} skin` : ""}
                  </p>
                </div>
                {item.timeline ? (
                  <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#F6E8F1] text-[#6E3058]">
                    {item.timeline}
                  </span>
                ) : null}
              </div>

              {/* Media Frame */}
              <div className="relative bg-[#1A0A14]">
                <img
                  src={item.media}
                  alt={item.caption}
                  className="w-full h-[380px] sm:h-[420px] object-cover"
                />

                {item.productTags?.length ? (
                  <div className="absolute left-3 bottom-3 flex flex-col gap-1.5 max-w-[78%]">
                    {item.productTags.map((tag) => (
                      <button
                        key={tag.name}
                        type="button"
                        onClick={() => {
                          if (item.productId) setSelectedProductId(item.productId);
                        }}
                        className="flex items-center gap-2 py-1.5 px-2.5 rounded-full bg-[#1E1418]/75 text-[#FFF8F4] text-xs font-semibold backdrop-blur-md cursor-pointer hover:bg-[#1E1418]/90"
                      >
                        <img
                          src={tag.thumb}
                          alt={tag.name}
                          className="w-5 h-5 rounded-md object-cover"
                        />
                        <span>{tag.name}</span>
                      </button>
                    ))}
                  </div>
                ) : routineTitle && (item.product || item.timeline) ? (
                  <button
                    type="button"
                    onClick={() => {
                      if (item.productId) setSelectedProductId(item.productId);
                    }}
                    className="absolute left-3 bottom-3 flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#1E1418]/75 text-[#FFF8F4] text-xs font-semibold backdrop-blur-md cursor-pointer hover:bg-[#1E1418]/90"
                  >
                    <Sparkles size={13} className="text-[#FF6B9D]" />
                    <span>{item.product ?? routineTitle}</span>
                  </button>
                ) : null}
              </div>

              {/* Caption */}
              <div className="px-4 pt-3 pb-1">
                <p className="text-[15px] leading-relaxed">{item.caption}</p>
              </div>

              {/* Engagement Bar */}
              <div className="px-4 py-3 flex items-center gap-5">
                <button
                  type="button"
                  onClick={() => toggleLikeMoment(item.id)}
                  className="flex items-center gap-1.5 cursor-pointer"
                >
                  <Heart
                    size={22}
                    className={
                      loved
                        ? "fill-[#FF6B9D] text-[#FF6B9D]"
                        : dark
                          ? "text-[#F4EEE9]"
                          : "text-[#3D0F15]"
                    }
                  />
                  <span className="text-sm font-semibold">{formatCount(item.likes)}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setCommentMomentId(item.id)}
                  className="flex items-center gap-1.5 cursor-pointer"
                >
                  <MessageCircle size={22} />
                  <span className="text-sm font-semibold">{item.comments}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (navigator.share) {
                      void navigator.share({
                        title: `${item.name} on Unmask`,
                        text: item.caption,
                      });
                    }
                  }}
                  aria-label="Share post"
                  className="text-[#746B66] hover:text-[#3D0F15] cursor-pointer"
                >
                  <Share2 size={20} />
                </button>

                <div className="flex-1" />

                <button
                  type="button"
                  onClick={() => toggleSaveMoment(item.id)}
                  aria-label="Save post"
                  className="cursor-pointer"
                >
                  <Bookmark
                    size={20}
                    className={
                      saved
                        ? "fill-[#FF6B9D] text-[#FF6B9D]"
                        : "text-[#746B66]"
                    }
                  />
                </button>
              </div>
            </article>
          );
        })}
      </div>

      {/* Comments Sheet Modal */}
      {activeCommentMoment ? (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 p-0 sm:p-4">
          <div
            className={`w-full max-w-[520px] rounded-t-[30px] sm:rounded-[30px] p-5 space-y-4 shadow-2xl max-h-[82vh] flex flex-col ${
              dark ? "bg-[#1A0A14] text-[#FFF8F4]" : "bg-[#FDFAF7] text-[#1C1917]"
            }`}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base">
                Comments · {activeCommentMoment.name}
              </h3>
              <button
                type="button"
                onClick={() => setCommentMomentId(null)}
                className="w-8 h-8 rounded-full bg-black/10 flex items-center justify-center cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-3 pr-1">
              {activeCommentMoment.thread.length ? (
                activeCommentMoment.thread.map((row) => (
                  <div
                    key={row.id}
                    className={`rounded-2xl p-3 ${
                      dark ? "bg-white/5" : "bg-white border border-[#E8E2DF]"
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="font-semibold">{row.name}</span>
                      <span className="opacity-60">{row.createdAt}</span>
                    </div>
                    <p className="text-sm leading-relaxed opacity-90">{row.text}</p>
                  </div>
                ))
              ) : (
                <p className="text-sm opacity-70 py-4 text-center">
                  No comments yet. Leave the first reply!
                </p>
              )}
            </div>

            <div className="flex items-center gap-2 pt-2 border-t border-black/10 dark:border-white/10">
              <input
                type="text"
                value={commentDraft}
                onChange={(e) => setCommentDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleSendComment();
                }}
                placeholder="Join the conversation..."
                className={`flex-1 rounded-full px-4 py-2.5 text-sm border outline-none ${
                  dark ? "bg-white/10 border-white/15 text-white" : "bg-white border-[#E8E2DF]"
                }`}
              />
              <button
                type="button"
                onClick={handleSendComment}
                disabled={!commentDraft.trim()}
                className="w-10 h-10 rounded-full bg-[#3D0F15] text-white flex items-center justify-center cursor-pointer disabled:opacity-45"
              >
                <Send size={16} />
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
