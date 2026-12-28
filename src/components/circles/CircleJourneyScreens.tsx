import { useMemo, useState } from "react";
import {
  BarChart3,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Droplets,
  Image as ImageIcon,
  Info,
  Layers,
  Lock,
  Moon,
  MoreHorizontal,
  Pencil,
  Play,
  Plus,
  Shield,
  Sun,
  Target,
  X,
} from "lucide-react";
import type { CircleJourneyDetailData, CircleJourneyProgram, CircleMoment, CircleRoutineProgram } from "@/services/circleProgramService";
import type { DayPhoto, RoutineProgress } from "@/services/routineLifecycleService";
import type { Routine } from "@/types/unmask";

function nextMilestoneLabel(currentDay: number, totalDays: number | null): string {
  const milestones = [7, 14, 21, 28, 30, 60, 90];
  const next = milestones.find((m) => m > currentDay && (!totalDays || m <= totalDays));
  if (next) return `${next}-day streak`;
  if (totalDays && currentDay < totalDays) return `Day ${totalDays} finish`;
  return "Journey complete";
}

function getMorningAndEveningSteps(
  activeRoutine: Routine | null,
  linkedProgram: CircleRoutineProgram | null,
) {
  if (activeRoutine?.steps?.length) {
    const morning = activeRoutine.steps.filter(
      (s) => s.sectionType === "morning" || s.sectionType === "anytime" || !s.sectionType,
    );
    const evening = activeRoutine.steps.filter(
      (s) => s.sectionType === "night" || s.sectionType === "afternoon" || s.frequencyType === "twice_daily",
    );
    return {
      morning: morning.map((s) => ({
        id: s.id,
        name: s.productName,
        brand: s.brand,
        image: s.image,
        note: s.instruction || s.actionTitle || "Apply as directed",
        done: s.completedToday,
      })),
      evening: evening.map((s) => ({
        id: `${s.id}-pm`,
        name: s.productName,
        brand: s.brand,
        image: s.image,
        note: s.instruction || s.actionTitle || "Apply as directed",
        done: s.completedToday,
      })),
      allProducts: activeRoutine.steps.map((s) => ({
        id: s.id,
        name: s.productName,
        brand: s.brand,
        image: s.image,
      })),
    };
  }

  const products = linkedProgram?.definition.products ?? [];
  const morning = products.filter((p) => {
    const key = (p.sectionKey ?? "").toLowerCase();
    return !key || key.includes("morning") || key === "am" || key === "both";
  });
  const evening = products.filter((p) => {
    const key = (p.sectionKey ?? "").toLowerCase();
    return key.includes("night") || key.includes("evening") || key === "pm" || key === "both";
  });
  return {
    morning: morning.map((p, idx) => ({
      id: `am-${idx}`,
      name: p.name,
      brand: p.brand ?? "",
      image: p.image ?? "",
      note: p.frequencyType ? `${p.frequencyType}` : "Morning step",
      done: false,
    })),
    evening: evening.map((p, idx) => ({
      id: `pm-${idx}`,
      name: p.name,
      brand: p.brand ?? "",
      image: p.image ?? "",
      note: p.frequencyType ? `${p.frequencyType}` : "Evening step",
      done: false,
    })),
    allProducts: products.map((p, idx) => ({
      id: `prod-${idx}`,
      name: p.name,
      brand: p.brand ?? "",
      image: p.image ?? "",
    })),
  };
}

/** Screen 2a: My Progress Bottom Sheet */
export function JourneyProgressSheet({
  open,
  onClose,
  onViewFullProgress,
  day,
  totalDays,
  mine,
  activeRoutine,
}: {
  open: boolean;
  onClose: () => void;
  onViewFullProgress: () => void;
  day: number;
  totalDays: number | null;
  mine: RoutineProgress | null;
  activeRoutine: Routine | null;
}) {
  if (!open) return null;

  const currentDay = mine?.currentDay ?? day;
  const maxDays = mine?.totalDays ?? totalDays;
  const percent = mine?.percent ?? (maxDays ? Math.min(100, Math.max(0, Math.round((currentDay / maxDays) * 100))) : 0);
  const daysTracked = mine ? mine.days.filter((d) => d.state === "done" || d.state === "partial").length : 0;

  const totalStepsToday = activeRoutine?.steps?.length ?? 0;
  const completedStepsToday = activeRoutine?.steps?.filter((s) => s.completedToday).length ?? 0;
  const todayExpected = totalStepsToday > 0 ? totalStepsToday : (mine?.days.find((d) => d.state === "current")?.expected ?? 2);
  const todayDone = totalStepsToday > 0 ? completedStepsToday : (mine?.days.find((d) => d.state === "current")?.completed ?? 0);

  return (
    <div className="fixed inset-0 z-[55] mx-auto flex max-w-[480px] flex-col justify-end bg-black/60 backdrop-blur-[2px]" onClick={onClose}>
      <div
        className="w-full rounded-t-[28px] bg-[#FFF5F7] px-5 pb-7 pt-3 text-[#22070B] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[#D9B8BF]" />
        <div className="flex items-center justify-between">
          <h2 className="text-[18px] font-bold">My Progress</h2>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full text-[#4D2A33] hover:bg-[#F7DFE5]"
          >
            <X size={20} />
          </button>
        </div>

        <div className="mt-3">
          <p className="text-[24px] font-bold leading-tight">
            Day {currentDay}
            {maxDays ? ` of ${maxDays}` : ""}
          </p>
          <p className="mt-0.5 text-[13px] font-medium text-[#6B4A53]">{percent}% complete</p>
          <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-[#F1D5DD]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#E22C69] to-[#FF4A85] transition-all"
              style={{ width: `${Math.max(4, percent)}%` }}
            />
          </div>
        </div>

        <div className="mt-4 space-y-2.5">
          <div className="flex items-center justify-between rounded-2xl border border-[#F2D9E0] bg-white px-4 py-3">
            <span className="flex items-center gap-3 text-[14px] font-medium text-[#3A1922]">
              <Calendar size={18} className="text-[#8E2A49]" />
              Days tracked
            </span>
            <span className="text-[14px] font-bold tabular-nums">{daysTracked}</span>
          </div>

          <div className="flex items-center justify-between rounded-2xl border border-[#F2D9E0] bg-white px-4 py-3">
            <span className="flex items-center gap-3 text-[14px] font-medium text-[#3A1922]">
              <CheckCircle2 size={18} className="text-[#8E2A49]" />
              Today&apos;s routine
            </span>
            <span className="text-[14px] font-bold tabular-nums">
              {todayDone} of {todayExpected}
            </span>
          </div>

          <div className="flex items-center justify-between rounded-2xl border border-[#F2D9E0] bg-white px-4 py-3">
            <span className="flex items-center gap-3 text-[14px] font-medium text-[#3A1922]">
              <BarChart3 size={18} className="text-[#8E2A49]" />
              Consistency
            </span>
            <span className="text-[14px] font-bold tabular-nums">{percent}%</span>
          </div>

          <button
            type="button"
            onClick={onViewFullProgress}
            className="flex w-full items-center justify-between rounded-2xl border border-[#F2D9E0] bg-white px-4 py-3 text-left"
          >
            <span className="flex items-center gap-3 text-[14px] font-medium text-[#3A1922]">
              <Target size={18} className="text-[#8E2A49]" />
              Next milestone
            </span>
            <span className="flex items-center gap-1 text-[14px] font-bold text-[#3A1922]">
              {nextMilestoneLabel(currentDay, maxDays)}
              <ChevronRight size={16} className="text-[#8E2A49]" />
            </span>
          </button>
        </div>

        <button
          type="button"
          onClick={onViewFullProgress}
          className="mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#D91B5C] to-[#FF2E7E] text-[15px] font-bold text-white shadow-[0_6px_20px_rgba(226,44,105,0.35)]"
        >
          View Full Progress →
        </button>
      </div>
    </div>
  );
}

/** Screen 2b: My Progress Full Screen */
export function JourneyProgressScreen({
  journey,
  detail,
  mine,
  dayPhotos,
  moments,
  day,
  trackedRoutineId,
  onBack,
  onCheckIn,
  onShareMoment,
}: {
  journey: CircleJourneyProgram;
  detail: CircleJourneyDetailData | null;
  mine: RoutineProgress | null;
  dayPhotos: DayPhoto[];
  moments: CircleMoment[];
  day: number;
  trackedRoutineId: string | null;
  onBack: () => void;
  onCheckIn: () => void;
  onShareMoment: () => void;
}) {
  const [subTab, setSubTab] = useState<"overview" | "checkins" | "insights">("overview");
  const currentDay = mine?.currentDay ?? day;
  const totalDays = mine?.totalDays ?? journey.target_value ?? 28;
  const percent = mine?.percent ?? (totalDays ? Math.min(100, Math.round((currentDay / totalDays) * 100)) : 0);
  const daysTracked = mine ? mine.days.filter((d) => d.state === "done" || d.state === "partial").length : 0;

  const totalWeeks = Math.max(1, Math.ceil(totalDays / 7));
  const currentWeek = Math.min(totalWeeks, Math.max(1, Math.ceil(currentDay / 7)));
  const [expandedWeek, setExpandedWeek] = useState<number>(currentWeek);

  const photoByDay = useMemo(() => {
    const map = new Map<number, DayPhoto>();
    for (const p of dayPhotos) {
      if (p.routineDay != null) map.set(p.routineDay, p);
    }
    return map;
  }, [dayPhotos]);

  const firstPhoto = dayPhotos[0] ?? null;
  const latestPhoto = dayPhotos.length > 1 ? dayPhotos[dayPhotos.length - 1] : null;

  return (
    <div className="fixed inset-0 z-[50] mx-auto flex max-w-[480px] flex-col overflow-y-auto bg-[#1B050B] text-white">
      <div className="sticky top-0 z-20 flex items-center justify-between bg-[#1B050B]/95 px-4 pb-3 pt-4 backdrop-blur-md">
        <button type="button" aria-label="Back" onClick={onBack} className="flex h-9 w-9 items-center justify-center rounded-full text-[26px]">
          ‹
        </button>
        <div className="text-center">
          <h1 className="text-[17px] font-bold leading-tight">My Progress</h1>
          <p className="text-[12px] text-white/70">{journey.title}</p>
        </div>
        <button type="button" aria-label="More" onClick={onShareMoment} className="flex h-9 w-9 items-center justify-center rounded-full text-white/80">
          <MoreHorizontal size={20} />
        </button>
      </div>

      <div className="px-4 pb-10">
        <div className="grid grid-cols-3 gap-2">
          {(
            [
              ["overview", "Overview"],
              ["checkins", "Check-ins"],
              ["insights", "Insights"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setSubTab(key)}
              className={`h-9 rounded-full text-[13px] font-semibold transition ${
                subTab === key
                  ? "bg-[#F5B7C7] text-[#2A0610]"
                  : "border border-white/15 bg-[#330D19] text-white/85"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {subTab === "overview" ? (
          <div className="mt-4 space-y-4">
            {/* Day 1 vs Current comparison card */}
            <div className="relative grid grid-cols-2 gap-1.5 overflow-hidden rounded-2xl border border-white/12 bg-[#2B0914] p-1.5">
              <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-[#3D1220]">
                {firstPhoto?.url ? (
                  <img src={firstPhoto.url} alt="Day 1" className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center gap-1 text-white/50">
                    <ImageIcon size={22} />
                    <span className="text-[11px]">No Day 1 photo</span>
                  </div>
                )}
                <span className="absolute bottom-2 left-2 rounded-full bg-black/55 px-2.5 py-0.5 text-[11px] font-semibold">
                  Day {firstPhoto?.routineDay ?? 1}
                </span>
              </div>
              <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-[#3D1220]">
                {latestPhoto?.url ? (
                  <img src={latestPhoto.url} alt={`Day ${currentDay}`} className="h-full w-full object-cover" />
                ) : (
                  <button
                    type="button"
                    onClick={onCheckIn}
                    className="flex h-full w-full flex-col items-center justify-center gap-1 text-white/70 hover:text-white"
                  >
                    <Plus size={20} />
                    <span className="text-[11px] font-medium">Add Day {currentDay}</span>
                  </button>
                )}
                <span className="absolute bottom-2 left-2 rounded-full bg-black/55 px-2.5 py-0.5 text-[11px] font-semibold">
                  Day {latestPhoto?.routineDay ?? currentDay}
                </span>
              </div>
              <span className="pointer-events-none absolute left-1/2 top-1/2 flex h-7 w-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-[#F5B7C7] text-[#2A0610] shadow-md">
                <ChevronRight size={16} />
              </span>
            </div>

            {/* Progress bar summary */}
            <div>
              <div className="flex items-baseline justify-between">
                <p className="text-[17px] font-bold">My Progress So Far</p>
                <p className="text-[13px] font-medium text-white/80">
                  Day {currentDay} of {totalDays}
                </p>
              </div>
              <p className="mt-0.5 text-[13px] text-white/70">{percent}% complete</p>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#3A111D]">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#E22C69] to-[#FF4A85]"
                  style={{ width: `${Math.max(4, percent)}%` }}
                />
              </div>
            </div>

            {/* 3 Stat Cards */}
            <div className="grid grid-cols-3 gap-2.5">
              <div className="rounded-2xl border border-white/12 bg-[#2B0914] p-3">
                <Calendar size={16} className="text-white/75" />
                <p className="mt-1.5 text-[20px] font-bold tabular-nums leading-none">{daysTracked}</p>
                <p className="mt-1 text-[11px] text-white/70">Days tracked</p>
              </div>
              <div className="rounded-2xl border border-white/12 bg-[#2B0914] p-3">
                <CheckCircle2 size={16} className="text-white/75" />
                <p className="mt-1.5 text-[20px] font-bold tabular-nums leading-none">{percent}%</p>
                <p className="mt-1 text-[11px] text-white/70">Consistency</p>
              </div>
              <div className="rounded-2xl border border-white/12 bg-[#2B0914] p-3">
                <Target size={16} className="text-white/75" />
                <p className="mt-1.5 text-[20px] font-bold tabular-nums leading-none">{detail?.checkedInToday ?? 0}</p>
                <p className="mt-1 text-[11px] text-white/70">Tracked today</p>
              </div>
            </div>

            {/* Journey Timeline */}
            <div className="space-y-2.5">
              <h2 className="text-[17px] font-bold">Journey Timeline</h2>
              {Array.from({ length: totalWeeks }, (_, idx) => idx + 1).map((week) => {
                const startDay = (week - 1) * 7 + 1;
                const endDay = Math.min(totalDays, week * 7);
                const isExpanded = expandedWeek === week;
                const isCurrentWeek = week === currentWeek;
                const isLocked = week > currentWeek;

                return (
                  <div key={week} className="overflow-hidden rounded-2xl border border-white/12 bg-[#2B0914]">
                    <button
                      type="button"
                      onClick={() => setExpandedWeek(isExpanded ? 0 : week)}
                      className="flex w-full items-center justify-between px-4 py-3.5 text-left"
                    >
                      <span className="flex items-center gap-2.5">
                        {isLocked ? <Lock size={15} className="text-white/55" /> : <Sun size={16} className="text-[#F5B7C7]" />}
                        <span className="text-[15px] font-bold">Week {week}</span>
                        <span className="text-[13px] text-white/70">
                          (Day {startDay} – Day {endDay})
                        </span>
                      </span>
                      <span className="flex items-center gap-2">
                        {isCurrentWeek ? (
                          <span className="rounded-full bg-[#F5B7C7] px-2.5 py-0.5 text-[11px] font-bold text-[#2A0610]">
                            In progress
                          </span>
                        ) : null}
                        {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                      </span>
                    </button>

                    {isExpanded ? (
                      <div className="border-t border-white/10 px-4 py-3">
                        <div className="space-y-2.5">
                          {Array.from({ length: endDay - startDay + 1 }, (_, offset) => startDay + offset).map((d) => {
                            const log = mine?.days.find((entry) => entry.day === d);
                            const photo = photoByDay.get(d);
                            const isDone = log?.state === "done" || log?.state === "partial" || d < currentDay;
                            const isToday = d === currentDay;

                            if (!isDone && !isToday && d > currentDay + 1) return null;

                            return (
                              <div key={d} className="flex items-center gap-3">
                                <span
                                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
                                    isDone
                                      ? "bg-[#F5B7C7] text-[#2A0610]"
                                      : "border border-white/30 bg-transparent text-white/50"
                                  }`}
                                >
                                  {isDone ? <Check size={12} strokeWidth={3} /> : null}
                                </span>

                                {isToday || (isDone && (log?.note || photo)) ? (
                                  <button
                                    type="button"
                                    onClick={isToday ? onCheckIn : onShareMoment}
                                    className="flex flex-1 items-center gap-3 rounded-xl bg-[#3A111D] p-2.5 text-left"
                                  >
                                    <div className="relative h-11 w-16 shrink-0 overflow-hidden rounded-lg bg-[#4E1929]">
                                      {photo?.url ? (
                                        <img src={photo.url} alt={`Day ${d}`} className="h-full w-full object-cover" />
                                      ) : (
                                        <span className="flex h-full w-full items-center justify-center text-white/50">
                                          <ImageIcon size={16} />
                                        </span>
                                      )}
                                      <span className="absolute bottom-1 left-1 rounded bg-black/60 px-1.5 py-0.2 text-[9px] font-bold">
                                        Day {d}
                                      </span>
                                    </div>
                                    <span className="min-w-0 flex-1 text-[12px] text-white/85">
                                      {log?.note || photo?.note || (isToday ? "Add your check-in" : `Day ${d} completed`)}
                                    </span>
                                    {isToday ? (
                                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#F5B7C7] text-[#2A0610]">
                                        <Plus size={15} />
                                      </span>
                                    ) : (
                                      <ChevronRight size={15} className="shrink-0 text-white/60" />
                                    )}
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={onCheckIn}
                                    className="flex flex-1 items-center justify-between rounded-xl bg-[#3A111D]/70 px-3 py-2.5 text-left"
                                  >
                                    <span className="text-[12px] font-medium text-white/75">
                                      Day {d} · {isDone ? "Completed" : "Add your check-in"}
                                    </span>
                                    <ChevronRight size={15} className="text-white/50" />
                                  </button>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>
        ) : null}

        {subTab === "checkins" ? (
          <div className="mt-4 space-y-3">
            {trackedRoutineId ? (
              <button
                type="button"
                onClick={onCheckIn}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#E22C69] to-[#FF2E7E] text-[14px] font-bold text-white"
              >
                <Play size={14} fill="currentColor" /> Do Today&apos;s Check-in
              </button>
            ) : null}
            {dayPhotos.length === 0 && moments.length === 0 ? (
              <div className="rounded-2xl border border-white/12 bg-[#2B0914] p-5 text-center text-[13px] text-white/70">
                No check-in photos or notes yet. Complete today&apos;s routine or share a moment to log your progress.
              </div>
            ) : null}
            {dayPhotos.map((photo) => (
              <div key={photo.id} className="flex items-center gap-3 rounded-2xl border border-white/12 bg-[#2B0914] p-3">
                <img src={photo.url} alt="" className="h-14 w-14 rounded-xl object-cover" />
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-bold">{photo.routineDay ? `Day ${photo.routineDay}` : "Check-in"}</p>
                  <p className="text-[12px] text-white/75">{photo.note || new Date(photo.capturedAt).toLocaleDateString()}</p>
                </div>
              </div>
            ))}
          </div>
        ) : null}

        {subTab === "insights" ? (
          <div className="mt-4 space-y-3">
            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-2xl border border-white/12 bg-[#2B0914] p-4">
                <p className="text-[12px] text-white/70">Sessions completed</p>
                <p className="mt-1 text-[24px] font-bold tabular-nums">{mine?.completedSessions ?? 0}</p>
              </div>
              <div className="rounded-2xl border border-white/12 bg-[#2B0914] p-4">
                <p className="text-[12px] text-white/70">Community avg.</p>
                <p className="mt-1 text-[24px] font-bold tabular-nums">
                  {detail?.averagePercent !== null && detail?.averagePercent !== undefined ? `${detail.averagePercent}%` : "—"}
                </p>
              </div>
            </div>
            <div className="rounded-2xl border border-white/12 bg-[#2B0914] p-4 text-[13px] leading-relaxed text-white/80">
              {detail?.averagePercent === null
                ? "Community average consistency appears once at least five members are actively tracking a routine in this journey."
                : `You are ${percent}% consistent across ${daysTracked} tracked days, compared to the community average of ${detail?.averagePercent ?? 0}%.`}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}

/** Screen 3: My Routine Full Screen */
export function JourneyRoutineScreen({
  journey,
  activeRoutine,
  linkedProgram,
  trackedRoutineId,
  onBack,
  onCheckIn,
  onSetup,
  onEditRoutine,
}: {
  journey: CircleJourneyProgram;
  activeRoutine: Routine | null;
  linkedProgram: CircleRoutineProgram | null;
  trackedRoutineId: string | null;
  onBack: () => void;
  onCheckIn: () => void;
  onSetup: () => void;
  onEditRoutine: () => void;
}) {
  const [tab, setTab] = useState<"daily" | "details">("details");
  const [openSection, setOpenSection] = useState<"am" | "pm" | null>(null);

  const { morning, evening, allProducts } = useMemo(
    () => getMorningAndEveningSteps(activeRoutine, linkedProgram),
    [activeRoutine, linkedProgram],
  );

  const routineName = activeRoutine?.title || linkedProgram?.name || "Journey Routine";
  const routineDesc =
    activeRoutine?.subtitle ||
    linkedProgram?.description ||
    journey.description ||
    journey.goal ||
    "A simple, barrier-first routine to calm, hydrate, and strengthen your skin.";
  const freqLabel = morning.length && evening.length ? "2× daily" : "1× daily";
  const heroImages = allProducts.map((p) => p.image).filter(Boolean).slice(0, 3);

  return (
    <div className="fixed inset-0 z-[50] mx-auto flex max-w-[480px] flex-col overflow-y-auto bg-[#1B050B] text-white">
      <div className="sticky top-0 z-20 flex items-center justify-between bg-[#1B050B]/95 px-4 pb-3 pt-4 backdrop-blur-md">
        <button type="button" aria-label="Back" onClick={onBack} className="flex h-9 w-9 items-center justify-center rounded-full text-[26px]">
          ‹
        </button>
        <div className="text-center">
          <h1 className="text-[17px] font-bold leading-tight">My Routine</h1>
          <p className="text-[12px] text-white/70">{journey.title}</p>
        </div>
        <button
          type="button"
          aria-label="Edit routine"
          onClick={trackedRoutineId ? onEditRoutine : onSetup}
          className="flex h-9 w-9 items-center justify-center rounded-full text-white/80"
        >
          <MoreHorizontal size={20} />
        </button>
      </div>

      <div className="space-y-4 px-4 pb-10">
        {/* My Current Routine Hero Card */}
        <div className="relative overflow-hidden rounded-2xl border border-white/15 bg-gradient-to-br from-[#4F1325] via-[#3A0C1A] to-[#23060F] p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-[12px] font-medium text-white/75">My Current Routine</p>
              <h2 className="mt-1 text-[20px] font-bold leading-tight">{routineName}</h2>
              <div className="mt-3 inline-flex items-center rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold text-white/90">
                {allProducts.length} {allProducts.length === 1 ? "product" : "products"} · {freqLabel}
              </div>
            </div>
            <div className="flex flex-col items-end gap-2">
              <button
                type="button"
                onClick={trackedRoutineId ? onEditRoutine : onSetup}
                className="inline-flex items-center gap-1 rounded-full border border-white/25 bg-black/25 px-3 py-1 text-[11px] font-semibold text-white hover:bg-black/40"
              >
                <Pencil size={11} /> Edit
              </button>
              {heroImages.length > 0 ? (
                <div className="flex -space-x-2 pt-1">
                  {heroImages.map((src, i) => (
                    <img
                      key={i}
                      src={src}
                      alt=""
                      className="h-12 w-12 rounded-xl border border-white/25 bg-white object-cover shadow-md"
                    />
                  ))}
                </div>
              ) : null}
            </div>
          </div>
        </div>

        {/* Segmented Toggle */}
        <div className="grid grid-cols-2 rounded-full border border-white/15 bg-[#2B0914] p-1">
          <button
            type="button"
            onClick={() => setTab("daily")}
            className={`h-9 rounded-full text-[13px] font-semibold transition ${
              tab === "daily" ? "bg-[#F5B7C7] text-[#2A0610]" : "text-white/80"
            }`}
          >
            Daily Routine
          </button>
          <button
            type="button"
            onClick={() => setTab("details")}
            className={`h-9 rounded-full text-[13px] font-semibold transition ${
              tab === "details" ? "bg-[#F5B7C7] text-[#2A0610]" : "text-white/80"
            }`}
          >
            Routine Details
          </button>
        </div>

        {tab === "details" ? (
          <>
            {/* About This Routine */}
            <div className="rounded-2xl border border-white/12 bg-[#2B0914] p-4 space-y-3">
              <div className="flex items-center gap-2 text-[15px] font-bold">
                <Info size={16} className="text-[#F5B7C7]" />
                About This Routine
              </div>
              <p className="text-[13px] leading-relaxed text-white/80">{routineDesc}</p>
              <div className="grid grid-cols-3 gap-2 pt-1">
                <div className="flex flex-col items-center rounded-xl border border-white/10 bg-[#3A111D] p-2.5 text-center">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full border border-[#F5B7C7]/35 bg-[#53192B] text-[#F5B7C7]">
                    <Shield size={15} />
                  </span>
                  <span className="mt-2 text-[11px] font-medium leading-tight text-white/85">Calms irritation</span>
                </div>
                <div className="flex flex-col items-center rounded-xl border border-white/10 bg-[#3A111D] p-2.5 text-center">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full border border-[#F5B7C7]/35 bg-[#53192B] text-[#F5B7C7]">
                    <Droplets size={15} />
                  </span>
                  <span className="mt-2 text-[11px] font-medium leading-tight text-white/85">Boosts hydration</span>
                </div>
                <div className="flex flex-col items-center rounded-xl border border-white/10 bg-[#3A111D] p-2.5 text-center">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full border border-[#F5B7C7]/35 bg-[#53192B] text-[#F5B7C7]">
                    <Layers size={15} />
                  </span>
                  <span className="mt-2 text-[11px] font-medium leading-tight text-white/85">Strengthens skin barrier</span>
                </div>
              </div>
            </div>

            {/* Routine Breakdown */}
            <div className="space-y-2">
              <h3 className="text-[16px] font-bold">Routine Breakdown</h3>

              <div className="overflow-hidden rounded-2xl border border-white/12 bg-[#2B0914]">
                <button
                  type="button"
                  onClick={() => setOpenSection(openSection === "am" ? null : "am")}
                  className="flex w-full items-center justify-between px-4 py-3.5 text-left"
                >
                  <span className="flex items-center gap-2.5 text-[14px] font-semibold">
                    <Sun size={17} className="text-[#F5B7C7]" />
                    Morning Routine ({morning.length} {morning.length === 1 ? "step" : "steps"})
                  </span>
                  {openSection === "am" ? <ChevronUp size={17} /> : <ChevronDown size={17} />}
                </button>
                {openSection === "am" ? (
                  <div className="space-y-2 border-t border-white/10 px-4 py-3">
                    {morning.length === 0 ? (
                      <p className="text-[12px] text-white/65">No morning steps configured.</p>
                    ) : (
                      morning.map((step, i) => (
                        <div key={step.id} className="flex items-center gap-3 rounded-xl bg-[#3A111D] p-2.5">
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#F5B7C7] text-[11px] font-bold text-[#2A0610]">
                            {i + 1}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[13px] font-semibold">{step.name}</p>
                            <p className="truncate text-[11px] text-white/70">{step.note}</p>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                ) : null}
              </div>

              <div className="overflow-hidden rounded-2xl border border-white/12 bg-[#2B0914]">
                <button
                  type="button"
                  onClick={() => setOpenSection(openSection === "pm" ? null : "pm")}
                  className="flex w-full items-center justify-between px-4 py-3.5 text-left"
                >
                  <span className="flex items-center gap-2.5 text-[14px] font-semibold">
                    <Moon size={17} className="text-[#F5B7C7]" />
                    Evening Routine ({evening.length} {evening.length === 1 ? "step" : "steps"})
                  </span>
                  {openSection === "pm" ? <ChevronUp size={17} /> : <ChevronDown size={17} />}
                </button>
                {openSection === "pm" ? (
                  <div className="space-y-2 border-t border-white/10 px-4 py-3">
                    {evening.length === 0 ? (
                      <p className="text-[12px] text-white/65">No evening steps configured.</p>
                    ) : (
                      evening.map((step, i) => (
                        <div key={step.id} className="flex items-center gap-3 rounded-xl bg-[#3A111D] p-2.5">
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#F5B7C7] text-[11px] font-bold text-[#2A0610]">
                            {i + 1}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[13px] font-semibold">{step.name}</p>
                            <p className="truncate text-[11px] text-white/70">{step.note}</p>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                ) : null}
              </div>
            </div>

            {/* Products In This Routine */}
            <div className="space-y-2.5">
              <h3 className="text-[16px] font-bold">Products In This Routine ({allProducts.length})</h3>
              {allProducts.length === 0 ? (
                <div className="rounded-2xl border border-white/12 bg-[#2B0914] p-4 text-[13px] text-white/70">
                  No products added yet. Tap Edit to set up your routine products.
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-2.5">
                  {allProducts.map((product) => (
                    <div
                      key={product.id}
                      className="overflow-hidden rounded-2xl border border-white/12 bg-[#2B0914] p-2 text-center"
                    >
                      <div className="aspect-square w-full overflow-hidden rounded-xl bg-white">
                        {product.image ? (
                          <img src={product.image} alt={product.name} className="h-full w-full object-cover" />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-[#8E2A49]">
                            <Layers size={20} />
                          </div>
                        )}
                      </div>
                      {product.brand ? (
                        <p className="mt-2 truncate text-[11px] font-bold text-white">{product.brand}</p>
                      ) : null}
                      <p className="mt-0.5 line-clamp-2 text-[10px] leading-tight text-white/75">{product.name}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="space-y-3">
            {morning.length > 0 ? (
              <div className="rounded-2xl border border-white/12 bg-[#2B0914] p-4 space-y-2.5">
                <p className="flex items-center gap-2 text-[14px] font-bold">
                  <Sun size={16} className="text-[#F5B7C7]" /> Morning Steps
                </p>
                {morning.map((step) => (
                  <div key={step.id} className="flex items-center gap-3 rounded-xl bg-[#3A111D] p-2.5">
                    {step.image ? (
                      <img src={step.image} alt="" className="h-10 w-10 rounded-lg bg-white object-cover" />
                    ) : (
                      <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#53192B]">
                        <Layers size={16} />
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-semibold">{step.name}</p>
                      <p className="truncate text-[11px] text-white/70">{step.note}</p>
                    </div>
                    {step.done ? <CheckCircle2 size={18} className="text-[#7DDB9A]" /> : null}
                  </div>
                ))}
              </div>
            ) : null}

            {evening.length > 0 ? (
              <div className="rounded-2xl border border-white/12 bg-[#2B0914] p-4 space-y-2.5">
                <p className="flex items-center gap-2 text-[14px] font-bold">
                  <Moon size={16} className="text-[#F5B7C7]" /> Evening Steps
                </p>
                {evening.map((step) => (
                  <div key={step.id} className="flex items-center gap-3 rounded-xl bg-[#3A111D] p-2.5">
                    {step.image ? (
                      <img src={step.image} alt="" className="h-10 w-10 rounded-lg bg-white object-cover" />
                    ) : (
                      <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#53192B]">
                        <Layers size={16} />
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-semibold">{step.name}</p>
                      <p className="truncate text-[11px] text-white/70">{step.note}</p>
                    </div>
                    {step.done ? <CheckCircle2 size={18} className="text-[#7DDB9A]" /> : null}
                  </div>
                ))}
              </div>
            ) : null}

            <button
              type="button"
              onClick={trackedRoutineId ? onCheckIn : onSetup}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#D91B5C] to-[#FF2E7E] text-[15px] font-bold text-white shadow-[0_6px_20px_rgba(226,44,105,0.35)]"
            >
              <Play size={14} fill="currentColor" />
              {trackedRoutineId ? "Do Today's Routine" : "Set Up My Routine"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
