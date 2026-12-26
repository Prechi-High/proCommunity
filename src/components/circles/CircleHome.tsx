import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, MoreHorizontal } from "lucide-react";
import { CircleBackgroundMedia } from "@/components/circles/CircleBackgroundMedia";
import { CircleLiveHub } from "@/components/circles/CircleLiveHub";
import { CircleManage } from "@/components/circles/CircleManage";
import { CircleMomentComposer } from "@/components/circles/CircleMomentComposer";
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
  getCircleIdentity,
  getCirclePreview,
  joinCircleJourneyProgram,
  listCircleJourneys,
  listCircleMoments,
  listCircleRoutines,
  listJourneyRoutines,
  myJourneyParticipation,
  type CircleIdentity,
  type CircleJourneyProgram,
  type CircleMoment,
  type CircleRoutineProgram,
} from "@/services/circleProgramService";
import { listRoutineMeta, routineErrorMessage, type RoutineMeta } from "@/services/routineLifecycleService";
import { supabase } from "@/services/authClient";
import { useRoutineViewStore } from "@/store/useRoutineViewStore";
import { useNavigationStore } from "@/store/useNavigationStore";
import { useUnmaskStore } from "@/store/useUnmaskStore";

type FeedFilter = "all" | "updates" | "questions" | "progress";

type FeedContent = { id: string; body: string | null; type: string; createdAt: string };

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
  const [managing, setManaging] = useState(false);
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
  const [composer, setComposer] = useState(false);
  const [activeJourney, setActiveJourney] = useState<CircleJourneyProgram | null>(null);
  const [journeyRoutines, setJourneyRoutines] = useState<CircleRoutineProgram[]>([]);
  const [personalJourneyId, setPersonalJourneyId] = useState<string | null>(null);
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
      setContent(contentRows.map((row) => ({ id: row.id, body: row.body ?? null, type: row.type, createdAt: row.created_at })));
      setCounts(programTotals);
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

  const openJourney = async (journey: CircleJourneyProgram) => {
    setActiveJourney(journey);
    setActionError(null);
    setJourneyRoutines(await listJourneyRoutines(journey.id).catch(() => []));
    setPersonalJourneyId(isAuthenticated ? await myJourneyParticipation(journey.id).catch(() => null) : null);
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
          <CircleBackgroundMedia circleId={circleId} mode="circle-home" className="h-full w-full" />
        </div>
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/30" />
        <div className="relative z-10 flex items-start justify-between p-4 text-white">
          <button type="button" aria-label="Back" onClick={popContext} className="flex h-10 w-10 items-center justify-center rounded-full bg-black/35">
            <ArrowLeft size={18} />
          </button>
          <button type="button" aria-label="Circle menu" aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)} className="flex h-10 w-10 items-center justify-center rounded-full bg-black/35">
            <MoreHorizontal size={18} />
          </button>
        </div>
        <div className="pointer-events-none absolute bottom-16 left-4 right-4 z-10 text-white">
          <h1 className="font-editorial text-[28px] font-bold leading-tight">{circle.name}</h1>
          <p className="text-[13px] text-white/80">
            {circle.member_count} member{circle.member_count === 1 ? "" : "s"} · {circle.visibility === "public" ? "Public" : "Private"}
            {circle.category || circle.topic ? ` · ${circle.category || circle.topic}` : ""}
          </p>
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
        <button type="button" onClick={() => setManaging(true)} className={`${secondaryButton} mt-3 w-full`}>
          Manage Circle
        </button>
      ) : null}
      {actionError && !activeJourney ? <div className="mt-3"><ErrorNote message={actionError} /></div> : null}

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
          {isMember ? (
            <button type="button" onClick={() => setComposer(true)} className="flex w-16 shrink-0 flex-col items-center gap-1">
              <span className="flex h-14 w-14 items-center justify-center rounded-full border border-dashed border-[#C9A0A8] text-[22px]">+</span>
              <span className="text-[11px]">Add</span>
            </button>
          ) : null}
          {moments.slice(0, 8).map((moment) => (
            <div key={moment.id} className="flex w-16 shrink-0 flex-col items-center gap-1">
              <span className="h-14 w-14 overflow-hidden rounded-full border-2 border-[#D6336C] bg-[#FBE9EE] dark:bg-[#211216]">
                {moment.media[0]?.media_type === "image" ? (
                  <img src={moment.media[0].url} alt="" className="h-full w-full object-cover" />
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
              <button
                key={journey.id}
                type="button"
                aria-pressed={activeJourney?.id === journey.id}
                onClick={() => void openJourney(journey)}
                className="min-w-[220px] rounded-[22px] bg-gradient-to-br from-[#2A060D] to-[#690719] p-4 text-left text-white"
              >
                <p className="text-[11px] uppercase tracking-wide text-white/70">{journey.status === "ended" ? "Past" : journey.status}</p>
                <p className="mt-2 text-[18px] font-bold">{journey.title}</p>
                <p className="mt-1 text-[12px] text-white/75">
                  {journey.target_value ? `${journey.target_value} days` : "Ongoing"} · {counts.journeys[journey.id] ?? 0} participating
                </p>
              </button>
            ))}
          </div>
        )}
      </section>

      {activeJourney ? (
        <section className={`${card} mt-4 space-y-3`}>
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-[17px] font-bold">{activeJourney.title}</h3>
              <p className={`mt-1 text-[13px] ${muted}`}>{activeJourney.goal || activeJourney.description || "Community journey"}</p>
              <p className={`mt-1 text-[12px] ${muted}`}>
                Routine: {activeJourney.routine_policy === "required" ? "required" : activeJourney.routine_policy === "recommended" ? "recommended" : "your choice"}
              </p>
            </div>
            <button type="button" onClick={() => setActiveJourney(null)} className="text-[12px] font-semibold">
              Close
            </button>
          </div>
          {journeyRoutines.length ? (
            <ul className="space-y-2">
              {journeyRoutines.map((program) => (
                <li key={program.id} className="rounded-2xl bg-[#F7F1F2] px-3 py-2 text-[13px] dark:bg-[#1A1012]">
                  <p className="font-semibold">{program.name}</p>
                  <p className={`text-[12px] ${muted}`}>
                    {(program.definition.products ?? []).length} products{program.duration_days ? ` · ${program.duration_days} days` : ""}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className={`text-[12px] ${muted}`}>No Circle routine is attached. Members can use their own products.</p>
          )}
          {actionError ? <ErrorNote message={actionError} /> : null}
          {(() => {
            const tracked = trackedRoutine((item) => item.circleJourneyId === activeJourney.id);
            if (tracked) return trackedActions(tracked.id);
            const open = activeJourney.status === "active" || activeJourney.status === "scheduled";
            if (!isMember || !open) return null;
            return (
              <div className="space-y-2">
                <button type="button" onClick={() => startSetup({ circleJourneyId: activeJourney.id })} className={primaryButton}>
                  {personalJourneyId ? "Set up my routine" : "Join Journey"}
                </button>
                {!personalJourneyId && activeJourney.routine_policy !== "required" ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void run(async () => {
                        setPersonalJourneyId(await joinCircleJourneyProgram(activeJourney.id));
                        void useUnmaskStore.getState().refreshJourneysFromServer();
                        await load();
                      }, "Could not join this journey.")
                    }
                    className={`${secondaryButton} w-full`}
                  >
                    Join without a routine
                  </button>
                ) : null}
              </div>
            );
          })()}
        </section>
      ) : null}

      {programs.length ? (
        <section className="mt-6 space-y-3">
          <h2 className="text-[16px] font-bold">Circle routines</h2>
          {programs.map((program) => {
            const tracked = trackedRoutine((item) => item.sourceCircleRoutineId === program.id);
            return (
              <article key={program.id} className={`${card} space-y-2`}>
                <p className="text-[15px] font-bold">{program.name}</p>
                <p className={`text-[12px] ${muted}`}>
                  {(program.definition.products ?? []).length} products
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
        <CircleLiveHub circleId={circleId} embedded />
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

      {composer ? (
        <CircleMomentComposer
          circleId={circleId}
          circleJourneyId={activeJourney?.id}
          journeyId={personalJourneyId ?? undefined}
          onClose={() => setComposer(false)}
          onPublished={() => void load()}
        />
      ) : null}

      {managing ? (
        <CircleManage
          circleId={circleId}
          onClose={() => {
            setManaging(false);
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
