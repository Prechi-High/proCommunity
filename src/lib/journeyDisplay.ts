import type { JourneyTargetType, TrackedJourney } from "@/types/unmask";

export function formatJourneyTimeframe(journey: Pick<TrackedJourney, "targetType" | "targetValue" | "targetEndAt">): string {
  const type = journey.targetType ?? "none";
  if (type === "none") return "No time frame";
  if (type === "weeks" && journey.targetValue) return `${journey.targetValue} weeks`;
  if (type === "date" && journey.targetEndAt) {
    return `Ends ${new Date(journey.targetEndAt).toLocaleDateString()}`;
  }
  return "In progress";
}

export function journeyProgressLabel(journey: TrackedJourney): string {
  if (journey.lifecycleStatus === "ended" || journey.status === "finished") {
    return "Ended";
  }
  return formatJourneyTimeframe(journey);
}

export function targetTypeFromWeeksChoice(choice: string): {
  targetType: JourneyTargetType;
  targetValue: number | null;
} {
  if (choice === "none") return { targetType: "none", targetValue: null };
  const weeks = Number(choice);
  if (Number.isFinite(weeks) && weeks > 0) {
    return { targetType: "weeks", targetValue: weeks };
  }
  return { targetType: "none", targetValue: null };
}