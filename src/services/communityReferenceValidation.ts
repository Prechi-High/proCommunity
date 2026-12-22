import type { TrackedJourney } from "@/types/unmask";

/** Client-side guard before persisting public journey refs (server RLS is authoritative). */
export function validateJourneyReference(
  journeyId: string,
  journeys: TrackedJourney[],
  authorId: string,
): { ok: true; journey: TrackedJourney } | { ok: false; error: string } {
  const journey = journeys.find((j) => j.id === journeyId);
  if (!journey) {
    return { ok: false, error: "Journey is unavailable or was removed." };
  }
  if (journey.authorId !== authorId) {
    return { ok: false, error: "You can only reference your own journeys on posts." };
  }
  if (journey.visibility === "private" && journey.lifecycleStatus !== "ended") {
    return { ok: false, error: "Private journeys cannot be attached to public questions." };
  }
  return { ok: true, journey };
}

export function projectPublicJourneyLabel(journey: TrackedJourney | undefined): string {
  if (!journey) return "Unavailable";
  if (journey.visibility === "private") return "Unavailable";
  return journey.title || "Journey";
}