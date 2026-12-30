import { useCallback, useEffect, useId, useRef, useState } from "react";
import { BadgeCheck, BarChart3, Bell, Camera, CheckCircle2, ChevronRight, Clock, Flag, Layers, Bookmark, Heart, MessageCircle, MoreHorizontal, Pencil, Play, Repeat2, Settings, Users, Volume2, VolumeX, X, Zap } from "lucide-react";
import { CircleActivityDetail } from "@/components/circles/CircleActivityDetail";
import { CircleBackgroundMedia } from "@/components/circles/CircleBackgroundMedia";
import { CircleEnter } from "@/components/circles/CircleEnter";
import { CircleJourneyDetail } from "@/components/circles/CircleJourneyDetail";
import { CircleLiveHub } from "@/components/circles/CircleLiveHub";
import { CircleMomentStage } from "@/components/circles/CircleMomentStage";
import { dateRange, programDay, useSignedMedia } from "@/components/circles/circleDetailUi";
import { CircleManage } from "@/components/circles/CircleManage";
import { CircleMomentComposer } from "@/components/circles/CircleMomentComposer";
import { CircleReshareSheet } from "@/components/circles/CircleReshareSheet";
import { SharedRoutineCard } from "@/components/circles/SharedRoutineCard";
import { MomentThumb } from "@/components/moments/MomentThumb";
import { LinkedText } from "@/components/posts/TagVisuals";
import { CirclePostMediaGrid } from "@/components/circles/CirclePostMediaGrid";
import { RoutineTracker } from "@/components/routine/RoutineTracker";
import { ErrorNote, Skeleton, refreshStoreRoutines, secondaryButton } from "@/components/routine/routineUi";
import * as circleService from "@/services/circleService";
import { cachedMediaUrl } from "@/lib/mediaCache";
import { compressMedia } from "@/lib/mediaCompress";
import { uploadCircleMedia } from "@/services/circleProgramService";
import { getPublicProfiles } from "@/services/publicProfiles";
import { circleOwnerVerified } from "@/services/circleMomentThreadService";
import {
  getCircleAnalytics,
  getCircleContentSettings,
  getCircleIdentity,
  getCirclePreview,
  listCircleJourneys,
  listCircleMoments,
  listCircleRoutines,
  signedCircleMediaUrl,
  type CircleIdentity,
  type CircleJourneyProgram,
  type CircleMoment,
  type CircleRoutineProgram,
  type ContentSettings,
} from "@/services/circleProgramService";
import { listRoutineMeta, routineErrorMessage, type RoutineMeta } from "@/services/routineLifecycleService";
import { supabase } from "@/services/authClient";
import { circleScreen, topCircleView, useCircleViewStore } from "@/store/useCircleViewStore";
import { useRoutineViewStore } from "@/store/useRoutineViewStore";
import { useNavigationStore } from "@/store/useNavigationStore";
import { useUnmaskStore } from "@/store/useUnmaskStore";

import {
  CircleCachedVideo as CachedVideo,
  CircleFeedPost as FeedPost,
  CirclePostAttachments as PostAttachments,
} from "@/components/circles/CircleFeedPost";
import {
  circleTimeAgo as ago,
  cleanCirclePostBody as cleanBody,
  loadCircleFeedContent,
  resolveCircleJourneyCard,
  resolveCircleRoutineCard,
  type AttachedJourneyCard,
  type AttachedRoutineCard,
  type CircleFeedContent as FeedContent,
  type LinkedJourneyMeta,
  type LinkedRoutineMeta,
} from "@/services/circleFeedService";

type FeedFilter = "all" | "questions" | "updates" | "progress" | "tips";

const OPEN_STATES = ["active", "paused", "draft"];
const FEED_PAGE = 20;

async function programCounts(circleId: string) {
  if (!supabase) return { journeys: {}, routines: {} } as Record<"journeys" | "routines", Record<string, number>>;
  const { data, error } = await supabase.rpc("get_circle_program_counts", { p_circle_id: circleId });
  if (error) throw error;
  return data as Record<"journeys" | "routines", Record<string, number>>;
}

function momentLabel(moment: CircleMoment, ownerId: string) {
  if (moment.author_id === ownerId) return "Creator";
  const words = (moment.body ?? "").trim().split(/\s+/).filter(Boolean);
  if (words[0]) return words[0].slice(0, 10);
  return moment.authorName.split(" ")[0] || "Moment";
}

export function CircleHome({ circleId, initialPostId }: { circleId: string; initialPostId?: string }) {
  const popContext = useNavigationStore((s) => s.popTabContext);
  const navigateContext = useUnmaskStore((s) => s.navigateContext);
  const selectTab = useNavigationStore((s) => s.selectTab);
  const routines = useUnmaskStore((s) => s.routines);
  const userJourneys = useUnmaskStore((s) => s.journeys);
  const profileId = useUnmaskStore((s) => s.profile.id);
  const isAuthenticated = useUnmaskStore((s) => s.isAuthenticated);
  const setCreateOpen = useUnmaskStore((s) => s.setCreateRoutineModalOpen);
  const setCreateEntry = useRoutineViewStore((s) => s.setCreateEntry);
  const openRoutine = useRoutineViewStore((s) => s.openRoutine);

  const [circle, setCircle] = useState<CircleIdentity | null>(null);
  const [membership, setMembership] = useState<string | null>(null);
  const [role, setRole] = useState<string | null>(null);
  const [previewOnly, setPreviewOnly] = useState(false);
  const [journeys, setJourneys] = useState<CircleJourneyProgram[]>([]);
  const [programs, setPrograms] = useState<CircleRoutineProgram[]>([]);
  const [counts, setCounts] = useState<Record<"journeys" | "routines", Record<string, number>>>({ journeys: {}, routines: {} });
  const [moments, setMoments] = useState<CircleMoment[]>([]);
  const [content, setContent] = useState<FeedContent[]>([]);
  const [linkedJourneys, setLinkedJourneys] = useState<Map<string, LinkedJourneyMeta>>(new Map());
  const [linkedRoutines, setLinkedRoutines] = useState<Map<string, LinkedRoutineMeta>>(new Map());
  const [meta, setMeta] = useState<Map<string, RoutineMeta>>(new Map());
  const [filter, setFilter] = useState<FeedFilter>("all");
  const [feedLimit, setFeedLimit] = useState(FEED_PAGE);
  const [focusId, setFocusId] = useState<string | null>(null);
  const [replyCounts, setReplyCounts] = useState<Record<string, number>>({});
  const [highlightedPostId, setHighlightedPostId] = useState<string | null>(initialPostId ?? null);
  const scrolledPostRef = useRef<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [momentContext, setMomentContext] = useState<{ activityId?: string; circleJourneyId?: string; journeyId?: string }>({});
  const [settings, setSettings] = useState<ContentSettings>({ questions: true, experiences: true, moments: true, activities: true });
  const [refreshKey, setRefreshKey] = useState(0);
  const [verified, setVerified] = useState(false);
  const [entered, setEntered] = useState(() => {
    try {
      return sessionStorage.getItem(`circle-entered:${circleId}`) === "1";
    } catch {
      return false;
    }
  });
  const [journeyPage, setJourneyPage] = useState(0);
  const [showAllJourneys, setShowAllJourneys] = useState(false);
  const [showActivities, setShowActivities] = useState(false);
  const view = useCircleViewStore((s) => topCircleView(s, circleId));
  const screen = useCircleViewStore((s) => circleScreen(s, circleId));
  const openView = useCircleViewStore((s) => s.open);
  const closeView = useCircleViewStore((s) => s.close);
  const openCircleComposer = useUnmaskStore((s) => s.openCircleComposer);
  const contentComposerOpen = useUnmaskStore((s) => s.circleComposerOpen);
  const openNotifications = useNavigationStore((s) => s.openNotifications);
  const avatar = useSignedMedia(circle?.avatar_path || circle?.cover_path);
  const [trackingId, setTrackingId] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [ownerTab, setOwnerTab] = useState<"overview" | "manage" | "community">("overview");
  const [ownerStats, setOwnerStats] = useState<Record<string, number> | null>(null);
  const [manageStart, setManageStart] = useState<"journey" | "routine" | "moment" | null>(null);

  const loadSeq = useRef(0);
  const load = useCallback(async () => {
    const seq = ++loadSeq.current;
    const stale = () => seq !== loadSeq.current;
    setError(null);
    try {
      const identity = await getCircleIdentity(circleId);
      if (stale()) return;
      if (!identity) {
        const preview = await getCirclePreview(circleId).catch(() => null);
        if (stale()) return;
        setCircle(preview);
        setPreviewOnly(Boolean(preview));
        setMembership(preview?.membership ?? null);
        setRole(null);
        if (!preview) setError("This Circle is private or no longer available.");
        return;
      }
      setPreviewOnly(false);
      setCircle(identity);
      const [member, journeyRows, programRows, feedData, programTotals, ownerVerified] = await Promise.all([
        isAuthenticated ? circleService.getMyCircleMembership(circleId) : Promise.resolve(null),
        listCircleJourneys(circleId),
        listCircleRoutines(circleId),
        loadCircleFeedContent({ circleId, limit: feedLimit }),
        isAuthenticated ? programCounts(circleId) : Promise.resolve({ journeys: {}, routines: {} }),
        isAuthenticated ? circleOwnerVerified(circleId).catch(() => false) : Promise.resolve(false),
      ]);
      if (stale()) return;
      setMembership(member?.status ?? null);
      setRole(member?.status === "active" ? member.role : null);
      setJourneys(journeyRows.filter((journey) => journey.status !== "draft" && journey.status !== "archived"));
      setPrograms(programRows.filter((program) => program.status === "active" || program.status === "scheduled"));
      setMoments(feedData.moments);
      setContent(feedData.content);
      setLinkedJourneys(feedData.linkedJourneys);
      setLinkedRoutines(feedData.linkedRoutines);

      setCounts(programTotals);
      setVerified(ownerVerified);
      if (member?.status === "active") {
        const next = await getCircleContentSettings(circleId).catch(() => null);
        if (next && !stale()) setSettings(next);
      }
    } catch (err) {
      if (!stale()) setError(routineErrorMessage(err, "Could not load this Circle."));
    } finally {
      if (!stale()) setLoading(false);
    }
  }, [circleId, isAuthenticated, feedLimit]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!profileId) return;
    listRoutineMeta(profileId)
      .then(setMeta)
      .catch(() => setMeta(new Map()));
  }, [profileId, routines]);

  const wasPosting = useRef(false);
  useEffect(() => {
    if (wasPosting.current && !contentComposerOpen) {
      setRefreshKey((key) => key + 1);
      void load();
    }
    wasPosting.current = contentComposerOpen;
  }, [contentComposerOpen, load]);

  const openMoment = (context: typeof momentContext = {}) => {
    setMomentContext(context);
    openView(circleId, { kind: "moment" });
  };

  const run = async (action: () => Promise<void>, fallback: string) => {
    setBusy(true);
    setActionError(null);
    try {
      await action();
    } catch (err) {
      setActionError(routineErrorMessage(err, fallback));
    } finally {
      setBusy(false);
    }
  };

  const join = () => {
    if (!isAuthenticated) {
      useUnmaskStore.getState().setAuthModalOpen(true, "gateway");
      return;
    }
    void run(async () => {
      await circleService.joinCircle(circleId);
      await load();
    }, "Could not join this Circle.");
  };

  const trackedRoutine = (match: (item: RoutineMeta) => boolean) =>
    routines.find((routine) => {
      const item = meta.get(routine.id);
      return item ? OPEN_STATES.includes(item.status) && match(item) : false;
    });

  const startSetup = (entry: { circleJourneyId?: string; programRoutineId?: string }) => {
    setCreateEntry({ circleId, ...entry });
    setCreateOpen(true);
  };

  const viewRoutine = (routineId: string) => {
    useCircleViewStore.getState().reset();
    selectTab("routine", { clearTabStack: true });
    openRoutine({ routineId });
  };

  const checkIn = (routineId: string) =>
    void run(async () => {
      await refreshStoreRoutines();
      setTrackingId(routineId);
    }, "Could not open today's routine.");

  const resolveJourneyCard = (circleJourneyId: string | null, journeyId: string | null): AttachedJourneyCard | null => {
    const direct =
      (circleJourneyId ? journeys.find((j) => j.id === circleJourneyId) : undefined) ??
      (journeyId ? journeys.find((j) => j.id === journeyId) : undefined);
    if (direct) {
      const day = programDay(direct.start_at, direct.target_value);
      const participants = counts.journeys[direct.id] ?? 0;
      return {
        id: direct.id,
        title: direct.title,
        subtitle: `${day ? `Day ${day}${direct.target_value ? ` of ${direct.target_value}` : ""}` : "Ongoing"} · ${participants} participating`,
        coverPath: direct.cover_path || circle?.cover_path || null,
        coverUrl: null,
        circleJourneyId: direct.id,
      };
    }
    if (!journeyId) return null;
    const remote = linkedJourneys.get(journeyId);
    const local = userJourneys.find((j) => j.id === journeyId);
    const linkedCircleId = remote?.circleJourneyId ?? local?.circleJourneyId ?? null;
    if (linkedCircleId) {
      const circleProgram = journeys.find((j) => j.id === linkedCircleId);
      if (circleProgram) {
        const day = programDay(circleProgram.start_at, circleProgram.target_value);
        const participants = counts.journeys[circleProgram.id] ?? 0;
        return {
          id: circleProgram.id,
          title: circleProgram.title,
          subtitle: `${day ? `Day ${day}${circleProgram.target_value ? ` of ${circleProgram.target_value}` : ""}` : "Ongoing"} · ${participants} participating`,
          coverPath: circleProgram.cover_path || circle?.cover_path || null,
          coverUrl: null,
          circleJourneyId: circleProgram.id,
        };
      }
    }
    const title = remote?.title || local?.title;
    if (!title) return null;
    const totalDays =
      remote?.targetType === "weeks" && remote.targetValue
        ? remote.targetValue * 7
        : local?.targetType === "weeks" && local.targetValue
          ? local.targetValue * 7
          : (remote?.targetValue ?? local?.targetValue ?? null);
    const day = programDay(remote?.startedAt ?? null, totalDays);
    const subtitleParts = [
      day ? `Day ${day}${totalDays ? ` of ${totalDays}` : ""}` : totalDays ? `${totalDays} days` : "Journey",
    ];
    if (local?.usageDuration && !day) subtitleParts.push(local.usageDuration);
    return {
      id: journeyId,
      title,
      subtitle: subtitleParts.join(" · "),
      coverPath: circle?.cover_path ?? null,
      coverUrl: remote?.image || local?.heroImage || local?.image || null,
      circleJourneyId: linkedCircleId,
    };
  };

  const resolveRoutineCard = (routineId: string | null, contentId?: string): AttachedRoutineCard | null => {
    if (!routineId) return null;
    const remote = linkedRoutines.get(routineId);
    const local = routines.find((r) => r.id === routineId);
    const program = programs.find((p) => p.id === routineId);
    if (local) {
      const steps = local.steps?.length ?? 0;
      const parts = ["Routine"];
      if (local.dayCount > 0) parts.push(`Day ${local.dayCount}${local.totalDays ? ` of ${local.totalDays}` : ""}`);
      if (steps > 0) parts.push(`${steps} step${steps === 1 ? "" : "s"}`);
      return {
        id: local.id,
        title: local.title,
        subtitle: parts.join(" · "),
        coverUrl: local.coverImage ?? null,
        contentId,
        isOwned: true,
      };
    }
    if (remote) {
      const parts = ["Routine"];
      if (remote.stepCount && remote.stepCount > 0) {
        parts.push(`${remote.stepCount} step${remote.stepCount === 1 ? "" : "s"}`);
      } else if (contentId) {
        parts.push("Tap to view plan");
      }
      return {
        id: remote.id,
        title: remote.title,
        subtitle: parts.join(" · "),
        coverUrl: remote.coverUrl,
        contentId,
        isOwned: false,
      };
    }
    if (program) {
      return {
        id: program.id,
        title: program.name,
        subtitle: program.duration_days ? `Routine · ${program.duration_days} days` : "Circle routine",
        coverUrl: null,
        contentId,
        isOwned: false,
      };
    }
    return {
      id: routineId,
      title: "Attached routine",
      subtitle: contentId ? "Routine · Tap to view plan" : "Routine",
      coverUrl: null,
      contentId,
      isOwned: false,
    };
  };

  const merged = [
    ...moments.map((moment) => ({ kind: "moment" as const, id: moment.id, at: moment.created_at, moment })),
    ...content.map((item) => ({ kind: "content" as const, id: item.id, at: item.createdAt, item })),
  ].sort((a, b) => b.at.localeCompare(a.at));
  const hasOlder = merged.length > feedLimit || moments.length === feedLimit || content.length === feedLimit;
  const feed = merged
    .slice(0, feedLimit)
    .filter((entry) => {
      if (filter === "all") return true;
      if (filter === "questions") return entry.kind === "content" && entry.item.type === "question";
      if (filter === "updates") return entry.kind === "content" && entry.item.type !== "question";
      if (filter === "tips") return (entry.kind === "content" && (entry.item.body ?? "").toLowerCase().includes("#tips")) || (entry.kind === "moment" && (entry.moment.body ?? "").toLowerCase().includes("tip"));
      if (filter === "progress") return entry.kind === "moment" && Boolean(entry.moment.routine_id || entry.moment.journey_id || entry.moment.circle_journey_id);
      return entry.kind === "moment" || entry.item.type === "experience";
    });

  const tracking = routines.find((routine) => routine.id === trackingId);
  const isMember = membership === "active";
  const isCircleOwner = role === "owner" || Boolean(circle && circle.owner_id === profileId);
  const canManage = role === "owner" || role === "moderator" || isCircleOwner;
  useEffect(() => {
    if (!isCircleOwner) return;
    setEntered(true);
    try {
      sessionStorage.setItem(`circle-entered:${circleId}`, "1");
    } catch {
      /* Keep owner access working when session storage is unavailable. */
    }
  }, [circleId, isCircleOwner]);
  useEffect(() => {
    if (!canManage) {
      setOwnerStats(null);
      return;
    }
    getCircleAnalytics(circleId, 30)
      .then(setOwnerStats)
      .catch(() => setOwnerStats(null));
  }, [canManage, circleId, refreshKey]);
  const trackedInJourney = screen?.kind === "journey" ? trackedRoutine((item) => item.circleJourneyId === screen.id) : undefined;
  const currentJourneys = journeys.filter((journey) => journey.status === "active" || journey.status === "scheduled" || journey.status === "paused");
  const pastJourneys = journeys.filter((journey) => journey.status === "ended");
  const journeySlides = [...currentJourneys, ...pastJourneys];
  const watching = view?.kind === "watch" ? moments.find((moment) => moment.id === view.id) : null;

  useEffect(() => {
    if (!initialPostId) return;
    setFilter("all");
    setHighlightedPostId(initialPostId);
    scrolledPostRef.current = null;
  }, [initialPostId]);

  useEffect(() => {
    if (!initialPostId || loading || scrolledPostRef.current === initialPostId) return;
    const inFeed = feed.some((entry) =>
      entry.kind === "moment" ? entry.moment.id === initialPostId : entry.item.id === initialPostId,
    );
    if (!inFeed) {
      if (hasOlder && feedLimit < 200) {
        setFeedLimit((limit) => limit + FEED_PAGE * 2);
      }
      return;
    }

    const rafId = window.requestAnimationFrame(() => {
      const el = document.getElementById(`circle-post-${initialPostId}`);
      if (!el) return;
      scrolledPostRef.current = initialPostId;
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    });

    const timer = window.setTimeout(() => {
      setHighlightedPostId((curr) => (curr === initialPostId ? null : curr));
    }, 3500);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timer);
    };
  }, [initialPostId, loading, feed, hasOlder, feedLimit]);

  if (loading) {
    return (
      <div className="mx-auto min-h-[100dvh] max-w-[480px] space-y-3 bg-[#2A0A1A] p-4">
        <Skeleton className="h-64" />
        <Skeleton />
        <Skeleton />
      </div>
    );
  }
  if (error || !circle) {
    return (
      <div className="mx-auto min-h-[100dvh] max-w-[480px] space-y-3 bg-[#2A0A1A] px-4 py-10 text-white">
        <ErrorNote message={error || "Circle unavailable"} onRetry={() => void load()} />
        <button type="button" onClick={popContext} className={`${secondaryButton} w-full`}>
          Back
        </button>
      </div>
    );
  }

  if (!entered && !view && !initialPostId) {
    return (
      <CircleEnter
        circle={circle}
        onBack={popContext}
        onEnter={() => {
          try {
            sessionStorage.setItem(`circle-entered:${circleId}`, "1");
          } catch {
            /* ignore */
          }
          setEntered(true);
        }}
      />
    );
  }

  return (
    <div className="relative mx-auto min-h-[100dvh] max-w-[480px] overflow-hidden bg-[#1A0610] pb-10 text-white">
      {canManage ? (
        <div className={`pointer-events-none absolute inset-x-0 top-0 ${isCircleOwner ? "h-64" : "h-44"}`}>
          <CircleBackgroundMedia circleId={circleId} mode="circle-home" chrome={false} className="h-full w-full" />
          <div className="absolute inset-0 bg-gradient-to-b from-black/20 to-[#1C080E]" />
        </div>
      ) : null}
      <header className={`relative px-3 pb-2 pt-3 ${isCircleOwner ? "flex h-56 flex-col justify-between" : ""}`}>
        {isCircleOwner && <div className="flex items-center justify-between">
          <button type="button" aria-label="Back" onClick={popContext} className="flex h-10 w-10 items-center justify-center rounded-full bg-black/40 text-2xl">‹</button>
          <button type="button" aria-label="Circle settings" onClick={() => openView(circleId, { kind: "manage", tab: "settings" })} className="flex h-10 w-10 items-center justify-center rounded-full bg-black/40"><Settings size={19} /></button>
        </div>}
        <div className="flex items-center gap-2">
          {!isCircleOwner && <button type="button" aria-label="Back" onClick={popContext} className="flex h-10 w-10 items-center justify-center">
            <span className="text-[28px] leading-none">‹</span>
          </button>}
          <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-[#FF4FA0] bg-[#690719] text-[16px] font-bold shadow-[0_0_16px_rgba(255,79,160,0.45)]">
            {avatar ? <img src={avatar} alt="" className="h-full w-full object-cover" /> : circle.name.charAt(0).toUpperCase()}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1">
              <h1 className={`truncate font-bold ${isCircleOwner ? "text-[24px]" : "text-[16px]"}`}>{circle.name}</h1>
              {verified ? <BadgeCheck size={16} className="shrink-0 fill-[#FF4FA0] text-[#2A0A1A]" aria-label="Verified" /> : null}
            </div>
            <p className="truncate text-[12px] text-white/70">
              {circle.member_count} member{circle.member_count === 1 ? "" : "s"} · {circle.visibility === "public" ? "Public" : "Private"}
            </p>
          </div>
          <button type="button" aria-label="Notifications" onClick={openNotifications} className="flex h-10 w-10 items-center justify-center">
            <Bell size={18} />
          </button>
          <button type="button" aria-label="Circle menu" aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)} className="flex h-10 w-10 items-center justify-center">
            <MoreHorizontal size={18} />
          </button>
        </div>
      </header>

      {menuOpen ? (
        <div className="absolute right-3 top-14 z-20 w-52 rounded-[18px] border border-[#FFC7DC]/25 bg-[#2A0A1A]/95 p-3 text-[13px] shadow-xl">
          {canManage ? (
            <button type="button" className="block w-full py-2 text-left font-semibold" onClick={() => { setMenuOpen(false); openView(circleId, { kind: "manage", tab: "overview" }); }}>
              Manage Circle
            </button>
          ) : null}
          <button type="button" className="block w-full py-2 text-left font-semibold" onClick={() => { setShowActivities(true); setMenuOpen(false); }}>
            Activities
          </button>
          {programs.length ? (
            <button type="button" className="block w-full py-2 text-left font-semibold" onClick={() => { setShowAllJourneys(true); setMenuOpen(false); }}>
              Circle routines
            </button>
          ) : null}
          <button
            type="button"
            className="block w-full py-2 text-left font-semibold"
            onClick={() => {
              void navigator.clipboard?.writeText(`${window.location.origin}/circles/${circleId}`);
              setMenuOpen(false);
            }}
          >
            Copy Circle link
          </button>
          {isMember && circle.owner_id !== profileId ? (
            <button
              type="button"
              className="block w-full py-2 text-left font-semibold text-[#FFC7DC]"
              onClick={() => {
                setMenuOpen(false);
                void run(async () => {
                  await circleService.leaveCircle(circleId);
                  await load();
                }, "Could not leave this Circle.");
              }}
            >
              Leave Circle
            </button>
          ) : null}
        </div>
      ) : null}

      <div className="relative px-4">
        {isCircleOwner && <section className="mt-3 space-y-3" aria-label="Circle home overview">
          <div className="grid grid-cols-3 gap-2">
            {[
              { label: "Members", value: circle.member_count, tab: "members" as const },
              { label: "Journeys", value: journeys.length, tab: "activities" as const },
              { label: "Routines", value: programs.length, tab: "activities" as const },
            ].map((stat) => <button key={stat.label} type="button" onClick={() => openView(circleId, { kind: "manage", tab: stat.tab })} className="rounded-2xl border border-[#E7A9BB]/30 bg-[#5A2035] p-3 text-center">
              <span className="block text-lg font-bold">{stat.value}</span><span className="text-xs text-white/75">{stat.label}</span>
            </button>)}
          </div>
          <div className="rounded-2xl border border-[#E7A9BB]/30 bg-[#3D1424] p-3">
            <h2 className="mb-2 font-bold">Quick Actions</h2>
            {(["journey", "routine", "moment"] as const).map((kind) => <button key={kind} type="button" onClick={() => {
              setManageStart(kind);
              openView(circleId, { kind: "manage", tab: "activities" });
            }} className="mb-1 flex min-h-10 w-full items-center justify-between rounded-xl bg-white/10 px-3 text-sm">
              Create {kind[0].toUpperCase() + kind.slice(1)} <ChevronRight size={16} />
            </button>)}
            <button type="button" onClick={() => openView(circleId, { kind: "manage", tab: "settings" })} className="flex min-h-10 w-full items-center justify-between rounded-xl bg-white/10 px-3 text-sm">Circle Settings <ChevronRight size={16} /></button>
          </div>
        </section>}
        {actionError ? <div className="mt-3"><ErrorNote message={actionError} /></div> : null}

        {isCircleOwner ? (
          <button
            type="button"
            onClick={() => openView(circleId, { kind: "manage", tab: "overview" })}
            className="mt-3 flex min-h-[72px] w-full items-center gap-3 rounded-[18px] border border-[#FF4FA0]/30 bg-gradient-to-r from-[#3A0C22] to-[#28101D] px-3.5 text-left shadow-[0_8px_24px_rgba(255,79,160,0.12)] transition-colors hover:border-[#FF4FA0]/60"
            aria-label="Open Circle owner dashboard"
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-[#FF4FA0]/15 text-[#FF8DBB]"><BarChart3 size={21} /></span>
            <span className="min-w-0 flex-1">
              <span className="block text-[14px] font-bold">Manage your Circle</span>
              <span className="mt-0.5 block truncate text-[11px] text-white/65">Analytics, activities, members, and settings</span>
            </span>
            <ChevronRight size={18} className="shrink-0 text-[#FF8DBB]" />
          </button>
        ) : null}

        {!isMember ? (
          <div className="mt-4 rounded-[22px] border border-[#FFC7DC]/25 bg-white/[0.04] p-5">
            <p className="text-[18px] font-bold">{membership === "pending" ? "Request pending" : "Join to participate"}</p>
            <p className="mt-1 text-[14px] leading-snug text-white/75">
              {circle.visibility === "private" ? "Private Circles need the creator to approve your request." : "Members can join Journeys, use Routines, check in and post Moments, Questions, and Updates."}
            </p>
            {membership !== "pending" ? (
              <button type="button" disabled={busy} onClick={join} className="mt-4 h-12 w-full rounded-full bg-[#FEABC5] text-[15px] font-bold text-[#2A0A1A]">
                {circle.visibility === "private" ? "Request to join" : "Join Circle"}
              </button>
            ) : null}
          </div>
        ) : null}

        {false && canManage ? (
          <div className="mt-3 grid grid-cols-3 border-b border-white/15">
            {(["overview", "manage", "community"] as const).map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => {
                  setOwnerTab(item);
                  if (item === "manage") openView(circleId, { kind: "manage", tab: "overview" });
                }}
                className={`h-10 text-[13px] font-semibold capitalize ${ownerTab === item ? "border-b-2 border-[#FF4FA0] text-white" : "text-white/70"}`}
              >
                {item}
              </button>
            ))}
          </div>
        ) : null}

        {false && canManage && ownerTab === "overview" ? (
          <section className="mt-4 space-y-4">
            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-[18px] bg-[#FFF7F8] px-2 py-3 text-center text-[#22070B]">
                <Users size={16} className="mx-auto text-[#E22C69]" />
                <p className="mt-1 text-[20px] font-bold tabular-nums">{circle.member_count}</p>
                <p className="text-[11px] text-[#6B575A]">Members</p>
              </div>
              <div className="rounded-[18px] bg-[#FFF7F8] px-2 py-3 text-center text-[#22070B]">
                <CheckCircle2 size={16} className="mx-auto text-[#E22C69]" />
                <p className="mt-1 text-[20px] font-bold tabular-nums">{ownerStats?.journeyParticipants ?? 0}</p>
                <p className="text-[11px] text-[#6B575A]">Active</p>
              </div>
              <div className="rounded-[18px] bg-[#FFF7F8] px-2 py-3 text-center text-[#22070B]">
                <BarChart3 size={16} className="mx-auto text-[#E22C69]" />
                <p className="mt-1 text-[20px] font-bold tabular-nums">
                  {circle.member_count > 0 ? Math.round(((ownerStats?.journeyParticipants ?? 0) / circle.member_count) * 100) : 0}%
                </p>
                <p className="text-[11px] text-[#6B575A]">Participation</p>
              </div>
            </div>
            <div className="rounded-[20px] bg-[#FFF7F8] p-3 text-[#22070B]">
              <h2 className="text-[16px] font-bold">Quick Actions</h2>
              <div className="mt-2 space-y-1">
                {(
                  [
                    ["journey", "Create Journey", Flag],
                    ["routine", "Create Routine", Layers],
                    ["moment", "Create Moment", Camera],
                  ] as Array<["journey" | "routine" | "moment", string, typeof Flag]>
                ).map(([key, label, Icon]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      setManageStart(key);
                      openView(circleId, { kind: "manage", tab: "overview" });
                    }}
                    className="flex h-12 w-full items-center gap-3 rounded-[16px] px-2 text-[14px] font-semibold"
                  >
                    <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#FBE9EE] text-[#E22C69]">
                      <Icon size={16} />
                    </span>
                    <span className="flex-1 text-left">{label}</span>
                    <span aria-hidden>›</span>
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => openView(circleId, { kind: "manage", tab: "settings" })}
                  className="flex h-12 w-full items-center gap-3 rounded-[16px] px-2 text-[14px] font-semibold"
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#FBE9EE] text-[#E22C69]">
                    <Settings size={16} />
                  </span>
                  <span className="flex-1 text-left">Circle Settings</span>
                  <span aria-hidden>›</span>
                </button>
              </div>
            </div>
          </section>
        ) : null}

        <>
            {moments.length > 0 ? (
            <section className="mt-4">
              <h2 className="text-[16px] font-bold">Moments</h2>
              <div className="mt-3 flex gap-3 overflow-x-auto pb-1">
                {isMember && (settings.moments || canManage) ? (
                  <button type="button" onClick={() => openMoment()} className="flex w-[74px] shrink-0 flex-col items-center gap-1">
                    <span className="flex h-[58px] w-[58px] items-center justify-center rounded-full border-2 border-[#FF4FA0] text-[28px] text-[#FFC7DC] shadow-[0_0_14px_rgba(255,79,160,0.45)]">+</span>
                    <span className="text-[12px] text-white/90">Add</span>
                  </button>
                ) : null}
                {moments.slice(0, 12).map((moment) => (
                  <button key={moment.id} type="button" onClick={() => openView(circleId, { kind: "watch", id: moment.id })} className="flex w-[64px] shrink-0 flex-col items-center gap-1">
                    <span className="h-[58px] w-[58px] rounded-full border-2 border-[#FF4FA0] p-[3px] shadow-[0_0_14px_rgba(255,79,160,0.4)]">
                      <span className="block h-full w-full overflow-hidden rounded-full bg-[#3A1228]">
                        {moment.media[0] ? (
                          <MomentThumb
                            src={moment.media[0].url}
                            mediaType={moment.media[0].media_type}
                            alt=""
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <span className="flex h-full w-full items-center justify-center text-[18px] font-bold text-[#FFC7DC]">{moment.authorName.charAt(0).toUpperCase()}</span>
                        )}
                      </span>
                    </span>
                    <span className="w-full truncate text-center text-[12px] text-white/90">{momentLabel(moment, circle.owner_id)}</span>
                  </button>
                ))}
              </div>
            </section>
            ) : null}

            {journeySlides.length > 0 ? (
            <section className="mt-4">
              <div className="flex items-center justify-between">
                <h2 className="text-[16px] font-bold">Journeys in This Circle</h2>
                <button type="button" onClick={() => setShowAllJourneys((open) => !open)} className="flex items-center text-[13px] font-semibold text-white">
                  View All <ChevronRight size={16} />
                </button>
              </div>
              {journeySlides.length === 0 ? (
                <p className="mt-2 text-[13px] text-white/65">No journeys yet.</p>
              ) : (
                <>
                  <div
                    className="mt-3 flex gap-3 overflow-x-auto pb-2"
                    onScroll={(event) => {
                      const width = event.currentTarget.clientWidth || 1;
                      setJourneyPage(Math.round(event.currentTarget.scrollLeft / width));
                    }}
                  >
                    {currentJourneys.map((journey) => (
                      <CurrentJourneyCard
                        key={journey.id}
                        journey={journey}
                        fallbackCover={circle.cover_path}
                        participants={counts.journeys[journey.id] ?? 0}
                        onOpen={() => openView(circleId, { kind: "journey", id: journey.id })}
                      />
                    ))}
                    {pastJourneys.map((journey) => (
                      <PastJourneyCard
                        key={journey.id}
                        journey={journey}
                        fallbackCover={circle.cover_path}
                        participants={counts.journeys[journey.id] ?? 0}
                        onOpen={() => openView(circleId, { kind: "journey", id: journey.id })}
                      />
                    ))}
                  </div>
                  {journeySlides.length > 1 ? (
                    <div className="mt-1 flex justify-center gap-1.5">
                      {journeySlides.map((journey, index) => (
                        <span key={journey.id} className={`rounded-full ${index === journeyPage ? "h-2 w-2 bg-[#FF3B94]" : "h-2 w-2 bg-[#85445A]"}`} />
                      ))}
                    </div>
                  ) : null}
                </>
              )}
              {showAllJourneys ? (
                <div className="mt-3 space-y-2">
                  {journeys.map((journey) => (
                    <button key={journey.id} type="button" onClick={() => openView(circleId, { kind: "journey", id: journey.id })} className="flex w-full items-center justify-between rounded-[16px] border border-[#FFC7DC]/20 bg-white/5 px-3 py-3 text-left">
                      <span>
                        <span className="block text-[14px] font-semibold">{journey.title}</span>
                        <span className="block text-[12px] text-white/65">{journey.status === "ended" ? "Past journey" : "Current journey"} · {counts.journeys[journey.id] ?? 0} participating</span>
                      </span>
                      <ChevronRight size={16} />
                    </button>
                  ))}
                  {programs.map((program) => {
                    const tracked = trackedRoutine((item) => item.sourceCircleRoutineId === program.id);
                    return (
                      <div key={program.id} className="rounded-[16px] border border-[#FFC7DC]/20 bg-white/5 px-3 py-3">
                        <p className="text-[14px] font-semibold">{program.name}</p>
                        <p className="text-[12px] text-white/65">
                          {(program.definition.products ?? []).length} products · {counts.routines[program.id] ?? 0} tracking
                        </p>
                        {tracked ? (
                          <button type="button" onClick={() => viewRoutine(tracked.id)} className="mt-2 text-[12px] font-semibold text-[#FFC7DC]">
                            View my routine
                          </button>
                        ) : isMember ? (
                          <button type="button" onClick={() => startSetup({ programRoutineId: program.id })} className="mt-2 text-[12px] font-semibold text-[#FFC7DC]">
                            Use This Routine
                          </button>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              ) : null}
            </section>
            ) : null}

            {showActivities ? (
              <section className="mt-6 space-y-3">
                <h2 className="text-[16px] font-bold">Activities</h2>
                <CircleLiveHub circleId={circleId} embedded revision={refreshKey} onOpenActivity={(id) => openView(circleId, { kind: "activity", id })} />
              </section>
            ) : null}

            <section className="mt-4">
              <div className="flex items-center justify-between">
                <h2 className="text-[20px] font-bold">Community</h2>
                <span className="flex items-center gap-2 rounded-full border border-white/15 px-3 py-1.5 text-[12px] text-white/80">
                  <Bell size={14} /> Get alerts
                  <span className="relative h-5 w-9 rounded-full bg-[#FF4FA0]">
                    <span className="absolute right-0.5 top-0.5 h-4 w-4 rounded-full bg-white" />
                  </span>
                </span>
              </div>
              {merged.length > 0 ? (
              <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
                {(["all", "questions", "updates", "progress", "tips"] as FeedFilter[]).map((item) => (
                  <button
                    key={item}
                    type="button"
                    aria-pressed={filter === item}
                    onClick={() => setFilter(item)}
                    className={`h-9 shrink-0 rounded-full px-3 text-[12px] font-semibold ${filter === item ? "bg-[#FEABC5] text-[#2A0A1A]" : "bg-[#6B2E40] text-white"}`}
                  >
                    {item[0].toUpperCase() + item.slice(1)}
                  </button>
                ))}
              </div>
              ) : null}
              {merged.length > 0 && isMember ? (
                <button type="button" onClick={() => openCircleComposer({ circleId })} className="mt-3 flex w-full items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-2 text-left text-[13px] text-white/70">
                  <span className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-full bg-[#690719] text-[12px] font-bold text-white">{(circle.name || "U").charAt(0)}</span>
                  <span className="flex-1">Share something with the Circle...</span>
                  <Pencil size={16} className="text-white/60" />
                </button>
              ) : null}
              <div className="mt-3">
                {merged.length === 0 ? (
                  <div className="flex flex-col items-center px-2 py-12 text-center">
                    <span className="relative flex h-16 w-16 items-center justify-center text-[#FF4FA0]">
                      <MessageCircle size={36} strokeWidth={1.5} />
                      <span className="absolute -right-1 -top-1 text-[10px]">✦</span>
                    </span>
                    <p className="mt-5 text-[20px] font-bold">No posts yet</p>
                    <p className="mt-2 max-w-[300px] text-[15px] leading-snug text-white/70">
                      Be the first to share a question, update, progress, or tip with the Circle.
                    </p>
                    <button type="button" onClick={() => (isMember ? openCircleComposer({ circleId }) : join())} className="mt-10 flex w-full items-center justify-center gap-2 rounded-full border border-[#FF4FA0]/60 px-4 py-3.5 text-[15px] font-semibold text-white">
                      <Pencil size={16} /> Share something with the Circle...
                    </button>
                  </div>
                ) : feed.length === 0 ? (
                  <p className="py-8 text-center text-[14px] text-white/60">No {filter} yet.</p>
                ) : (
                  feed.map((entry) => {
                    if (entry.kind === "moment") {
                      const m = entry.moment;
                      return (
                        <FeedPost
                          key={entry.id}
                          circleId={circleId}
                          momentId={m.id}
                          authorId={m.author_id}
                          name={m.authorName}
                          avatar={m.authorAvatar}
                          time={ago(m.created_at)}
                          type={m.routine_id || m.journey_id || m.circle_journey_id ? "progress" : "update"}
                          body={cleanBody(m.body)}
                          media={m.media}
                          attachedJourney={resolveJourneyCard(m.circle_journey_id ?? null, m.journey_id ?? null)}
                          attachedRoutine={resolveRoutineCard(m.routine_id ?? null)}
                          canSuggest={canManage}
                          highlighted={highlightedPostId === m.id}
                          onOpen={() => openView(circleId, { kind: "watch", id: m.id })}
                          onOpenJourney={(id) => openView(circleId, { kind: "journey", id })}
                          onOpenRoutine={(routine) => {
                            if (routine.isOwned) viewRoutine(routine.id);
                          }}
                        />
                      );
                    }
                    const item = entry.item;
                    return (
                      <FeedPost
                        key={entry.id}
                        circleId={circleId}
                        authorId={item.authorId}
                        name={item.authorName}
                        avatar={item.authorAvatar}
                        time={ago(item.createdAt)}
                        type={item.type}
                        body={cleanBody(item.body)}
                        media={item.media}
                        attachedJourney={resolveJourneyCard(null, item.journeyId)}
                        attachedRoutine={resolveRoutineCard(item.routineId, item.id)}
                        canSuggest={canManage}
                        contentId={item.id}
                        replyCountOverride={replyCounts[item.id]}
                        highlighted={highlightedPostId === item.id}
                        onOpen={() => setFocusId(item.id)}
                        onOpenJourney={(id) => openView(circleId, { kind: "journey", id })}
                        onOpenRoutine={(routine) => {
                          if (routine.isOwned) viewRoutine(routine.id);
                        }}
                      />
                    );
                  })
                )}
                {hasOlder ? (
                  <button type="button" onClick={() => setFeedLimit((limit) => limit + FEED_PAGE)} className={`${secondaryButton} w-full`}>
                    Show older
                  </button>
                ) : null}
              </div>
            </section>
        </>
      </div>

      {screen?.kind === "journey" ? (
        <CircleJourneyDetail
          key={screen.id}
          circleId={circleId}
          journeyId={screen.id}
          isMember={isMember}
          canManage={canManage}
          trackedRoutineId={trackedInJourney?.id ?? null}
          trackedStatus={trackedInJourney ? (meta.get(trackedInJourney.id)?.status ?? null) : null}
          refreshKey={refreshKey}
          onClose={() => {
            closeView();
            void load();
          }}
          onSetup={(circleJourneyId, programRoutineId) => startSetup({ circleJourneyId, programRoutineId })}
          onCheckIn={checkIn}
          onViewRoutine={viewRoutine}
          onMoment={(circleJourneyId, journeyId) => openMoment({ circleJourneyId, journeyId: journeyId ?? undefined })}
          onPost={(contentType, journeyId) => openCircleComposer({ circleId, journeyId, contentType })}
        />
      ) : null}

      {screen?.kind === "activity" ? (
        <CircleActivityDetail
          key={screen.id}
          circleId={circleId}
          activityId={screen.id}
          canManage={canManage}
          refreshKey={refreshKey}
          onClose={() => {
            closeView();
            setRefreshKey((key) => key + 1);
            void load();
          }}
          onMoment={(activityId) => openMoment({ activityId })}
          onPost={(contentType, activityId) => openCircleComposer({ circleId, activityId, contentType })}
        />
      ) : null}

      {screen?.kind === "manage" && canManage ? (
        <CircleManage
          circleId={circleId}
          tab={screen.tab}
          startForm={manageStart}
          onClose={() => {
            setManageStart(null);
            closeView();
            void load();
          }}
        />
      ) : null}

      {view?.kind === "moment" && isMember ? (
        <CircleMomentComposer
          circleId={circleId}
          {...momentContext}
          onClose={closeView}
          onPublished={() => {
            setRefreshKey((key) => key + 1);
            void load();
          }}
        />
      ) : null}

      {focusId ? (() => {
        const entry = feed.find((item) => item.kind === "content" && item.item.id === focusId);
        if (!entry || entry.kind !== "content") return null;
        return (
          <PostFocus
            circleId={circleId}
            onClose={() => setFocusId(null)}
            post={{
              id: entry.item.id,
              authorId: entry.item.authorId,
              name: entry.item.authorName,
              avatar: entry.item.authorAvatar,
              body: cleanBody(entry.item.body),
              media: entry.item.media,
              attachedJourney: resolveJourneyCard(null, entry.item.journeyId),
              attachedRoutine: resolveRoutineCard(entry.item.routineId, entry.item.id),
            }}
            resolveJourneyCard={resolveJourneyCard}
            resolveRoutineCard={resolveRoutineCard}
            canSuggest={canManage}
            onReplyCountChange={(count) =>
              setReplyCounts((prev) => ({ ...prev, [entry.item.id]: count }))
            }
            onOpenJourney={(id) => {
              setFocusId(null);
              openView(circleId, { kind: "journey", id });
            }}
            onOpenRoutine={(routine) => {
              if (routine.isOwned) {
                setFocusId(null);
                viewRoutine(routine.id);
              }
            }}
          />
        );
      })() : null}

      {watching ? (
        <CircleMomentStage
          circleId={circleId}
          moment={watching}
          ownerId={circle.owner_id}
          canManage={canManage}
          isMember={isMember}
          journeys={journeys}
          moments={moments}
          onClose={closeView}
          onOpenMoment={(id) => openView(circleId, { kind: "watch", id })}
          onOpenJourney={(id) => {
            closeView();
            openView(circleId, { kind: "journey", id });
          }}
        />
      ) : null}

      {tracking ? (
        <RoutineTracker
          routine={tracking}
          meta={meta.get(tracking.id)}
          onClose={() => setTrackingId(null)}
          onOpenCircle={() => setTrackingId(null)}
        />
      ) : null}
    </div>
  );
}

function CurrentJourneyCard({
  journey,
  fallbackCover,
  participants,
  onOpen,
}: {
  journey: CircleJourneyProgram;
  fallbackCover: string | null;
  participants: number;
  onOpen: () => void;
}) {
  const cover = useSignedMedia(journey.cover_path || fallbackCover);
  const day = programDay(journey.start_at, journey.target_value);
  return (
    <button
      type="button"
      onClick={onOpen}
      className="relative h-[176px] w-[214px] shrink-0 overflow-hidden rounded-[22px] border border-white/10 bg-[#3A1228] p-3 text-left text-white shadow-[0_8px_24px_rgba(0,0,0,0.35)]"
    >
      {cover ? <img src={cover} alt="" className="absolute inset-0 h-full w-full object-cover" /> : null}
      <span className="absolute inset-0 bg-gradient-to-t from-[#1C080E] via-[#1C080E]/70 to-[#1C080E]/15" />
      <span className="relative flex h-full flex-col">
        <span className="inline-flex w-fit items-center gap-1 rounded-full bg-[#FFC7DC] px-2 py-1 text-[11px] font-semibold text-[#2A0A1A]">
          <Zap size={11} className="fill-[#F08A24] text-[#F08A24]" />
          Current Journey
        </span>
        <span className="mt-2 line-clamp-2 text-[18px] font-bold leading-tight">{journey.title}</span>
        <span className="mt-1 text-[12px] text-white">
          {day ? `Day ${day}${journey.target_value ? ` of ${journey.target_value}` : ""}` : journey.target_value ? `${journey.target_value} days` : "Ongoing"}
        </span>
        <span className="mt-auto flex items-center justify-between text-[12px] text-white">
          <span className="inline-flex items-center gap-1">
            <Users size={14} />
            {participants} participating
          </span>
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#FFC7DC] text-[#2A0A1A]">
            <ChevronRight size={16} />
          </span>
        </span>
      </span>
    </button>
  );
}

function PastJourneyCard({
  journey,
  fallbackCover,
  participants,
  onOpen,
}: {
  journey: CircleJourneyProgram;
  fallbackCover: string | null;
  participants: number;
  onOpen: () => void;
}) {
  const cover = useSignedMedia(journey.cover_path || fallbackCover);
  return (
    <button type="button" onClick={onOpen} className="relative h-[176px] w-[196px] shrink-0 overflow-hidden rounded-[22px] border border-[#DEA7AC] bg-[#3A1228] p-3 text-left text-white">
      {cover ? <img src={cover} alt="" className="absolute inset-0 h-full w-full object-cover" /> : null}
      <span className="absolute inset-0 bg-gradient-to-t from-[#1C080E] via-[#1C080E]/72 to-[#1C080E]/20" />
      <span className="relative flex h-full flex-col">
        <span className="inline-flex w-fit items-center gap-1 rounded-full bg-[#FFC7DC]/90 px-2 py-0.5 text-[10px] font-semibold text-[#2A0A1A]">
          <Clock size={11} />
          Past Journey
        </span>
        <span className="mt-2 text-[15px] font-bold leading-tight">{journey.title}</span>
        <span className="mt-auto text-[11px] text-white/90">
          {journey.target_value ? `${journey.target_value} days` : dateRange(journey.start_at, journey.end_at)} · {participants} joined
        </span>
      </span>
    </button>
  );
}


type ReplyAttachments = {
  images: string[];
  journeyId: string | null;
  routineId: string | null;
};

type LoadedReply = {
  id: string;
  authorId: string;
  authorName: string;
  authorAvatar: string | null;
  body: string;
  createdAt: string;
  imageUrls: string[];
  journeyCard: AttachedJourneyCard | null;
  routineCard: AttachedRoutineCard | null;
  rawJourneyId: string | null;
  rawRoutineId: string | null;
};

function parseReplyBody(raw: string): { text: string; attachments: ReplyAttachments } {
  const images: string[] = [];
  let journeyId: string | null = null;
  let routineId: string | null = null;
  const regex = /\[\[attach:([^\]]+)\]\]/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(raw)) !== null) {
    const token = match[1];
    const colon = token.indexOf(":");
    if (colon === -1) continue;
    const kind = token.slice(0, colon);
    const val = token.slice(colon + 1).trim();
    if (!val) continue;
    if (kind === "image") images.push(val);
    else if (kind === "journey") journeyId = val;
    else if (kind === "routine") routineId = val;
  }
  const text = raw.replace(/\n?\[\[attach:[^\]]+\]\]/g, "").trim();
  return { text, attachments: { images, journeyId, routineId } };
}

function PostFocus({
  circleId,
  post,
  resolveJourneyCard,
  resolveRoutineCard,
  canSuggest = false,
  onReplyCountChange,
  onOpenJourney,
  onOpenRoutine,
  onClose,
}: {
  circleId: string;
  post: {
    id: string;
    authorId?: string | null;
    name: string;
    avatar: string | null;
    body: string;
    media: Array<{ url: string; media_type: string }>;
    attachedJourney?: AttachedJourneyCard | null;
    attachedRoutine?: AttachedRoutineCard | null;
  };
  resolveJourneyCard: (circleJourneyId: string | null, journeyId: string | null) => AttachedJourneyCard | null;
  resolveRoutineCard: (routineId: string | null, contentId?: string) => AttachedRoutineCard | null;
  canSuggest?: boolean;
  onReplyCountChange?: (count: number) => void;
  onOpenJourney?: (id: string) => void;
  onOpenRoutine?: (routine: AttachedRoutineCard) => void;
  onClose: () => void;
}) {
  const openProfile = useNavigationStore((s) => s.openProfile);
  const currentUserId = useUnmaskStore((s) => s.profile.id);
  const userJourneys = useUnmaskStore((s) => s.journeys);
  const userRoutines = useUnmaskStore((s) => s.routines);
  const followedCreators = useUnmaskStore((s) => s.followedCreators);
  const toggleFollowCreator = useUnmaskStore((s) => s.toggleFollowCreator);
  const [replies, setReplies] = useState<LoadedReply[]>([]);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState("");
  const [err, setErr] = useState<string | null>(null);

  const canFollow = Boolean(post.authorId && post.authorId !== currentUserId);
  const isFollowing = post.authorId ? !!followedCreators[post.authorId] : false;

  const clearImage = () => {
    setImageFile(null);
    if (imagePreview) URL.revokeObjectURL(imagePreview);
    setImagePreview(null);
  };

  useEffect(() => {
    return () => {
      if (imagePreview) URL.revokeObjectURL(imagePreview);
    };
  }, [imagePreview]);

  const load = async () => {
    const rows = await circleService.listCircleContentReplies([post.id]);
    const profiles = await getPublicProfiles(supabase, rows.map((row) => row.authorId));

    // Parse all attachments from each reply body.
    const parsedRows = rows.map((row) => ({
      row,
      parsed: parseReplyBody(row.body),
    }));

    // Optionally resolve cross-user journey/routine cards via RPC (safe if migration not yet applied).
    const replyIdsWithAttachments = parsedRows
      .filter(({ parsed }) => parsed.attachments.journeyId || parsed.attachments.routineId)
      .map(({ row }) => row.id);
    const remoteReplyJourneys = new Map<string, AttachedJourneyCard>();
    const remoteReplyRoutines = new Map<string, AttachedRoutineCard>();
    if (replyIdsWithAttachments.length > 0 && supabase) {
      try {
        const { data } = await supabase.rpc("get_circle_reply_attachments", {
          p_reply_ids: replyIdsWithAttachments,
        });
        if (Array.isArray(data)) {
          for (const item of data as Array<{
            replyId?: string;
            journey?: { id?: string; title?: string; targetType?: string | null; targetValue?: number | null; startedAt?: string | null; circleJourneyId?: string | null; image?: string | null } | null;
            routine?: { id?: string; title?: string; stepCount?: number | null } | null;
          }>) {
            if (!item.replyId) continue;
            if (item.journey?.id && item.journey.title) {
              const totalDays =
                item.journey.targetType === "weeks" && item.journey.targetValue
                  ? item.journey.targetValue * 7
                  : (item.journey.targetValue ?? null);
              const day = programDay(item.journey.startedAt ?? null, totalDays);
              remoteReplyJourneys.set(item.replyId, {
                id: item.journey.id,
                title: item.journey.title,
                subtitle: day
                  ? `Day ${day}${totalDays ? ` of ${totalDays}` : ""}`
                  : totalDays
                    ? `${totalDays} days`
                    : "Journey",
                coverPath: null,
                coverUrl: item.journey.image ?? null,
                circleJourneyId: item.journey.circleJourneyId ?? null,
              });
            }
            if (item.routine?.id && item.routine.title) {
              const parts = ["Routine"];
              if (item.routine.stepCount && item.routine.stepCount > 0) {
                parts.push(`${item.routine.stepCount} step${item.routine.stepCount === 1 ? "" : "s"}`);
              }
              remoteReplyRoutines.set(item.replyId, {
                id: item.routine.id,
                title: item.routine.title,
                subtitle: parts.join(" · "),
                coverUrl: null,
                isOwned: false,
              });
            }
          }
        }
      } catch {
        /* RPC not installed yet — local/circle resolvers below still handle attachments. */
      }
    }

    const loaded = await Promise.all(
      parsedRows.map(async ({ row, parsed }) => {
        const imageUrls = await Promise.all(
          parsed.attachments.images.map(async (rawPath) => {
            if (/^(https?:|data:|blob:)/.test(rawPath)) return rawPath;
            try {
              return await signedCircleMediaUrl(rawPath);
            } catch {
              return "";
            }
          }),
        );

        const resolvedJourney =
          (parsed.attachments.journeyId ? resolveJourneyCard(null, parsed.attachments.journeyId) : null) ??
          remoteReplyJourneys.get(row.id) ??
          null;
        const resolvedRoutine =
          (parsed.attachments.routineId ? resolveRoutineCard(parsed.attachments.routineId) : null) ??
          remoteReplyRoutines.get(row.id) ??
          null;

        return {
          id: row.id,
          authorId: row.authorId,
          authorName: profiles.get(row.authorId)?.displayName || row.authorName,
          authorAvatar: profiles.get(row.authorId)?.avatarUrl ?? null,
          body: parsed.text,
          createdAt: row.createdAt,
          imageUrls: imageUrls.filter(Boolean),
          journeyCard: resolvedJourney,
          routineCard: resolvedRoutine,
          rawJourneyId: parsed.attachments.journeyId,
          rawRoutineId: parsed.attachments.routineId,
        };
      }),
    );

    setReplies(loaded);
    onReplyCountChange?.(loaded.length);
  };

  useEffect(() => { void load().catch((e) => setErr(e instanceof Error ? e.message : "Could not load comments")); }, [post.id]);

  const handlePickImage = async (file: File | undefined) => {
    if (!file) return;
    setErr(null);
    const compressed = await compressMedia(file).catch(() => null);
    const ready = compressed?.file ?? file;
    if (imagePreview) URL.revokeObjectURL(imagePreview);
    setImageFile(ready);
    setImagePreview(URL.createObjectURL(ready));
  };

  const hasContent = Boolean(draft.trim() || imageFile);

  return (
    <div className="fixed inset-0 z-[80] flex flex-col bg-[#1A0610] text-white">
      <div className="flex items-center gap-2 px-3 py-3">
        <button type="button" onClick={onClose} className="flex h-10 w-10 items-center justify-center">✕</button>
        <h2 className="flex-1 text-center text-[16px] font-bold">Post</h2>
        <span className="w-10" />
      </div>
      <div className="flex-1 overflow-y-auto px-4 pb-6">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            disabled={!post.authorId}
            onClick={() => { if (post.authorId) openProfile(post.authorId); }}
            aria-label={`View ${post.name}'s profile`}
            className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#690719] font-bold disabled:cursor-default"
          >
            {post.avatar ? <img src={post.avatar} alt="" className="h-full w-full object-cover" /> : post.name.charAt(0)}
          </button>
          <button
            type="button"
            disabled={!post.authorId}
            onClick={() => { if (post.authorId) openProfile(post.authorId); }}
            className="min-w-0 flex-1 truncate text-left font-semibold hover:underline disabled:cursor-default"
          >
            {post.name}
          </button>
          {canFollow && post.authorId ? (
            <button
              type="button"
              onClick={() => toggleFollowCreator(post.authorId as string)}
              className={`shrink-0 rounded-full px-4 py-1.5 text-[13px] font-semibold transition-colors ${
                isFollowing
                  ? "border border-white/30 bg-transparent text-white"
                  : "bg-white text-[#1A0610]"
              }`}
            >
              {isFollowing ? "Following" : "Follow"}
            </button>
          ) : null}
        </div>
        {post.body ? <p className="mt-3 text-[15px] whitespace-pre-wrap"><LinkedText value={post.body} /></p> : null}
        {post.media.length ? (
          <CirclePostMediaGrid
            media={post.media}
            previewLimit={post.media.length}
            className="mt-3"
            renderVideo={(asset, className) => <CachedVideo src={asset.url} cacheKey={asset.url} className={className} />}
          />
        ) : null}
        <PostAttachments
          journey={post.attachedJourney}
          routine={post.attachedRoutine}
          canSuggest={canSuggest}
          onOpenJourney={onOpenJourney}
          onOpenRoutine={onOpenRoutine}
        />
        <div className="mt-5 border-t border-white/10 pt-4">
          <p className="text-[14px] font-semibold">Comments</p>
          {err ? <p className="mt-2 text-[13px] text-[#FF8AAB]">{err}</p> : null}
          <div className="mt-3 space-y-4">
            {replies.map((reply) => (
              <div key={reply.id} className="flex gap-2.5">
                <button
                  type="button"
                  onClick={() => openProfile(reply.authorId)}
                  aria-label={`View ${reply.authorName}'s profile`}
                  className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#690719] text-[12px]"
                >
                  {reply.authorAvatar ? <img src={reply.authorAvatar} alt="" className="h-full w-full object-cover" /> : reply.authorName.charAt(0)}
                </button>
                <div className="min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => openProfile(reply.authorId)}
                    className="text-[13px] font-semibold hover:underline"
                  >
                    {reply.authorName}
                  </button>
                  {reply.body ? <p className="text-[14px] leading-snug">{reply.body}</p> : null}
                  {reply.imageUrls.length > 0 ? (
                    <div className="mt-2 space-y-2">
                      {reply.imageUrls.map((url, idx) => (
                        <img
                          key={`${reply.id}-img-${idx}`}
                          src={url}
                          alt=""
                          className="max-h-[260px] w-full max-w-[260px] rounded-2xl object-cover"
                        />
                      ))}
                    </div>
                  ) : null}
                  <PostAttachments
                    journey={reply.journeyCard}
                    routine={reply.routineCard}
                    canSuggest={canSuggest}
                    onOpenJourney={onOpenJourney}
                    onOpenRoutine={onOpenRoutine}
                  />
                  {!reply.journeyCard && reply.rawJourneyId ? (
                    <div className="mt-2 flex items-center gap-2 rounded-[14px] bg-[#FDDCE5]/90 px-3 py-2 text-[12px] font-semibold text-[#2A0A1A]">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white text-[#E22C69]">J</span>
                      <span>Journey attached</span>
                    </div>
                  ) : null}
                  {!reply.routineCard && reply.rawRoutineId ? (
                    <div className="mt-2 flex items-center gap-2 rounded-[14px] bg-[#FDDCE5]/90 px-3 py-2 text-[12px] font-semibold text-[#2A0A1A]">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white text-[#E22C69]"><Layers size={14} /></span>
                      <span>Routine attached</span>
                    </div>
                  ) : null}
                </div>
              </div>
            ))}
            {replies.length === 0 ? <p className="text-[13px] text-white/50">No comments yet.</p> : null}
          </div>
          <form className="mt-4 space-y-2.5" onSubmit={async (event) => {
            event.preventDefault();
            if (!hasContent || busy) return;
            setBusy(true);
            setErr(null);
            try {
              const tokens: string[] = [];
              if (imageFile) {
                const path = await uploadCircleMedia(circleId, imageFile, "image");
                tokens.push(`[[attach:image:${path}]]`);
              }
              const body = [draft.trim(), ...tokens].filter(Boolean).join("\n");
              await circleService.addCircleContentReply(post.id, body);
              onReplyCountChange?.(replies.length + 1);
              setDraft("");
              clearImage();
              await load();
            } catch (e) {
              setErr(e instanceof Error ? e.message : "Could not save comment");
            } finally {
              setBusy(false);
            }
          }}>
            {imagePreview ? (
              <div className="space-y-2">
                {imagePreview ? (
                  <div className="relative w-fit overflow-hidden rounded-2xl border border-white/10">
                    <img src={imagePreview} alt="" className="max-h-[140px] max-w-[180px] object-cover" />
                    <button
                      type="button"
                      aria-label="Remove image"
                      onClick={clearImage}
                      className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-black/65 text-white"
                    >
                      <X size={13} />
                    </button>
                  </div>
                ) : null}
              </div>
            ) : null}
            <div className="flex gap-2">
              <label className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-white/15 text-[18px]">
                +
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(event) => {
                    void handlePickImage(event.target.files?.[0]);
                    event.target.value = "";
                  }}
                />
              </label>
              <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Join the conversation" className="h-11 flex-1 rounded-full border border-white/15 bg-transparent px-4 text-[14px] outline-none" />
              <button
                type="submit"
                disabled={busy || !hasContent}
                className={`rounded-full px-4 text-[13px] font-semibold ${hasContent ? "bg-[#FF4FA0] text-white" : "bg-white/15 text-white/50"}`}
              >
                {busy ? "…" : "Send"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

function FeedMomentCard({
  moment,
  ownerId,
  journey,
  fallbackCover,
  participants,
  onOpen,
  onOpenJourney,
  onOpenProduct,
}: {
  moment: CircleMoment;
  ownerId: string;
  journey: CircleJourneyProgram | null;
  fallbackCover: string | null;
  participants: number;
  onOpen: () => void;
  onOpenJourney: (id: string) => void;
  onOpenProduct: (id: string) => void;
}) {
  const media = moment.media[0];
  const [duration, setDuration] = useState<string | null>(null);
  const journeyCover = useSignedMedia(journey?.cover_path || fallbackCover);
  const day = journey ? programDay(journey.start_at, journey.target_value) : null;
  const title = (moment.body ?? "").split("\n")[0] || moment.authorName;
  const rest = (moment.body ?? "").includes("\n") ? (moment.body ?? "").split("\n").slice(1).join(" ").trim() : "";
  const caption = rest || `${moment.authorName} · ${ago(moment.created_at)}`;
  return (
    <article className="border-b border-white/10 pb-4">
      <button type="button" onClick={onOpen} className="relative block w-full overflow-hidden rounded-[22px] border border-[#FF4FA0]/70 bg-[#1A0610]">
        {media?.media_type === "video" ? (
          <video
            src={media.url}
            muted
            playsInline
            preload="auto"
            className="max-h-[420px] w-full object-contain bg-black"
            onLoadedMetadata={(event) => {
              const seconds = Math.round(event.currentTarget.duration || 0);
              setDuration(`${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`);
              try {
                event.currentTarget.currentTime = 0.1;
              } catch {
                /* poster frame is optional */
              }
            }}
          />
        ) : media ? (
          <img src={media.url} alt="" className="max-h-[420px] w-full object-contain bg-black" />
        ) : (
          <div className="flex h-[180px] items-center justify-center bg-[#2A060D] px-6 text-center text-white">{moment.body}</div>
        )}
        {media ? (
          <span className="absolute left-1/2 top-1/2 flex h-14 w-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-white/80 bg-[#3A1228]/55 text-white">
            <Play size={22} fill="currentColor" />
          </span>
        ) : null}
        <span className="absolute bottom-3 left-3 rounded-full bg-[#FFC7DC] px-3 py-1 text-[11px] font-semibold text-[#2A0A1A]">
          {moment.author_id === ownerId ? "Creator Post" : "Member Post"} · {ago(moment.created_at)}
        </span>
        {duration ? <span className="absolute bottom-3 right-3 rounded-full bg-black/55 px-2 py-1 text-[11px] text-white">{duration}</span> : null}
      </button>
      <div className="px-1 pt-3">
        <p className="text-[18px] font-bold text-white">{title} ✨</p>
        {caption && caption !== title ? <p className="mt-1 text-[13px] text-white/80">{caption}</p> : null}
        {journey ? (
          <button type="button" onClick={() => onOpenJourney(journey.id)} className="mt-3 flex w-full items-center gap-2 rounded-[16px] bg-[#FDDCE5] px-3 py-3 text-left">
            {journeyCover ? <img src={journeyCover} alt="" className="h-11 w-11 shrink-0 rounded-xl object-cover" /> : null}
            <span className="min-w-0 flex-1">
              <span className="block text-[13px] font-bold text-[#2A0A1A]">{journey.title}{journey.title.toLowerCase().includes("journey") ? "" : " Journey"}</span>
              <span className="block text-[12px] text-[#2A0A1A]/70">
                {day ? `Day ${day}${journey.target_value ? ` of ${journey.target_value}` : ""}` : journey.target_value ? `${journey.target_value} days` : "Ongoing"} · {participants} participating
              </span>
            </span>
            <ChevronRight size={16} className="text-[#2A0A1A]" />
          </button>
        ) : null}
        {moment.product_id ? (
          <button type="button" onClick={() => onOpenProduct(moment.product_id as string)} className="mt-2 text-[12px] font-semibold text-[#FFC7DC]">
            View product
          </button>
        ) : null}
      </div>
    </article>
  );
}
