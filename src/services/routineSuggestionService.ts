import { supabase } from "@/services/authClient";

function client() {
  if (!supabase) throw new Error("Supabase client is not initialized.");
  return supabase;
}

export type PlanItem = {
  shelfItemId?: string | null;
  variantId?: string | null;
  name: string;
  brand: string;
  image: string;
  times: Array<"morning" | "night">;
  frequency: "daily" | "every_other_day" | "specific_days" | "custom";
  weekdays: number[];
  intervalDays: number;
  note: string;
};

export type SharedRoutine = {
  routineId: string;
  name: string;
  ownerId: string;
  items: PlanItem[];
  suggestion: {
    id: string;
    note: string | null;
    status: "pending" | "accepted" | "declined";
    items: PlanItem[];
    fromUser: string;
    createdAt: string;
  } | null;
};

export type PendingSuggestion = {
  id: string;
  routineId: string;
  routineName: string;
  contentId: string;
  circleId: string;
  note: string | null;
  items: PlanItem[];
  createdAt: string;
};

function asItems(value: unknown): PlanItem[] {
  if (!Array.isArray(value)) return [];
  return value.map((row) => {
    const item = row as Record<string, unknown>;
    const times = Array.isArray(item.times)
      ? item.times.filter((time): time is "morning" | "night" => time === "morning" || time === "night")
      : [];
    const frequency = item.frequency;
    return {
      shelfItemId: typeof item.shelfItemId === "string" ? item.shelfItemId : null,
      variantId: typeof item.variantId === "string" ? item.variantId : null,
      name: String(item.name ?? "Product"),
      brand: String(item.brand ?? ""),
      image: String(item.image ?? ""),
      times: times.length ? times : ["morning"],
      frequency:
        frequency === "every_other_day" || frequency === "specific_days" || frequency === "custom" ? frequency : "daily",
      weekdays: Array.isArray(item.weekdays) ? item.weekdays.map(Number).filter((day) => day >= 0 && day <= 6) : [],
      intervalDays: Number(item.intervalDays) > 0 ? Number(item.intervalDays) : 3,
      note: String(item.note ?? ""),
    };
  });
}

export async function getSharedRoutine(contentId: string): Promise<SharedRoutine | null> {
  const { data, error } = await client().rpc("get_shared_routine", { p_content_id: contentId });
  if (error) throw error;
  if (!data || typeof data !== "object") return null;
  const row = data as Record<string, unknown>;
  const suggestion = row.suggestion && typeof row.suggestion === "object" ? (row.suggestion as Record<string, unknown>) : null;
  return {
    routineId: String(row.routineId),
    name: String(row.name ?? "Routine"),
    ownerId: String(row.ownerId),
    items: asItems(row.items),
    suggestion: suggestion
      ? {
          id: String(suggestion.id),
          note: suggestion.note ? String(suggestion.note) : null,
          status: suggestion.status === "accepted" || suggestion.status === "declined" ? suggestion.status : "pending",
          items: asItems(suggestion.items),
          fromUser: String(suggestion.fromUser),
          createdAt: String(suggestion.createdAt ?? ""),
        }
      : null,
  };
}

export async function suggestRoutineChanges(contentId: string, items: PlanItem[], note: string) {
  const { error } = await client().rpc("suggest_routine_changes", {
    p_content_id: contentId,
    p_items: items,
    p_note: note || null,
  });
  if (error) throw error;
}

export async function respondRoutineSuggestion(id: string, accept: boolean) {
  const { error } = await client().rpc("respond_routine_suggestion", { p_id: id, p_accept: accept });
  if (error) throw error;
}

export async function updateRoutinePlan(routineId: string, items: PlanItem[]) {
  const { error } = await client().rpc("update_routine_plan", { p_routine_id: routineId, p_items: items });
  if (error) throw error;
}

export async function listMyRoutineSuggestions(): Promise<PendingSuggestion[]> {
  const { data, error } = await client().rpc("list_my_routine_suggestions");
  if (error) throw error;
  return (Array.isArray(data) ? data : []).map((row) => {
    const item = row as Record<string, unknown>;
    return {
      id: String(item.id),
      routineId: String(item.routineId),
      routineName: String(item.routineName ?? "Routine"),
      contentId: String(item.contentId),
      circleId: String(item.circleId),
      note: item.note ? String(item.note) : null,
      items: asItems(item.items),
      createdAt: String(item.createdAt ?? ""),
    };
  });
}

export function planSummary(item: PlanItem): string {
  const time = item.times.length === 2 ? "AM & PM" : item.times[0] === "night" ? "PM" : "AM";
  const frequency =
    item.frequency === "daily"
      ? "Daily"
      : item.frequency === "every_other_day"
        ? "Every other day"
        : item.frequency === "custom"
          ? `Every ${item.intervalDays} days`
          : item.weekdays.map((day) => ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][day]).join(", ") || "No days";
  return `${time} · ${frequency}`;
}
