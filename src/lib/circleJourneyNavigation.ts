import { findCircleJourneyContext } from "@/services/circleProgramService";
import { useCircleViewStore } from "@/store/useCircleViewStore";
import type { ContextView } from "@/types/unmask";

export async function navigateToJourney(
  journeyId: string,
  navigateContext: (view: ContextView) => void,
) {
  try {
    const context = await findCircleJourneyContext(journeyId);
    if (context) {
      const circleViews = useCircleViewStore.getState();
      circleViews.reset();
      circleViews.open(context.circleId, { kind: "journey", id: context.id });
      navigateContext({ type: "circle", id: context.circleId });
      return;
    }
  } catch {
    // Fall back to the personal journey route if Circle context cannot be loaded.
  }
  navigateContext({ type: "journey", id: journeyId });
}
