import { useEffect, useMemo, useRef, useState } from "react";
import { BadgeCheck, Bookmark, Camera, ChevronRight, Flag, Heart, Layers, MessageCircle, MoreHorizontal, Package, Pin, Play, Send, Share2, ShoppingBag, X } from "lucide-react";
import { useSignedMedia } from "@/components/circles/circleDetailUi";
import { searchProducts } from "@/services/catalogService";
import { supabase } from "@/services/authClient";
import { loadViewerMomentState, reactMoment, toggleMomentCommentLike } from "@/services/momentEngagementService";
import { listCircleQuestionsAndExperiences } from "@/services/circleService";
import {
  addAttachedComment,
  attachMomentCard,
  listMyProgressPhotos,
  loadMomentThread,
  offerCommentRoutine,
  pinCircleMoment,
  pinMomentComment,
  respondCommentRoutine,
  type MomentAttachKind,
  type MomentThread,
  type RoutineOfferItem,
  type ThreadComment,
} from "@/services/circleMomentThreadService";
import { type CircleJourneyProgram, type CircleMoment } from "@/services/circleProgramService";
import { refreshStoreRoutines } from "@/components/routine/routineUi";
import { createPersonalRoutine, routineErrorMessage, setRoutineState } from "@/services/routineLifecycleService";
import { loadShelf } from "@/services/shelfService";
import { useUnmaskStore } from "@/store/useUnmaskStore";
import type { Product, ShelfItem } from "@/types/unmask";
import { requestBrandedShare } from "@/lib/brandedShare";

type Tab = "comments" | "updates" | "questions";

function ago(iso: string) {
  const ms = Date.now() - new Date(iso).getTime();
  const mins = Math.max(1, Math.round(ms / 60000));
  if (mins < 60) return `${mins}m`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h`;
  return `${Math.round(hours / 24)}d`;
}

export function CircleMomentStage({
  circleId,
  moment,
  ownerId,
  canManage,
  isMember,
  journeys,
  moments = [],
  onClose,
  onOpenJourney,
  onOpenMoment,
}: {
  circleId: string;
  moment: CircleMoment;
  ownerId: string;
  canManage: boolean;
  isMember: boolean;
  journeys: CircleJourneyProgram[];
  moments?: CircleMoment[];
  onClose: () => void;
  onOpenJourney: (journeyId: string) => void;
  onOpenMoment?: (momentId: string) => void;
}) {
  const profileId = useUnmaskStore((s) => s.profile.id);
  const routines = useUnmaskStore((s) => s.routines);
  const media = moment.media[0];
  const [playing, setPlaying] = useState(false);
  const resumeAfterCover = useRef(false);
  const [duration, setDuration] = useState<string | null>(null);
  const [thread, setThread] = useState<MomentThread | null>(null);
  const [tab, setTab] = useState<Tab>("comments");
  const [sheet, setSheet] = useState(false);
  const [attachOpen, setAttachOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [attach, setAttach] = useState<{ kind: MomentAttachKind; journeyId?: string; routineId?: string; productId?: string; photoId?: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [replyTo, setReplyTo] = useState<ThreadComment | null>(null);
  const [offerFor, setOfferFor] = useState<ThreadComment | null>(null);
  const [attachJourney, setAttachJourney] = useState(false);
  const [scope, setScope] = useState<"circle" | "following">("circle");
  const [likes, setLikes] = useState(0);
  const [liked, setLiked] = useState(false);
  const [saved, setSaved] = useState(false);
  const [followed, setFollowed] = useState<Record<string, boolean>>({});
  const [threadFor, setThreadFor] = useState<ThreadComment | null>(null);
  const [updateCount, setUpdateCount] = useState(0);
  const [questionCount, setQuestionCount] = useState(0);

  const reload = () =>
    loadMomentThread(moment.id)
      .then(setThread)
      .catch((err) => setError(routineErrorMessage(err, "Could not load this video.")));

  useEffect(() => {
    void reload();
  }, [moment.id]);

  useEffect(() => {
    void listCircleQuestionsAndExperiences(circleId, 40)
      .then((rows) => {
        setQuestionCount(rows.filter((row) => row.type === "question").length);
        setUpdateCount(rows.filter((row) => row.type !== "question").length);
      })
      .catch(() => {
        setQuestionCount(0);
        setUpdateCount(0);
      });
  }, [circleId]);

  useEffect(() => {
    let cancelled = false;
    const db = supabase;
    if (!db) return;
    void db
      .from("moment_reactions")
      .select("kind, user_id")
      .eq("moment_id", moment.id)
      .then(({ data }) => {
        if (cancelled) return;
        const rows = data ?? [];
        setLikes(rows.filter((row) => row.kind === "like").length);
        setLiked(rows.some((row) => row.kind === "like" && row.user_id === profileId));
        setSaved(rows.some((row) => row.kind === "save" && row.user_id === profileId));
      });
    void loadViewerMomentState(profileId)
      .then((state) => {
        if (!cancelled) setFollowed(state.followed);
      })
      .catch(() => {
        if (!cancelled) setFollowed({});
      });
    return () => {
      cancelled = true;
    };
  }, [moment.id, profileId]);

  const card = thread?.moment;
  const journey = journeys.find((item) => item.id === (card?.circleJourneyId ?? moment.circle_journey_id));
  const journeyCover = useSignedMedia(journey?.cover_path);
  const comments = thread?.comments ?? [];
  const creator = moment.author_id === ownerId;
  const title = (moment.body ?? "").split("\n")[0] || moment.authorName;
  const caption = (moment.body ?? "").includes("\n") ? (moment.body ?? "").split("\n").slice(1).join(" ").trim() : "";
  const followingMoment = moments.find((item) => item.id !== moment.id && followed[item.author_id]);
  const roots = comments.filter((comment) => !comment.parentId);
  const repliesOf = (id: string) => comments.filter((comment) => comment.parentId === id);

  useEffect(() => {
    const syncPlayback = () => {
      const video = document.querySelector<HTMLVideoElement>(".circle-moment-stage video");
      if (!video) return;
      const rect = video.getBoundingClientRect();
      const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
      const overlay = hit?.closest('[role="dialog"], [aria-modal="true"], .fixed.inset-0');
      const covered = Boolean(overlay && !overlay.contains(video));
      if (document.visibilityState !== "visible" || covered) {
        if (!video.paused) resumeAfterCover.current = true;
        video.pause();
        setPlaying(false);
      } else if (resumeAfterCover.current) {
        resumeAfterCover.current = false;
        void video.play().then(() => setPlaying(true)).catch(() => undefined);
      }
    };
    document.addEventListener("visibilitychange", syncPlayback);
    const observer = new MutationObserver(syncPlayback);
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["role", "aria-modal", "class"] });
    return () => { document.removeEventListener("visibilitychange", syncPlayback); observer.disconnect(); };
  }, []);

  const run = async (action: () => Promise<void>, fallback: string) => {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (err) {
      setError(routineErrorMessage(err, fallback));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="circle-moment-stage fixed inset-0 z-[70] mx-auto flex max-w-[480px] flex-col bg-[#14060A] text-white">
      <div className="relative min-h-0 flex-1">
        {media?.media_type === "video" ? (
          <video
            src={media.url}
            playsInline
            className="h-full w-full cursor-pointer object-cover"
            onClick={(event) => {
              const video = event.currentTarget;
              if (video.paused) { void video.play().catch(() => undefined); setPlaying(true); }
              else { video.pause(); setPlaying(false); }
            }}
            onLoadedMetadata={(event) => {
              const seconds = Math.round(event.currentTarget.duration || 0);
              setDuration(`${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`);
            }}
            onPlay={() => setPlaying(true)}
          />
        ) : media ? (
          <img src={media.url} alt="" className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full items-center justify-center px-8 text-center text-[18px]">{moment.body}</div>
        )}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/40" />
        <div className="absolute inset-x-0 top-0 z-10 flex items-center px-3 pt-3">
          <button type="button" aria-label="Back" onClick={onClose} className="flex h-10 w-10 items-center justify-center text-[28px] leading-none">
            ‹
          </button>
          <div className="mx-auto flex rounded-full bg-black/35 p-1">
            <button type="button" onClick={() => setScope("circle")} className={`h-8 rounded-full px-3 text-[12px] font-semibold ${scope === "circle" ? "bg-[#C12659] text-white" : "text-white"}`}>
              For This Circle
            </button>
            <button
              type="button"
              onClick={() => {
                setScope("following");
                if (followingMoment) onOpenMoment?.(followingMoment.id);
              }}
              className={`h-8 rounded-full px-3 text-[12px] font-semibold ${scope === "following" ? "bg-[#C12659] text-white" : "text-white"}`}
            >
              Following
            </button>
          </div>
          <span className="flex h-10 w-10 items-center justify-center">
            <MoreHorizontal size={18} />
          </span>
        </div>
        {scope === "following" && !followingMoment ? (
          <p className="absolute inset-x-6 top-24 rounded-2xl bg-black/55 px-4 py-3 text-center text-[13px]">No followed creators have posted in this Circle yet.</p>
        ) : null}
        <div className="absolute bottom-28 right-3 z-10 flex flex-col items-center gap-4">
          <button
            type="button"
            aria-label="Like"
            onClick={() =>
              void reactMoment(moment.id, "like")
                .then((result) => {
                  setLiked(result.on);
                  setLikes(result.likes);
                })
                .catch((err) => setError(routineErrorMessage(err, "Could not like this video.")))
            }
            className="flex flex-col items-center text-[11px] font-semibold"
          >
            <Heart size={26} className={liked ? "fill-[#F52B42] text-[#F52B42]" : "text-white"} />
            {likes}
          </button>
          <button type="button" aria-label="Comments" onClick={() => setSheet(true)} className="flex flex-col items-center text-[11px] font-semibold">
            <MessageCircle size={26} />
            {comments.length}
          </button>
          <button
            type="button"
            aria-label="Save"
            onClick={() =>
              void reactMoment(moment.id, "save")
                .then((result) => setSaved(result.on))
                .catch((err) => setError(routineErrorMessage(err, "Could not save this video.")))
            }
          >
            <Bookmark size={26} className={saved ? "fill-white text-white" : "text-white"} />
          </button>
          <button
            type="button"
            aria-label="Share"
            onClick={() => requestBrandedShare({
              title: `${title} on Unmask`,
              text: caption,
              url: `${window.location.origin}/circles/${circleId}`,
              media: moment.media.map((item) => ({
                url: item.url,
                type: item.media_type.startsWith("video") ? "video" : "image",
              })),
            })}
          >
            <Share2 size={26} />
          </button>
        </div>
        <div className="absolute inset-x-0 bottom-0 space-y-2 p-4 pr-16">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-full bg-[#690719] text-[12px] font-bold">
              {moment.authorAvatar ? <img src={moment.authorAvatar} alt="" className="h-full w-full object-cover" /> : moment.authorName.charAt(0).toUpperCase()}
            </span>
            <p className="text-[13px] font-semibold">
              {moment.authorName}
              {creator ? " (Creator)" : ""}
            </p>
            {creator ? <BadgeCheck size={15} className="fill-[#E72365] text-white" /> : null}
            <span className="text-[12px] text-white/80">· {ago(moment.created_at)}</span>
            {duration ? <span className="text-[12px] text-white/80">{duration}</span> : null}
            {moment.pinned_at || card?.pinnedAt ? <span className="text-[11px] font-semibold text-[#FFA5C7]">Pinned</span> : null}
          </div>
          <p className="text-[18px] font-bold leading-tight">{title} ✨</p>
          {caption ? <p className="text-[13px] leading-5 text-white/90">{caption}</p> : null}
          {journey ? (
            <div className="flex items-center gap-3 rounded-[18px] bg-black/45 px-3 py-3">
              {journeyCover ? <img src={journeyCover} alt="" className="h-12 w-12 shrink-0 rounded-xl object-cover" /> : null}
              <span className="min-w-0 flex-1">
                <span className="block text-[14px] font-bold">{card?.journeyTitle ?? journey.title}</span>
                <span className="block text-[12px] text-white/80">
                  {card?.journeyDay
                    ? `Day ${card.journeyDay}${card.journeyDays ? ` of ${card.journeyDays}` : ""}`
                    : journey.target_value
                      ? `${journey.target_value} days`
                      : "Ongoing"}
                  {` · ${card?.journeyParticipants ?? 0} participating`}
                </span>
              </span>
              <button type="button" onClick={() => onOpenJourney(journey.id)} className="h-9 shrink-0 rounded-full bg-[#E22C69] px-3 text-[12px] font-bold">
                Join Journey →
              </button>
            </div>
          ) : card?.routineName || card?.productName ? (
            <p className="rounded-[18px] bg-white/10 px-3 py-3 text-[13px]">{card.routineName || card.productName}</p>
          ) : null}
          {canManage ? (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() =>
                  void run(async () => {
                    await pinCircleMoment(moment.id, !(card?.pinnedAt || moment.pinned_at));
                    await reload();
                  }, "Could not pin this video.")
                }
                className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15"
                aria-label="Pin video"
              >
                <Pin size={16} />
              </button>
              <button type="button" onClick={() => setAttachJourney(true)} className="h-10 rounded-full bg-white/15 px-3 text-[12px] font-semibold">
                Attach
              </button>
            </div>
          ) : null}
        </div>
      </div>

      {sheet ? (
        <div className="absolute inset-0 z-10 flex flex-col justify-end bg-black/35">
          <div className="flex max-h-[78%] min-h-[62%] flex-col rounded-t-[28px] bg-[#FFF7F8] text-[#22070B]">
          {threadFor ? (
            <div className="flex items-center bg-[#1C080E] px-2 py-2 text-white">
              <button type="button" aria-label="Back to comments" onClick={() => setThreadFor(null)} className="flex h-10 w-10 items-center justify-center text-[22px]">
                ‹
              </button>
              <h2 className="flex-1 text-center text-[16px] font-bold">Thread</h2>
              <button type="button" aria-label="Close comments" onClick={() => { setThreadFor(null); setSheet(false); }} className="flex h-10 w-10 items-center justify-center">
                <X size={18} />
              </button>
            </div>
          ) : (
          <>
          <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-[#D9C4C8]" />
          <div className="flex items-center justify-between px-4 pt-2">
            <span className="w-10" />
            <h2 className="flex-1 text-center text-[16px] font-bold">{title}</h2>
            <button type="button" aria-label="Close comments" onClick={() => { setThreadFor(null); setSheet(false); }} className="flex h-10 w-10 items-center justify-center">
              <X size={18} />
            </button>
          </div>
          </>
          )}
          {threadFor ? null : (
          <div className="mt-2 flex gap-2 px-4">
            {(["comments", "updates", "questions"] as Tab[]).map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setTab(item)}
                className={`h-9 rounded-full px-3 text-[12px] font-semibold ${tab === item ? "bg-[#FCACC9] text-[#2A0A1A]" : "text-[#22070B]"}`}
              >
                {item[0].toUpperCase() + item.slice(1)} {item === "comments" ? comments.length : item === "updates" ? updateCount : questionCount}
              </button>
            ))}
          </div>
          )}
          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-3">
            {error ? <p className="text-[12px] text-[#8B1E3C]">{error}</p> : null}
            {tab !== "comments" ? (
              <p className="text-[13px] text-[#6B575A]">
                {tab === "updates" ? "Updates from this Circle appear on the Circle home." : "Questions from this Circle appear on the Circle home."}
              </p>
            ) : (threadFor ? [threadFor, ...repliesOf(threadFor.id)] : roots).length === 0 ? (
              <p className="text-[13px] text-[#6B575A]">No comments yet.</p>
            ) : (
              (threadFor ? [threadFor, ...repliesOf(threadFor.id)] : roots).map((comment) => (
                <CommentCard
                  key={comment.id}
                  comment={comment}
                  canManage={canManage}
                  profileId={profileId}
                  onOpenThread={() => setThreadFor(comment)}
                  onReply={() => {
                    setReplyTo(comment);
                    setDraft("");
                    setThreadFor(comment.parentId ? comments.find((item) => item.id === comment.parentId) ?? comment : comment);
                  }}
                  onOffer={() => setOfferFor(comment)}
                  onPin={() =>
                    void run(async () => {
                      await pinMomentComment(comment.id, !comment.pinnedAt);
                      await reload();
                    }, "Could not pin this reply.")
                  }
                  onUse={() =>
                    void run(async () => {
                      if (!comment.offer) return;
                      await respondCommentRoutine(comment.id, true);
                      const shelf = await loadShelf(profileId);
                      const products = comment.offer.items
                        .map((item) => {
                          const match =
                            shelf.find((entry) => entry.id === item.shelfItemId) ??
                            shelf.find((entry) => entry.productName.toLowerCase() === item.name.toLowerCase());
                          return match
                            ? { shelfItemId: match.id, times: item.times, frequency: "daily" as const }
                            : null;
                        })
                        .filter((item): item is { shelfItemId: string; times: Array<"morning" | "night">; frequency: "daily" } => Boolean(item));
                      if (!products.length) throw new Error("Add the suggested products to your shelf, then use this routine.");
                      const id = await createPersonalRoutine({
                        name: comment.offer.name,
                        routineType: "ongoing",
                        products,
                      });
                      await setRoutineState(id, "start");
                      await refreshStoreRoutines();
                      await reload();
                    }, "Could not start this routine.")
                  }
                  onOpenJourney={onOpenJourney}
                  onLiked={() => void reload()}
                />
              ))
            )}
          </div>
          {isMember ? (
            <div className="border-t border-[#F0E2E5] bg-white p-3">
              {attach ? (
                <p className="mb-2 text-[12px] font-semibold text-[#B0194A]">
                  Attached {attach.kind}
                  <button type="button" className="ml-2 underline" onClick={() => setAttach(null)}>
                    Remove
                  </button>
                </p>
              ) : null}
              {replyTo ? <p className="mb-2 text-[12px] text-[#6B575A]">Replying to {replyTo.authorName}</p> : null}
              <div className="flex items-center gap-2">
                <button type="button" aria-label="Add to your comment" onClick={() => setAttachOpen(true)} className="flex h-11 w-11 items-center justify-center rounded-full bg-[#FBE9EE] text-[22px] text-[#B0194A]">
                  +
                </button>
                <input
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  placeholder="Add a comment..."
                  className="h-11 flex-1 rounded-full bg-[#F4EEEE] px-4 text-[14px] outline-none"
                />
                <button
                  type="button"
                  aria-label="Send comment"
                  disabled={busy || !draft.trim()}
                  onClick={() =>
                    void run(async () => {
                      await addAttachedComment({
                        momentId: moment.id,
                        body: draft.trim(),
                        parentId: replyTo?.id ?? threadFor?.id ?? null,
                        attachKind: attach?.kind ?? null,
                        circleJourneyId: attach?.journeyId ?? null,
                        routineId: attach?.routineId ?? null,
                        productId: attach?.productId ?? null,
                        progressPhotoId: attach?.photoId ?? null,
                      });
                      setDraft("");
                      setAttach(null);
                      setReplyTo(null);
                      await reload();
                    }, "Could not post that comment.")
                  }
                  className="flex h-11 w-11 items-center justify-center rounded-full bg-[#E22C69] text-white disabled:opacity-40"
                >
                  <Send size={16} />
                </button>
              </div>
            </div>
          ) : (
            <p className="p-4 text-[13px] text-[#6B575A]">Join the Circle to comment.</p>
          )}
          </div>
        </div>
      ) : null}

      {attachOpen ? (
        <AttachSheet
          profileId={profileId}
          routines={routines.map((routine) => ({ id: routine.id, name: routine.title }))}
          journeys={journeys}
          onClose={() => setAttachOpen(false)}
          onAttach={(next) => {
            setAttach(next);
            setAttachOpen(false);
          }}
        />
      ) : null}

      {offerFor ? (
        <OfferSheet
          comment={offerFor}
          onClose={() => setOfferFor(null)}
          onSend={(items, note, name) =>
            void run(async () => {
              await offerCommentRoutine(offerFor.id, items, note, name);
              setOfferFor(null);
              await reload();
            }, "Could not send that routine.")
          }
        />
      ) : null}

      {attachJourney ? (
        <JourneyAttach
          journeys={journeys}
          onClose={() => setAttachJourney(false)}
          onPick={(journeyId) =>
            void run(async () => {
              await attachMomentCard(moment.id, journeyId);
              setAttachJourney(false);
              await reload();
            }, "Could not attach that journey.")
          }
        />
      ) : null}
    </div>
  );
}

function CommentCard({
  comment,
  canManage,
  profileId,
  onReply,
  onOffer,
  onPin,
  onUse,
  onOpenJourney,
  onOpenThread,
  onLiked,
}: {
  comment: ThreadComment;
  canManage: boolean;
  profileId: string;
  onOpenThread: () => void;
  onReply: () => void;
  onOffer: () => void;
  onPin: () => void;
  onUse: () => void;
  onOpenJourney: (id: string) => void;
  onLiked: () => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  return (
    <article className={`rounded-[18px] bg-white p-3 ${comment.parentId ? "ml-4" : ""}`}>
      <div className="flex items-center gap-2">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#FBE9EE] text-[12px] font-bold text-[#B0194A]">
          {comment.authorAvatar ? <img src={comment.authorAvatar} alt="" className="h-full w-full object-cover" /> : comment.authorName.charAt(0).toUpperCase()}
        </span>
        <p className="min-w-0 flex-1 text-[13px] font-bold">
          {comment.authorName}
          {comment.pinnedAt ? <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-[#FBE9EE] px-2 py-0.5 text-[11px] font-semibold text-[#B0194A]"><Pin size={10} /> Pinned</span> : null}
        </p>
        <span className="text-[11px] text-[#6B575A]">{ago(comment.createdAt)}</span>
      </div>
      {comment.progressDay ? <span className="mt-1 inline-flex rounded-full bg-[#FBE9EE] px-2 py-0.5 text-[11px] font-semibold text-[#B0194A]">Day {comment.progressDay} Update</span> : null}
      <p className="mt-1 text-[14px]">{comment.body}</p>
      {comment.attachKind === "shelf" ? (
        <div className="mt-2 flex items-center gap-2 rounded-[14px] bg-[#FBE9EE] px-2 py-2">
          <span className="flex -space-x-2">
            {comment.shelf.slice(0, 3).map((item) => (
              item.image ? <img key={item.id} src={item.image} alt="" className="h-8 w-8 rounded-lg border border-white object-cover" /> : <span key={item.id} className="h-8 w-8 rounded-lg bg-white" />
            ))}
          </span>
          <span className="min-w-0 flex-1 text-[12px] font-semibold text-[#B0194A]">My Shelf ({comment.shelf.length})</span>
          <ChevronRight size={16} className="text-[#B0194A]" />
        </div>
      ) : null}
      {comment.attachKind === "progress" && comment.progressUrl ? (
        <div className={`mt-2 grid gap-2 ${comment.previousProgressUrl ? "grid-cols-2" : "grid-cols-1"}`}>
          {comment.previousProgressUrl ? (
            <figure className="relative overflow-hidden rounded-[14px]">
              <img src={comment.previousProgressUrl} alt="" className="h-36 w-full object-cover" />
              <span className="absolute bottom-2 left-2 rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-[#2A0A1A]">
                {comment.previousProgressDay ? `Day ${comment.previousProgressDay}` : "Previous"}
              </span>
            </figure>
          ) : null}
          <figure className="relative overflow-hidden rounded-[14px]">
            <img src={comment.progressUrl} alt="" className="h-36 w-full object-cover" />
            <span className="absolute bottom-2 left-2 rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-[#2A0A1A]">
              {comment.progressDay ? `Day ${comment.progressDay}` : "Today"}
            </span>
          </figure>
        </div>
      ) : null}
      {comment.attachKind === "journey" && comment.circleJourneyId ? (
        <button type="button" onClick={() => onOpenJourney(comment.circleJourneyId as string)} className="mt-2 flex w-full items-center justify-between rounded-[14px] bg-[#FBE9EE] px-3 py-2 text-left text-[13px] font-semibold text-[#B0194A]">
          {comment.journeyTitle ?? "Journey"}
          <ChevronRight size={16} />
        </button>
      ) : null}
      {comment.attachKind === "routine" ? <p className="mt-2 rounded-[14px] bg-[#FBE9EE] px-3 py-2 text-[13px] font-semibold text-[#B0194A]">{comment.routineName ?? "Routine"}</p> : null}
      {comment.attachKind === "product" ? <p className="mt-2 rounded-[14px] bg-[#FBE9EE] px-3 py-2 text-[13px] font-semibold text-[#B0194A]">{comment.productName ?? "Product"}</p> : null}
      {comment.offer ? (
        <div className="mt-2 rounded-[16px] bg-[#FBE9EE] p-3">
          <p className="text-[13px] font-bold">{comment.offer.name}</p>
          <p className="mt-0.5 text-[11px] text-[#6B575A]">
            {comment.offer.items.some((item) => item.times.includes("morning")) && comment.offer.items.some((item) => item.times.includes("night")) ? "AM & PM" : comment.offer.items.some((item) => item.times.includes("night")) ? "PM" : "AM"}
          </p>
          {comment.offer.note ? <p className="mt-1 text-[12px] text-[#6B575A]">{comment.offer.note}</p> : null}
          <div className="mt-2 flex gap-2 overflow-x-auto">
            {comment.offer.items.map((item, index) => (
              <span key={`${item.name}-${index}`} className="w-16 shrink-0 text-center text-[10px]">
                {item.image ? <img src={item.image} alt="" className="h-16 w-16 rounded-xl object-cover" /> : <span className="block h-16 w-16 rounded-xl bg-white" />}
                <span className="mt-1 block truncate font-semibold">{item.name}</span>
              </span>
            ))}
          </div>
          {comment.offer.forUser === profileId && comment.offerStatus === "pending" ? (
            <button type="button" onClick={onUse} className="mt-3 h-10 w-full rounded-full bg-[#E22C69] text-[13px] font-semibold text-white">
              Use This Routine →
            </button>
          ) : comment.offerStatus ? (
            <p className="mt-2 text-[12px] font-semibold text-[#B0194A]">{comment.offerStatus === "accepted" ? "Routine started" : comment.offerStatus === "declined" ? "Declined" : "Waiting"}</p>
          ) : null}
        </div>
      ) : null}
      <div className="mt-2 flex items-center gap-3 text-[12px] font-semibold text-[#6B575A]">
        <button
          type="button"
          aria-label={comment.liked ? "Unlike comment" : "Like comment"}
          onClick={() =>
            void toggleMomentCommentLike(comment.id)
              .then(() => onLiked())
              .catch(() => undefined)
          }
          className={`inline-flex items-center gap-1 ${comment.liked ? "text-[#E22C69]" : ""}`}
        >
          <Heart size={14} className={comment.liked ? "fill-[#E22C69]" : ""} />
          {comment.likeCount}
        </button>
        <button type="button" onClick={onOpenThread} className="inline-flex items-center gap-1">
          <MessageCircle size={14} />
          Thread
        </button>
        <button type="button" onClick={onReply}>
          Reply
        </button>
        {canManage ? (
          <button type="button" aria-label="Comment actions" onClick={() => setMenuOpen((open) => !open)} className="ml-auto">
            <MoreHorizontal size={16} />
          </button>
        ) : (
          <MoreHorizontal size={16} className="ml-auto text-[#C4A8AE]" />
        )}
      </div>
      {canManage && menuOpen ? (
        <div className="mt-2 flex gap-3 text-[12px] font-semibold text-[#B0194A]">
          <button type="button" onClick={onOffer}>Review shelf</button>
          <button type="button" onClick={onPin}>{comment.pinnedAt ? "Unpin" : "Pin"}</button>
        </div>
      ) : null}
    </article>
  );
}

function AttachSheet({
  profileId,
  routines,
  journeys,
  onClose,
  onAttach,
}: {
  profileId: string;
  routines: Array<{ id: string; name: string }>;
  journeys: CircleJourneyProgram[];
  onClose: () => void;
  onAttach: (next: { kind: MomentAttachKind; journeyId?: string; routineId?: string; productId?: string; photoId?: string }) => void;
}) {
  const [kind, setKind] = useState<MomentAttachKind | null>(null);
  const [shelf, setShelf] = useState<ShelfItem[]>([]);
  const [photos, setPhotos] = useState<Array<{ id: string; url: string; routineDay: number | null }>>([]);
  const [query, setQuery] = useState("");
  const [products, setProducts] = useState<Product[]>([]);
  const [picked, setPicked] = useState<{ journeyId?: string; routineId?: string; productId?: string; photoId?: string }>({});

  useEffect(() => {
    void loadShelf(profileId).then(setShelf);
    void listMyProgressPhotos(profileId).then(setPhotos).catch(() => setPhotos([]));
  }, [profileId]);

  const options: Array<{ kind: MomentAttachKind; label: string; copy: string }> = [
    { kind: "journey", label: "My Journey", copy: "Tag a journey you're on" },
    { kind: "routine", label: "My Routine", copy: "Tag a routine (e.g., Oily Skin Routine)" },
    { kind: "shelf", label: "My Shelf", copy: "Attach products from your shelf" },
    { kind: "product", label: "A Product", copy: "Mention a specific product" },
    { kind: "progress", label: "My Progress", copy: "Add a before/after or progress update" },
  ];

  return (
    <div className="absolute inset-0 z-20 flex items-end bg-black/40">
      <div className="max-h-[86%] w-full overflow-y-auto rounded-t-[28px] bg-[#FFF7F8] p-5 text-[#22070B]">
        <div className="mx-auto mb-2 h-1 w-10 rounded-full bg-[#D9C4C8]" />
        <div className="flex items-center justify-between">
          <span className="w-8" />
          <h3 className="flex-1 text-center text-[17px] font-bold">Add to Your Comment</h3>
          <button type="button" aria-label="Close" onClick={onClose}>
            <X size={18} />
          </button>
        </div>
        <p className="mt-2 text-center text-[13px] leading-5 text-[#6B575A]">Reference something from your skincare world to get better help or share your progress.</p>
        <div className="mt-4 space-y-2">
          {options.map((option) => (
            <button
              key={option.kind}
              type="button"
              onClick={() => setKind(option.kind)}
              className={`flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-left ${kind === option.kind ? "bg-[#FBE9EE] ring-1 ring-[#E22C69]" : "bg-white"}`}
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#FBE9EE] text-[#E22C69]">
                {option.kind === "journey" ? <Flag size={16} /> : option.kind === "routine" ? <Layers size={16} /> : option.kind === "shelf" ? <ShoppingBag size={16} /> : option.kind === "product" ? <Package size={16} /> : <Camera size={16} />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[14px] font-semibold">{option.label}</span>
                <span className="block text-[12px] text-[#6B575A]">{option.copy}</span>
              </span>
              <ChevronRight size={16} className="text-[#B0194A]" />
            </button>
          ))}
        </div>
        {kind === "journey" ? (
          <div className="mt-3 space-y-2">
            {journeys.map((journey) => (
              <button key={journey.id} type="button" onClick={() => setPicked({ journeyId: journey.id })} className={`block w-full rounded-2xl px-3 py-2 text-left text-[13px] ${picked.journeyId === journey.id ? "bg-[#FBE9EE]" : "bg-[#FBF7F6]"}`}>
                {journey.title}
              </button>
            ))}
          </div>
        ) : null}
        {kind === "routine" ? (
          <div className="mt-3 space-y-2">
            {routines.length === 0 ? <p className="text-[13px] text-[#6B575A]">You have no routine yet.</p> : null}
            {routines.map((routine) => (
              <button key={routine.id} type="button" onClick={() => setPicked({ routineId: routine.id })} className={`block w-full rounded-2xl px-3 py-2 text-left text-[13px] ${picked.routineId === routine.id ? "bg-[#FBE9EE]" : "bg-[#FBF7F6]"}`}>
                {routine.name}
              </button>
            ))}
          </div>
        ) : null}
        {kind === "shelf" ? <p className="mt-3 text-[13px] text-[#6B575A]">Your current shelf ({shelf.length}) will be attached.</p> : null}
        {kind === "product" ? (
          <div className="mt-3">
            <input
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                void searchProducts(event.target.value).then(setProducts).catch(() => setProducts([]));
              }}
              placeholder="Search products"
              className="h-11 w-full rounded-full bg-[#F4EEEE] px-4 text-[14px] outline-none"
            />
            <div className="mt-2 space-y-2">
              {products.slice(0, 8).map((product) => (
                <button key={product.id} type="button" onClick={() => setPicked({ productId: product.id })} className={`block w-full rounded-2xl px-3 py-2 text-left text-[13px] ${picked.productId === product.id ? "bg-[#FBE9EE]" : "bg-[#FBF7F6]"}`}>
                  {product.name}
                </button>
              ))}
            </div>
          </div>
        ) : null}
        {kind === "progress" ? (
          <div className="mt-3 grid grid-cols-3 gap-2">
            {photos.length === 0 ? <p className="col-span-3 text-[13px] text-[#6B575A]">No progress photos yet.</p> : null}
            {photos.map((photo) => (
              <button key={photo.id} type="button" onClick={() => setPicked({ photoId: photo.id })} className={`overflow-hidden rounded-xl ${picked.photoId === photo.id ? "ring-2 ring-[#B0194A]" : ""}`}>
                <img src={photo.url} alt="" className="h-20 w-full object-cover" />
              </button>
            ))}
          </div>
        ) : null}
        <button
          type="button"
          disabled={!kind || (kind === "journey" && !picked.journeyId) || (kind === "routine" && !picked.routineId) || (kind === "product" && !picked.productId) || (kind === "progress" && !picked.photoId) || (kind === "shelf" && shelf.length === 0)}
          onClick={() => kind && onAttach({ kind, ...picked })}
          className="mt-4 h-12 w-full rounded-full bg-[#E22C69] text-[14px] font-semibold text-white disabled:opacity-40"
        >
          Attach & Continue →
        </button>
      </div>
    </div>
  );
}

function OfferSheet({
  comment,
  onClose,
  onSend,
}: {
  comment: ThreadComment;
  onClose: () => void;
  onSend: (items: RoutineOfferItem[], note: string, name: string) => void;
}) {
  const shelf = comment.shelf;
  const [selected, setSelected] = useState<string[]>(shelf.map((item) => item.id));
  const [note, setNote] = useState("");
  const items = useMemo(
    () =>
      shelf
        .filter((item) => selected.includes(item.id))
        .map((item) => ({ shelfItemId: item.id, name: item.name, brand: item.brand, image: item.image, times: ["morning", "night"] as Array<"morning" | "night"> })),
    [shelf, selected],
  );

  return (
    <div className="absolute inset-0 z-20 flex items-end bg-black/40">
      <div className="max-h-[86%] w-full overflow-y-auto rounded-t-[28px] bg-white p-5 text-[#22070B]">
        <div className="flex items-center justify-between">
          <h3 className="text-[17px] font-bold">Tailored routine</h3>
          <button type="button" aria-label="Close" onClick={onClose}>
            <X size={18} />
          </button>
        </div>
        <p className="mt-2 text-[13px] text-[#6B575A]">
          {shelf.length ? `${comment.authorName}'s shelf` : "This comment has no shelf attached. Ask them to attach My Shelf, or reply in the thread."}
        </p>
        <div className="mt-3 space-y-2">
          {shelf.map((item) => (
            <label key={item.id} className="flex items-center gap-2 rounded-2xl bg-[#FBF7F6] px-3 py-2 text-[13px]">
              <input
                type="checkbox"
                checked={selected.includes(item.id)}
                onChange={() => setSelected((current) => (current.includes(item.id) ? current.filter((id) => id !== item.id) : [...current, item.id]))}
              />
              {item.name}
            </label>
          ))}
        </div>
        <textarea value={note} onChange={(event) => setNote(event.target.value)} placeholder="Note for this member" className="mt-3 h-20 w-full rounded-2xl bg-[#F4EEEE] p-3 text-[14px] outline-none" />
        <button
          type="button"
          disabled={items.length === 0}
          onClick={() => onSend(items, note, "Custom routine")}
          className="mt-3 h-12 w-full rounded-full bg-[#690719] text-[14px] font-semibold text-white disabled:opacity-40"
        >
          Send routine
        </button>
      </div>
    </div>
  );
}

function JourneyAttach({
  journeys,
  onClose,
  onPick,
}: {
  journeys: CircleJourneyProgram[];
  onClose: () => void;
  onPick: (id: string) => void;
}) {
  return (
    <div className="absolute inset-0 z-20 flex items-end bg-black/40">
      <div className="w-full rounded-t-[28px] bg-white p-5 text-[#22070B]">
        <div className="flex items-center justify-between">
          <h3 className="text-[17px] font-bold">Attach a journey</h3>
          <button type="button" aria-label="Close" onClick={onClose}>
            <X size={18} />
          </button>
        </div>
        <div className="mt-3 space-y-2">
          {journeys.map((journey) => (
            <button key={journey.id} type="button" onClick={() => onPick(journey.id)} className="block w-full rounded-2xl bg-[#F4EEEE] px-3 py-3 text-left text-[14px] font-semibold">
              {journey.title}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
