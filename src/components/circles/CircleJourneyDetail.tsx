import { useCallback, useEffect, useState } from "react";
import { Calendar, Check, ChevronRight, Leaf, Moon, Sun, Users } from "lucide-react";
import { JourneyForm } from "@/components/circles/CircleProgramForms";
import { ContentList, Stats, programDay, useProfiles, useSignedMedia } from "@/components/circles/circleDetailUi";
import {
  Chip,
  ErrorNote,
  FlowScreen,
  ProgressBar,
  Skeleton,
  circleCard,
  circleMuted,
  circlePrimary,
  circleSecondary,
} from "@/components/routine/routineUi";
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
import { getRoutineProgress, routineErrorMessage, type RoutineProgress } from "@/services/routineLifecycleService";
import { getPublicProfiles } from "@/services/publicProfiles";
import { supabase } from "@/services/authClient";
import { useUnmaskStore } from "@/store/useUnmaskStore";

type Tab = "journey" | "routines" | "progress" | "community";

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
  const { circleId, journeyId, isMember, canManage, trackedRoutineId, trackedStatus } = props;
  const [tab, setTab] = useState<Tab>("journey");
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
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isAuthenticated = useUnmaskStore((s) => s.isAuthenticated);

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
      if (isAuthenticated) {
        const { supabase } = await import("@/services/authClient");
        const counts = supabase ? await supabase.rpc("get_circle_program_counts", { p_circle_id: circleId }) : null;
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
      return;
    }
    getRoutineProgress(trackedRoutineId)
      .then(setMine)
      .catch(() => setMine(null));
  }, [trackedRoutineId, props.refreshKey]);

  const nameOf = useProfiles([...(detail?.people ?? []).map((p) => p.userId), ...(detail?.content ?? []).map((c) => c.authorId)]);
  const cover = useSignedMedia(journey?.cover_path);
  const [faces, setFaces] = useState<Record<string, string | null>>({});
  useEffect(() => {
    const ids = (detail?.people ?? []).slice(0, 3).map((person) => person.userId);
    if (!supabase || ids.length === 0) return;
    void getPublicProfiles(supabase, ids).then((profiles) => {
      const next: Record<string, string | null> = {};
      for (const id of ids) next[id] = profiles.get(id)?.avatarUrl ?? null;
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
          <p className="mt-2 text-[15px]">{day ? (journey.target_value ? `Day ${day} of ${journey.target_value}` : `Day ${day}`) : journey.target_value ? `${journey.target_value} days` : "Ongoing"}</p>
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

  return (
    <FlowScreen
      tone={pickingRoutine ? "sheet" : "circle"}
      title={pickingRoutine && reviewingRoutine ? (routines.find((item) => item.id === chosenRoutine)?.name ?? "Routine") : (journey?.title ?? "Journey")}
      onBack={pickingRoutine && reviewingRoutine ? () => setReviewingRoutine(false) : props.onClose}
      onClose={props.onClose}
      headerBelow={
        pickingRoutine && !reviewingRoutine ? (
          <div className="flex gap-2 overflow-x-auto" role="tablist">
            {(["Journey", "Routines", "Progress", "Community"] as const).map((label) => (
              <span key={label} className={`rounded-full px-3 py-1.5 text-[12px] font-semibold ${label === "Routines" ? "bg-[#E22C69] text-white" : "text-white"}`}>
                {label}
              </span>
            ))}
          </div>
        ) : null
      }
      footer={
        pickingRoutine && !reviewingRoutine ? (
          <button
            type="button"
            disabled={routines.length > 0 && !chosenRoutine}
            onClick={() => (chosenRoutine ? setReviewingRoutine(true) : journey && props.onSetup(journey.id))}
            className="inline-flex h-12 w-full items-center justify-center rounded-full bg-[#E22C69] text-[14px] font-semibold text-white disabled:opacity-45"
          >
            Set Up My Routine →
          </button>
        ) : pickingRoutine && reviewingRoutine ? (
          <button
            type="button"
            onClick={() => journey && props.onSetup(journey.id, chosenRoutine ?? undefined)}
            className="inline-flex h-12 w-full items-center justify-center rounded-full bg-[#E22C69] text-[14px] font-semibold text-white"
          >
            Set Up My Routine →
          </button>
        ) : undefined
      }
    >
      {error ? <ErrorNote message={error} onRetry={() => void load()} /> : null}
      {!journey ? (
        error ? null : <Skeleton className="h-40" />
      ) : pickingRoutine && reviewingRoutine ? (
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
      ) : pickingRoutine ? (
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
      ) : (
        <>
          <div className="relative overflow-hidden rounded-[24px] bg-gradient-to-br from-[#2A060D] to-[#8B1347] p-4 text-white">
            {cover ? <img src={cover} alt="" className="absolute inset-0 h-full w-full object-cover opacity-50" /> : null}
            <div className="relative pt-16">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-white/75">Journey · {journey.status === "active" ? "Ongoing" : journey.status}</p>
              <h2 className="font-editorial text-[24px] font-bold leading-tight">{journey.title}</h2>
              <p className="mt-1 text-[12px] text-white/80">
                {[
                  day ? (journey.target_value ? `Day ${day} of ${journey.target_value}` : `Day ${day}`) : journey.target_value ? `${journey.target_value} days` : "Ongoing",
                  detail ? `${detail.participants} participating` : null,
                  detail ? `${detail.checkedInToday} tracking today` : null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </div>
          </div>

          <div className="flex gap-2 overflow-x-auto" role="tablist">
            {(
              [
                ["journey", "Journey"],
                ["routines", "Routines"],
                ["progress", "Progress"],
                ["community", "Community"],
              ] as Array<[Tab, string]>
            ).map(([item, label]) => (
              <Chip key={item} selected={tab === item} onClick={() => setTab(item)}>
                {label}
              </Chip>
            ))}
          </div>

          {tab === "journey" ? (
            <>
              <p className="text-[14px]">{journey.goal || journey.description || "Community journey"}</p>
              {journey.goal && journey.description ? <p className={`text-[13px] ${circleMuted}`}>{journey.description}</p> : null}
              {detail?.people.length ? (
                <p className={`text-[12px] ${circleMuted}`}>
                  Joined by {detail.people.slice(0, 3).map((person) => nameOf(person.userId)).join(", ")}
                  {detail.people.length > 3 ? ` and ${detail.people.length - 3} others` : ""}
                </p>
              ) : null}
              <button type="button" onClick={() => setTab("routines")} className={`${circleCard} flex w-full items-center justify-between text-left`}>
                <span className="text-[14px] font-semibold">Routines ({routines.length})</span>
                <span aria-hidden>›</span>
              </button>
              <button type="button" onClick={() => setTab("community")} className={`${circleCard} flex w-full items-center justify-between text-left`}>
                <span className="text-[14px] font-semibold">Updates ({moments.length})</span>
                <span aria-hidden>›</span>
              </button>
              <button type="button" onClick={() => setTab("community")} className={`${circleCard} flex w-full items-center justify-between text-left`}>
                <span className="text-[14px] font-semibold">Questions</span>
                <span aria-hidden>›</span>
              </button>
              {trackedRoutineId ? (
                <div className="flex gap-2">
                  {trackedStatus === "active" ? (
                    <button type="button" onClick={() => props.onCheckIn(trackedRoutineId)} className={circlePrimary}>
                      Check in
                    </button>
                  ) : null}
                  <button type="button" onClick={() => props.onViewRoutine(trackedRoutineId)} className={`${circleSecondary} w-full`}>
                    View my routine
                  </button>
                </div>
              ) : isMember && open ? (
                <div className="space-y-2">
                  {participation ? (
                    <button type="button" onClick={() => setPickingRoutine(true)} className={circlePrimary}>
                      Choose a routine
                    </button>
                  ) : (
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
                      className={circlePrimary}
                    >
                      Join Journey
                    </button>
                  )}
                </div>
              ) : !isMember ? (
                <p className={`text-[12px] ${circleMuted}`}>Join the Circle to take part.</p>
              ) : null}
              {canManage ? (
                <div className="flex flex-wrap gap-2 border-t border-[#F0E2E5] pt-3 dark:border-[#1F1619]">
                  <Chip
                    selected={false}
                    onClick={() =>
                      void listCircleRoutines(circleId).then((rows) => {
                        setAllRoutines(rows);
                        setEditing(true);
                      })
                    }
                  >
                    Edit journey
                  </Chip>
                  {journey.status === "draft" || journey.status === "scheduled" ? (
                    <Chip selected={false} onClick={() => void run(() => setProgramStatus("circle_journeys", journey.id, "active"), "Could not publish.")}>
                      Start now
                    </Chip>
                  ) : null}
                  {journey.status === "active" || journey.status === "paused" ? (
                    <>
                      <Chip
                        selected={false}
                        onClick={() =>
                          void run(() => setProgramStatus("circle_journeys", journey.id, journey.status === "paused" ? "active" : "paused"), "Could not update.")
                        }
                      >
                        {journey.status === "paused" ? "Resume" : "Pause"}
                      </Chip>
                      <Chip selected={false} onClick={() => void run(() => setProgramStatus("circle_journeys", journey.id, "ended"), "Could not end.")}>
                        End
                      </Chip>
                    </>
                  ) : null}
                  {journey.status !== "archived" && journey.status !== "active" && journey.status !== "paused" ? (
                    <Chip selected={false} onClick={() => void run(() => setProgramStatus("circle_journeys", journey.id, "archived"), "Could not archive.")}>
                      Archive
                    </Chip>
                  ) : null}
                </div>
              ) : null}
            </>
          ) : null}

          {tab === "progress" ? (
            <>
              {mine ? (
                <div className={`${circleCard} space-y-2`}>
                  <p className="text-[14px] font-semibold">
                    Your progress · Day {mine.currentDay}
                    {mine.totalDays ? ` of ${mine.totalDays}` : ""} · {mine.percent}%
                  </p>
                  <ProgressBar percent={mine.percent} />
                  <p className={`text-[12px] ${circleMuted}`}>
                    {mine.completedSessions} of {mine.expectedSessions} scheduled sessions complete
                  </p>
                </div>
              ) : (
                <p className={`text-[13px] ${circleMuted}`}>Your progress appears here once you set up a routine for this journey.</p>
              )}
              {detail ? (
                <>
                  <Stats
                    items={[
                      ["Participants", detail.participants],
                      ["Checked in today", detail.checkedInToday],
                      ["Sessions completed", detail.sessionsCompleted],
                      ["Average completion", detail.averagePercent === null ? "—" : `${detail.averagePercent}%`],
                    ]}
                  />
                  {detail.averagePercent === null ? (
                    <p className={`text-[12px] ${circleMuted}`}>The average appears once five members follow a routine, so no one can be picked out.</p>
                  ) : null}
                </>
              ) : null}
            </>
          ) : null}

          {tab === "routines" ? (
            <>
              {routines.length === 0 ? <p className={`text-[13px] ${circleMuted}`}>No Circle routine is attached. Members can use their own products.</p> : null}
              {routines.map((program) => (
                <div key={program.id} className={circleCard}>
                  <p className="text-[14px] font-semibold">{program.name}</p>
                  <p className={`text-[12px] ${circleMuted}`}>
                    {(program.definition.products ?? []).length} {(program.definition.products ?? []).length === 1 ? "product" : "products"}
                    {program.duration_days ? ` · ${program.duration_days} days` : ""}
                  </p>
                </div>
              ))}
              {participation && !trackedRoutineId && isMember && open ? (
                <button type="button" onClick={() => setPickingRoutine(true)} className={circlePrimary}>
                  Set Up My Routine
                </button>
              ) : null}
            </>
          ) : null}

          {tab === "community" ? (
            <>
              {(detail?.people ?? []).map((person) => (
                <p key={person.userId} className={`${circleCard} text-[14px] font-semibold`}>
                  {nameOf(person.userId)}
                </p>
              ))}
              {isMember ? (
                <div className="grid grid-cols-3 gap-2">
                  <button type="button" onClick={() => props.onMoment(journey.id, participation)} className={circleSecondary}>
                    Moment
                  </button>
                  <button type="button" disabled={!participation} onClick={() => participation && props.onPost("question", participation)} className={circleSecondary}>
                    Ask
                  </button>
                  <button type="button" disabled={!participation} onClick={() => participation && props.onPost("experience", participation)} className={circleSecondary}>
                    Experience
                  </button>
                </div>
              ) : null}
              {isMember && !participation ? <p className={`text-[12px] ${circleMuted}`}>Join the journey to ask questions and share experiences in it.</p> : null}
              <h3 className="text-[15px] font-bold">Moments</h3>
              {moments.length === 0 ? <p className={`text-[13px] ${circleMuted}`}>No Moments yet. Be the first to share what&apos;s happening.</p> : null}
              {moments.map((moment) => (
                <article key={moment.id} className={`${circleCard} space-y-2`}>
                  {moment.media[0] ? (
                    moment.media[0].media_type === "video" ? (
                      <video src={moment.media[0].url} controls preload="metadata" playsInline className="max-h-56 w-full rounded-xl object-cover" />
                    ) : (
                      <img src={moment.media[0].url} alt="" loading="lazy" className="max-h-56 w-full rounded-xl object-cover" />
                    )
                  ) : null}
                  <p className="text-[12px] font-semibold">{moment.authorName}</p>
                  <p className="text-[14px]">{moment.body}</p>
                </article>
              ))}
              <h3 className="text-[15px] font-bold">Questions &amp; experiences</h3>
              <ContentList items={detail?.content ?? []} nameOf={nameOf} empty="Nothing happening yet." />
            </>
          ) : null}

        </>
      )}
    </FlowScreen>
  );
}
