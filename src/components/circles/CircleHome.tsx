import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, Bell, MoreHorizontal } from "lucide-react";
import { CircleBackgroundMedia } from "@/components/circles/CircleBackgroundMedia";
import { CircleContentThread } from "@/components/circles/CircleContentThread";
import { CircleActivityDetail } from "@/components/circles/CircleActivityDetail";
import { CircleJourneyDetail } from "@/components/circles/CircleJourneyDetail";
import { CircleLiveHub } from "@/components/circles/CircleLiveHub";
import { dateRange, programDay, useSignedMedia } from "@/components/circles/circleDetailUi";
import { CircleManage } from "@/components/circles/CircleManage";
import { CircleMomentComposer } from "@/components/circles/CircleMomentComposer";
import { MomentThumb } from "@/components/moments/MomentThumb";
import { RoutineTracker } from "@/components/routine/RoutineTracker";
import {
  ErrorNote,
  Skeleton,
  card,
  muted,
  primaryButton,
  refreshStoreRoutines,
  secondaryButton,
} from "@/components/routine/routineUi";
import * as circleService from "@/services/circleService";
import {
  getCircleContentSettings,
  getCircleIdentity,
  getCirclePreview,
  listCircleJourneys,
  listCircleMoments,
  listCircleRoutines,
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

type FeedFilter = "all" | "updates" | "questions" | "progress";

type FeedContent = { id: string; body: string | null; type: string; createdAt: string; routineId: string | null };

const OPEN_STATES = ["active", "paused", "draft"];
const FEED_PAGE = 20;

async function programCounts(circleId: string) {
  if (!supabase) return { journeys: {}, routines: {} } as Record<"journeys" | "routines", Record<string, number>>;
  const { data, error } = await supabase.rpc("get_circle_program_counts", { p_circle_id: circleId });
  if (error) throw error;
  return data as Record<"journeys" | "routines", Record<string, number>>;
}

export function CircleHome({ circleId }: { circleId: string }) {
  const popContext = useNavigationStore((s) => s.popTabContext);
  const navigateContext = useUnmaskStore((s) => s.navigateContext);
  const selectTab = useNavigationStore((s) => s.selectTab);
  const routines = useUnmaskStore((s) => s.routines);
  const profileId = useUnmaskStore((s) => s.profile.id);
  const isAuthenticated = useUnmaskStore((s) => s.isAuthenticated);
  const setCreateOpen = useUnmaskStore((s) => s.setCreateRoutineModalOpen);
  const createOpen = useUnmaskStore((s) => s.createRoutineModalOpen);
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
  const [meta, setMeta] = useState<Map<string, RoutineMeta>>(new Map());
  const [filter, setFilter] = useState<FeedFilter>("all");
  const [feedLimit, setFeedLimit] = useState(FEED_PAGE);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [momentContext, setMomentContext] = useState<{ activityId?: string; circleJourneyId?: string; journeyId?: string }>({});
  const [settings, setSettings] = useState<ContentSettings>({ questions: true, experiences: true, moments: true });
  const [refreshKey, setRefreshKey] = useState(0);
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

  const loadSeq = useRef(0);
  const load = useCallback(async () => {
    const seq = ++loadSeq.current;
    const stale = () => seq !== loadSeq.current;
    setError(null);
    try {
      const identity = await getCircleIdentity(circleId);
      if (stale()) return;
      if (!identity) {
        // Signed-out callers are refused, which leaves the unavailable message.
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
      const [member, journeyRows, programRows, momentRows, contentRows, programTotals] = await Promise.all([
        isAuthenticated ? circleService.getMyCircleMembership(circleId) : Promise.resolve(null),
        listCircleJourneys(circleId),
        listCircleRoutines(circleId),
        listCircleMoments(circleId, feedLimit).catch(() => [] as CircleMoment[]),
        circleService.listCircleQuestionsAndExperiences(circleId, feedLimit).catch(() => []),
        isAuthenticated ? programCounts(circleId) : Promise.resolve({ journeys: {}, routines: {} }),
      ]);
      if (stale()) return;
      setMembership(member?.status ?? null);
      setRole(member?.status === "active" ? member.role : null);
      setJourneys(journeyRows.filter((journey) => journey.status !== "draft" && journey.status !== "archived"));
      setPrograms(programRows.filter((program) => program.status === "active" || program.status === "scheduled"));
      setMoments(momentRows);
      setContent(contentRows.map((row) => ({ id: row.id, body: row.body ?? null, type: row.type, createdAt: row.created_at, routineId: row.routine_id ?? null })));
      setCounts(programTotals);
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
    if (!createOpen) void load();
  }, [load, createOpen]);

  useEffect(() => {
    if (!profileId) return;
    listRoutineMeta(profileId)
      .then(setMeta)
      .catch(() => setMeta(new Map()));
  }, [profileId, routines]);

  // Posting from a detail screen happens in a sheet; refresh once it closes.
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

  const trackedActions = (routineId: string) => {
    const status = meta.get(routineId)?.status;
    return (
      <div className="flex gap-2">
        {status === "active" ? (
          <button type="button" disabled={busy} onClick={() => checkIn(routineId)} className={primaryButton}>
            Check in
          </button>
        ) : null}
        <button type="button" onClick={() => viewRoutine(routineId)} className={`${secondaryButton} shrink-0`}>
          View my routine
        </button>
      </div>
    );
  };

  // Each source returns its newest `feedLimit` rows, so only the newest
  // `feedLimit` of the merged list is guaranteed to have no gaps.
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
      if (filter === "progress") return entry.kind === "moment" && Boolean(entry.moment.routine_id || entry.moment.journey_id);
      return entry.kind === "moment" || entry.item.type === "experience";
    });

  const tracking = routines.find((routine) => routine.id === trackingId);
  const isMember = membership === "active";
  const canManage = role === "owner" || role === "moderator";
  const trackedInJourney = screen?.kind === "journey" ? trackedRoutine((item) => item.circleJourneyId === screen.id) : undefined;

  if (loading) {
    return (
      <div className="mx-auto max-w-[480px] space-y-3 p-4">
        <Skeleton className="h-64" />
        <Skeleton />
        <Skeleton />
      </div>
    );
  }
  if (error || !circle) {
    return (
      <div className="mx-auto max-w-[480px] space-y-3 px-4 py-10">
        <ErrorNote message={error || "Circle unavailable"} onRetry={() => void load()} />
        <button type="button" onClick={popContext} className={`${secondaryButton} w-full`}>
          Back
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto min-h-screen max-w-[480px] pb-24 text-[#22070B] dark:text-[#F5F3F2]">
      <div className="relative h-[300px] overflow-hidden rounded-[28px]">
        <div className="absolute inset-0">
          <CircleBackgroundMedia circleId={circleId} mode="circle-home" className="h-full w-full" suspended={Boolean(view) || Boolean(tracking)} />
        </div>
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/30" />
        <div className="relative z-10 flex items-start justify-between p-4 text-white">
          <button type="button" aria-label="Back" onClick={popContext} className="flex h-10 w-10 items-center justify-center rounded-full bg-black/35">
            <ArrowLeft size={18} />
          </button>
          <div className="flex gap-2">
            <button type="button" aria-label="Notifications" onClick={openNotifications} className="flex h-10 w-10 items-center justify-center rounded-full bg-black/35">
              <Bell size={17} />
            </button>
            <button type="button" aria-label="Circle menu" aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)} className="flex h-10 w-10 items-center justify-center rounded-full bg-black/35">
              <MoreHorizontal size={18} />
            </button>
          </div>
        </div>
        <div className="pointer-events-none absolute bottom-16 left-4 right-4 z-10 text-white">
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-white/70 bg-[#690719] text-[18px] font-bold">
              {avatar ? <img src={avatar} alt="" className="h-full w-full object-cover" /> : circle.name.charAt(0).toUpperCase()}
            </span>
            <div className="min-w-0">
              <h1 className="font-editorial truncate text-[26px] font-bold leading-tight">{circle.name}</h1>
              <p className="text-[13px] text-white/80">
                {circle.member_count} member{circle.member_count === 1 ? "" : "s"} · {circle.visibility === "public" ? "Public" : "Private"}
                {circle.category || circle.topic ? ` · ${circle.category || circle.topic}` : ""}
              </p>
            </div>
          </div>
        </div>
      </div>

      {menuOpen ? (
        <div className={`${card} mt-3 text-[13px]`}>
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
              className="block w-full py-2 text-left font-semibold text-[#8B1E3C]"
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

      {circle.description ? <p className={`mt-3 text-[13px] ${muted}`}>{circle.description}</p> : null}
      {canManage ? (
        <button type="button" onClick={() => openView(circleId, { kind: "manage", tab: "overview" })} className={`${secondaryButton} mt-3 w-full`}>
          Manage Circle
        </button>
      ) : null}
      {actionError ? <div className="mt-3"><ErrorNote message={actionError} /></div> : null}

      {!isMember ? (
        <div className={`${card} mt-4`}>
          <p className="text-[14px] font-semibold">{membership === "pending" ? "Request pending" : "Join to participate"}</p>
          <p className={`mt-1 text-[12px] ${muted}`}>
            {circle.visibility === "private"
              ? "Private Circles need the creator to approve your request."
              : "Members can join Journeys, use routines, check in and post Moments."}
          </p>
          {membership !== "pending" ? (
            <button type="button" disabled={busy} onClick={join} className={`${primaryButton} mt-3`}>
              {circle.visibility === "private" ? "Request to join" : "Join Circle"}
            </button>
          ) : null}
        </div>
      ) : null}

      {previewOnly ? null : (
      <>
      <section className="mt-5">
        <h2 className="text-[16px] font-bold">Moments</h2>
        <div className="mt-3 flex gap-3 overflow-x-auto pb-1">
          {isMember && (settings.moments || canManage) ? (
            <button type="button" onClick={() => openMoment()} className="flex w-16 shrink-0 flex-col items-center gap-1">
              <span className="flex h-14 w-14 items-center justify-center rounded-full border border-dashed border-[#C9A0A8] text-[22px]">+</span>
              <span className="text-[11px]">Add</span>
            </button>
          ) : null}
          {moments.slice(0, 8).map((moment) => (
            <div key={moment.id} className="flex w-16 shrink-0 flex-col items-center gap-1">
              <span className="h-14 w-14 overflow-hidden rounded-full border-2 border-[#D6336C] bg-[#FBE9EE] dark:bg-[#211216]">
                {moment.media[0] ? (
                  <MomentThumb
                    src={moment.media[0].url}
                    mediaType={moment.media[0].media_type}
                    alt=""
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span aria-hidden className="flex h-full w-full items-center justify-center text-[18px] font-bold text-[#B0194A]">
                    {moment.authorName.charAt(0).toUpperCase()}
                  </span>
                )}
              </span>
              <span className="w-full truncate text-center text-[11px]">{moment.authorName}</span>
            </div>
          ))}
        </div>
        {moments.length === 0 ? <p className={`mt-2 text-[12px] ${muted}`}>No Moments yet. Be the first to share what&apos;s happening.</p> : null}
      </section>

      <section className="mt-6">
        <h2 className="text-[16px] font-bold">Journeys in this Circle</h2>
        {journeys.length === 0 ? (
          <p className={`mt-2 text-[13px] ${muted}`}>No journeys yet.</p>
        ) : (
          <div className="mt-3 flex gap-3 overflow-x-auto">
            {journeys.map((journey) => (
              <JourneyCard
                key={journey.id}
                journey={journey}
                participants={counts.journeys[journey.id] ?? 0}
                joined={Boolean(trackedRoutine((item) => item.circleJourneyId === journey.id))}
                onOpen={() => openView(circleId, { kind: "journey", id: journey.id })}
              />
            ))}
          </div>
        )}
      </section>

      {programs.length ? (
        <section className="mt-6 space-y-3">
          <h2 className="text-[16px] font-bold">Circle routines</h2>
          {programs.map((program) => {
            const tracked = trackedRoutine((item) => item.sourceCircleRoutineId === program.id);
            return (
              <article key={program.id} className={`${card} space-y-2`}>
                <p className="text-[15px] font-bold">{program.name}</p>
                <p className={`text-[12px] ${muted}`}>
                  {(program.definition.products ?? []).length} {(program.definition.products ?? []).length === 1 ? "product" : "products"}
                  {program.duration_days ? ` · ${program.duration_days} days` : ""} · {counts.routines[program.id] ?? 0} tracking
                </p>
                {tracked ? (
                  trackedActions(tracked.id)
                ) : isMember ? (
                  <button type="button" onClick={() => startSetup({ programRoutineId: program.id })} className={primaryButton}>
                    Use This Routine
                  </button>
                ) : null}
              </article>
            );
          })}
        </section>
      ) : null}

      <section className="mt-6 space-y-3">
        <h2 className="text-[16px] font-bold">Activities &amp; stories</h2>
        <CircleLiveHub circleId={circleId} embedded revision={refreshKey} onOpenActivity={(id) => openView(circleId, { kind: "activity", id })} />
      </section>

      <section className="mt-6">
        <h2 className="text-[16px] font-bold">What&apos;s happening</h2>
        <div className="mt-3 flex gap-2 overflow-x-auto">
          {(["all", "updates", "questions", "progress"] as FeedFilter[]).map((item) => (
            <button
              key={item}
              type="button"
              aria-pressed={filter === item}
              onClick={() => setFilter(item)}
              className={`h-9 rounded-full px-3 text-[12px] font-semibold ${filter === item ? "bg-[#690719] text-white" : "bg-[#F4EEEE] dark:bg-[#1A1012]"}`}
            >
              {item[0].toUpperCase() + item.slice(1)}
            </button>
          ))}
        </div>
        <div className="mt-3 space-y-3">
          {feed.length === 0 ? (
            <p className={`text-[13px] ${muted}`}>Nothing happening yet.</p>
          ) : (
            feed.map((entry) =>
              entry.kind === "moment" ? (
                <article key={entry.id} className="overflow-hidden rounded-[22px] border border-[#EFE2E2] dark:border-[#261C1F]">
                  {entry.moment.media[0] ? (
                    entry.moment.media[0].media_type === "video" ? (
                      <video src={entry.moment.media[0].url} controls preload="metadata" playsInline className="max-h-72 w-full object-cover" />
                    ) : (
                      <img src={entry.moment.media[0].url} alt="" loading="lazy" className="max-h-72 w-full object-cover" />
                    )
                  ) : null}
                  <div className="p-3">
                    <p className="text-[12px] font-semibold">{entry.moment.authorName}</p>
                    <p className="mt-1 text-[14px]">{entry.moment.body}</p>
                    {entry.moment.circle_journey_id || entry.moment.product_id ? (
                      <div className="mt-2 flex flex-wrap gap-2 text-[11px] font-semibold text-[#B0194A]">
                        {entry.moment.circle_journey_id ? (
                          <span className="rounded-full bg-[#FBE9EE] px-2.5 py-1 dark:bg-[#211216]">
                            {journeys.find((journey) => journey.id === entry.moment.circle_journey_id)?.title ?? "Journey"}
                          </span>
                        ) : null}
                        {entry.moment.product_id ? (
                          <button
                            type="button"
                            onClick={() => navigateContext({ type: "product", id: entry.moment.product_id as string })}
                            className="rounded-full bg-[#FBE9EE] px-2.5 py-1 dark:bg-[#211216]"
                          >
                            View product
                          </button>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                </article>
              ) : (
                <article key={entry.id} className="rounded-[22px] border border-[#EFE2E2] p-3 dark:border-[#261C1F]">
                  <p className={`text-[11px] font-semibold uppercase ${muted}`}>{entry.item.type}</p>
                  <p className="mt-1 text-[14px]">{entry.item.body}</p>
                  <CircleContentThread
                    contentId={entry.item.id}
                    routineId={entry.item.routineId}
                    canSuggest={canManage}
                    canReply={isMember}
                  />
                </article>
              ),
            )
          )}
          {hasOlder ? (
            <button type="button" onClick={() => setFeedLimit((limit) => limit + FEED_PAGE)} className={`${secondaryButton} w-full`}>
              Show older
            </button>
          ) : null}
        </div>
      </section>
      </>
      )}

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
          onSetup={(circleJourneyId) => startSetup({ circleJourneyId })}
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
          onClose={() => {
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

      {tracking ? (
        <RoutineTracker routine={tracking} meta={meta.get(tracking.id)} onClose={() => setTrackingId(null)} />
      ) : null}
    </div>
  );
}

function JourneyCard({
  journey,
  participants,
  joined,
  onOpen,
}: {
  journey: CircleJourneyProgram;
  participants: number;
  joined: boolean;
  onOpen: () => void;
}) {
  const cover = useSignedMedia(journey.cover_path);
  const day = programDay(journey.start_at, journey.target_value);
  return (
    <button
      type="button"
      onClick={onOpen}
      className="relative min-w-[230px] overflow-hidden rounded-[22px] bg-gradient-to-br from-[#2A060D] to-[#690719] p-4 text-left text-white"
    >
      {cover ? <img src={cover} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover opacity-45" /> : null}
      <span className="relative block">
        <span className="block text-[11px] uppercase tracking-wide text-white/70">{journey.status === "ended" ? "Past" : journey.status}</span>
        <span className="mt-2 block text-[18px] font-bold">{journey.title}</span>
        <span className="mt-1 block text-[12px] text-white/80">
          {day && journey.status !== "ended"
            ? `Day ${day}${journey.target_value ? ` of ${journey.target_value}` : ""}`
            : journey.target_value
              ? `${journey.target_value} days`
              : "Ongoing"}{" "}
          · {participants} participating
        </span>
        <span className="block text-[11px] text-white/65">{dateRange(journey.start_at, journey.end_at)}</span>
        <span className="mt-3 inline-block rounded-full bg-white/20 px-3 py-1 text-[12px] font-bold">
          {journey.status === "ended" ? "View" : joined ? "Continue" : "View and join"}
        </span>
      </span>
    </button>
  );
}
