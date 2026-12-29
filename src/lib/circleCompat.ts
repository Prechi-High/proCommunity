import type { Circle } from "@/types/unmask";

export type CircleVisibility = "public" | "private";
export type CircleMemberStatus = "pending" | "active" | "left" | "removed" | "blocked";
export type CircleActivityType = "journey" | "routine" | "product" | "event";
export type CircleContentType = "story" | "moment" | "question" | "experience";

export type CircleRow = {
  id: string;
  owner_id: string;
  name: string;
  description?: string | null;
  tagline?: string | null;
  topic?: string | null;
  avatar_path?: string | null;
  cover_path?: string | null;
  visibility: CircleVisibility;
  status: string;
  member_count: number;
  created_at?: string;
};

export type CircleMemberRow = {
  circle_id: string;
  user_id: string;
  role: string;
  status: CircleMemberStatus;
};

export type CircleActivityRow = {
  id: string;
  circle_id: string;
  creator_id: string;
  type: CircleActivityType;
  title: string;
  description?: string | null;
  start_at?: string | null;
  end_at?: string | null;
  status: string;
  journey_id?: string | null;
  routine_id?: string | null;
  product_id?: string | null;
  circle_journey_id?: string | null;
  participation_mode: string;
};

export type CircleContentRow = {
  id: string;
  circle_id: string;
  activity_id?: string | null;
  author_id: string;
  type: CircleContentType;
  visibility: string;
  body?: string | null;
  status: string;
  journey_id?: string | null;
  routine_id?: string | null;
  product_id?: string | null;
  expires_at?: string | null;
  created_at: string;
};

const COVER_FALLBACK = "/assets/journal/shine.webp";

export function storagePathToPublicUrl(path: string | null | undefined): string {
  if (!path) return COVER_FALLBACK;
  if (path.startsWith("http") || path.startsWith("/")) return path;
  const base =
    (typeof import.meta !== "undefined" &&
      import.meta.env &&
      (import.meta.env.VITE_SUPABASE_URL as string | undefined)) ||
    "https://aqdptcuwpneuyzjavjak.supabase.co";
  return `${base}/storage/v1/object/authenticated/circle-media/${path}`;
}

export function rowToCircleListItem(
  row: CircleRow,
  opts?: { creatorName?: string; creatorAvatar?: string; memberPreview?: string[] },
): Circle {
  return {
    id: row.id,
    name: row.name,
    topic: row.topic || "Community",
    description: row.description || "",
    tagline: row.tagline || "Circle",
    coverImage: storagePathToPublicUrl(row.cover_path),
    avatarImage: storagePathToPublicUrl(row.avatar_path || row.cover_path),
    creatorId: row.owner_id,
    creatorName: opts?.creatorName || "Creator",
    creatorAvatar: opts?.creatorAvatar || COVER_FALLBACK,
    memberCount: row.member_count ?? 0,
    activeNowCount: 0,
    recentActivity: "",
    visibility: row.visibility,
    isLiveNow: row.status === "active",
    sharedRoutineId: "",
    featuredProductIds: [],
    posts: [],
    announcement: undefined,
  } as Circle;
}

export function isUuidId(id: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id);
}

export function validateActivityReferences(input: {
  type: CircleActivityType;
  journeyId?: string | null;
  routineId?: string | null;
  productId?: string | null;
  circleJourneyId?: string | null;
}): { ok: boolean; reason?: string } {
  if (input.type === "journey" && !input.journeyId && !input.circleJourneyId) {
    return { ok: false, reason: "Journey activities require journey_id or circle_journey_id" };
  }
  if (input.type === "routine" && !input.routineId) {
    return { ok: false, reason: "Routine activities require routine_id" };
  }
  if (input.type === "product" && !input.productId) {
    return { ok: false, reason: "Product activities require product_id" };
  }
  return { ok: true };
}

const PARTICIPATION_LABELS: Record<string, string> = {
  open: "Open to all",
  recommended: "Recommended",
  required: "Required to participate",
};

export function formatParticipationMode(mode: string | null | undefined): string {
  if (!mode) return "Open to all";
  const key = mode.trim().toLowerCase();
  if (PARTICIPATION_LABELS[key]) return PARTICIPATION_LABELS[key];
  return key.replace(/_/g, " ");
}

export function storyIsActive(row: Pick<CircleContentRow, "type" | "status" | "expires_at">): boolean {
  if (row.type !== "story" || row.status !== "published") return false;
  if (!row.expires_at) return true;
  return new Date(row.expires_at).getTime() > Date.now();
}
