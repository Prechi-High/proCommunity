import { useEffect, useState } from "react";
import { ArrowLeft } from "lucide-react";
import type { CircleActivityRow } from "@/lib/circleCompat";
import { CircleActivityDashboard } from "@/components/circles/CircleActivityDashboard";
import * as circleService from "@/services/circleService";

type Props = {
  activityId: string;
  isCreator?: boolean;
  onBack: () => void;
};

export function CircleActivityScreen({ activityId, isCreator, onBack }: Props) {
  const [activity, setActivity] = useState<CircleActivityRow | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reload = () => {
    void circleService
      .getCircleActivity(activityId)
      .then(setActivity)
      .catch((e) => setError(e instanceof Error ? e.message : "Load failed"));
  };

  useEffect(() => {
    void circleService
      .getCircleActivity(activityId)
      .then(setActivity)
      .catch((e) => setError(e instanceof Error ? e.message : "Load failed"));
  }, [activityId]);

  return (
    <div className="space-y-4 pb-28 animate-in fade-in">
      <header className="flex items-center gap-3">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back"
          className="w-10 h-10 rounded-full border border-[#EFE2E2] dark:border-[#261C1F] flex items-center justify-center"
        >
          <ArrowLeft size={18} />
        </button>
        <h1 className="text-[18px] font-bold">Activity</h1>
      </header>
      {error ? <p className="text-[13px] text-[#8B2942]">{error}</p> : null}
      {activity ? (
        <CircleActivityDashboard activity={activity} isCreator={isCreator} onRefresh={reload} />
      ) : !error ? (
        <p className="text-[13px] text-[#6B575A]">Loading…</p>
      ) : null}
    </div>
  );
}