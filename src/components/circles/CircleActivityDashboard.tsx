import { useEffect, useState } from "react";
import { CalendarCheck, Users } from "lucide-react";
import { formatParticipationMode, type CircleActivityRow } from "@/lib/circleCompat";
import { getCircleActivityDetail } from "@/services/circleProgramService";
import * as circleService from "@/services/circleService";

type Props = {
  activity: CircleActivityRow;
  isCreator?: boolean;
  onRefresh?: () => void;
  /** Looked up when the caller does not already know it. */
  joined?: boolean;
  /** Changes when the lookup may be stale. */
  revision?: number;
};

export function CircleActivityDashboard({ activity, isCreator, onRefresh, joined, revision }: Props) {
  const [hasJoined, setHasJoined] = useState(joined ?? false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (joined !== undefined) {
      setHasJoined(joined);
      return;
    }
    getCircleActivityDetail(activity.id)
      .then((detail) => setHasJoined(detail.joined))
      .catch(() => setHasJoined(false));
  }, [activity.id, joined, revision]);

  const handleJoin = async () => {
    setBusy(true);
    setMessage(null);
    try {
      if (activity.type === "journey" && activity.circle_journey_id) {
        await circleService.joinCircleActivityWithJourney(activity.id, {
          circleJourneyId: activity.circle_journey_id,
          routineId: activity.routine_id ?? undefined,
        });
      } else {
        await circleService.joinCircleActivity(activity.id);
      }
      setHasJoined(true);
      setMessage("You joined this activity.");
      onRefresh?.();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Join failed");
    } finally {
      setBusy(false);
    }
  };

  const handleCheckIn = async () => {
    setBusy(true);
    setMessage(null);
    try {
      await circleService.checkInActivity(activity.id, undefined, note.trim() || undefined);
      setMessage("Checked in for today.");
      setNote("");
      onRefresh?.();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Check-in failed");
    } finally {
      setBusy(false);
    }
  };

  const completeActivity = async () => {
    if (!isCreator) return;
    setBusy(true);
    try {
      await circleService.setCircleActivityStatus(activity.id, "completed");
      onRefresh?.();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Update failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-[22px] border border-[#EFE2E2] dark:border-[#261C1F] p-4 space-y-3 bg-white dark:bg-[#120C0E]">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wide text-[#690719] dark:text-[#D1687A]">
            {activity.type} · {activity.status}
          </p>
          <h3 className="text-[16px] font-bold">{activity.title}</h3>
          {activity.description ? (
            <p className="text-[13px] text-[#6B575A] mt-1">{activity.description}</p>
          ) : null}
        </div>
        <span className="text-[11px] px-2 py-1 rounded-full bg-[#FAF2F2] dark:bg-[#1B1316] shrink-0 text-[#3A1A22] dark:text-[#F0D8DC]">
          {formatParticipationMode(activity.participation_mode)}
        </span>
      </div>

      {message ? (
        <p className="text-[12px] text-[#137333] dark:text-[#5BB974]" role="status">
          {message}
        </p>
      ) : null}

      <div className="flex flex-wrap gap-2">
        {hasJoined ? (
          <span className="inline-flex h-10 items-center gap-1.5 text-[13px] font-semibold text-[#690719] dark:text-[#D1687A]">
            <Users size={15} />
            You're taking part
          </span>
        ) : (
          <button
            type="button"
            disabled={busy || activity.status === "completed"}
            onClick={() => void handleJoin()}
            className="inline-flex items-center gap-1.5 h-10 px-4 rounded-full bg-[#2A060D] dark:bg-[#F5F3F2] text-white dark:text-[#2A060D] text-[13px] font-semibold disabled:opacity-50"
          >
            <Users size={15} />
            Join activity
          </button>
        )}
        {isCreator && activity.status !== "completed" ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => void completeActivity()}
            className="h-10 px-4 rounded-full border text-[13px] font-semibold"
          >
            Mark completed
          </button>
        ) : null}
      </div>

      <div className="space-y-2 pt-1 border-t border-[#EFE2E2] dark:border-[#261C1F]">
        <p className="text-[13px] font-semibold flex items-center gap-1">
          <CalendarCheck size={15} />
          Today&apos;s check-in
        </p>
        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={2}
          placeholder="Optional note for the community"
          className="w-full px-3 py-2 rounded-xl border border-[#EFE2E2] dark:border-[#261C1F] bg-transparent text-[13px]"
        />
        <button
          type="button"
          disabled={busy}
          onClick={() => void handleCheckIn()}
          className="w-full h-10 rounded-full border border-[#690719] text-[#690719] dark:text-[#D1687A] font-semibold text-[13px] disabled:opacity-50"
        >
          Check in
        </button>
      </div>
    </div>
  );
}