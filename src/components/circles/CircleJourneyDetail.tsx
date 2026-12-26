import { useCallback, useEffect, useState } from "react";
import { JourneyForm } from "@/components/circles/CircleProgramForms";
import { ContentList, Stats, dateRange, programDay, useProfiles, useSignedMedia } from "@/components/circles/circleDetailUi";
import {
  Chip,
  ErrorNote,
  FlowScreen,
  ProgressBar,
  Skeleton,
  card,
  muted,
  primaryButton,
  secondaryButton,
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
import { useUnmaskStore } from "@/store/useUnmaskStore";

type Tab = "overview" | "progress" | "community" | "participants";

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
  onSetup: (circleJourneyId: string) => void;
  onCheckIn: (routineId: string) => void;
  onViewRoutine: (routineId: string) => void;
  onMoment: (circleJourneyId: string, personalJourneyId: string | null) => void;
  onPost: (type: "question" | "experience", personalJourneyId: string) => void;
};

export function CircleJourneyDetail(props: Props) {
  const { circleId, journeyId, isMember, canManage, trackedRoutineId, trackedStatus } = props;
  const [tab, setTab] = useState<Tab>("overview");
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

  return (
    <FlowScreen title={journey?.title ?? "Journey"} onClose={props.onClose}>
      {error ? <ErrorNote message={error} onRetry={() => void load()} /> : null}
      {!journey ? (
        error ? null : <Skeleton className="h-40" />
      ) : (
        <>
          <div className="relative overflow-hidden rounded-[24px] bg-gradient-to-br from-[#2A060D] to-[#8B1347] p-4 text-white">
            {cover ? <img src={cover} alt="" className="absolute inset-0 h-full w-full object-cover opacity-50" /> : null}
            <div className="relative pt-16">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-white/75">{journey.status}</p>
              <h2 className="font-editorial text-[24px] font-bold leading-tight">{journey.title}</h2>
              <p className="mt-1 text-[12px] text-white/80">
                {[
                  day ? (journey.target_value ? `Day ${day} of ${journey.target_value}` : `Day ${day}`) : journey.target_value ? `${journey.target_value} days` : "Ongoing",
                  dateRange(journey.start_at, journey.end_at),
                  detail ? `${detail.participants} participating` : null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </div>
          </div>

          <div className="flex gap-2 overflow-x-auto" role="tablist">
            {(["overview", "progress", "community", "participants"] as Tab[]).map((item) => (
              <Chip key={item} selected={tab === item} onClick={() => setTab(item)}>
                {item[0].toUpperCase() + item.slice(1)}
              </Chip>
            ))}
          </div>

          {tab === "overview" ? (
            <>
              <p className="text-[14px]">{journey.goal || journey.description || "Community journey"}</p>
              {journey.goal && journey.description ? <p className={`text-[13px] ${muted}`}>{journey.description}</p> : null}
              <p className={`text-[12px] ${muted}`}>
                Routine: {journey.routine_policy === "required" ? "required" : journey.routine_policy === "recommended" ? "recommended" : "your choice"}
              </p>
              {routines.length ? (
                routines.map((program) => (
                  <div key={program.id} className={card}>
                    <p className="text-[14px] font-semibold">{program.name}</p>
                    <p className={`text-[12px] ${muted}`}>
                      {(program.definition.products ?? []).length} {(program.definition.products ?? []).length === 1 ? "product" : "products"}{program.duration_days ? ` · ${program.duration_days} days` : ""}
                    </p>
                  </div>
                ))
              ) : (
                <p className={`text-[12px] ${muted}`}>No Circle routine is attached. Members can use their own products.</p>
              )}
              {trackedRoutineId ? (
                <div className="flex gap-2">
                  {trackedStatus === "active" ? (
                    <button type="button" onClick={() => props.onCheckIn(trackedRoutineId)} className={primaryButton}>
                      Check in
                    </button>
                  ) : null}
                  <button type="button" onClick={() => props.onViewRoutine(trackedRoutineId)} className={`${secondaryButton} w-full`}>
                    View my routine
                  </button>
                </div>
              ) : isMember && open ? (
                <div className="space-y-2">
                  <button type="button" onClick={() => props.onSetup(journey.id)} className={primaryButton}>
                    {participation ? "Set up my routine" : "Join Journey"}
                  </button>
                  {!participation && journey.routine_policy !== "required" ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void run(async () => {
                          await joinCircleJourneyProgram(journey.id);
                          void useUnmaskStore.getState().refreshJourneysFromServer();
                        }, "Could not join this journey.")
                      }
                      className={`${secondaryButton} w-full`}
                    >
                      Join without a routine
                    </button>
                  ) : null}
                </div>
              ) : !isMember ? (
                <p className={`text-[12px] ${muted}`}>Join the Circle to take part.</p>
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
                <div className={`${card} space-y-2`}>
                  <p className="text-[14px] font-semibold">
                    Your progress · Day {mine.currentDay}
                    {mine.totalDays ? ` of ${mine.totalDays}` : ""} · {mine.percent}%
                  </p>
                  <ProgressBar percent={mine.percent} />
                  <p className={`text-[12px] ${muted}`}>
                    {mine.completedSessions} of {mine.expectedSessions} scheduled sessions complete
                  </p>
                </div>
              ) : (
                <p className={`text-[13px] ${muted}`}>Your progress appears here once you set up a routine for this journey.</p>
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
                    <p className={`text-[12px] ${muted}`}>The average appears once five members follow a routine, so no one can be picked out.</p>
                  ) : null}
                </>
              ) : null}
            </>
          ) : null}

          {tab === "community" ? (
            <>
              {isMember ? (
                <div className="grid grid-cols-3 gap-2">
                  <button type="button" onClick={() => props.onMoment(journey.id, participation)} className={secondaryButton}>
                    Moment
                  </button>
                  <button type="button" disabled={!participation} onClick={() => participation && props.onPost("question", participation)} className={secondaryButton}>
                    Ask
                  </button>
                  <button type="button" disabled={!participation} onClick={() => participation && props.onPost("experience", participation)} className={secondaryButton}>
                    Experience
                  </button>
                </div>
              ) : null}
              {isMember && !participation ? <p className={`text-[12px] ${muted}`}>Join the journey to ask questions and share experiences in it.</p> : null}
              <h3 className="text-[15px] font-bold">Moments</h3>
              {moments.length === 0 ? <p className={`text-[13px] ${muted}`}>No Moments yet. Be the first to share what&apos;s happening.</p> : null}
              {moments.map((moment) => (
                <article key={moment.id} className={`${card} space-y-2`}>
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

          {tab === "participants" ? (
            detail?.people.length ? (
              <ul className="space-y-2">
                {detail.people.map((person) => (
                  <li key={person.userId} className={`${card} flex items-center justify-between gap-3 py-3`}>
                    <span className="truncate text-[14px] font-semibold">{nameOf(person.userId)}</span>
                    <span className={`shrink-0 text-[12px] ${muted}`}>Joined {new Date(person.joinedAt).toLocaleDateString()}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className={`text-[13px] ${muted}`}>{isMember ? "No one has joined yet." : "Only Circle members can see who is taking part."}</p>
            )
          ) : null}
        </>
      )}
    </FlowScreen>
  );
}
