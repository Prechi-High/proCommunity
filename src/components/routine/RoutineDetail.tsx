import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, Camera, Check, ImagePlus, Lock, MoreHorizontal, Pause, Play, Repeat, Square } from "lucide-react";
import { SafeImage } from "@/components/ui/Primitives";
import {
  Chip,
  ConfirmSheet,
  ErrorNote,
  FlowScreen,
  ProgressBar,
  Skeleton,
  card,
  field,
  muted,
  primaryButton,
  refreshStoreRoutines,
  secondaryButton,
} from "@/components/routine/routineUi";
import { plannedEndPlusDays } from "@/services/routineSchedule";
import {
  getRoutineProgress,
  getRoutineSchedule,
  goalText,
  listDayPhotos,
  localDateString,
  routineErrorMessage,
  saveDayNote,
  setRoutineState,
  setRoutineVisibility,
  switchRoutine,
  uploadDayPhoto,
  type DayPhoto,
  type ProductSchedule,
  type ProgressDay,
  type RoutineMeta,
  type RoutineProgress,
} from "@/services/routineLifecycleService";
import {
  listMyRoutineSuggestions,
  planSummary,
  respondRoutineSuggestion,
  updateRoutinePlan,
  type PendingSuggestion,
  type PlanItem,
} from "@/services/routineSuggestionService";
import { useUnmaskStore } from "@/store/useUnmaskStore";
import { requestBrandedShare } from "@/lib/brandedShare";
import type { Routine, RoutineStep } from "@/types/unmask";

export type DetailTab = "overview" | "progress" | "details";

type Props = {
  routine: Routine;
  meta?: RoutineMeta;
  others: Array<{ routine: Routine; meta?: RoutineMeta }>;
  tab: DetailTab;
  onTab: (tab: DetailTab) => void;
  onBack: () => void;
  onCheckIn: () => void;
  onOpenRoutine: (routineId: string) => void;
  onOpenJourney: (journeyId: string) => void;
  onOpenCircle: (circleId: string) => void;
  onChanged: () => Promise<void>;
};

type Sheet = "actions" | "pause" | "end" | "switch" | "edit" | null;

export function routineStateLabel(status: string): string {
  const labels: Record<string, string> = {
    draft: "Planned",
    active: "Active",
    paused: "Paused",
    completed: "Completed",
    stopped: "Ended",
    archived: "Archived",
  };
  return labels[status] ?? status;
}

const DAY_STYLES: Record<ProgressDay["state"], string> = {
  done: "bg-[#690719] text-white",
  partial: "bg-[#E9B9C4] text-[#690719]",
  current: "border-2 border-[#D6336C] bg-white text-[#690719] dark:bg-[#1B1316] dark:text-[#F0A6B8]",
  missed: "bg-[#F4EAEC] text-[#8B1E3C] line-through dark:bg-[#1B1316]",
  upcoming: "bg-[#F4EEEF] text-[#A39194] dark:bg-[#160F11]",
  paused: "bg-[#EEE8F4] text-[#5B4A78] dark:bg-[#1D1826]",
  rest: "bg-[#F4F1F1] text-[#6B575A] dark:bg-[#1B1316]",
};

const DAY_LABELS: Record<ProgressDay["state"], string> = {
  done: "Done",
  partial: "Partly done",
  current: "Today",
  missed: "Missed",
  upcoming: "Upcoming",
  paused: "Paused",
  rest: "Rest day",
};

function frequencyText(step: RoutineStep, schedule?: ProductSchedule): string {
  const time =
    schedule?.times.length === 2 ? "AM & PM" : schedule?.times[0] === "night" ? "PM" : schedule?.times[0] === "morning" ? "AM" : "Anytime";
  const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const frequency =
    step.frequencyType === "interval"
      ? step.intervalDays === 2
        ? "Every other day"
        : `Every ${step.intervalDays} days`
      : step.frequencyType === "weekly" && step.weekdays?.length
        ? step.weekdays.map((d) => weekdays[d]).join(", ")
        : step.frequencyType === "twice_daily"
          ? "Twice daily"
          : "Daily";
  return `${time} · ${frequency}`;
}

export function RoutineDetail(props: Props) {
  const { routine, meta, others, tab, onTab, onBack, onCheckIn, onOpenRoutine, onOpenJourney, onOpenCircle, onChanged } = props;
  const profile = useUnmaskStore((s) => s.profile);
  const extendRoutine = useUnmaskStore((s) => s.extendRoutine);
  const status = meta?.status ?? routine.lifecycleStatus ?? "active";
  const open = status === "active" || status === "paused" || status === "draft";

  const [progress, setProgress] = useState<RoutineProgress | null>(null);
  const [photos, setPhotos] = useState<DayPhoto[]>([]);
  const [schedule, setSchedule] = useState<Map<string, ProductSchedule>>(new Map());
  const [loadError, setLoadError] = useState<string | null>(null);
  const [week, setWeek] = useState<number | null>(null);
  const [dayOpen, setDayOpen] = useState<ProgressDay | null>(null);
  const [sheet, setSheet] = useState<Sheet>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<PendingSuggestion[]>([]);
  const [draft, setDraft] = useState<PlanItem[]>([]);
  const [visibility, setVisibility] = useState(meta?.visibility ?? "private");

  useEffect(() => {
    if (meta?.visibility) setVisibility(meta.visibility);
  }, [meta?.visibility]);

  const load = useCallback(async () => {
    setLoadError(null);
    try {
      const [nextProgress, nextPhotos, nextSchedule] = await Promise.all([
        getRoutineProgress(routine.id),
        listDayPhotos(routine.id),
        getRoutineSchedule(routine.id),
      ]);
      setProgress(nextProgress);
      setPhotos(nextPhotos);
      setSchedule(nextSchedule);
      setSuggestions((await listMyRoutineSuggestions().catch(() => [])).filter((item) => item.routineId === routine.id));
      return nextProgress;
    } catch (err) {
      setLoadError(routineErrorMessage(err, "Could not load your progress."));
      return null;
    }
  }, [routine.id]);

  useEffect(() => {
    void load();
  }, [load, status, routine.currentSessionId, routine.allDueComplete]);

  const run = async (action: () => Promise<void>, fallback: string) => {
    setBusy(true);
    setError(null);
    try {
      await action();
      setSheet(null);
      // Status comes from the lightweight meta query, so show it before the slower full refresh.
      await onChanged();
      await refreshStoreRoutines();
      await load();
    } catch (err) {
      setError(routineErrorMessage(err, fallback));
    } finally {
      setBusy(false);
    }
  };

  const currentDay = progress?.currentDay ?? Math.max(1, routine.dayCount);
  const totalDays = progress?.totalDays ?? null;
  const weeks = progress ? Math.ceil(progress.days.length / 7) : 0;
  const currentWeek = progress
    ? Math.max(0, Math.floor(progress.days.findIndex((d) => d.date === progress.today) / 7))
    : 0;
  const shownWeek = week ?? currentWeek;
  const weekDays = progress?.days.slice(shownWeek * 7, shownWeek * 7 + 7) ?? [];
  const todaySteps = routine.steps.filter((step) => step.dueNow !== false && step.sessionState !== "not_due");
  const logDays = progress?.days.filter((d) => d.date <= progress.today).reverse() ?? [];

  const primary =
    status === "active" ? (
      <button type="button" onClick={onCheckIn} disabled={busy || routine.allDueComplete || todaySteps.length === 0} className={primaryButton}>
        <Play size={16} />
        {routine.allDueComplete ? "Done for today" : todaySteps.length === 0 ? "Nothing due right now" : "Continue Today's Routine"}
      </button>
    ) : status === "paused" ? (
      <button type="button" disabled={busy} onClick={() => void run(() => setRoutineState(routine.id, "resume"), "Could not resume.")} className={primaryButton}>
        <Play size={16} /> Resume Routine
      </button>
    ) : status === "draft" ? (
      <button type="button" disabled={busy} onClick={() => void run(() => setRoutineState(routine.id, "start"), "Could not start.")} className={primaryButton}>
        <Play size={16} /> Start Routine Now
      </button>
    ) : null;

  return (
    <div className="mx-auto max-w-[760px] space-y-4 pb-8">
      <div className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-[#2A060D] via-[#560212] to-[#8B1347] p-5 text-white">
        {routine.coverImage ? <img src={routine.coverImage} alt="" className="absolute inset-y-0 right-0 h-full w-1/2 object-cover opacity-45 [mask-image:linear-gradient(to_right,transparent,black)]" /> : null}
        <div className="relative flex items-center justify-between">
          <button type="button" aria-label="Back to My Routine" onClick={onBack} className="flex h-10 w-10 items-center justify-center rounded-full bg-black/30">
            <ArrowLeft size={18} />
          </button>
          <button type="button" aria-label="Routine options" onClick={() => setSheet("actions")} className="flex h-10 w-10 items-center justify-center rounded-full bg-black/30">
            <MoreHorizontal size={18} />
          </button>
        </div>
        <div className="relative mt-6 space-y-2">
          {meta?.journeyTitle ? <p className="text-[12px] font-semibold uppercase tracking-wide text-[#FFB3C7]">Part of {meta.journeyTitle}</p> : null}
          <h1 className="font-editorial max-w-[80%] text-[30px] font-bold leading-tight">{routine.title}</h1>
          <p className="text-[13px] text-white/80">
            {routineStateLabel(status)} · Day {currentDay}
            {totalDays ? ` of ${totalDays}` : ""}
            {progress ? ` · ${progress.percent}%` : ""}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {meta?.sourceCircleId ? (
              <button type="button" onClick={() => onOpenCircle(meta.sourceCircleId!)} className="rounded-full bg-white/15 px-3 py-1 text-[12px] font-semibold">
                {meta.sourceCircleName ?? "Circle"}
              </button>
            ) : null}
            <button
              type="button"
              aria-label={visibility === "public" ? "Routine is public" : "Routine is private"}
              disabled={busy}
              onClick={() => {
                const next = visibility === "public" ? "private" : "public";
                void run(async () => {
                  const saved = await setRoutineVisibility(routine.id, next);
                  setVisibility(saved);
                }, "Could not update routine visibility.");
              }}
              className="min-h-[44px] rounded-full bg-white/15 px-3 text-[12px] font-semibold"
            >
              {visibility === "public" ? "Public" : "Private"}
            </button>
          </div>
          <p className="text-[12px] text-white/70">
            {visibility === "public"
              ? "Public routines can be attached to questions and experiences."
              : "Private routines stay off questions and experiences. Switch to Public to attach this one."}
          </p>
        </div>
      </div>

      {routine.needsCompletionChoice && status === "active" ? (
        <div className={`${card} space-y-2`}>
          <p className="text-[14px] font-bold">You've reached the planned end</p>
          <p className={`text-[12px] ${muted}`}>Keep going from Day {currentDay}, or mark it complete.</p>
          <div className="flex gap-2">
            <button type="button" disabled={busy} onClick={() => void run(() => extendRoutine(routine.id, plannedEndPlusDays(routine.plannedEndAt, 14)), "Could not extend.")} className={secondaryButton}>
              Extend 14 days
            </button>
            <button type="button" disabled={busy} onClick={() => void run(() => setRoutineState(routine.id, "complete"), "Could not complete.")} className={secondaryButton}>
              Mark complete
            </button>
          </div>
        </div>
      ) : null}

      {suggestions.map((suggestion) => (
        <section key={suggestion.id} className={`${card} space-y-2`}>
          <p className="text-[14px] font-bold">A creator suggested a new order</p>
          {suggestion.note ? <p className="text-[13px]">{suggestion.note}</p> : null}
          <ol className="space-y-1 text-[13px]">
            {suggestion.items.map((item, index) => (
              <li key={`${item.variantId ?? item.name}-${index}`}>
                {index + 1}. {item.name} · {planSummary(item)}
              </li>
            ))}
          </ol>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={busy}
              className={primaryButton}
              onClick={() =>
                void run(async () => {
                  await respondRoutineSuggestion(suggestion.id, true);
                  await refreshStoreRoutines();
                  await onChanged();
                }, "Your routine was updated.")
              }
            >
              Accept
            </button>
            <button type="button" disabled={busy} className={secondaryButton} onClick={() => void run(() => respondRoutineSuggestion(suggestion.id, false), "Suggestion declined.")}>
              Decline
            </button>
          </div>
        </section>
      ))}
      {primary}
      {open ? (
        <div className="grid grid-cols-3 gap-2">
          <button type="button" onClick={() => setSheet("switch")} className={secondaryButton}>
            <Repeat size={14} /> Switch
          </button>
          {status === "paused" ? (
            <button type="button" disabled={busy} onClick={() => void run(() => setRoutineState(routine.id, "resume"), "Could not resume.")} className={secondaryButton}>
              <Play size={14} /> Resume
            </button>
          ) : (
            <button type="button" disabled={status !== "active"} onClick={() => setSheet("pause")} className={secondaryButton}>
              <Pause size={14} /> Pause
            </button>
          )}
          <button type="button" onClick={() => setSheet("end")} className={secondaryButton}>
            <Square size={13} /> Stop
          </button>
        </div>
      ) : null}
      {error && !sheet ? <ErrorNote message={error} /> : null}

      <div className="grid grid-cols-3 gap-1 rounded-full bg-[#F7EFF1] p-1 dark:bg-[#1B1316]">
        {(["overview", "progress", "details"] as const).map((item) => (
          <Chip key={item} selected={tab === item} onClick={() => onTab(item)}>
            {item[0].toUpperCase() + item.slice(1)}
          </Chip>
        ))}
      </div>

      {loadError ? <ErrorNote message={loadError} onRetry={() => void load()} /> : null}

      {tab === "overview" ? (
        <>
          <section className={`${card} space-y-3`}>
            <div className="flex items-baseline justify-between">
              <p className="font-editorial text-[24px] font-bold">
                Day {currentDay}
                {totalDays ? <span className={`text-[16px] ${muted}`}> of {totalDays}</span> : null}
              </p>
              <p className="text-[14px] font-bold text-[#B0194A]">{progress ? `${progress.percent}%` : ""}</p>
            </div>
            {progress ? <ProgressBar percent={progress.percent} /> : <Skeleton className="h-2" />}
            <p className={`text-[12px] ${muted}`}>
              {progress ? `${progress.completedSessions} of ${progress.expectedSessions} scheduled sessions complete` : "Loading progress…"}
            </p>
          </section>
          <section className={`${card} space-y-2`}>
            <h2 className="text-[15px] font-bold">{status === "paused" ? "Paused" : "Due now"}</h2>
            {status === "paused" ? (
              <p className={`text-[13px] ${muted}`}>No check-ins are expected while this routine is paused.</p>
            ) : todaySteps.length === 0 ? (
              <p className={`text-[13px] ${muted}`}>Nothing is scheduled for this session.</p>
            ) : (
              todaySteps.map((step) => (
                <div key={step.id} className="flex items-center gap-3">
                  <SafeImage src={step.image} alt="" className="h-11 w-11 rounded-xl object-cover" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px] font-semibold">{step.productName}</p>
                    <p className={`text-[12px] ${muted}`}>{frequencyText(step, schedule.get(step.id))}</p>
                  </div>
                  {step.completedToday ? <Check size={17} className="text-[#1F6B3A]" /> : step.skippedToday ? <span className={`text-[12px] ${muted}`}>Skipped</span> : null}
                </div>
              ))
            )}
          </section>
          {status !== "paused" && routine.steps.some((step) => step.sessionState === "missed") && <section className={`${card} space-y-2`}>
            <h2 className="text-[15px] font-bold">Missed today</h2>
            {routine.steps.filter((step) => step.sessionState === "missed").map((step) => <p key={step.id} className="text-sm">{step.productName} · Missed</p>)}
          </section>}
        </>
      ) : null}

      {tab === "progress" ? (
        progress === null ? (
          <Skeleton className="h-40" />
        ) : progress.completedSessions === 0 && photos.length === 0 && logDays.length <= 1 ? (
          <div className={`${card} py-8 text-center text-[14px] ${muted}`}>Your progress will appear here after your first check-in.</div>
        ) : (
          <>
            <section className={`${card} space-y-3`}>
              <p className="text-[15px] font-bold">
                Day {currentDay}
                {totalDays ? ` of ${totalDays}` : ""} · {progress.percent}%
              </p>
              <ProgressBar percent={progress.percent} />
              <div className="flex gap-2 overflow-x-auto pb-1">
                {Array.from({ length: weeks }, (_, i) => {
                  const days = progress.days.slice(i * 7, i * 7 + 7);
                  const complete = days.every((d) => d.state === "done" || d.state === "rest" || d.state === "paused");
                  const future = days[0]?.date > progress.today;
                  return (
                    <Chip key={i} selected={shownWeek === i} onClick={() => setWeek(i)}>
                      <span className="inline-flex items-center gap-1">
                        W{Math.floor((days[0]?.day ?? 1) / 7) + 1}
                        {complete && !future ? <Check size={12} /> : future ? <Lock size={11} /> : null}
                      </span>
                    </Chip>
                  );
                })}
              </div>
              <div className="grid grid-cols-7 gap-1.5">
                {weekDays.map((d) => (
                  <button
                    key={d.date}
                    type="button"
                    disabled={d.state === "upcoming"}
                    onClick={() => setDayOpen(d)}
                    aria-label={`Day ${d.day}, ${DAY_LABELS[d.state]}`}
                    className={`flex aspect-square items-center justify-center rounded-xl text-[13px] font-bold ${DAY_STYLES[d.state]}`}
                  >
                    {d.day}
                  </button>
                ))}
              </div>
            </section>
            <section className="space-y-2">
              <h2 className="text-[15px] font-bold">Routine log</h2>
              {logDays.slice(0, 30).map((d) => {
                const photo = photos.filter((p) => localDateString(new Date(p.capturedAt)) === d.date).pop();
                return (
                  <button key={d.date} type="button" onClick={() => setDayOpen(d)} className={`${card} flex w-full items-center gap-3 py-3 text-left`}>
                    <span className={`flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl text-[13px] font-bold ${DAY_STYLES[d.state]}`}>
                      {photo ? <img src={photo.url} alt="" className="h-full w-full object-cover" /> : d.day}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[14px] font-semibold">
                        Day {d.day} · {DAY_LABELS[d.state]}
                      </span>
                      <span className={`block truncate text-[12px] ${muted}`}>{d.note || `${d.completed}/${d.expected} sessions`}</span>
                    </span>
                  </button>
                );
              })}
            </section>
          </>
        )
      ) : null}

      {tab === "details" ? (
        <>
          <section className={`${card} space-y-2 text-[13px]`}>
            {[
              ["Goal", goalText(meta)],
              ["Duration", totalDays ? `${totalDays} days` : "Ongoing"],
              ["Started", progress?.startDate],
              ["Ends", progress?.endDate],
              ["State", routineStateLabel(status)],
              ["Circle", meta?.sourceCircleName],
            ]
              .filter(([, value]) => value)
              .map(([label, value]) => (
                <div key={label} className="flex justify-between gap-4">
                  <span className={muted}>{label}</span>
                  <span className="font-semibold">{value}</span>
                </div>
              ))}
            {meta?.journeyId ? (
              <button type="button" onClick={() => onOpenJourney(meta.journeyId!)} className="flex w-full justify-between gap-4 text-left">
                <span className={muted}>Journey</span>
                <span className="font-semibold text-[#B0194A]">{meta.journeyTitle} ›</span>
              </button>
            ) : null}
          </section>
          <section className={`${card} space-y-3`}>
            <h2 className="text-[15px] font-bold">Products</h2>
            {routine.steps.map((step) => (
              <div key={step.id} className="flex items-center gap-3">
                <SafeImage src={step.image} alt="" className="h-11 w-11 rounded-xl object-cover" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] font-semibold">{step.productName}</p>
                  <p className={`text-[12px] ${muted}`}>
                    {frequencyText(step, schedule.get(step.id))} · {Math.round(step.remainingPercent ?? 100)}% left
                  </p>
                  {schedule.get(step.id)?.note ? <p className={`text-[12px] ${muted}`}>{schedule.get(step.id)!.note}</p> : null}
                </div>
              </div>
            ))}
          </section>
        </>
      ) : null}

      {dayOpen && profile.id ? (
        <DayEntry
          userId={profile.id}
          routine={routine}
          meta={meta}
          day={dayOpen}
          photos={photos}
          onClose={() => setDayOpen(null)}
          onSaved={async () => {
            const next = await load();
            setDayOpen((current) => next?.days.find((d) => d.date === current?.date) ?? null);
          }}
        />
      ) : null}

      {sheet === "edit" ? (
        <ConfirmSheet title="Edit routine" onClose={() => setSheet(null)}>
          <div className="space-y-2">
            {draft.map((item, index) => (
              <div key={`${item.shelfItemId ?? item.name}-${index}`} className="space-y-2 rounded-2xl border border-[#EFE2E2] p-2 dark:border-[#261C1F]">
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-[13px] font-semibold">{item.name}</p>
                  <div className="flex gap-2 text-[12px] font-semibold">
                    <button type="button" disabled={index === 0} onClick={() => setDraft(movePlan(draft, index, -1))}>Up</button>
                    <button type="button" disabled={index === draft.length - 1} onClick={() => setDraft(movePlan(draft, index, 1))}>Down</button>
                    <button type="button" onClick={() => setDraft(draft.filter((_, i) => i !== index))}>Remove</button>
                  </div>
                </div>
                <div className="flex gap-2">
                  {(["morning", "night"] as const).map((time) => (
                    <Chip
                      key={time}
                      selected={item.times.includes(time)}
                      onClick={() =>
                        setDraft(
                          draft.map((row, i) => {
                            if (i !== index) return row;
                            const next = row.times.includes(time) ? row.times.filter((value) => value !== time) : [...row.times, time];
                            return { ...row, times: next.length ? next : row.times };
                          }),
                        )
                      }
                    >
                      {time === "morning" ? "AM" : "PM"}
                    </Chip>
                  ))}
                </div>
              </div>
            ))}
            {error ? <ErrorNote message={error} /> : null}
            <button
              type="button"
              disabled={busy || draft.length === 0}
              className={primaryButton}
              onClick={() =>
                void run(async () => {
                  await updateRoutinePlan(routine.id, draft);
                  await refreshStoreRoutines();
                }, "Could not save the routine.")
              }
            >
              {busy ? "Saving…" : "Save routine"}
            </button>
          </div>
        </ConfirmSheet>
      ) : null}

      {sheet === "actions" ? (
        <ConfirmSheet title={routine.title} onClose={() => setSheet(null)}>
          <div className="grid gap-2">
            {status === "active" ? (
              <button type="button" className={secondaryButton} onClick={() => { setSheet(null); onCheckIn(); }}>
                Continue
              </button>
            ) : null}
            {open ? (
              <button
                type="button"
                className={secondaryButton}
                onClick={() => {
                  setDraft(
                    routine.steps.map((step) => {
                      const saved = schedule.get(step.id);
                      return {
                        shelfItemId: step.shelfItemId ?? null,
                        variantId: step.variantId ?? null,
                        name: step.productName,
                        brand: step.brand,
                        image: step.image,
                        times: saved?.times?.length ? saved.times : ["morning"],
                        frequency:
                          step.frequencyType === "weekly"
                            ? "specific_days"
                            : step.frequencyType === "interval" && step.intervalDays === 2
                              ? "every_other_day"
                              : step.frequencyType === "interval"
                                ? "custom"
                                : "daily",
                        weekdays: step.weekdays ?? [],
                        intervalDays: step.intervalDays ?? 3,
                        note: saved?.note ?? "",
                      };
                    }),
                  );
                  setSheet("edit");
                }}
              >
                Edit routine
              </button>
            ) : null}
            {open ? (
              <button type="button" className={secondaryButton} onClick={() => setSheet("switch")}>
                Switch routine
              </button>
            ) : null}
            {status === "active" ? (
              <button type="button" className={secondaryButton} onClick={() => setSheet("pause")}>
                Pause
              </button>
            ) : null}
            {status === "paused" ? (
              <button type="button" className={secondaryButton} disabled={busy} onClick={() => void run(() => setRoutineState(routine.id, "resume"), "Could not resume.")}>
                Resume
              </button>
            ) : null}
            {status === "active" ? (
              <button type="button" className={secondaryButton} disabled={busy} onClick={() => void run(() => extendRoutine(routine.id, plannedEndPlusDays(routine.plannedEndAt, 14)), "Could not extend.")}>
                Extend 14 days
              </button>
            ) : null}
            {open ? (
              <button type="button" className={secondaryButton} onClick={() => setSheet("end")}>
                End routine
              </button>
            ) : null}
            {status === "completed" || status === "stopped" ? (
              <button type="button" className={secondaryButton} disabled={busy} onClick={() => void run(() => setRoutineState(routine.id, "archive"), "Could not archive.")}>
                Archive
              </button>
            ) : null}
            <button type="button" className={secondaryButton} onClick={() => { setSheet(null); onTab("details"); }}>
              View details
            </button>
            <button
              type="button"
              className={secondaryButton}
              onClick={() => {
                const url = `${window.location.origin}/my-routine/routine/${routine.id}`;
                requestBrandedShare({ title: routine.title, text: "Open this routine on Unmask.", url });
                setSheet(null);
              }}
            >
              Share link (opens for you only)
            </button>
          </div>
          {error ? <ErrorNote message={error} /> : null}
        </ConfirmSheet>
      ) : null}

      {sheet === "pause" ? (
        <ConfirmSheet title="Pause this routine?" body="No check-ins are expected while paused, and your progress is kept." onClose={() => setSheet(null)}>
          <input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} placeholder="Reason (optional)" aria-label="Pause reason" className={field} />
          {error ? <ErrorNote message={error} /> : null}
          <button type="button" disabled={busy} onClick={() => void run(() => setRoutineState(routine.id, "pause", reason), "Could not pause.")} className={primaryButton}>
            Pause routine
          </button>
        </ConfirmSheet>
      ) : null}

      {sheet === "end" ? (
        <ConfirmSheet title="End this routine?" body="It moves to Past. Your check-ins, photos and notes are kept." onClose={() => setSheet(null)}>
          {error ? <ErrorNote message={error} /> : null}
          <button type="button" disabled={busy} onClick={() => void run(() => setRoutineState(routine.id, "end"), "Could not end the routine.")} className={primaryButton}>
            End routine
          </button>
          <button type="button" onClick={() => setSheet(null)} className={`${secondaryButton} w-full`}>
            Keep going
          </button>
        </ConfirmSheet>
      ) : null}

      {sheet === "switch" ? (
        <SwitchSheet
          current={routine}
          status={status}
          options={others}
          busy={busy}
          error={error}
          onClose={() => setSheet(null)}
          onConfirm={(nextId, action) =>
            void run(async () => {
              await switchRoutine(routine.id, nextId, action);
              onOpenRoutine(nextId);
            }, "Could not switch routines.")
          }
        />
      ) : null}
    </div>
  );
}

function SwitchSheet({
  current,
  status,
  options,
  busy,
  error,
  onClose,
  onConfirm,
}: {
  current: Routine;
  status: string;
  options: Array<{ routine: Routine; meta?: RoutineMeta }>;
  busy: boolean;
  error: string | null;
  onClose: () => void;
  onConfirm: (nextId: string, action: "pause" | "end") => void;
}) {
  const [nextId, setNextId] = useState<string | null>(null);
  const [action, setAction] = useState<"pause" | "end">(status === "draft" ? "end" : "pause");
  const candidates = options.filter(({ routine, meta }) =>
    routine.id !== current.id && ["active", "paused", "draft"].includes(meta?.status ?? routine.lifecycleStatus ?? ""),
  );
  return (
    <ConfirmSheet title="Switch routine" body={`Choose what to continue with. ${current.title} keeps all its history.`} onClose={onClose}>
      {candidates.length === 0 ? (
        <p className={`text-[13px] ${muted}`}>Create another routine first, then switch to it.</p>
      ) : (
        <>
          <div className="space-y-2">
            {candidates.map(({ routine, meta }) => (
              <button
                key={routine.id}
                type="button"
                aria-pressed={nextId === routine.id}
                onClick={() => setNextId(routine.id)}
                className={`w-full rounded-2xl border px-4 py-3 text-left text-[14px] font-semibold ${nextId === routine.id ? "border-[#B0194A] bg-[#FBE9EE] dark:bg-[#211216]" : "border-[#EFE2E2] dark:border-[#261C1F]"}`}
              >
                {routine.title}
                <span className={`block text-[12px] font-normal ${muted}`}>{routineStateLabel(meta?.status ?? "active")}</span>
              </button>
            ))}
          </div>
          {status !== "draft" ? (
            <div className="space-y-1">
              <p className="text-[13px] font-semibold">What happens to {current.title}?</p>
              <div className="flex gap-2">
                <Chip selected={action === "pause"} onClick={() => setAction("pause")}>
                  Pause it
                </Chip>
                <Chip selected={action === "end"} onClick={() => setAction("end")}>
                  End it
                </Chip>
              </div>
            </div>
          ) : null}
          {error ? <ErrorNote message={error} /> : null}
          <button type="button" disabled={!nextId || busy} onClick={() => nextId && onConfirm(nextId, action)} className={primaryButton}>
            Switch
          </button>
        </>
      )}
    </ConfirmSheet>
  );
}

function DayEntry({
  userId,
  routine,
  meta,
  day,
  photos,
  onClose,
  onSaved,
}: {
  userId: string;
  routine: Routine;
  meta?: RoutineMeta;
  day: ProgressDay;
  photos: DayPhoto[];
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const [note, setNote] = useState(day.note ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dayPhotos = photos.filter((p) => localDateString(new Date(p.capturedAt)) === day.date);
  const first = photos.find((p) => localDateString(new Date(p.capturedAt)) < day.date);

  const run = async (action: () => Promise<void>, fallback: string) => {
    setBusy(true);
    setError(null);
    try {
      await action();
      await onSaved();
    } catch (err) {
      setError(routineErrorMessage(err, fallback));
    } finally {
      setBusy(false);
    }
  };

  const upload = (file: File | undefined) => {
    if (!file) return;
    void run(
      () =>
        uploadDayPhoto({
          userId,
          routineId: routine.id,
          file,
          date: day.date,
          routineDay: day.day,
          context: { circleId: meta?.sourceCircleId, activityId: meta?.sourceActivityId, journeyId: meta?.journeyId },
        }),
      "Photo upload failed. Please retry.",
    );
  };

  return (
    <FlowScreen title={`Day ${day.day}`} onClose={onClose}>
      <p className={`text-center text-[13px] ${muted}`}>
        {new Date(`${day.date}T12:00:00`).toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" })} · {DAY_LABELS[day.state]}
      </p>
      <div className="grid grid-cols-2 gap-3">
        {[first, dayPhotos[dayPhotos.length - 1]].map((photo, i) => (
          <figure key={i} className="space-y-1 text-center">
            <div className="flex aspect-[3/4] items-center justify-center overflow-hidden rounded-2xl bg-[#F4EAEC] dark:bg-[#1B1316]">
              {photo ? <img src={photo.url} alt="" className="h-full w-full object-cover" /> : <Camera size={22} className={muted} />}
            </div>
            <figcaption className={`text-[12px] ${muted}`}>
              {i === 0 ? (photo ? `Day ${photo.routineDay ?? "-"}` : "No earlier photo") : `Day ${day.day}`}
              {photo?.note ? <span className="block break-words">“{photo.note}”</span> : null}
            </figcaption>
          </figure>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <label className={`${secondaryButton} cursor-pointer`}>
          <Camera size={15} /> Take photo
          <input type="file" accept="image/*" capture="user" disabled={busy} className="sr-only" onChange={(e) => upload(e.target.files?.[0])} />
        </label>
        <label className={`${secondaryButton} cursor-pointer`}>
          <ImagePlus size={15} /> Choose
          <input type="file" accept="image/*" disabled={busy} className="sr-only" onChange={(e) => upload(e.target.files?.[0])} />
        </label>
      </div>
      <label className="block space-y-1">
        <span className="text-[13px] font-semibold">Daily note</span>
        <textarea value={note} rows={4} maxLength={2000} onChange={(e) => setNote(e.target.value)} placeholder="How did your skin feel today?" className={`${field} h-auto py-3`} />
      </label>
      <p className={`text-[12px] ${muted}`}>Notes and photos are private to you.</p>
      {error ? <ErrorNote message={error} /> : null}
      <button
        type="button"
        disabled={busy || note === (day.note ?? "")}
        onClick={() => void run(() => saveDayNote(userId, routine.id, day.date, note), "Could not save your note.")}
        className={primaryButton}
      >
        {busy ? "Saving…" : "Save note"}
      </button>
    </FlowScreen>
  );
}

function movePlan(items: PlanItem[], index: number, delta: number): PlanItem[] {
  const next = [...items];
  const [row] = next.splice(index, 1);
  next.splice(index + delta, 0, row);
  return next;
}
