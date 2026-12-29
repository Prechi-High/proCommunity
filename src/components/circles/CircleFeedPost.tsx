import { useEffect, useId, useRef, useState } from "react";
import {
  Bookmark,
  ChevronRight,
  Heart,
  Layers,
  MessageCircle,
  MoreHorizontal,
  Repeat2,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { useSignedMedia } from "@/components/circles/circleDetailUi";
import { CircleReshareSheet } from "@/components/circles/CircleReshareSheet";
import { SharedRoutineCard } from "@/components/circles/SharedRoutineCard";
import { cachedMediaUrl } from "@/lib/mediaCache";
import {
  circleTypeLabel,
  type AttachedJourneyCard,
  type AttachedRoutineCard,
} from "@/services/circleFeedService";
import * as circleService from "@/services/circleService";
import { useNavigationStore } from "@/store/useNavigationStore";
import { LinkedText } from "@/components/posts/TagVisuals";
import { useUnmaskStore } from "@/store/useUnmaskStore";

export function CirclePostAttachments({
  journey,
  routine,
  canSuggest = false,
  onOpenJourney,
  onOpenRoutine,
}: {
  journey?: AttachedJourneyCard | null;
  routine?: AttachedRoutineCard | null;
  canSuggest?: boolean;
  onOpenJourney?: (id: string) => void;
  onOpenRoutine?: (routine: AttachedRoutineCard) => void;
}) {
  const journeySigned = useSignedMedia(journey?.coverUrl ? null : (journey?.coverPath ?? null));
  const journeyCover = journey?.coverUrl || journeySigned;
  const [routineExpanded, setRoutineExpanded] = useState(false);

  if (!journey && !routine) return null;

  return (
    <div className="mt-3 space-y-2">
      {journey ? (
        <button
          type="button"
          onClick={() => {
            if (journey.circleJourneyId && onOpenJourney) onOpenJourney(journey.circleJourneyId);
          }}
          disabled={!journey.circleJourneyId || !onOpenJourney}
          className="flex w-full items-center gap-3 rounded-[16px] bg-[#FDDCE5] px-3 py-2.5 text-left disabled:opacity-95"
        >
          {journeyCover ? (
            <img src={journeyCover} alt="" className="h-11 w-11 shrink-0 rounded-xl object-cover" />
          ) : (
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-[14px] font-bold text-[#E22C69]">
              J
            </span>
          )}
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[14px] font-bold text-[#2A0A1A]">{journey.title}</span>
            <span className="block text-[12px] text-[#2A0A1A]/70">{journey.subtitle}</span>
          </span>
          {journey.circleJourneyId && onOpenJourney ? (
            <ChevronRight size={16} className="shrink-0 text-[#2A0A1A]" />
          ) : null}
        </button>
      ) : null}
      {routine ? (
        <div className="space-y-2">
          <button
            type="button"
            onClick={() => {
              if (routine.contentId) {
                setRoutineExpanded((open) => !open);
              } else if (routine.isOwned && onOpenRoutine) {
                onOpenRoutine(routine);
              }
            }}
            className="flex w-full items-center gap-3 rounded-[16px] bg-[#FDDCE5]/90 px-3 py-2.5 text-left"
          >
            {routine.coverUrl ? (
              <img src={routine.coverUrl} alt="" className="h-11 w-11 shrink-0 rounded-xl object-cover" />
            ) : (
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-[#E22C69]">
                <Layers size={18} />
              </span>
            )}
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[14px] font-bold text-[#2A0A1A]">{routine.title}</span>
              <span className="block text-[12px] text-[#2A0A1A]/70">{routine.subtitle}</span>
            </span>
            {routine.contentId || routine.isOwned ? (
              <ChevronRight
                size={16}
                className={`shrink-0 text-[#2A0A1A] transition-transform ${routineExpanded ? "rotate-90" : ""}`}
              />
            ) : null}
          </button>
          {routineExpanded && routine.contentId ? (
            <div className="rounded-[16px] bg-[#2A0A1A] p-2 text-white">
              <SharedRoutineCard contentId={routine.contentId} canSuggest={canSuggest} />
              {routine.isOwned && onOpenRoutine ? (
                <button
                  type="button"
                  onClick={() => onOpenRoutine(routine)}
                  className="mt-2 w-full rounded-full border border-[#FFC7DC]/30 py-2 text-center text-[12px] font-semibold text-[#FFC7DC]"
                >
                  Open my routine
                </button>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

const activeFeedVideoListeners = new Set<(activeId: string | null) => void>();
let currentActiveFeedVideoId: string | null = null;

function setActiveFeedVideo(id: string | null) {
  currentActiveFeedVideoId = id;
  activeFeedVideoListeners.forEach((listener) => listener(id));
}

function subscribeActiveFeedVideo(listener: (activeId: string | null) => void) {
  activeFeedVideoListeners.add(listener);
  return () => {
    activeFeedVideoListeners.delete(listener);
  };
}

export function CircleCachedVideo({ src, cacheKey, className }: { src: string; cacheKey: string; className?: string }) {
  const instanceId = useId();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const userPausedRef = useRef(false);
  const inViewRef = useRef(false);
  const [url, setUrl] = useState(src);
  const [muted, setMuted] = useState(true);
  const [progress, setProgress] = useState(0);
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    let live = true;
    void cachedMediaUrl(cacheKey, src).then((next) => { if (live) setUrl(next); }).catch(() => undefined);
    return () => { live = false; };
  }, [src, cacheKey]);

  useEffect(() => {
    const video = videoRef.current;
    if (video) {
      video.muted = muted;
    }
  }, [muted, url]);

  useEffect(() => {
    return subscribeActiveFeedVideo((activeId) => {
      if (activeId && activeId !== instanceId) {
        const video = videoRef.current;
        if (video) {
          if (!video.paused) {
            video.pause();
            userPausedRef.current = true;
          }
          if (!video.muted) {
            video.muted = true;
            setMuted(true);
          }
        }
      }
    });
  }, [instanceId]);

  useEffect(() => {
    const el = containerRef.current;
    const video = videoRef.current;
    if (!el || !video) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        const inView = entry.isIntersecting && entry.intersectionRatio >= 0.4;
        inViewRef.current = inView;
        const center = el.getBoundingClientRect();
        const hit = document.elementFromPoint(center.left + center.width / 2, center.top + center.height / 2);
        const overlay = hit?.closest('[role="dialog"], [aria-modal="true"], .fixed.inset-0');
        const covered = Boolean(overlay && !overlay.contains(el));
        const canPlay = inView && !covered && document.visibilityState === "visible";
        if (canPlay && !userPausedRef.current && (!currentActiveFeedVideoId || currentActiveFeedVideoId === instanceId)) {
          void video.play().catch(() => undefined);
        } else if (!canPlay) {
          video.pause();
          if (currentActiveFeedVideoId === instanceId) setActiveFeedVideo(null);
        }
      },
      { threshold: [0, 0.4] },
    );

    observer.observe(el);
    return () => {
      observer.disconnect();
      if (currentActiveFeedVideoId === instanceId) {
        setActiveFeedVideo(null);
      }
    };
  }, [instanceId, url]);

  useEffect(() => {
    const video = videoRef.current;
    const el = containerRef.current;
    if (!video || !el) return;
    const sync = () => {
      const rect = el.getBoundingClientRect();
      const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
      const overlay = hit?.closest('[role="dialog"], [aria-modal="true"], .fixed.inset-0');
      const covered = Boolean(overlay && !overlay.contains(el));
      if (document.visibilityState !== "visible" || !inViewRef.current || covered) video.pause();
      else if (!userPausedRef.current && (!currentActiveFeedVideoId || currentActiveFeedVideoId === instanceId)) void video.play().catch(() => undefined);
    };
    document.addEventListener("visibilitychange", sync);
    window.addEventListener("focus", sync);
    window.addEventListener("blur", sync);
    const observer = new MutationObserver(sync);
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["aria-modal", "role", "class"] });
    return () => {
      document.removeEventListener("visibilitychange", sync);
      window.removeEventListener("focus", sync);
      window.removeEventListener("blur", sync);
      observer.disconnect();
    };
  }, [instanceId, url]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    let rafId: number | null = null;

    const syncProgress = () => {
      if (video.duration > 0 && Number.isFinite(video.duration)) {
        setProgress(Math.min(100, Math.max(0, (video.currentTime / video.duration) * 100)));
      }
    };

    const tick = () => {
      syncProgress();
      if (!video.paused && !video.ended) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const handlePlay = () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(tick);
    };

    const handlePause = () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      syncProgress();
    };

    video.addEventListener("play", handlePlay);
    video.addEventListener("pause", handlePause);
    video.addEventListener("timeupdate", syncProgress);
    video.addEventListener("loadedmetadata", syncProgress);
    if (!video.paused) handlePlay();

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      video.removeEventListener("play", handlePlay);
      video.removeEventListener("pause", handlePause);
      video.removeEventListener("timeupdate", syncProgress);
      video.removeEventListener("loadedmetadata", syncProgress);
    };
  }, [url]);

  const handleVideoTap = (event: React.MouseEvent<HTMLDivElement>) => {
    event.stopPropagation();
    const video = videoRef.current;
    if (!video) return;

    if (!focused) setFocused(true);
    if (video.muted) {
      video.muted = false;
      setMuted(false);
      userPausedRef.current = false;
      setActiveFeedVideo(instanceId);
      void video.play().catch(() => undefined);
      return;
    }

    if (video.paused) {
      userPausedRef.current = false;
      setActiveFeedVideo(instanceId);
      void video.play().catch(() => undefined);
    } else {
      userPausedRef.current = true;
      video.pause();
      if (currentActiveFeedVideoId === instanceId) {
        setActiveFeedVideo(null);
      }
    }
  };

  const handleToggleMute = (event: React.MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    const video = videoRef.current;
    if (!video) return;

    if (muted) {
      video.muted = false;
      setMuted(false);
      userPausedRef.current = false;
      setActiveFeedVideo(instanceId);
      void video.play().catch(() => undefined);
    } else {
      video.muted = true;
      setMuted(true);
    }
  };

  return (
    <div ref={containerRef} onClick={handleVideoTap} className={focused ? "fixed inset-0 z-[100] flex cursor-pointer items-center justify-center bg-black" : "relative h-full w-full cursor-pointer"}>
      <video
        ref={videoRef}
        src={url}
        autoPlay
        muted
        loop
        playsInline
        preload="metadata"
        className={focused ? "max-h-full max-w-full object-contain" : className}
      />
      {focused ? <button type="button" aria-label="Close video focus" onClick={(event) => { event.stopPropagation(); setFocused(false); userPausedRef.current = true; videoRef.current?.pause(); }} className="absolute right-4 top-4 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-black/55 text-white"><X size={20} /></button> : null}
      <button
        type="button"
        onClick={handleToggleMute}
        aria-label={muted ? "Unmute and play video" : "Mute video"}
        className="absolute bottom-3 right-3 flex h-8 w-8 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-sm transition-colors hover:bg-black/75"
      >
        {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
      </button>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[3px] bg-white/25">
        <div
          className="h-full bg-white"
          style={{ width: `${progress}%` }}
        />
      </div>
    </div>
  );
}

export function CirclePostActions({
  circleId,
  contentId,
  momentId,
  authorName,
  body,
  mediaUrl,
  mediaType,
  replyCountOverride,
  theme = "dark",
  onOpen,
}: {
  circleId: string;
  contentId?: string;
  momentId?: string;
  authorName: string;
  body: string;
  mediaUrl?: string | null;
  mediaType?: string | null;
  replyCountOverride?: number;
  theme?: "dark" | "light";
  onOpen: () => void;
}) {
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [mine, setMine] = useState<Set<string>>(new Set());
  const [replies, setReplies] = useState<Array<{ id: string; authorName: string; body: string }>>([]);
  const [reshareOpen, setReshareOpen] = useState(false);

  const likedMoments = useUnmaskStore((s) => s.likedMoments);
  const savedMoments = useUnmaskStore((s) => s.savedMoments);
  const repostedMoments = useUnmaskStore((s) => s.repostedMoments);
  const toggleLikeMoment = useUnmaskStore((s) => s.toggleLikeMoment);
  const toggleSaveMoment = useUnmaskStore((s) => s.toggleSaveMoment);
  const toggleRepostMoment = useUnmaskStore((s) => s.toggleRepostMoment);

  useEffect(() => {
    if (!contentId) return;
    void circleService.listCircleReactions([contentId]).then(({ counts: c, mine: m }) => {
      setCounts(c.get(contentId) ?? {});
      setMine(m.get(contentId) ?? new Set());
    }).catch(() => undefined);
    void circleService.listCircleContentReplies([contentId]).then((rows) => {
      setReplies(rows.map((row) => ({ id: row.id, authorName: row.authorName, body: row.body })));
    }).catch(() => undefined);
  }, [contentId]);

  const isMoment = !contentId && !!momentId;
  const hasLiked = isMoment ? !!likedMoments[momentId] : mine.has("like");
  const hasSaved = isMoment ? !!savedMoments[momentId] : mine.has("save");
  const hasReshared = isMoment ? !!repostedMoments[momentId] : mine.has("reshare");

  const react = async (type: "like" | "save" | "reshare") => {
    if (contentId) {
      const wasOn = mine.has(type);
      const nextOn = !wasOn;
      setMine((prev) => {
        const next = new Set(prev);
        if (nextOn) next.add(type);
        else next.delete(type);
        return next;
      });
      setCounts((prev) => ({ ...prev, [type]: Math.max(0, (prev[type] ?? 0) + (nextOn ? 1 : -1)) }));

      try {
        const confirmedOn = await circleService.toggleCircleReaction(contentId, type);
        if (confirmedOn !== nextOn) {
          setMine((prev) => {
            const next = new Set(prev);
            if (confirmedOn) next.add(type);
            else next.delete(type);
            return next;
          });
          setCounts((prev) => ({
            ...prev,
            [type]: Math.max(0, (prev[type] ?? 0) + (confirmedOn ? 1 : -1) - (nextOn ? 1 : -1)),
          }));
        }
      } catch (err) {
        setMine((prev) => {
          const next = new Set(prev);
          if (wasOn) next.add(type);
          else next.delete(type);
          return next;
        });
        setCounts((prev) => ({ ...prev, [type]: Math.max(0, (prev[type] ?? 0) + (wasOn ? 1 : -1) - (nextOn ? 1 : -1)) }));
        throw err;
      }
      return;
    }
    if (momentId) {
      if (type === "like") toggleLikeMoment(momentId);
      else if (type === "save") toggleSaveMoment(momentId);
      else if (type === "reshare") toggleRepostMoment(momentId);
    }
  };

  const iconSize = theme === "light" ? 20 : 24;
  const baseTone = theme === "light" ? "text-[#6B575A] dark:text-[#A8A1A2]" : "text-white/70";
  const activeTone = theme === "light" ? "text-[#8B1E2B] dark:text-[#FF4FA0]" : "text-[#FF4FA0]";

  return (
    <div className="mt-3">
      <div className={`flex items-center gap-5 ${baseTone}`}>
        <button type="button" onClick={onOpen} className="flex items-center gap-1 text-[13px]">
          <MessageCircle size={iconSize} /> {(replyCountOverride ?? (counts.comment || replies.length)) || ""}
        </button>
        <button type="button" onClick={() => setReshareOpen(true)} className={`flex items-center gap-1 text-[13px] ${hasReshared ? activeTone : ""}`}>
          <Repeat2 size={iconSize} /> {counts.reshare || ""}
        </button>
        <button type="button" onClick={() => void react("like")} className={`flex items-center gap-1 text-[13px] ${hasLiked ? activeTone : ""}`}>
          <Heart size={iconSize} fill={hasLiked ? "currentColor" : "none"} /> {counts.like || ""}
        </button>
        <button type="button" onClick={() => void react("save")} className={`ml-auto ${hasSaved ? activeTone : ""}`}>
          <Bookmark size={iconSize} fill={hasSaved ? "currentColor" : "none"} />
        </button>
      </div>
      {reshareOpen ? (
        <CircleReshareSheet
          target={{
            circleId,
            contentId,
            momentId,
            authorName,
            body,
            mediaUrl,
            mediaType,
            isReshared: hasReshared,
          }}
          onToggleUnmaskReshare={() => react("reshare")}
          onClose={() => setReshareOpen(false)}
        />
      ) : null}
    </div>
  );
}

export function CircleFeedPost({
  circleId,
  circleName,
  contentId,
  momentId,
  authorId,
  name,
  avatar,
  time,
  type,
  body,
  media,
  attachedJourney,
  attachedRoutine,
  canSuggest,
  replyCountOverride,
  highlighted,
  theme = "dark",
  onOpen,
  onOpenCircle,
  onOpenJourney,
  onOpenRoutine,
}: {
  circleId: string;
  circleName?: string;
  contentId?: string;
  momentId?: string;
  authorId?: string | null;
  name: string;
  avatar: string | null;
  time: string;
  type: string;
  body: string;
  media: Array<{ url: string; media_type: string }>;
  attachedJourney?: AttachedJourneyCard | null;
  attachedRoutine?: AttachedRoutineCard | null;
  canSuggest?: boolean;
  replyCountOverride?: number;
  highlighted?: boolean;
  theme?: "dark" | "light";
  onOpen: () => void;
  onOpenCircle?: (circleId: string) => void;
  onOpenJourney: (id: string) => void;
  onOpenRoutine?: (routine: AttachedRoutineCard) => void;
}) {
  const openProfile = useNavigationStore((s) => s.openProfile);
  const first = media[0];
  const postDomId = contentId ?? momentId;
  const handleOpenProfile = (event: React.MouseEvent) => {
    event.stopPropagation();
    if (authorId) openProfile(authorId);
  };

  const containerClass =
    theme === "light"
      ? "flex cursor-pointer gap-3 rounded-[12px] border border-black/[0.07] dark:border-white/[0.08] bg-white dark:bg-[#1C1C1C] shadow-[0_4px_16px_rgba(0,0,0,0.06)] dark:shadow-none p-4 text-[#111] dark:text-[#F5F3F2] transition-colors"
      : `flex cursor-pointer gap-3 border-b border-white/10 px-2 py-4 text-white transition-all duration-500 ${
          highlighted
            ? "rounded-[18px] bg-[#FF4FA0]/15 ring-2 ring-[#FF4FA0] shadow-[0_0_24px_rgba(255,79,160,0.35)]"
            : ""
        }`;

  return (
    <article
      id={postDomId ? `circle-post-${postDomId}` : undefined}
      onClick={onOpen}
      className={containerClass}
    >
      <div className="shrink-0 pt-0.5">
        <button
          type="button"
          onClick={handleOpenProfile}
          disabled={!authorId}
          aria-label={`View ${name}'s profile`}
          className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full bg-[#690719] text-[14px] font-bold text-white disabled:cursor-default"
        >
          {avatar ? <img src={avatar} alt="" className="h-full w-full object-cover" /> : name.charAt(0).toUpperCase()}
        </button>
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleOpenProfile}
            disabled={!authorId}
            className="truncate text-left text-[15px] font-semibold leading-tight hover:underline disabled:cursor-default"
          >
            {name}
          </button>
          <span className={`shrink-0 text-[13px] ${theme === "light" ? "text-[#8E8E93]" : "text-white/50"}`}>· {time}</span>
          <MoreHorizontal
            size={18}
            className={`ml-auto shrink-0 ${theme === "light" ? "text-[#8E8E93]" : "text-white/40"}`}
            onClick={(event) => event.stopPropagation()}
          />
        </div>
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
          {type ? (
            <span className="inline-flex items-center rounded-full bg-[#FF4FA0] px-2.5 py-0.5 text-[11px] font-semibold text-white">
              {circleTypeLabel(type)}
            </span>
          ) : null}
          {circleName ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenCircle?.(circleId);
              }}
              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                theme === "light"
                  ? "bg-[#8B1E2B]/[0.08] dark:bg-[#C4949B]/[0.14] text-[#7D1A24] dark:text-[#C4949B]"
                  : "bg-white/10 text-white/90"
              }`}
            >
              {circleName}
            </button>
          ) : null}
        </div>
        {body ? <p className="mt-1.5 whitespace-pre-wrap text-[15px] leading-relaxed"><LinkedText value={body} /></p> : null}
        {media.length ? (
          <div className={`mt-2.5 grid overflow-hidden rounded-[18px] ${media.length === 1 ? "" : "grid-cols-2 gap-1"}`}>
            {media.slice(0, 4).map((asset, index) => (
              <div key={`${asset.url}-${index}`} className={`relative min-w-0 overflow-hidden bg-black ${media.length === 1 ? "aspect-[4/5]" : "aspect-square"}`}>
                {asset.media_type === "video" ? (
                  <CircleCachedVideo src={asset.url} cacheKey={asset.url} className="h-full w-full object-cover" />
                ) : (
                  <img src={asset.url} alt="" className="h-full w-full object-cover" />
                )}
                {index === 3 && media.length > 4 ? <span className="absolute inset-0 flex items-center justify-center bg-black/60 text-2xl font-bold text-white">+{media.length - 4}</span> : null}
              </div>
            ))}
          </div>
        ) : null}
        <div onClick={(event) => event.stopPropagation()}>
          <CirclePostAttachments
            journey={attachedJourney}
            routine={attachedRoutine}
            canSuggest={canSuggest}
            onOpenJourney={onOpenJourney}
            onOpenRoutine={onOpenRoutine}
          />
          <CirclePostActions
            circleId={circleId}
            contentId={contentId}
            momentId={momentId}
            authorName={name}
            body={body}
            mediaUrl={first?.url ?? null}
            mediaType={first?.media_type ?? null}
            replyCountOverride={replyCountOverride}
            theme={theme}
            onOpen={onOpen}
          />
        </div>
      </div>
    </article>
  );
}
