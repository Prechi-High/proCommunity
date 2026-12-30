import type { RoutineStep } from "@/types/unmask";

export type RoutinePeriod = "Morning" | "Evening";

function matchesFrequency(step: RoutineStep, now: Date): boolean {
  const frequency = step.frequencyType;
  if (!frequency || frequency === "daily" || frequency === "anytime" || frequency === "custom") {
    return true;
  }
  if (frequency === "interval") {
    const start = step.startAt ? new Date(step.startAt) : now;
    const day = Math.floor((now.getTime() - start.getTime()) / 86400000);
    return day >= 0 && day % Math.max(1, step.intervalDays ?? 1) === 0;
  }
  if (frequency === "weekly") {
    return !step.weekdays?.length || step.weekdays.includes(now.getDay());
  }
  if (frequency === "twice_daily") {
    if (step.sectionType === "morning") return now.getHours() < 12;
    if (step.sectionType === "night") return now.getHours() >= 18;
    return true;
  }
  return true;
}

/**
 * Steps the player and "today" strip may show.
 * An explicit `dueNow: false` or `sessionState: "not_due"` always wins, so a
 * product scheduled for another day is never treated as due just because it
 * is daily or was completed earlier.
 */
export function isRoutineStepDue(step: RoutineStep, now = new Date()): boolean {
  if (step.sessionState === "not_due" || step.sessionState === "missed" || step.dueNow === false) return false;
  const hour = now.getHours();
  if (step.sectionType === "morning" && hour >= 12) return false;
  if (step.sectionType === "afternoon" && (hour < 12 || hour >= 18)) return false;
  if (step.sectionType === "night" && hour < 18) return false;
  if (step.dueNow === true || step.completedToday || step.skippedToday) return true;
  return matchesFrequency(step, now);
}

export function selectDueRoutineSteps(steps: RoutineStep[], now = new Date()): RoutineStep[] {
  return steps.filter((step) => isRoutineStepDue(step, now));
}

export function filterStepsForPeriod(steps: RoutineStep[], period: RoutinePeriod): RoutineStep[] {
  return steps.filter((step) => {
    const section = step.sectionType;
    if (!section || section === "anytime" || section === "custom") return true;
    if (period === "Morning") return section === "morning" || section === "afternoon";
    return section === "night";
  });
}

export function dueStepsForPeriod(
  steps: RoutineStep[],
  period: RoutinePeriod,
  now = new Date(),
): RoutineStep[] {
  return filterStepsForPeriod(selectDueRoutineSteps(steps, now), period);
}

/** ISO end timestamp stored on `routines.planned_end_at` when the user extends by N days. */
export function plannedEndPlusDays(
  plannedEndAt: string | null | undefined,
  days: number,
  now = Date.now(),
): string {
  const parsed = plannedEndAt ? new Date(plannedEndAt).getTime() : Number.NaN;
  const anchor = Number.isFinite(parsed) ? parsed : now;
  const extra = Math.max(1, Math.round(days)) * 86_400_000;
  return new Date(Math.max(anchor, now) + extra).toISOString();
}

/** Calendar days fully completed before the current routine day (day N → N − 1 checkmarks). */
export function routineCompletedDayCount(dayCount: number): number {
  return Math.max(0, Math.floor(dayCount) - 1);
}

/** Progress ring / label percent: completed calendar days ÷ planned total (0–100). */
export function routineDayProgressPercent(
  dayCount: number,
  totalDays: number,
  status: "active" | "planned" | "past" = "active",
): number {
  if (status === "past") return 100;
  if (status === "planned" || dayCount <= 0) return 0;
  const total = Math.max(1, totalDays);
  const completed = routineCompletedDayCount(dayCount);
  return Math.min(100, Math.round((completed / total) * 100));
}

/** Up to `maxVisible` completed day numbers for the overview streak pills (no duplicates). */
export function routineTimelinePastDays(currentDay: number, maxVisible = 4): number[] {
  const completed = routineCompletedDayCount(currentDay);
  if (completed <= 0) return [];
  const visible = Math.min(maxVisible, completed);
  const startDay = completed - visible + 1;
  return Array.from({ length: visible }, (_, i) => startDay + i);
}

/**
 * Initial Morning/Evening toggle when opening routine Overview (device local clock).
 * Morning before 16:00; evening from 16:00 (4pm) local — common skincare AM/PM split.
 */
export function defaultRoutineDetailPeriod(now = new Date()): RoutinePeriod {
  return now.getHours() < 16 ? "Morning" : "Evening";
}

export function routineDraftError(input: {
  shelfCount: number;
  products: Array<{ shelfItemId: string; categoryId: string }>;
}): string | null {
  if (input.shelfCount <= 0) {
    return "Add at least one product to your Shelf before creating a routine.";
  }
  if (!input.products.length) return "Select at least one Shelf product.";
  if (input.products.some((product) => !product.shelfItemId)) {
    return "Each routine product must come from your Shelf.";
  }
  const ids = input.products.map((product) => product.shelfItemId);
  if (new Set(ids).size !== ids.length) return "That product is already in this routine.";
  if (input.products.some((product) => !product.categoryId)) {
    return "Choose a category for each product that could not be identified automatically.";
  }
  return null;
}
