import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/services/authClient";
import { isUuidId } from "@/lib/circleCompat";
import type { CircleActivityRow, CircleContentRow, CircleMemberRow } from "@/lib/circleCompat";
import type { Circle } from "@/types/unmask";
import * as circleService from "@/services/circleService";

export type CircleLiveTab = "home" | "activities" | "history";

export function useCircleLiveData(circleId: string | undefined) {
  const [circle, setCircle] = useState<Circle | null>(null);
  const [membership, setMembership] = useState<CircleMemberRow | null>(null);
  const [activities, setActivities] = useState<CircleActivityRow[]>([]);
  const [stories, setStories] = useState<CircleContentRow[]>([]);
  const [moments, setMoments] = useState<CircleContentRow[]>([]);
  const [qa, setQa] = useState<CircleContentRow[]>([]);
  const [history, setHistory] = useState<CircleActivityRow[]>([]);
  const [showcase, setShowcase] = useState<CircleActivityRow[]>([]);
  const [pendingCount, setPendingCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const enabled = Boolean(circleId && supabase && isUuidId(circleId));

  const refresh = useCallback(async () => {
    if (!enabled || !circleId) return;
    setLoading(true);
    setError(null);
    try {
      const [c, m, acts, st, mo, community, hist, feat, pending] = await Promise.all([
        circleService.getCircle(circleId),
        circleService.getMyCircleMembership(circleId),
        circleService.getCircleActivities(circleId),
        circleService.listCircleStories(circleId),
        circleService.listCircleMoments(circleId),
        circleService.listCircleQuestionsAndExperiences(circleId),
        circleService.getCircleHistory(circleId),
        circleService.getCircleShowcase(circleId),
        circleService.listPendingCircleMembers(circleId),
      ]);
      setCircle(c);
      setMembership(m);
      setActivities(acts);
      setStories(st);
      setMoments(mo);
      setQa(community);
      setHistory(hist);
      setShowcase(feat);
      setPendingCount(pending.length);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load Circle");
    } finally {
      setLoading(false);
    }
  }, [circleId, enabled]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const activeActivities = activities.filter((a) =>
    ["scheduled", "active"].includes(a.status),
  );

  return {
    enabled,
    loading,
    error,
    circle,
    membership,
    activities,
    activeActivities,
    stories,
    moments,
    qa,
    history,
    showcase,
    pendingCount,
    refresh,
  };
}