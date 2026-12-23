import { supabase } from "@/services/authClient";
import { routineCreateFailureMessage } from "@/services/productIdentity";
import { resolveInvokeFailure } from "@/services/supabaseInvoke";
import type { Routine, RoutineStep, ShelfItem } from "@/types/unmask";

export type RoutineFrequency =
  | "daily"
  | "interval"
  | "weekly"
  | "twice_daily"
  | "custom"
  | "anytime";

export type RoutineSection = {
  id: string;
  name: string;
  section_type: "morning" | "afternoon" | "night" | "anytime" | "custom";
  sort_order: number;
  start_time?: string | null;
  end_time?: string | null;
};

export type RoutineProductInput = {
  shelfItemId: string;
  categoryId: string;
  sectionId: string;
  sectionKey?: string;
  categoryDisplayName?: string;
  categorySortOrder?: number;
  frequencyType: RoutineFrequency;
  intervalDays?: number;
  weekdays?: number[];
  timesOfDay?: string[];
  customSchedule?: Record<string, unknown>;
  required?: boolean;
  sortOrder?: number;
};

export type RoutineNotificationPref = {
  id?: string;
  routine_id?: string | null;
  notification_type: "routine_reminder" | "missed_session" | "low_product" | "milestone" | "circle";
  enabled: boolean;
  lead_minutes?: number | null;
  time_of_day?: string | null;
};

export type TrackRoutineResult = {
  ok: boolean;
  sessionId?: string;
  remainingPercent?: number;
  nextDueProductId?: string | null;
  sessionComplete?: boolean;
  offerProgressCamera?: boolean;
  achievedMilestones?: Array<{ id: string; threshold_value: number; title: string }>;
};

function client() {
  if (!supabase) throw new Error("Supabase client is not initialized.");
  return supabase;
}

async function invokeRoutineFn<T = any>(fnName: string, body: Record<string, unknown>): Promise<T> {
  const db = client();
  const { data: sessionData } = await db.auth.getSession();
  const accessToken = sessionData.session?.access_token;
  if (!accessToken) {
    throw new Error("Sign in required.");
  }
  const { data, error } = await db.functions.invoke(fnName, {
    body,
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (error) {
    throw new Error(routineCreateFailureMessage(await resolveInvokeFailure(error, data)));
  }
  if (data && typeof data === "object" && "error" in data && data.error) {
    throw new Error(routineCreateFailureMessage(String((data as any).error)));
  }
  return data as T;
}

function mapResolvedRoutineRow(r: any, creatorId: string): Routine {
  const products = Array.isArray(r.allProducts) ? r.allProducts : [];
  const steps: RoutineStep[] = products.map((p: any, idx: number) => ({
      id: p.id,
      order: p.order ?? idx + 1,
      productId: String(p.productId ?? p.variantId ?? ""),
      variantId: p.variantId,
      shelfItemId: p.shelfItemId,
      productName: String(p.productName ?? "Product"),
      brand: String(p.brand ?? ""),
      image: String(p.image ?? ""),
      actionTitle: String(p.actionTitle ?? "Step"),
      formatLabel: String(p.formatLabel ?? "Product"),
      durationCue: "Apply · 30–60 seconds",
      instruction: `${p.actionTitle ?? "Use"} · Apply as part of your routine`,
      completedToday: Boolean(p.completedToday),
      skippedToday: Boolean(p.skippedToday),
      dueNow: Boolean(p.dueNow),
      sessionState: p.sessionState ?? "due",
      frequencyType: p.frequencyType,
      intervalDays: p.intervalDays,
      weekdays: p.weekdays,
      sectionType: p.sectionType ?? "anytime",
      startAt: r.startAt ?? undefined,
      remainingPercent: Number(p.remainingPercent ?? 100),
      estimatedFinishAt: p.estimatedFinishAt ?? null,
      sizeValue: p.sizeValue ?? null,
      sizeUnit: p.sizeUnit ?? null,
      containerId: p.containerId ?? null,
      containerNumber: p.containerNumber ?? 1,
      model3dUrl: p.model3dUrl ?? null,
      model3dThumbnailUrl: p.model3dThumbnailUrl ?? null,
    }));

    const firstSecType = r.currentSection?.sectionType ?? r.sections?.[0]?.sectionType;
    const timeOfDay =
      firstSecType === "night" ? "Evening" : firstSecType === "morning" ? "Morning" : "Reset";
    const status =
      r.status === "active" || r.status === "paused"
        ? "active"
        : r.status === "draft"
          ? "planned"
          : "past";

    return {
      id: r.id,
      title: r.name,
      subtitle: `${steps.length}-product routine`,
      timeOfDay,
      dayCount: Number(r.dayNumber ?? 1),
      totalDays: r.totalDays,
      coverImage: steps[0]?.image,
      status,
      lifecycleStatus: r.status,
      routineType: r.routineType,
      goalType: r.goalType,
      circleGoalId: r.circleGoalId ?? null,
      journeyId: r.journeyId ?? undefined,
      plannedEndAt: r.plannedEndAt ?? null,
      needsCompletionChoice: Boolean(r.needsCompletionChoice),
      currentSessionId: r.currentSessionId ?? null,
      allDueComplete: Boolean(r.allDueComplete),
      creatorId,
      creatorName: "",
      participantsCount: 1,
      steps,
    } satisfies Routine;
}

export async function loadRoutineModels(userId: string): Promise<Routine[]> {
  const res = await invokeRoutineFn<{ ok: boolean; routines: any[] }>("routine-session", {
    action: "resolve",
  });
  const rows = Array.isArray(res?.routines) ? res.routines : [];
  return rows.map((r: any) => mapResolvedRoutineRow(r, userId));
}

export async function loadCircleLinkedRoutinePreview(
  circleId: string,
  routineId: string,
): Promise<Routine> {
  try {
    const res = await invokeRoutineFn<{ ok: boolean; routine: any }>("routine-session", {
      action: "circlePreview",
      circleId,
      routineId,
    });
    if (res?.routine) {
      const creatorId = String(res.routine.creatorId ?? "");
      return mapResolvedRoutineRow(res.routine, creatorId);
    }
  } catch {
    // Fall through — edge may be on an older bundle; RPC is authoritative.
  }
  const db = client();
  const { data, error } = await db.rpc("get_circle_routine_preview", {
    p_circle_id: circleId,
    p_routine_id: routineId,
  });
  if (error) throw error;
  if (!data || typeof data !== "object") {
    throw new Error("Could not load this Circle routine.");
  }
  const row = data as Record<string, unknown>;
  const creatorId = String(row.creatorId ?? "");
  return mapResolvedRoutineRow(row, creatorId);
}

export async function loadShelfV2(userId: string): Promise<ShelfItem[]> {
  const db = client();
  const { data, error } = await db
    .from("shelf_items")
    .select(
      "id,variant_id,category_id,status,verification_status,added_via,added_at,notes,product_containers(id,remaining_percent,status,container_number),product_variants(id,variant_name,form,size_value,size_unit,products(id,brand_name,canonical_name,description,metadata,default_category_id,product_categories(id,name)))",
    )
    .eq("user_id", userId)
    .eq("status", "active")
    .order("added_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).map((row: any) => {
    const v = row.product_variants;
    const p = v?.products;
    const category = String(p?.metadata?.category_name ?? "Skincare");
    const domain = /makeup/i.test(category)
      ? "Makeup"
      : /hair/i.test(category)
        ? "Hair"
        : /body/i.test(category)
          ? "Body care"
          : /fragrance/i.test(category)
            ? "Fragrance"
            : "Skincare";
    return {
      id: String(row.id),
      productId: String(p?.id ?? ""),
      productName: String(p?.canonical_name ?? "Product"),
      brand: String(p?.brand_name ?? ""),
      image: String(p?.metadata?.image_url ?? ""),
      domain,
      ownershipState: "owned",
      verifiedShelf: row.verification_status !== "unverified",
      note: String(row.notes ?? ""),
      usageContext: "",
      addedAt: row.added_at ? new Date(row.added_at).toLocaleDateString() : "Today",
      categoryId:
        row.category_id ??
        p?.default_category_id ??
        (Array.isArray(p?.product_categories) ? p.product_categories[0]?.id : p?.product_categories?.id) ??
        undefined,
    } satisfies ShelfItem;
  });
}

export async function createRoutine(input: {
  userId: string;
  name: string;
  domain: string;
  goalType?: "personal" | "circle";
  circleGoalId?: string | null;
  journeyId?: string | null;
  routineType: "time_based" | "ongoing";
  startAt: string;
  plannedEndAt?: string | null;
  visibility: "private" | "followers" | "circle" | "public";
  timezone: string;
  sections: Array<{
    key?: string;
    name: string;
    sectionType: RoutineSection["section_type"];
    startTime?: string;
    endTime?: string;
    sortOrder?: number;
  }>;
  products: RoutineProductInput[];
}): Promise<string> {
  const res = await invokeRoutineFn<{ ok: boolean; routineId: string }>("routine-create", {
    name: input.name,
    domain: input.domain,
    goalType: input.goalType ?? "personal",
    circleGoalId: input.circleGoalId ?? null,
    journeyId: input.journeyId ?? null,
    routineType: input.routineType,
    startAt: input.startAt,
    plannedEndAt: input.plannedEndAt ?? null,
    visibility: input.visibility,
    timezone: input.timezone,
    sections: input.sections,
    products: input.products,
  });
  return res.routineId;
}

export async function trackRoutineProduct(args: {
  userId?: string;
  routineId: string;
  routineProductId?: string;
  action: "used" | "skipped" | "adjust" | "complete_session";
  sessionId?: string;
  percent?: number;
  decrementPercent?: number;
  note?: string;
}): Promise<TrackRoutineResult> {
  return invokeRoutineFn<TrackRoutineResult>("routine-track", {
    routineId: args.routineId,
    routineProductId: args.routineProductId,
    action: args.action,
    sessionId: args.sessionId,
    percent: args.percent,
    decrementPercent: args.decrementPercent,
    note: args.note,
  });
}

export async function adjustRoutineQuantity(args: {
  userId?: string;
  routineId: string;
  routineProductId: string;
  percent: number;
}): Promise<TrackRoutineResult> {
  return invokeRoutineFn<TrackRoutineResult>("routine-track", {
    routineId: args.routineId,
    routineProductId: args.routineProductId,
    action: "adjust",
    percent: Math.max(0, Math.min(100, Math.round(args.percent))),
  });
}

export async function changeRoutineProduct(args: {
  routineProductId: string;
  operation: "remove" | "replace" | "finish" | "refill";
  newShelfItemId?: string;
  frequencyType?: RoutineFrequency;
  intervalDays?: number;
  weekdays?: number[];
  reason?: string;
  note?: string;
}) {
  return invokeRoutineFn("routine-product-change", args);
}

export async function pauseRoutine(routineId: string, reason?: string) {
  return invokeRoutineFn("routine-session", { action: "pause", routineId, reason });
}

export async function resumeRoutine(routineId: string) {
  return invokeRoutineFn("routine-session", { action: "resume", routineId });
}

export async function extendRoutine(routineId: string, newPlannedEndAt: string) {
  return invokeRoutineFn("routine-session", { action: "extend", routineId, newPlannedEndAt });
}

export async function endRoutine(
  routineId: string,
  status: "completed" | "stopped" = "completed",
  endedIncomplete = false,
) {
  return invokeRoutineFn("routine-session", {
    action: "end",
    routineId,
    status,
    endedIncomplete,
  });
}

export async function addRoutineProgressPhoto(
  userId: string,
  routineId: string,
  file: File,
  sessionId?: string,
  note?: string,
) {
  const db = client();
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "-");
  const storagePath = `${userId}/${routineId}/${Date.now()}-${safeName}`;
  const { error: upErr } = await db.storage
    .from("routine-progress")
    .upload(storagePath, file, { upsert: false, contentType: file.type || "image/jpeg" });
  if (upErr) throw upErr;

  const res = await invokeRoutineFn<{ ok: boolean; photo: any }>("routine-photo", {
    routineId,
    sessionId: sessionId ?? null,
    storagePath,
    note: note ?? null,
  });
  return res.photo;
}

export async function joinCircleGoal(circleGoalId: string, routineId: string) {
  return invokeRoutineFn("routine-circle-join", { circleGoalId, routineId });
}

export async function evaluateRoutineMilestones(routineId: string) {
  return invokeRoutineFn("routine-milestone", { routineId });
}

export async function listRoutineNotifications(routineId?: string): Promise<RoutineNotificationPref[]> {
  const res = await invokeRoutineFn<{ ok: boolean; preferences: RoutineNotificationPref[] }>(
    "routine-notifications",
    { action: "list", routineId: routineId ?? null },
  );
  return res.preferences ?? [];
}

export async function updateRoutineNotifications(
  preferences: RoutineNotificationPref[],
  routineId?: string,
): Promise<RoutineNotificationPref[]> {
  const res = await invokeRoutineFn<{ ok: boolean; preferences: RoutineNotificationPref[] }>(
    "routine-notifications",
    { action: "upsert", routineId: routineId ?? null, preferences },
  );
  return res.preferences ?? [];
}

export async function listRoutineCategories(): Promise<
  Array<{ id: string; name: string; description: string }>
> {
  const db = client();
  const { data, error } = await db
    .from("product_categories")
    .select("id,name,description")
    .eq("active", true)
    .order("sort_order");
  if (error) throw error;
  return (data ?? []) as Array<{ id: string; name: string; description: string }>;
}
