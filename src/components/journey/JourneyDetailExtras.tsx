import { useEffect, useState } from "react";
import { Calendar, Layers, Plus, Square } from "lucide-react";
import { journeyProgressLabel } from "@/lib/journeyDisplay";
import { loadJourneyDetail } from "@/services/journeyService";
import { useUnmaskStore } from "@/store/useUnmaskStore";
import type { JourneyRoutineLink, TrackedJourney } from "@/types/unmask";

export function JourneyProgressCard({ journey }: { journey: TrackedJourney }) {
  return (
    <div className="rounded-[18px] border border-[#EDE4E5] dark:border-[#261C1F] p-4 bg-[#FDF8F9] dark:bg-[#1B1316] space-y-2">
      <p className="text-[12px] font-semibold uppercase tracking-wide text-[#8C2B3D] dark:text-[#D1687A]">
        Progress
      </p>
      <div className="flex items-center gap-2 text-[14px] font-semibold">
        <Calendar size={16} className="text-[#690719]" />
        <span>{journeyProgressLabel(journey)}</span>
      </div>
      {journey.focus?.length ? (
        <p className="text-[13px] text-[#444] dark:text-[#C5BFC0]">
          Focus: {journey.focus.join(", ")}
        </p>
      ) : null}
      {journey.circleId ? (
        <p className="text-[12px] text-[#6B6B6B]">Linked to a Circle program</p>
      ) : null}
    </div>
  );
}

export function JourneyRoutineHistory({
  history,
  currentRoutineId,
  onOpenRoutine,
}: {
  history: JourneyRoutineLink[];
  currentRoutineId: string | null;
  onOpenRoutine: (routineId: string) => void;
}) {
  if (!history.length) {
    return (
      <div className="rounded-[18px] border border-dashed border-[#EDE4E5] dark:border-[#261C1F] p-4 text-[13px] text-[#6B6B6B]">
        No routines linked yet. Build or attach a Routine to start tracking.
      </div>
    );
  }
  return (
    <ol className="space-y-2">
      {history.map((link) => {
        const isCurrent = link.routineId === currentRoutineId && !link.detachedAt;
        return (
          <li
            key={link.id}
            className={`rounded-[14px] border p-3 flex items-center justify-between gap-2 ${
              isCurrent
                ? "border-[#690719] bg-[#FDF6F7] dark:bg-[#241A1D]"
                : "border-[#EDE4E5] dark:border-[#261C1F]"
            }`}
          >
            <div className="min-w-0">
              <p className="text-[14px] font-semibold truncate">
                {link.routineName || "Routine"} · #{link.sequenceNo}
              </p>
              <p className="text-[11px] text-[#6B6B6B]">
                {isCurrent ? "Current" : link.detachedAt ? "Past" : "Attached"}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onOpenRoutine(link.routineId)}
              className="shrink-0 min-h-[36px] px-3 rounded-full text-[12px] font-semibold bg-[#690719] text-white cursor-pointer"
            >
              Open
            </button>
          </li>
        );
      })}
    </ol>
  );
}

export function useJourneyDetailData(journeyId: string) {
  const [history, setHistory] = useState<JourneyRoutineLink[]>([]);
  const [currentRoutineId, setCurrentRoutineId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const mergeJourneyFromServer = useUnmaskStore((s) => s.mergeJourneyFromServer);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    void loadJourneyDetail(journeyId)
      .then((detail) => {
        if (cancelled) return;
        setHistory(detail.routineHistory);
        setCurrentRoutineId(detail.currentRoutineId);
        void mergeJourneyFromServer(journeyId, detail);
      })
      .catch(() => {
        if (!cancelled) {
          setHistory([]);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [journeyId, mergeJourneyFromServer]);

  return { history, currentRoutineId, loading };
}

export function JourneyOwnerActions({
  journey,
  onAddRoutine,
  onEnd,
}: {
  journey: TrackedJourney;
  onAddRoutine: () => void;
  onEnd: () => void;
}) {
  const ended = journey.lifecycleStatus === "ended" || journey.status === "finished";
  if (!ended) {
    return (
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={onAddRoutine}
          className="min-h-[44px] px-4 rounded-full bg-[#690719] text-white text-[13px] font-semibold inline-flex items-center gap-2 cursor-pointer"
        >
          <Plus size={16} />
          Add Routine
        </button>
        <button
          type="button"
          onClick={onEnd}
          className="min-h-[44px] px-4 rounded-full border border-[#690719] text-[#690719] text-[13px] font-semibold inline-flex items-center gap-2 cursor-pointer"
        >
          <Square size={16} />
          End Journey
        </button>
      </div>
    );
  }
  return (
    <p className="text-[13px] text-[#6B6B6B]">
      This Journey has ended. History and linked routines are preserved below.
    </p>
  );
}

export function JourneyCurrentRoutineCard({
  routineTitle,
  onTrack,
}: {
  routineTitle: string | null;
  onTrack: () => void;
}) {
  if (!routineTitle) return null;
  return (
    <div className="rounded-[18px] border border-[#EDE4E5] dark:border-[#261C1F] p-4 flex items-center justify-between gap-3">
      <div className="min-w-0">
        <p className="text-[12px] font-semibold text-[#8C2B3D]">Current Routine</p>
        <p className="text-[15px] font-bold truncate flex items-center gap-2">
          <Layers size={16} />
          {routineTitle}
        </p>
      </div>
      <button
        type="button"
        onClick={onTrack}
        className="min-h-[40px] px-4 rounded-full bg-[#690719] text-white text-[13px] font-semibold cursor-pointer"
      >
        Track
      </button>
    </div>
  );
}