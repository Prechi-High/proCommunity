import { isUuidId } from "@/lib/circleCompat";
import { supabase } from "@/services/authClient";

function client() {
  if (!supabase) throw new Error("Supabase client is not initialized.");
  return supabase;
}

export type RoutineTime = "morning" | "night";
export type RoutineFrequencyChoice = "daily" | "every_other_day" | "specific_days" | "custom";

export type ScheduledProduct = {
  shelfItemId: string;
  times: RoutineTime[];
  frequency: RoutineFrequencyChoice;
  weekdays?: number[];
  intervalDays?: number;
  note?: string;
};

export type CreateRoutineInput = {
  name: string;
  goal?: string;
  goalLabel?: string;
  routineType: "time_based" | "ongoing";
  durationDays?: number;
  startDate?: string;
  timezone?: string;
  journeyId?: string | null;
  circleJourneyId?: string | null;
  sourceCircleRoutineId?: string | null;
  sourceActivityId?: string | null;
  replaceJourneyRoutine?: boolean;
  products: ScheduledProduct[];
};

export type ProgressDayState = "done" | "partial" | "missed" | "current" | "upcoming" | "paused" | "rest";

export type ProgressDay = {
  date: string;
  day: number;
  expected: number;
  completed: number;
  state: ProgressDayState;
  photos: number;
  note: string | null;
};

export type RoutineProgress = {
  startDate: string;
  endDate: string | null;
  today: string;
  totalDays: number | null;
  currentDay: number;
  expectedSessions: number;
  completedSessions: number;
  percent: number;
  days: ProgressDay[];
};

export type RoutineMeta = {
  id: string;
  status: string;
  goal: string | null;
  goalLabel: string | null;
  sourceCircleId: string | null;
  sourceCircleName: string | null;
  sourceCircleRoutineId: string | null;
  sourceActivityId: string | null;
  journeyId: string | null;
  journeyTitle: string | null;
  circleJourneyId: string | null;
  plannedEndAt: string | null;
  startAt: string | null;
  visibility: "private" | "followers" | "circle" | "public";
};

export type DayPhoto = {
  id: string;
  url: string;
  capturedAt: string;
  routineDay: number | null;
  note: string | null;
};

export const GOAL_OPTIONS = [
  { id: "clear_acne", label: "Clear Acne" },
  { id: "fade_dark_marks", label: "Fade Dark Marks" },
  { id: "hydrate_repair", label: "Hydrate & Repair" },
  { id: "brighten", label: "Brighten Skin" },
  { id: "even_tone", label: "Even Skin Tone" },
  { id: "barrier", label: "Strengthen Barrier" },
  { id: "other", label: "Other" },
] as const;

export function goalText(meta: Pick<RoutineMeta, "goal" | "goalLabel"> | undefined): string | null {
  if (!meta?.goal) return null;
  if (meta.goal === "other") return meta.goalLabel || "Personal goal";
  return GOAL_OPTIONS.find((item) => item.id === meta.goal)?.label ?? meta.goalLabel ?? null;
}

export function deviceTimezone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
}

export function localDateString(date = new Date()): string {
  const offset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 10);
}

/** Turns database errors into messages a member can act on. */
export function routineErrorMessage(error: unknown, fallback: string): string {
  const message = (error as { message?: string } | null)?.message ?? "";
  if (message.startsWith("DUPLICATE_ACTIVE:")) return message.replace("DUPLICATE_ACTIVE:", "").trim();
  if (/failed to fetch|network/i.test(message)) return "You appear to be offline. Check your connection and retry.";
  if (/row-level security|permission denied/i.test(message)) return "You don't have permission to do that.";
  return message || fallback;
}

export function isDuplicateActive(error: unknown): boolean {
  return Boolean((error as { message?: string } | null)?.message?.startsWith("DUPLICATE_ACTIVE:"));
}

export async function createPersonalRoutine(input: CreateRoutineInput): Promise<string> {
  const { data, error } = await client().rpc("create_personal_routine", {
    p: { ...input, timezone: input.timezone ?? deviceTimezone() },
  });
  if (error) throw error;
  return String(data);
}

export async function setRoutineState(
  routineId: string,
  action: "start" | "pause" | "resume" | "complete" | "end" | "archive",
  reason?: string,
) {
  const { error } = await client().rpc("set_routine_state", {
    p_routine_id: routineId,
    p_action: action,
    p_reason: reason ?? null,
  });
  if (error) throw error;
}

export async function setRoutineVisibility(routineId: string, visibility: "private" | "public") {
  const db = client();
  const { data: auth, error: authError } = await db.auth.getUser();
  if (authError) throw authError;
  const userId = auth.user?.id;
  if (!userId) throw new Error("Sign in to change who can see this routine.");
  const { data, error } = await db
    .from("routines")
    .update({ visibility, updated_at: new Date().toISOString() })
    .eq("id", routineId)
    .eq("user_id", userId)
    .select("visibility")
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new Error("Routine not found.");
  return data.visibility === "public" ? "public" : "private";
}

export async function switchRoutine(currentId: string, nextId: string, currentAction: "pause" | "end") {
  const { error } = await client().rpc("switch_routine", {
    p_current_id: currentId,
    p_next_id: nextId,
    p_current_action: currentAction,
  });
  if (error) throw error;
}

export async function getRoutineProgress(routineId: string): Promise<RoutineProgress> {
  const { data, error } = await client().rpc("get_routine_progress", { p_routine_id: routineId });
  if (error) throw error;
  return data as RoutineProgress;
}

export async function listRoutineMeta(userId: string): Promise<Map<string, RoutineMeta>> {
  // The store holds a placeholder profile until the session has loaded.
  if (!isUuidId(userId)) return new Map();
  const db = client();
  const { data, error } = await db
    .from("routines")
    .select("id,status,goal,goal_label,source_circle_id,source_circle_routine_id,source_activity_id,planned_end_at,start_at,visibility")
    .eq("user_id", userId);
  if (error) throw error;
  const rows = data ?? [];
  if (rows.length === 0) return new Map();

  const { data: links, error: linkError } = await db
    .from("journey_routines")
    .select("routine_id,journey_id,journeys(title,circle_id,circle_journey_id)")
    .in(
      "routine_id",
      rows.map((row) => row.id),
    )
    .is("detached_at", null);
  if (linkError) throw linkError;
  const linkByRoutine = new Map(
    (links ?? []).map((link: any) => [
      String(link.routine_id),
      { journeyId: String(link.journey_id), journey: Array.isArray(link.journeys) ? link.journeys[0] : link.journeys },
    ]),
  );

  const circleIds = [
    ...new Set(
      rows
        .map((row) => row.source_circle_id ?? linkByRoutine.get(String(row.id))?.journey?.circle_id)
        .filter(Boolean) as string[],
    ),
  ];
  const circleNames = new Map<string, string>();
  if (circleIds.length) {
    const { data: circles } = await db.from("circles").select("id,name").in("id", circleIds);
    for (const circle of circles ?? []) circleNames.set(String(circle.id), String(circle.name));
  }

  return new Map(
    rows.map((row) => {
      const link = linkByRoutine.get(String(row.id));
      const circleId = row.source_circle_id ?? link?.journey?.circle_id ?? null;
      return [
        String(row.id),
        {
          id: String(row.id),
          status: String(row.status),
          goal: row.goal ?? null,
          goalLabel: row.goal_label ?? null,
          sourceCircleId: circleId,
          sourceCircleName: circleId ? (circleNames.get(circleId) ?? null) : null,
          sourceCircleRoutineId: row.source_circle_routine_id ?? null,
          sourceActivityId: row.source_activity_id ?? null,
          journeyId: link?.journeyId ?? null,
          journeyTitle: link?.journey?.title ?? null,
          circleJourneyId: link?.journey?.circle_journey_id ?? null,
          plannedEndAt: row.planned_end_at ?? null,
          startAt: row.start_at ?? null,
          visibility:
            row.visibility === "public" || row.visibility === "followers" || row.visibility === "circle"
              ? row.visibility
              : "private",
        } satisfies RoutineMeta,
      ];
    }),
  );
}

export type ProductSchedule = { times: RoutineTime[]; note: string | null };

export async function getRoutineSchedule(routineId: string): Promise<Map<string, ProductSchedule>> {
  const { data, error } = await client()
    .from("routine_products")
    .select("id,custom_schedule,routine_categories(routine_sections(section_type))")
    .eq("routine_id", routineId);
  if (error) throw error;
  return new Map(
    (data ?? []).map((row: any) => {
      const section = row.routine_categories?.routine_sections?.section_type;
      const stored = row.custom_schedule?.times;
      const times: RoutineTime[] = Array.isArray(stored)
        ? stored.filter((t: unknown): t is RoutineTime => t === "morning" || t === "night")
        : section === "night"
          ? ["night"]
          : section === "morning"
            ? ["morning"]
            : [];
      return [String(row.id), { times, note: row.custom_schedule?.note ?? null }];
    }),
  );
}

export async function listDayPhotos(routineId: string): Promise<DayPhoto[]> {
  const db = client();
  const { data, error } = await db
    .from("routine_progress_photos")
    .select("id,storage_path,captured_at,routine_day,note")
    .eq("routine_id", routineId)
    .order("captured_at", { ascending: true })
    .limit(120);
  if (error) throw error;
  const rows = data ?? [];
  if (rows.length === 0) return [];
  const { data: signed, error: signError } = await db.storage.from("routine-progress").createSignedUrls(
    rows.map((row) => row.storage_path),
    60 * 30,
  );
  if (signError) throw signError;
  return rows.map((row, index) => ({
    id: String(row.id),
    url: signed?.[index]?.signedUrl ?? "",
    capturedAt: String(row.captured_at),
    routineDay: row.routine_day ?? null,
    note: row.note ?? null,
  }));
}

export async function uploadDayPhoto(input: {
  userId: string;
  routineId: string;
  file: File;
  date?: string;
  note?: string;
  sessionId?: string | null;
  routineDay?: number;
  context?: { circleId?: string | null; activityId?: string | null; journeyId?: string | null };
}) {
  if (!input.file.type.startsWith("image/")) throw new Error("Choose an image file.");
  if (input.file.size > 15 * 1024 * 1024) throw new Error("Photos must be smaller than 15 MB.");
  const db = client();
  const ext = input.file.name.split(".").pop()?.replace(/[^a-zA-Z0-9]/g, "") || "jpg";
  const path = `${input.userId}/${input.routineId}/${Date.now()}.${ext}`;
  const { error: uploadError } = await db.storage
    .from("routine-progress")
    .upload(path, input.file, { upsert: false, contentType: input.file.type });
  if (uploadError) throw uploadError;

  const capturedAt =
    input.date && input.date !== localDateString() ? new Date(`${input.date}T12:00:00`).toISOString() : new Date().toISOString();
  const { error } = await db.from("routine_progress_photos").insert({
    routine_id: input.routineId,
    user_id: input.userId,
    session_id: input.sessionId ?? null,
    storage_path: path,
    captured_at: capturedAt,
    routine_day: input.routineDay ?? null,
    note: input.note?.trim() || null,
    circle_id: input.context?.circleId ?? null,
    activity_id: input.context?.activityId ?? null,
    journey_id: input.context?.journeyId ?? null,
  });
  if (error) {
    await db.storage.from("routine-progress").remove([path]);
    throw error;
  }
}

export async function saveDayNote(userId: string, routineId: string, date: string, note: string) {
  const { error } = await client()
    .from("routine_day_logs")
    .upsert(
      { routine_id: routineId, user_id: userId, log_date: date, note: note.trim(), updated_at: new Date().toISOString() },
      { onConflict: "routine_id,log_date" },
    );
  if (error) throw error;
}

/** Awards check-in points for a finished routine session. Returns the stored total. */
export async function awardCheckinPoints(sessionId: string): Promise<number> {
  const { data, error } = await client().rpc("award_routine_checkin_points", { p_session_id: sessionId });
  if (error) throw error;
  return Number(data ?? 0);
}

export async function recordActivityCheckin(activityId: string) {
  const { error } = await client().rpc("check_in_activity", {
    p_activity_id: activityId,
    p_checkin_date: localDateString(),
    p_note: null,
  });
  if (error) throw error;
}
