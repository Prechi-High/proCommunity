/**
 * Journey lifecycle events — mirrors communityPostService emit/subscribe pattern.
 */

export type JourneyEventPayload = {
  journeyId?: string;
  routineId?: string;
  circleJourneyId?: string;
  title?: string;
  [key: string]: unknown;
};

type JourneyEventCallback = (event: string, payload: JourneyEventPayload) => void;
const listeners: JourneyEventCallback[] = [];

export function emitJourneyEvent(event: string, payload: JourneyEventPayload = {}) {
  if (typeof console !== "undefined") {
    console.log(`[Journey Event] ${event}`, payload);
  }
  for (const fn of listeners) {
    try {
      fn(event, payload);
    } catch (e) {
      console.error("Journey event listener error", e);
    }
  }
}

export function subscribeToJourneyEvents(cb: JourneyEventCallback) {
  listeners.push(cb);
  return () => {
    const idx = listeners.indexOf(cb);
    if (idx >= 0) listeners.splice(idx, 1);
  };
}

export function journeyEventToUpdateTitle(event: string): string {
  switch (event) {
    case "journey.created":
      return "Journey started";
    case "journey.ended":
      return "Journey ended";
    case "journey.routine_attached":
      return "Routine linked to Journey";
    case "journey.routine_changed":
      return "Journey routine updated";
    case "journey.milestone_reached":
      return "Journey milestone";
    case "circle_journey.joined":
      return "Joined Circle Journey";
    default:
      return "Journey update";
  }
}