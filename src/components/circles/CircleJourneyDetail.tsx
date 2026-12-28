import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BadgeCheck,
  BarChart3,
  Bell,
  Bookmark,
  Calendar,
  Check,
  CheckCircle2,
  ChevronRight,
  HelpCircle,
  Heart,
  Image as ImageIcon,
  Layers,
  Leaf,
  Megaphone,
  MessageCircle,
  Moon,
  MoreHorizontal,
  Play,
  Plus,
  Repeat2,
  Sun,
  Users,
} from "lucide-react";
import { JourneyForm } from "@/components/circles/CircleProgramForms";
import {
  JourneyProgressScreen,
  JourneyProgressSheet,
  JourneyRoutineScreen,
} from "@/components/circles/CircleJourneyScreens";
import { programDay, useProfiles, useSignedMedia } from "@/components/circles/circleDetailUi";
import { ErrorNote, FlowScreen, Skeleton } from "@/components/routine/routineUi";
import {
  getCircleJourney,
  getCircleJourneyDetail,
  joinCircleJourneyProgram,
  listCircleMoments,
  listCircleRoutines,
  listJourneyRoutines,
  myJourneyParticipation,
  setProgramStatus,
  type CircleJourneyDetailData,
  type CircleJourneyProgram,
  type CircleMoment,
  type CircleRoutineProgram,
} from "@/services/circleProgramService";
import {
  getRoutineProgress,
  listDayPhotos,
  routineErrorMessage,
  type DayPhoto,
  type RoutineProgress,
} from "@/services/routineLifecycleService";
import { getPublicProfiles } from "@/services/publicProfiles";
import { supabase } from "@/services/authClient";
import { useUnmaskStore } from "@/store/useUnmaskStore";

type FeedFilter = "all" | "updates" | "questions" | "routines" | "tips" | "progress";
type SubScreen = "main" | "progress" | "routine";

function productRole(name: string, sectionKey?: string) {
  const text = `${sectionKey ?? ""} ${name}`.toLowerCase();
  if (/clean|wash|foam/.test(text)) return "Cleanser";
  if (/sun|spf/.test(text)) return "Sunscreen";
  if (/moist|cream|lotion/.test(text)) return "Moisturizer";
  if (/serum|niacin|treat|retin|toner|essence/.test(text)) return "Treatment";
  const key = (sectionKey ?? "").toLowerCase();
  if (key && !["morning", "night", "both", "am", "pm"].includes(key)) return sectionKey as string;
  return "Step";
}

function timeAgoLabel(iso: string) {
  const ms = Date.now() - new Date(iso).getTime();
  const mins = Math.max(1, Math.round(ms / 60000));
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.round(hours / 24)}d ago`;
}

type Props = {
  circleId: string;
  journeyId: string;
  isMember: boolean;
  canManage: boolean;
  /** The member's own routine inside this journey, if they set one up. */
  trackedRoutineId: string | null;
  trackedStatus: string | null;
  /** Changes when the member posts, so the lists reload. */
  refreshKey: number;
  onClose: () => void;
  onSetup: (circleJourneyId: string, programRoutineId?: string) => void;
  onCheckIn: (routineId: string) => void;
  onViewRoutine: (routineId: string) => void;
  onMoment: (circleJourneyId: string, personalJourneyId: string | null) => void;
  onPost: (type: "question" | "experience", personalJourneyId: string) => void;
};

export function CircleJourneyDetail(props: Props) {
  const { circleId, journeyId, isMember, canManage, trackedRoutineId } = props;
  const [filter, setFilter] = useState<FeedFilter>("all");
  const [subScreen, setSubScreen] = useState<SubScreen>("main");
  const [progressSheetOpen, setProgressSheetOpen] = useState(false);
  const [composerMenuOpen, setComposerMenuOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [notifyActive, setNotifyActive] = useState(false);

  const [chosenRoutine, setChosenRoutine] = useState<string | null>(null);
  const [pickingRoutine, setPickingRoutine] = useState(false);
  const [reviewingRoutine, setReviewingRoutine] = useState(false);
  const [trackingCounts, setTrackingCounts] = useState<Record<string, number>>({});
  const [journey, setJourney] = useState<CircleJourneyProgram | null>(null);
  const [detail, setDetail] = useState<CircleJourneyDetailData | null>(null);
  const [routines, setRoutines] = useState<CircleRoutineProgram[]>([]);
  const [allRoutines, setAllRoutines] = useState<CircleRoutineProgram[]>([]);
  const [moments, setMoments] = useState<CircleMoment[]>([]);
  const [participation, setParticipation] = useState<string | null>(null);
  const [mine, setMine] = useState<RoutineProgress | null>(null);
  const [dayPhotos, setDayPhotos] = useState<DayPhoto[]>([]);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [likedIds, setLikedIds] = useState<Record<string, boolean>>({});
  const [savedIds, setSavedIds] = useState<Record<string, boolean>>({});

  const isAuthenticated = useUnmaskStore((s) => s.isAuthenticated);
  const userProfile = useUnmaskStore((s) => s.profile);
  const storeRoutines = useUnmaskStore((s) => s.routines);

  const activeRoutine = useMemo(
    () => (trackedRoutineId ? storeRoutines.find((r) => r.id === trackedRoutineId) ?? null : null),
    [storeRoutines, trackedRoutineId],
  );

  const load = useCallback(async () => {
    setError(null);
    try {
      const row = await getCircleJourney(journeyId);
      if (!row || row.circle_id !== circleId) {
        setError("This Journey is not available.");
        return;
      }
      setJourney(row);
      const [nextDetail, linked, momentRows, joined] = await Promise.all([
        isAuthenticated ? getCircleJourneyDetail(journeyId) : Promise.resolve(null),
        listJourneyRoutines(journeyId),
        listCircleMoments(circleId, 60),
        isAuthenticated ? myJourneyParticipation(journeyId) : Promise.resolve(null),
      ]);
      setDetail(nextDetail);
      setRoutines(linked);
      setMoments(momentRows.filter((moment) => moment.circle_journey_id === journeyId));
      setParticipation(joined);
      if (isAuthenticated && supabase) {
        const counts = await supabase.rpc("get_circle_program_counts", { p_circle_id: circleId });
        setTrackingCounts((counts?.data as { routines?: Record<string, number> } | null)?.routines ?? {});
      }
    } catch (err) {
      setError(routineErrorMessage(err, "Could not load this Journey."));
    }
  }, [circleId, journeyId, isAuthenticated]);

  useEffect(() => {
    void load();
  }, [load, props.refreshKey]);

  useEffect(() => {
    if (!trackedRoutineId) {
      setMine(null);
      setDayPhotos([]);
      return;
    }
    getRoutineProgress(trackedRoutineId)
      .then(setMine)
      .catch(() => setMine(null));
    listDayPhotos(trackedRoutineId)
      .then(setDayPhotos)
      .catch(() => setDayPhotos([]));
  }, [trackedRoutineId, props.refreshKey]);

  const nameOf = useProfiles([...(detail?.people ?? []).map((p) => p.userId), ...(detail?.content ?? []).map((c) => c.authorId)]);
  const cover = useSignedMedia(journey?.cover_path);
  const [faces, setFaces] = useState<Record<string, string | null>>({});
  useEffect(() => {
    const ids = [
      ...(detail?.people ?? []).slice(0, 6).map((person) => person.userId),
      ...(detail?.content ?? []).map((c) => c.authorId),
    ];
    const uniqueIds = [...new Set(ids)];
    if (!supabase || uniqueIds.length === 0) return;
    void getPublicProfiles(supabase, uniqueIds).then((profiles) => {
      const next: Record<string, string | null> = {};
      for (const id of uniqueIds) next[id] = profiles.get(id)?.avatarUrl ?? null;
      setFaces(next);
    });
  }, [detail]);

  const run = async (action: () => Promise<unknown>, fallback: string) => {
    setBusy(true);
    setError(null);
    try {
      await action();
      await load();
    } catch (err) {
      setError(routineErrorMessage(err, fallback));
    } finally {
      setBusy(false);
    }
  };

  if (editing && journey) {
    return (
      <JourneyForm
        circleId={circleId}
        routines={allRoutines}
        journey={journey}
        linkedRoutineIds={routines.map((routine) => routine.id)}
        onClose={() => setEditing(false)}
        onSaved={() => {
          setEditing(false);
          void load();
        }}
      />
    );
  }

  const day = journey ? programDay(journey.start_at, journey.target_value) : null;
  const open = journey?.status === "active" || journey?.status === "scheduled";
  const showJoin = Boolean(journey && isMember && open && !participation && !trackedRoutineId && !pickingRoutine && !editing);

  // Keep the "enter journey screen" untouched as requested
  if (showJoin && journey) {
    const names = (detail?.people ?? []).slice(0, 3).map((person) => nameOf(person.userId));
    const extra = Math.max(0, (detail?.participants ?? 0) - names.length);
    return (
      <div className="fixed inset-0 z-[46] mx-auto flex max-w-[480px] flex-col justify-end overflow-hidden bg-[#2C130C] text-white">
        {cover ? <img src={cover} alt="" className="absolute inset-0 h-full w-full object-cover" /> : null}
        <div className="pointer-events-none absolute left-1/2 top-[28%] h-56 w-56 -translate-x-1/2 rounded-full border border-[#FFB15A]/70 shadow-[0_0_60px_rgba(255,140,60,0.55)]" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#2C130C] via-black/35 to-black/25" />
        <button type="button" aria-label="Back" onClick={props.onClose} className="absolute left-3 top-4 z-10 flex h-10 w-10 items-center justify-center text-[28px]">
          ‹
        </button>
        <div className="relative z-10 px-6 pb-10 text-center">
          <span className="inline-flex rounded-full bg-[#FDDCE5] px-3 py-1 text-[12px] font-semibold text-[#2A0A1A]">
            Journey · {journey.status === "active" ? "Ongoing" : journey.status}
          </span>
          <h1 className="mt-3 text-[28px] font-bold leading-tight">{journey.title}</h1>
          <p className="mt-2 text-[15px]">
            {day ? (journey.target_value ? `Day ${day} of ${journey.target_value}` : `Day ${day}`) : journey.target_value ? `${journey.target_value} days` : "Ongoing"}
          </p>
          <div className="mt-3 flex justify-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-black/45 px-3 py-1 text-[12px]">
              <Users size={13} />
              {detail?.participants ?? 0} participating
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-black/45 px-3 py-1 text-[12px]">
              <Check size={13} className="text-[#7DDB9A]" />
              {detail?.checkedInToday ?? 0} tracking today
            </span>
          </div>
          {journey.description || journey.goal ? <p className="mx-auto mt-3 max-w-[32ch] text-[14px] leading-6">{journey.description || journey.goal} ✨</p> : null}
          {names.length ? (
            <div className="mt-3 flex items-center justify-center gap-2">
              <span className="flex">
                {(detail?.people ?? []).slice(0, 3).map((person, index) => (
                  <span key={person.userId} className="flex h-7 w-7 items-center justify-center overflow-hidden rounded-full border border-white bg-[#690719] text-[10px] font-bold" style={{ marginLeft: index === 0 ? 0 : -8 }}>
                    {faces[person.userId] ? <img src={faces[person.userId] ?? ""} alt="" className="h-full w-full object-cover" /> : nameOf(person.userId).charAt(0)}
                  </span>
                ))}
              </span>
              <p className="text-[12px] text-white/90">
                Joined by {names.join(", ")}
                {extra > 0 ? ` and ${extra} others` : ""}
              </p>
            </div>
          ) : null}
          {error ? <div className="mt-3"><ErrorNote message={error} /></div> : null}
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              void run(async () => {
                await joinCircleJourneyProgram(journey.id);
                void useUnmaskStore.getState().refreshJourneysFromServer();
                setPickingRoutine(true);
              }, "Could not join this journey.")
            }
            className="mt-6 h-12 w-full rounded-full bg-[#E22C69] text-[15px] font-bold"
          >
            Join Journey →
          </button>
        </div>
      </div>
    );
  }

  // Routine picker flow right after joining
  if (pickingRoutine) {
    return (
      <FlowScreen
        tone="sheet"
        title={reviewingRoutine ? (routines.find((item) => item.id === chosenRoutine)?.name ?? "Routine") : (journey?.title ?? "Journey")}
        onBack={reviewingRoutine ? () => setReviewingRoutine(false) : () => setPickingRoutine(false)}
        onClose={props.onClose}
        footer={
          !reviewingRoutine ? (
            <button
              type="button"
              disabled={routines.length > 0 && !chosenRoutine}
              onClick={() => (chosenRoutine ? setReviewingRoutine(true) : journey && props.onSetup(journey.id))}
              className="inline-flex h-12 w-full items-center justify-center rounded-full bg-[#E22C69] text-[14px] font-semibold text-white disabled:opacity-45"
            >
              Set Up My Routine →
            </button>
          ) : (
            <button
              type="button"
              onClick={() => journey && props.onSetup(journey.id, chosenRoutine ?? undefined)}
              className="inline-flex h-12 w-full items-center justify-center rounded-full bg-[#E22C69] text-[14px] font-semibold text-white"
            >
              Set Up My Routine →
            </button>
          )
        }
      >
        {reviewingRoutine ? (
          <div className="space-y-3">
            {(() => {
              const program = routines.find((item) => item.id === chosenRoutine);
              const products = program?.definition.products ?? [];
              const hero = products.find((product) => product.image)?.image || cover;
              return (
                <>
                  <div className="relative -mx-4 -mt-2 h-44 overflow-hidden bg-[#2C130C]">
                    {hero ? <img src={hero} alt="" className="h-full w-full object-cover" /> : null}
                    <div className="absolute inset-0 bg-gradient-to-t from-[#1C080E]/80 to-transparent" />
                    <div className="absolute inset-x-4 bottom-3 text-white">
                      <h2 className="text-[22px] font-bold">{program?.name ?? "Your routine"}</h2>
                      <div className="mt-2 flex flex-wrap gap-2 text-[11px] font-semibold">
                        <span className="inline-flex items-center gap-1 rounded-full bg-black/45 px-2.5 py-1"><Leaf size={12} /> {products.length} products</span>
                        <span className="inline-flex items-center gap-1 rounded-full bg-black/45 px-2.5 py-1"><Sun size={12} /><Moon size={12} />
                          {(() => {
                            const sections = products.map((product) => (product.sectionKey ?? "").toLowerCase());
                            const am = sections.some((key) => key.includes("morning") || key === "am" || key === "both");
                            const pm = sections.some((key) => key.includes("night") || key.includes("evening") || key === "pm" || key === "both");
                            return am && pm ? "AM & PM" : pm ? "PM" : "AM";
                          })()}
                        </span>
                        {program?.duration_days ? <span className="inline-flex items-center gap-1 rounded-full bg-black/45 px-2.5 py-1"><Calendar size={12} /> {program.duration_days} Days</span> : null}
                      </div>
                    </div>
                  </div>
                  <p className="text-[15px] font-bold text-[#22070B]">Routine Products ({products.length})</p>
                  {products.map((product) => (
                    <div key={`${product.name}-${product.sortOrder ?? 0}`} className="flex items-center gap-3 rounded-[18px] border border-[#F0D5DC] bg-white px-3 py-3">
                      {product.image ? <img src={product.image} alt="" className="h-12 w-12 rounded-xl object-cover" /> : <span className="h-12 w-12 rounded-xl bg-[#FBE9EE]" />}
                      <span className="min-w-0 flex-1">
                        <span className="block text-[12px] font-semibold text-[#B0194A]">{productRole(product.name, product.sectionKey)}</span>
                        <span className="block text-[14px] font-bold text-[#22070B]">{product.name}</span>
                        {product.brand ? <span className="block text-[12px] text-[#6B575A]">{product.brand}</span> : null}
                      </span>
                      <ChevronRight size={16} className="text-[#B0194A]" />
                    </div>
                  ))}
                </>
              );
            })()}
          </div>
        ) : (
          <div className="space-y-3 text-[#22070B]">
            <p className="text-[18px] font-bold">Choose Your Routine</p>
            <p className="text-[13px] text-[#6B575A]">Select the best routine for your skin and goals.</p>
            {routines.length === 0 ? <p className="text-[13px] text-[#6B575A]">No Circle routine is linked. You can set up your own products.</p> : null}
            {(() => {
              const popularId = [...routines].sort((a, b) => (trackingCounts[b.id] ?? 0) - (trackingCounts[a.id] ?? 0))[0]?.id;
              return routines.map((program) => {
                const products = program.definition.products ?? [];
                const sections = new Set(products.map((product) => (product.sectionKey ?? "").toLowerCase()));
                const when = [...sections].some((key) => key.includes("morning") || key === "am" || key === "both") && [...sections].some((key) => key.includes("night") || key.includes("evening") || key === "pm" || key === "both")
                  ? "AM & PM"
                  : [...sections].some((key) => key.includes("night") || key.includes("evening") || key === "pm")
                    ? "PM"
                    : [...sections].some((key) => key.includes("morning") || key === "am")
                      ? "AM"
                      : "AM & PM";
                const selected = chosenRoutine === program.id;
                const thumb = products.find((product) => product.image)?.image;
                return (
                  <button
                    key={program.id}
                    type="button"
                    onClick={() => setChosenRoutine(program.id)}
                    className={`relative flex w-full items-center gap-3 rounded-[20px] border bg-[#FFF7F8] p-3 text-left ${selected ? "border-[#E22C69]" : "border-[#F0D5DC]"}`}
                  >
                    {thumb ? <img src={thumb} alt="" className="h-14 w-14 shrink-0 rounded-xl object-cover" /> : <span className="h-14 w-14 shrink-0 rounded-xl bg-[#FBE9EE]" />}
                    <span className="min-w-0 flex-1">
                      <span className="block pr-16 text-[15px] font-bold leading-tight">{program.name}</span>
                      <span className="mt-1 block text-[12px] text-[#6B575A]">
                        {products.length} {products.length === 1 ? "product" : "products"} · {when}
                      </span>
                      <span className="mt-1 flex items-center gap-1 text-[12px] text-[#6B575A]"><Users size={12} /> {trackingCounts[program.id] ?? 0} tracking</span>
                    </span>
                    {popularId === program.id && (trackingCounts[program.id] ?? 0) > 0 ? (
                      <span className="absolute right-3 top-3 rounded-full bg-[#E22C69] px-2 py-0.5 text-[10px] font-bold text-white">Popular</span>
                    ) : null}
                    <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border ${selected ? "border-[#E22C69] bg-[#E22C69] text-white" : "border-[#D9B8BF]"}`}>
                      {selected ? "✓" : ""}
                    </span>
                  </button>
                );
              });
            })()}
          </div>
        )}
      </FlowScreen>
    );
  }

  // Sub-screens (Screen 2b: My Progress Full Screen, Screen 3: My Routine Full Screen)
  if (journey && subScreen === "progress") {
    return (
      <JourneyProgressScreen
        journey={journey}
        detail={detail}
        mine={mine}
        dayPhotos={dayPhotos}
        moments={moments}
        day={day ?? 1}
        trackedRoutineId={trackedRoutineId}
        onBack={() => setSubScreen("main")}
        onCheckIn={() => {
          if (trackedRoutineId) {
            props.onCheckIn(trackedRoutineId);
          } else if (isMember && open) {
            setPickingRoutine(true);
          }
        }}
        onShareMoment={() => props.onMoment(journey.id, participation)}
      />
    );
  }

  if (journey && subScreen === "routine") {
    const linkedProgram = routines.find((r) => r.id === journey.linked_circle_routine_id) ?? routines[0] ?? null;
    return (
      <JourneyRoutineScreen
        journey={journey}
        activeRoutine={activeRoutine}
        linkedProgram={linkedProgram}
        trackedRoutineId={trackedRoutineId}
        onBack={() => setSubScreen("main")}
        onCheckIn={() => {
          if (trackedRoutineId) props.onCheckIn(trackedRoutineId);
          else if (isMember && open) setPickingRoutine(true);
        }}
        onSetup={() => {
          if (routines.length > 0) setPickingRoutine(true);
          else props.onSetup(journey.id);
        }}
        onEditRoutine={() => {
          if (trackedRoutineId) props.onViewRoutine(trackedRoutineId);
          else setPickingRoutine(true);
        }}
      />
    );
  }

  // Combined 2-column masonry feed items from moments & community content
  type MasonryPost = {
    id: string;
    authorName: string;
    authorAvatar: string | null;
    verified?: boolean;
    time: string;
    createdAt: string;
    category: "update" | "question" | "routine" | "tip" | "progress";
    body: string;
    mediaUrl?: string;
    mediaType?: "image" | "video";
  };

  const allPosts: MasonryPost[] = [
    ...moments.map((m): MasonryPost => ({
      id: `m-${m.id}`,
      authorName: m.authorName,
      authorAvatar: m.authorAvatar,
      verified: false,
      time: timeAgoLabel(m.created_at),
      createdAt: m.created_at,
      category: m.routine_id ? "routine" : "update",
      body: m.body ?? "",
      mediaUrl: m.media[0]?.url,
      mediaType: m.media[0]?.media_type === "video" ? "video" : "image",
    })),
    ...(detail?.content ?? []).map((c): MasonryPost => {
      const cat: MasonryPost["category"] =
        c.type === "question"
          ? "question"
          : c.type === "routine"
            ? "routine"
            : c.type === "tip"
              ? "tip"
              : c.type === "progress"
                ? "progress"
                : "update";
      return {
        id: `c-${c.id}`,
        authorName: nameOf(c.authorId),
        authorAvatar: faces[c.authorId] ?? null,
        verified: false,
        time: timeAgoLabel(c.createdAt),
        createdAt: c.createdAt,
        category: cat,
        body: c.body ?? "",
      };
    }),
  ].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const visiblePosts = allPosts.filter((post) => {
    if (filter === "all") return true;
    if (filter === "updates") return post.category === "update";
    if (filter === "questions") return post.category === "question";
    if (filter === "routines") return post.category === "routine";
    if (filter === "tips") return post.category === "tip";
    if (filter === "progress") return post.category === "progress";
    return true;
  });

  const currentDayDisplay = mine?.currentDay ?? day ?? 1;
  const totalDaysDisplay = mine?.totalDays ?? journey?.target_value ?? null;
  const dayLabel = totalDaysDisplay ? `Day ${currentDayDisplay} of ${totalDaysDisplay}` : `Day ${currentDayDisplay}`;
  const participantsCount = detail?.participants ?? 0;
  const trackedTodayCount = detail?.checkedInToday ?? 0;
  const avgConsistency =
    detail?.averagePercent !== null && detail?.averagePercent !== undefined
      ? `${detail.averagePercent}%`
      : mine
        ? `${mine.percent}%`
        : "—";

  const handleDoRoutine = () => {
    if (trackedRoutineId) {
      props.onCheckIn(trackedRoutineId);
    } else if (isMember && open) {
      if (routines.length > 0) setPickingRoutine(true);
      else if (journey) props.onSetup(journey.id);
    }
  };

  return (
    <div className="fixed inset-0 z-[46] mx-auto flex max-w-[480px] flex-col overflow-y-auto bg-[#1B050B] text-white">
      {error ? (
        <div className="px-4 pt-4">
          <ErrorNote message={error} onRetry={() => void load()} />
        </div>
      ) : null}

      {!journey ? (
        <div className="p-4">
          <Skeleton className="h-56 bg-white/10" />
        </div>
      ) : (
        <>
          {/* Hero Header (Screen 1) */}
          <div className="relative overflow-hidden px-4 pb-4 pt-4">
            {cover ? (
              <img
                src={cover}
                alt=""
                className="pointer-events-none absolute right-0 top-0 h-full w-3/4 object-cover object-center opacity-80"
              />
            ) : null}
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  "linear-gradient(to right, #1B050B 18%, rgba(27,5,11,0.72) 55%, rgba(27,5,11,0.25) 100%), linear-gradient(to top, #1B050B 0%, rgba(27,5,11,0.1) 45%, rgba(27,5,11,0.5) 100%)",
              }}
            />

            {/* Top Nav */}
            <div className="relative z-10 flex items-center justify-between">
              <button
                type="button"
                aria-label="Back"
                onClick={props.onClose}
                className="flex h-9 w-9 items-center justify-center rounded-full text-[26px] text-white"
              >
                ‹
              </button>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  aria-label="Notifications"
                  onClick={() => setNotifyActive((v) => !v)}
                  className={`flex h-9 w-9 items-center justify-center rounded-full transition ${
                    notifyActive ? "bg-[#E22C69] text-white" : "text-white/90 hover:bg-white/10"
                  }`}
                >
                  <Bell size={19} />
                </button>
                <button
                  type="button"
                  aria-label="More options"
                  onClick={() => setMoreMenuOpen(true)}
                  className="flex h-9 w-9 items-center justify-center rounded-full text-white/90 hover:bg-white/10"
                >
                  <MoreHorizontal size={20} />
                </button>
              </div>
            </div>

            {/* Hero Copy */}
            <div className="relative z-10 mt-5">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#461524]/85 px-3 py-1 text-[11px] font-semibold text-white/95">
                <BarChart3 size={12} />
                Journey · {journey.status === "active" ? "Ongoing" : journey.status}
              </span>

              <h1 className="mt-2.5 text-[26px] font-bold leading-tight tracking-tight">{journey.title}</h1>

              {journey.description || journey.goal ? (
                <p className="mt-1.5 max-w-[29ch] text-[13px] leading-snug text-white/85">
                  {journey.description || journey.goal} ✨
                </p>
              ) : null}

              <div className="mt-3 flex items-center gap-2">
                <span className="flex items-center">
                  {(detail?.people ?? []).slice(0, 3).map((person, index) => (
                    <span
                      key={person.userId}
                      className="flex h-7 w-7 items-center justify-center overflow-hidden rounded-full border border-white/80 bg-[#690719] text-[10px] font-bold"
                      style={{ marginLeft: index === 0 ? 0 : -8 }}
                    >
                      {faces[person.userId] ? (
                        <img src={faces[person.userId] ?? ""} alt="" className="h-full w-full object-cover" />
                      ) : (
                        nameOf(person.userId).charAt(0).toUpperCase()
                      )}
                    </span>
                  ))}
                </span>
                <span className="text-[12px] font-medium text-white/90">
                  {participantsCount.toLocaleString()} {participantsCount === 1 ? "participant" : "participants"}
                </span>
              </div>
            </div>
          </div>

          <div className="space-y-3 px-4 pb-10">
            {/* 4-Column Stats Bar */}
            <div className="grid grid-cols-4 divide-x divide-white/12 rounded-2xl border border-white/15 bg-[#330D19]/90 py-2.5">
              <div className="flex items-center justify-center gap-1.5 px-1.5">
                <Calendar size={15} className="shrink-0 text-white/80" />
                <span className="text-[11px] font-semibold leading-tight">{dayLabel}</span>
              </div>
              <div className="flex items-center justify-center gap-1.5 px-1.5">
                <Users size={15} className="shrink-0 text-white/80" />
                <div className="leading-tight">
                  <p className="text-[11px] font-bold tabular-nums">{participantsCount.toLocaleString()}</p>
                  <p className="text-[9px] text-white/70">participating</p>
                </div>
              </div>
              <div className="flex items-center justify-center gap-1.5 px-1.5">
                <CheckCircle2 size={15} className="shrink-0 text-white/80" />
                <div className="leading-tight">
                  <p className="text-[11px] font-bold tabular-nums">{trackedTodayCount.toLocaleString()}</p>
                  <p className="text-[9px] text-white/70">tracked today</p>
                </div>
              </div>
              <div className="flex items-center justify-center gap-1.5 px-1.5">
                <BarChart3 size={15} className="shrink-0 text-white/80" />
                <div className="leading-tight">
                  <p className="text-[11px] font-bold tabular-nums">{avgConsistency}</p>
                  <p className="text-[9px] text-white/70">avg. consistency</p>
                </div>
              </div>
            </div>

            {/* 3 Action Pills */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleDoRoutine}
                className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full bg-gradient-to-r from-[#E22C69] to-[#FF2E7E] px-3 text-[12px] font-bold text-white shadow-[0_4px_16px_rgba(226,44,105,0.4)]"
              >
                <Play size={13} fill="currentColor" />
                <span className="truncate">{trackedRoutineId ? "Do Today's Routine" : "Set Up Routine"}</span>
              </button>
              <button
                type="button"
                onClick={() => setSubScreen("routine")}
                className="flex h-10 items-center justify-center gap-1.5 rounded-full border border-white/20 bg-[#2C0A14] px-3 text-[12px] font-semibold text-white hover:bg-[#3A111D]"
              >
                <Layers size={14} />
                <span>My Routine</span>
              </button>
              <button
                type="button"
                onClick={() => setProgressSheetOpen(true)}
                className="flex h-10 items-center justify-center gap-1.5 rounded-full border border-white/20 bg-[#2C0A14] px-3 text-[12px] font-semibold text-white hover:bg-[#3A111D]"
              >
                <BarChart3 size={14} />
                <span>My Progress</span>
              </button>
            </div>

            {/* Inline Composer Bar */}
            {isMember ? (
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full border border-white/25 bg-[#4F1325] text-[12px] font-bold">
                  {userProfile.avatarUrl ? (
                    <img src={userProfile.avatarUrl} alt="" className="h-full w-full object-cover" />
                  ) : (
                    (userProfile.displayName || "U").charAt(0).toUpperCase()
                  )}
                </span>
                <div className="flex h-10 flex-1 items-center gap-2 rounded-full bg-[#FFF5F7] pl-3.5 pr-2 text-[#4A2631]">
                  <button
                    type="button"
                    onClick={() => props.onMoment(journey.id, participation)}
                    className="min-w-0 flex-1 truncate text-left text-[12px] text-[#7A5560]"
                  >
                    Share an update, ask a question, or drop a tip...
                  </button>
                  <button
                    type="button"
                    aria-label="Share photo"
                    onClick={() => props.onMoment(journey.id, participation)}
                    className="flex h-7 w-7 items-center justify-center rounded-full text-[#6B2D41] hover:bg-[#F7DCE3]"
                  >
                    <ImageIcon size={16} />
                  </button>
                  <button
                    type="button"
                    aria-label="Share video"
                    onClick={() => props.onMoment(journey.id, participation)}
                    className="flex h-7 w-7 items-center justify-center rounded-full text-[#6B2D41] hover:bg-[#F7DCE3]"
                  >
                    <Play size={15} />
                  </button>
                  <button
                    type="button"
                    aria-label="More post options"
                    onClick={() => setComposerMenuOpen(true)}
                    className="flex h-7 w-7 items-center justify-center rounded-full text-[#6B2D41] hover:bg-[#F7DCE3]"
                  >
                    <Plus size={17} />
                  </button>
                </div>
              </div>
            ) : null}

            {/* Filter Pills */}
            <div className="flex gap-2 overflow-x-auto pb-0.5 no-scrollbar">
              {(
                [
                  ["all", "All"],
                  ["updates", "Updates"],
                  ["questions", "Questions"],
                  ["routines", "Routines"],
                  ["tips", "Tips"],
                  ["progress", "Progress"],
                ] as Array<[FeedFilter, string]>
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFilter(key)}
                  className={`shrink-0 rounded-full px-3.5 py-1.5 text-[12px] font-semibold transition ${
                    filter === key
                      ? "bg-[#F5B7C7] text-[#2A0610]"
                      : "border border-white/10 bg-[#3A111D] text-white/85 hover:bg-[#4B1726]"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* 2-Column Masonry Feed */}
            {visiblePosts.length === 0 ? (
              <div className="rounded-2xl border border-white/12 bg-[#2B0914] p-6 text-center">
                <p className="text-[14px] font-semibold text-white/90">No posts in this view yet</p>
                <p className="mt-1 text-[12px] text-white/65">
                  Share an update, routine, or question to start the conversation.
                </p>
                {isMember ? (
                  <button
                    type="button"
                    onClick={() => props.onMoment(journey.id, participation)}
                    className="mt-3 inline-flex h-9 items-center gap-1.5 rounded-full bg-[#E22C69] px-4 text-[12px] font-bold text-white"
                  >
                    <Plus size={14} /> Share Update
                  </button>
                ) : null}
              </div>
            ) : (
              <div className="columns-2 gap-2.5 space-y-2.5">
                {visiblePosts.map((post) => {
                  const liked = Boolean(likedIds[post.id]);
                  const saved = Boolean(savedIds[post.id]);
                  const catLabel =
                    post.category === "question"
                      ? "Question"
                      : post.category === "routine"
                        ? "Routine"
                        : post.category === "tip"
                          ? "Tip"
                          : post.category === "progress"
                            ? "Progress"
                            : "Update";
                  return (
                    <article
                      key={post.id}
                      className="break-inside-avoid space-y-2 rounded-2xl border border-white/12 bg-[#2B0914] p-2.5"
                    >
                      <div className="flex items-start justify-between gap-1.5">
                        <div className="flex min-w-0 items-center gap-1.5">
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#690719] text-[10px] font-bold">
                            {post.authorAvatar ? (
                              <img src={post.authorAvatar} alt="" className="h-full w-full object-cover" />
                            ) : (
                              post.authorName.charAt(0).toUpperCase()
                            )}
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1">
                              <span className="truncate text-[11px] font-bold">{post.authorName}</span>
                              {post.verified ? <BadgeCheck size={12} className="shrink-0 fill-[#E22C69] text-white" /> : null}
                              <span className="shrink-0 text-[10px] text-white/60">· {post.time}</span>
                            </div>
                          </div>
                        </div>
                        <MoreHorizontal size={14} className="shrink-0 text-white/55" />
                      </div>

                      <span className="inline-flex items-center gap-1 rounded-full bg-[#F5B7C7] px-2 py-0.5 text-[10px] font-bold text-[#2A0610]">
                        {post.category === "question" ? (
                          <HelpCircle size={10} />
                        ) : post.category === "routine" ? (
                          <Layers size={10} />
                        ) : (
                          <Megaphone size={10} />
                        )}
                        {catLabel}
                      </span>

                      {post.mediaUrl ? (
                        <div className="relative overflow-hidden rounded-xl bg-[#1A050B]">
                          {post.mediaType === "video" ? (
                            <>
                              <video
                                src={post.mediaUrl}
                                preload="metadata"
                                playsInline
                                className="max-h-36 w-full object-cover"
                              />
                              <span className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/20">
                                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-[#2A0610]">
                                  <Play size={14} fill="currentColor" />
                                </span>
                              </span>
                            </>
                          ) : (
                            <img src={post.mediaUrl} alt="" loading="lazy" className="max-h-40 w-full object-cover" />
                          )}
                        </div>
                      ) : null}

                      {post.body ? <p className="text-[11px] leading-relaxed text-white/90">{post.body}</p> : null}

                      <div className="flex items-center justify-between gap-1 rounded-full bg-[#4A1727] px-2.5 py-1 text-[9px] font-medium text-white/90">
                        <span className="truncate">
                          {journey.title} · {dayLabel}
                        </span>
                        <ChevronRight size={11} className="shrink-0" />
                      </div>

                      <div className="flex items-center justify-between pt-0.5 text-white/70">
                        <button
                          type="button"
                          onClick={() => setLikedIds((prev) => ({ ...prev, [post.id]: !prev[post.id] }))}
                          className={`flex items-center gap-1 text-[11px] ${liked ? "text-[#FF4A85]" : ""}`}
                        >
                          <Heart size={13} fill={liked ? "currentColor" : "none"} />
                          <span>{liked ? 1 : 0}</span>
                        </button>
                        <span className="flex items-center gap-1 text-[11px]">
                          <MessageCircle size={13} />
                          <span>0</span>
                        </span>
                        <Repeat2 size={13} />
                        <button
                          type="button"
                          aria-label="Bookmark"
                          onClick={() => setSavedIds((prev) => ({ ...prev, [post.id]: !prev[post.id] }))}
                          className={saved ? "text-[#F5B7C7]" : ""}
                        >
                          <Bookmark size={13} fill={saved ? "currentColor" : "none"} />
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}

      {/* Screen 2a: My Progress Bottom Sheet */}
      {journey ? (
        <JourneyProgressSheet
          open={progressSheetOpen}
          onClose={() => setProgressSheetOpen(false)}
          onViewFullProgress={() => {
            setProgressSheetOpen(false);
            setSubScreen("progress");
          }}
          day={day ?? 1}
          totalDays={journey.target_value}
          mine={mine}
          activeRoutine={activeRoutine}
        />
      ) : null}

      {/* Composer action sheet */}
      {composerMenuOpen && journey ? (
        <div
          className="fixed inset-0 z-[55] mx-auto flex max-w-[480px] flex-col justify-end bg-black/60"
          onClick={() => setComposerMenuOpen(false)}
        >
          <div
            className="space-y-2 rounded-t-[24px] bg-[#2B0914] p-5 text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="text-[15px] font-bold">Post to {journey.title}</p>
            <button
              type="button"
              onClick={() => {
                setComposerMenuOpen(false);
                props.onMoment(journey.id, participation);
              }}
              className="flex w-full items-center justify-between rounded-xl bg-[#3A111D] px-4 py-3 text-left text-[14px] font-semibold"
            >
              <span>Share Moment / Update</span>
              <ChevronRight size={16} />
            </button>
            <button
              type="button"
              disabled={!participation}
              onClick={() => {
                setComposerMenuOpen(false);
                if (participation) props.onPost("question", participation);
              }}
              className="flex w-full items-center justify-between rounded-xl bg-[#3A111D] px-4 py-3 text-left text-[14px] font-semibold disabled:opacity-45"
            >
              <span>Ask a Question</span>
              <ChevronRight size={16} />
            </button>
            <button
              type="button"
              disabled={!participation}
              onClick={() => {
                setComposerMenuOpen(false);
                if (participation) props.onPost("experience", participation);
              }}
              className="flex w-full items-center justify-between rounded-xl bg-[#3A111D] px-4 py-3 text-left text-[14px] font-semibold disabled:opacity-45"
            >
              <span>Share Experience / Tip</span>
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      ) : null}

      {/* More / Manager actions menu */}
      {moreMenuOpen && journey ? (
        <div
          className="fixed inset-0 z-[55] mx-auto flex max-w-[480px] flex-col justify-end bg-black/60"
          onClick={() => setMoreMenuOpen(false)}
        >
          <div
            className="space-y-2 rounded-t-[24px] bg-[#2B0914] p-5 text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="text-[15px] font-bold">Journey Options</p>
            <button
              type="button"
              onClick={() => {
                setMoreMenuOpen(false);
                setSubScreen("routine");
              }}
              className="flex w-full items-center justify-between rounded-xl bg-[#3A111D] px-4 py-3 text-left text-[14px] font-semibold"
            >
              <span>My Routine</span>
              <ChevronRight size={16} />
            </button>
            <button
              type="button"
              onClick={() => {
                setMoreMenuOpen(false);
                setSubScreen("progress");
              }}
              className="flex w-full items-center justify-between rounded-xl bg-[#3A111D] px-4 py-3 text-left text-[14px] font-semibold"
            >
              <span>My Progress</span>
              <ChevronRight size={16} />
            </button>
            {canManage ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setMoreMenuOpen(false);
                    void listCircleRoutines(circleId).then((rows) => {
                      setAllRoutines(rows);
                      setEditing(true);
                    });
                  }}
                  className="flex w-full items-center justify-between rounded-xl bg-[#3A111D] px-4 py-3 text-left text-[14px] font-semibold"
                >
                  <span>Edit Journey</span>
                  <ChevronRight size={16} />
                </button>
                {journey.status === "draft" || journey.status === "scheduled" ? (
                  <button
                    type="button"
                    onClick={() => {
                      setMoreMenuOpen(false);
                      void run(() => setProgramStatus("circle_journeys", journey.id, "active"), "Could not publish.");
                    }}
                    className="flex w-full items-center justify-between rounded-xl bg-[#3A111D] px-4 py-3 text-left text-[14px] font-semibold"
                  >
                    <span>Start Now</span>
                    <ChevronRight size={16} />
                  </button>
                ) : null}
                {journey.status === "active" || journey.status === "paused" ? (
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setMoreMenuOpen(false);
                        void run(
                          () => setProgramStatus("circle_journeys", journey.id, journey.status === "paused" ? "active" : "paused"),
                          "Could not update.",
                        );
                      }}
                      className="rounded-xl bg-[#3A111D] px-4 py-3 text-[13px] font-semibold"
                    >
                      {journey.status === "paused" ? "Resume" : "Pause"}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMoreMenuOpen(false);
                        void run(() => setProgramStatus("circle_journeys", journey.id, "ended"), "Could not end.");
                      }}
                      className="rounded-xl bg-[#3A111D] px-4 py-3 text-[13px] font-semibold text-[#FF7B9C]"
                    >
                      End Journey
                    </button>
                  </div>
                ) : null}
              </>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
