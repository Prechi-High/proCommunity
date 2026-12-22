import type {
  JourneyLegacyStatus,
  JourneyLifecycleStatus,
  JourneyRecord,
  JourneyTargetType,
  TrackedJourney,
} from "@/types/unmask";

export function mapLifecycleToLegacyStatus(status: JourneyLifecycleStatus): JourneyLegacyStatus {
  if (status === "ended" || status === "archived") return "finished";
  return "currently_using";
}

export function mapLegacyToLifecycleStatus(status: JourneyLegacyStatus): JourneyLifecycleStatus {
  if (status === "finished") return "ended";
  return "active";
}

export function rowToJourneyRecord(row: Record<string, unknown>): JourneyRecord {
  const focusRaw = row.focus;
  const focus = Array.isArray(focusRaw)
    ? focusRaw.map((f) => String(f))
  : [];
  return {
    id: String(row.id),
    userId: String(row.user_id),
    title: String(row.title ?? ""),
    description: row.description != null ? String(row.description) : null,
    focus,
    targetType: (row.target_type ?? "none") as JourneyTargetType,
    targetValue: row.target_value != null ? Number(row.target_value) : null,
    targetEndAt: row.target_end_at != null ? String(row.target_end_at) : null,
    status: (row.status ?? "active") as JourneyLifecycleStatus,
    startedAt: String(row.started_at ?? new Date().toISOString()),
    endedAt: row.ended_at != null ? String(row.ended_at) : null,
    endReason: row.end_reason != null ? String(row.end_reason) : null,
    circleId: row.circle_id != null ? String(row.circle_id) : null,
    circleJourneyId: row.circle_journey_id != null ? String(row.circle_journey_id) : null,
    visibility: (row.visibility ?? "private") as JourneyRecord["visibility"],
    legacyProductId: row.legacy_product_id != null ? String(row.legacy_product_id) : null,
    legacyProductName: row.legacy_product_name != null ? String(row.legacy_product_name) : null,
    legacyBrand: row.legacy_brand != null ? String(row.legacy_brand) : null,
    legacyImage: row.legacy_image != null ? String(row.legacy_image) : null,
    currentRoutineId: row.legacy_routine_id != null ? String(row.legacy_routine_id) : null,
  };
}

export function journeyRecordToTracked(
  record: JourneyRecord,
  ctx: {
    authorName: string;
    authorId: string;
    skinType?: string;
    currentRoutineId?: string | null;
    milestones?: TrackedJourney["milestones"];
  },
): TrackedJourney {
  const legacyStatus = mapLifecycleToLegacyStatus(record.status);
  const productId = record.legacyProductId ?? "";
  const productName = record.legacyProductName ?? record.title;
  return {
    id: record.id,
    title: record.title,
    subtitle: record.description ?? undefined,
    authorName: ctx.authorName,
    authorId: ctx.authorId,
    productId,
    productName,
    brand: record.legacyBrand ?? "",
    image: record.legacyImage ?? "",
    routineId: ctx.currentRoutineId ?? record.currentRoutineId ?? undefined,
    status: legacyStatus,
    lifecycleStatus: record.status,
    targetType: record.targetType,
    targetValue: record.targetValue,
    targetEndAt: record.targetEndAt,
    focus: record.focus,
    circleId: record.circleId,
    circleJourneyId: record.circleJourneyId,
    usageDuration: record.status === "active" ? "In progress" : "Ended",
    frequency: "",
    skinType: ctx.skinType ?? "",
    visibility: record.visibility === "public" ? "public" : "private",
    ownershipVerified: Boolean(record.legacyProductId),
    note: record.description ?? "",
    milestones: ctx.milestones ?? [],
  };
}

export function validateCircleRoutinePolicy(
  policy: string,
  input: { usingCircleRoutine: boolean },
): { ok: true } | { ok: false; error: string } {
  if (policy === "required" && !input.usingCircleRoutine) {
    return { ok: false, error: "Circle Routine is required for this program." };
  }
  return { ok: true };
}

export function nextJourneyRoutineSequence(existingMax: number): number {
  return Math.max(0, existingMax) + 1;
}

/** Server-backed journey ids are UUIDs; legacy client-only ids used `j-` prefixes. */
export function isServerJourneyId(id: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    id,
  );
}

export function findAuthorProductJourney(
  journeys: TrackedJourney[],
  productId: string,
  authorId: string,
): TrackedJourney | undefined {
  return journeys.find((j) => {
    if (j.authorId !== authorId) return false;
    if (j.lifecycleStatus === "ended" || j.status === "finished") return false;
    return j.productId === productId;
  });
}

export function mapServerMilestoneRows(
  rows: Record<string, unknown>[],
): TrackedJourney["milestones"] {
  return rows.map((row) => {
    const created = row.created_at != null ? String(row.created_at) : "";
    const dateLabel = created
      ? new Date(created).toLocaleDateString(undefined, { month: "short", day: "numeric" })
      : "Recorded";
    return {
      id: String(row.id ?? `ms-${created}`),
      label: String(row.title ?? "Milestone"),
      note: row.note != null ? String(row.note) : "",
      date: dateLabel,
      status: row.achieved_at != null ? "Achieved" : "Logged",
    };
  });
}