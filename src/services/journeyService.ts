import { supabase } from "@/services/authClient";
import { resolveInvokeFailure } from "@/services/supabaseInvoke";
import { journeyRecordToTracked, rowToJourneyRecord } from "@/lib/journeyCompat";
import type { JourneyRecord, JourneyRoutineLink, JourneyTargetType, TrackedJourney } from "@/types/unmask";

function client() {
  if (!supabase) throw new Error("Supabase client is not initialized.");
  return supabase;
}

async function invokeJourneyFn<T = unknown>(fnName: string, body: Record<string, unknown>): Promise<T> {
  const db = client();
  const { data: sessionData } = await db.auth.getSession();
  const accessToken = sessionData.session?.access_token;
  if (!accessToken) throw new Error("Sign in required.");
  const { data, error } = await db.functions.invoke(fnName, {
    body,
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (error) {
    throw new Error(await resolveInvokeFailure(error, data));
  }
  if (data && typeof data === "object" && "error" in data && (data as { error?: string }).error) {
    throw new Error(String((data as { error: string }).error));
  }
  return data as T;
}

export async function loadUserJourneys(
  userId: string,
  profile: { displayName: string; skinType?: string },
): Promise<TrackedJourney[]> {
  const res = await invokeJourneyFn<{ ok: boolean; journeys: Record<string, unknown>[] }>("journey-load", {
    list: "active",
  });
  const rows = Array.isArray(res?.journeys) ? res.journeys : [];
  return rows.map((row) =>
    journeyRecordToTracked(rowToJourneyRecord(row), {
      authorName: profile.displayName,
      authorId: userId,
      skinType: profile.skinType,
    }),
  );
}

export async function loadJourneyDetail(journeyId: string): Promise<{
  record: JourneyRecord;
  routineHistory: JourneyRoutineLink[];
  currentRoutineId: string | null;
}> {
  const res = await invokeJourneyFn<{
    ok: boolean;
    journey: Record<string, unknown>;
    routineHistory: JourneyRoutineLink[];
    currentRoutineId: string | null;
  }>("journey-load", { journeyId });
  return {
    record: rowToJourneyRecord(res.journey),
    routineHistory: res.routineHistory ?? [],
    currentRoutineId: res.currentRoutineId ?? null,
  };
}

export async function createJourney(input: {
  title: string;
  description?: string;
  focus?: string[];
  targetType?: JourneyTargetType;
  targetValue?: number | null;
  targetEndAt?: string | null;
  circleJourneyId?: string | null;
  circleId?: string | null;
  routineId?: string | null;
  visibility?: "private" | "public" | "followers" | "circle";
}): Promise<string> {
  const res = await invokeJourneyFn<{ ok: boolean; journey: { id: string } }>("journey-create", {
    title: input.title,
    description: input.description,
    focus: input.focus ?? [],
    targetType: input.targetType ?? "none",
    targetValue: input.targetValue,
    targetEndAt: input.targetEndAt,
    circleJourneyId: input.circleJourneyId,
    circleId: input.circleId ?? null,
    routineId: input.routineId,
    visibility: input.visibility ?? "private",
  });
  return res.journey.id;
}

export async function endJourney(journeyId: string, endReason?: string) {
  return invokeJourneyFn("journey-end", { journeyId, endReason });
}

export async function linkRoutineToJourney(journeyId: string, routineId: string, attachReason?: string) {
  return invokeJourneyFn("journey-routine-link", { journeyId, routineId, attachReason });
}

export async function joinCircleJourney(circleJourneyId: string, routineId?: string) {
  return invokeJourneyFn("circle-journey-join", { circleJourneyId, routineId });
}

export async function addJourneyMilestoneRecord(input: {
  journeyId: string;
  title: string;
  note?: string;
  markAchieved?: boolean;
}) {
  return invokeJourneyFn<{ ok: boolean; milestone: Record<string, unknown>; event?: string }>(
    "journey-milestone",
    {
      journeyId: input.journeyId,
      title: input.title,
      note: input.note,
      markAchieved: input.markAchieved ?? true,
    },
  );
}

export async function refreshJourneyInStore(
  journeyId: string,
  profile: { displayName: string; skinType?: string },
  userId: string,
): Promise<TrackedJourney | null> {
  const detail = await loadJourneyDetail(journeyId);
  const tracked = journeyRecordToTracked(detail.record, {
    authorName: profile.displayName,
    authorId: userId,
    skinType: profile.skinType,
    currentRoutineId: detail.currentRoutineId,
  });
  return tracked;
}