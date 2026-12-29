import { supabase } from "@/services/authClient";
import {
  rowToCircleListItem,
  storyIsActive,
  type CircleActivityRow,
  type CircleContentRow,
  type CircleMemberRow,
  type CircleRow,
} from "@/lib/circleCompat";
import type { Circle } from "@/types/unmask";
import { joinCircleJourney } from "@/services/journeyService";
import { getPublicProfiles } from "@/services/publicProfiles";

function client() {
  if (!supabase) throw new Error("Supabase client is not initialized.");
  return supabase;
}

/** circle-media is private, so uploaded covers need signed URLs before an <img> can load them. */
async function toListItems(rows: CircleRow[], opts?: (row: CircleRow) => Parameters<typeof rowToCircleListItem>[1]): Promise<Circle[]> {
  const uploaded = rows.flatMap((row) => [row.avatar_path, row.cover_path].filter((path): path is string => Boolean(path && !/^(https?:|\/)/.test(path))));
  const signed = new Map<string, string>();
  if (uploaded.length) {
    const { data } = await client().storage.from("circle-media").createSignedUrls(uploaded, 60 * 60);
    for (const item of data ?? []) if (item.path && item.signedUrl) signed.set(item.path, item.signedUrl);
  }
  return rows.map((row) => {
    const coverPath = row.cover_path;
    const avatarPath = row.avatar_path;
    const cover = coverPath && uploaded.includes(coverPath) ? (signed.get(coverPath) ?? null) : coverPath;
    const avatar = avatarPath && uploaded.includes(avatarPath) ? (signed.get(avatarPath) ?? null) : avatarPath;
    return rowToCircleListItem({ ...row, avatar_path: avatar, cover_path: cover }, opts?.(row));
  });
}

export async function listOwnedCircles(): Promise<Circle[]> {
  const db = client();
  const { data: session } = await db.auth.getSession();
  const uid = session.session?.user?.id;
  if (!uid) return [];

  const { data, error } = await db
    .from("circles")
    .select(
      "id, owner_id, name, description, tagline, topic, avatar_path, cover_path, visibility, status, member_count",
    )
    .eq("owner_id", uid)
    .eq("status", "active")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return toListItems(data as CircleRow[]);
}

export async function listMyActiveMembershipCircleIds(): Promise<string[]> {
  const db = client();
  const { data: session } = await db.auth.getSession();
  const uid = session.session?.user?.id;
  if (!uid) return [];

  const { data, error } = await db
    .from("circle_members")
    .select("circle_id")
    .eq("user_id", uid)
    .eq("status", "active");
  if (error) throw error;
  return (data ?? []).map((row) => String(row.circle_id));
}

/** Circles the signed-in user owns or is an active/pending member of. */
export async function listMyCircles(profile: {
  displayName: string;
  avatarUrl?: string;
}): Promise<{ circles: Circle[]; joinedCircles: Record<string, boolean> }> {
  const db = client();
  const { data: session } = await db.auth.getSession();
  const uid = session.session?.user?.id;
  if (!uid) return { circles: [], joinedCircles: {} };

  const { data: memberships, error: mErr } = await db
    .from("circle_members")
    .select("circle_id, status")
    .eq("user_id", uid)
    .in("status", ["active", "pending"]);
  if (mErr) throw mErr;

  const joinedCircles: Record<string, boolean> = {};
  const memberIds: string[] = [];
  for (const row of memberships ?? []) {
    const cid = String(row.circle_id);
    memberIds.push(cid);
    if (row.status === "active") joinedCircles[cid] = true;
  }

  const select =
    "id, owner_id, name, description, tagline, topic, avatar_path, cover_path, visibility, status, member_count";

  const [ownedRes, memberRes] = await Promise.all([
    db.from("circles").select(select).eq("owner_id", uid).eq("status", "active"),
    memberIds.length > 0
      ? db.from("circles").select(select).in("id", memberIds).eq("status", "active")
      : Promise.resolve({ data: [] as CircleRow[], error: null }),
  ]);
  if (ownedRes.error) throw ownedRes.error;
  if (memberRes.error) throw memberRes.error;

  const byId = new Map<string, CircleRow>();
  for (const row of [...(ownedRes.data ?? []), ...(memberRes.data ?? [])] as CircleRow[]) {
    byId.set(row.id, row);
  }

  const circles = await toListItems([...byId.values()], (row) => ({
    creatorName: row.owner_id === uid ? profile.displayName : "Creator",
    creatorAvatar: row.owner_id === uid ? profile.avatarUrl : undefined,
  }));

  return { circles, joinedCircles };
}

export async function listDiscoverCircles(limit = 20): Promise<Circle[]> {
  const db = client();
  const { data, error } = await db
    .from("circles")
    .select(
      "id, owner_id, name, description, tagline, topic, avatar_path, cover_path, visibility, status, member_count",
    )
    .eq("visibility", "public")
    .eq("status", "active")
    .order("member_count", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return toListItems(data as CircleRow[]);
}

/** Public discover list plus circles the viewer is already in (avoids empty rail after auth hydrates). */
export async function listDiscoverCirclesWithMembership(limit = 20): Promise<Circle[]> {
  const rows = await listDiscoverCircles(limit);
  const seen = new Set(rows.map((c) => c.id));
  try {
    const [activeIds, pendingIds] = await Promise.all([
      listMyActiveMembershipCircleIds(),
      listMyPendingMembershipCircleIds(),
    ]);
    for (const id of [...activeIds, ...pendingIds]) {
      if (seen.has(id)) continue;
      const circle = await getCircle(id);
      if (circle) {
        rows.unshift(circle);
        seen.add(id);
      }
    }
  } catch {
    /* logged out */
  }
  return rows;
}

export async function getCircle(circleId: string): Promise<Circle | null> {
  const db = client();
  const { data, error } = await db
    .from("circles")
    .select(
      "id, owner_id, name, description, tagline, topic, avatar_path, cover_path, visibility, status, member_count",
    )
    .eq("id", circleId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return (await toListItems([data as CircleRow]))[0];
}

export async function listMyPendingMembershipCircleIds(): Promise<string[]> {
  const db = client();
  const { data: session } = await db.auth.getSession();
  const uid = session.session?.user?.id;
  if (!uid) return [];
  const { data, error } = await db
    .from("circle_members")
    .select("circle_id")
    .eq("user_id", uid)
    .eq("status", "pending");
  if (error) throw error;
  return (data ?? []).map((row) => String(row.circle_id));
}

export async function getMyCircleMembership(circleId: string): Promise<CircleMemberRow | null> {
  const db = client();
  const { data: session } = await db.auth.getSession();
  const uid = session.session?.user?.id;
  if (!uid) return null;
  const { data, error } = await db
    .from("circle_members")
    .select("circle_id, user_id, role, status")
    .eq("circle_id", circleId)
    .eq("user_id", uid)
    .maybeSingle();
  if (error) throw error;
  return (data as CircleMemberRow) ?? null;
}

export async function createCircle(input: {
  name: string;
  description?: string;
  tagline?: string;
  topic?: string;
  visibility?: "public" | "private";
  coverPath?: string;
  avatarPath?: string;
}): Promise<string> {
  const db = client();
  const { data, error } = await db.rpc("create_circle", {
    p_name: input.name,
    p_description: input.description ?? null,
    p_tagline: input.tagline ?? null,
    p_topic: input.topic ?? null,
    p_visibility: input.visibility ?? "private",
    p_cover_path: input.coverPath ?? null,
    p_avatar_path: input.avatarPath ?? null,
  });
  if (error) throw error;
  return String(data);
}

export async function joinCircle(circleId: string): Promise<"joined" | "pending"> {
  // Joins public circles directly and queues private ones, which non-members cannot read.
  const { data, error } = await client().rpc("request_to_join_circle", { p_circle_id: circleId });
  if (error) throw error;
  return data === "pending" ? "pending" : "joined";
}

export async function createCircleActivity(input: {
  circleId: string;
  type: CircleActivityRow["type"];
  title: string;
  description?: string;
  startAt?: string;
  endAt?: string;
  status?: string;
  journeyId?: string;
  routineId?: string;
  productId?: string;
  circleJourneyId?: string;
  participationMode?: string;
}): Promise<string> {
  const db = client();
  const { data, error } = await db.rpc("create_circle_activity", {
    p_circle_id: input.circleId,
    p_type: input.type,
    p_title: input.title,
    p_description: input.description ?? null,
    p_start_at: input.startAt ?? null,
    p_end_at: input.endAt ?? null,
    p_status: input.status ?? "draft",
    p_journey_id: input.journeyId ?? null,
    p_routine_id: input.routineId ?? null,
    p_product_id: input.productId ?? null,
    p_circle_journey_id: input.circleJourneyId ?? null,
    p_participation_mode: input.participationMode ?? "open",
  });
  if (error) throw error;
  return String(data);
}

export async function joinCircleActivity(activityId: string): Promise<string> {
  const db = client();
  const { data, error } = await db.rpc("join_circle_activity", { p_activity_id: activityId });
  if (error) throw error;
  return String(data);
}

export async function joinCircleActivityWithJourney(
  activityId: string,
  opts?: { circleJourneyId?: string; routineId?: string },
): Promise<void> {
  await joinCircleActivity(activityId);
  if (opts?.circleJourneyId) {
    await joinCircleJourney(opts.circleJourneyId, opts.routineId);
  }
}

export async function checkInActivity(
  activityId: string,
  checkinDate?: string,
  note?: string,
): Promise<string> {
  const db = client();
  const { data, error } = await db.rpc("check_in_activity", {
    p_activity_id: activityId,
    p_checkin_date: checkinDate ?? null,
    p_note: note ?? null,
  });
  if (error) throw error;
  return String(data);
}

export type PublishContentInput = {
  circleId: string;
  type: CircleContentRow["type"];
  body?: string;
  activityId?: string;
  visibility?: "circle_only" | "circle_plus_unmask";
  journeyId?: string;
  routineId?: string;
  productId?: string;
};

export async function publishCircleContent(input: PublishContentInput): Promise<string> {
  const db = client();
  const { data, error } = await db.rpc("publish_circle_content", {
    p_circle_id: input.circleId,
    p_type: input.type,
    p_body: input.body ?? null,
    p_activity_id: input.activityId ?? null,
    p_visibility: input.visibility ?? "circle_plus_unmask",
    p_journey_id: input.journeyId ?? null,
    p_routine_id: input.routineId ?? null,
    p_product_id: input.productId ?? null,
  });
  if (error) throw error;
  return String(data);
}

export async function listCircleStories(circleId: string): Promise<CircleContentRow[]> {
  const db = client();
  const { data, error } = await db
    .from("circle_content")
    .select(
      "id, circle_id, activity_id, author_id, type, visibility, body, status, expires_at, created_at, journey_id, routine_id, product_id",
    )
    .eq("circle_id", circleId)
    .eq("type", "story")
    .eq("status", "published")
    .order("created_at", { ascending: false })
    .limit(40);
  if (error) throw error;
  return ((data as CircleContentRow[]) ?? []).filter(storyIsActive);
}

export async function listCircleMoments(circleId: string): Promise<CircleContentRow[]> {
  const db = client();
  const { data, error } = await db
    .from("circle_content")
    .select(
      "id, circle_id, activity_id, author_id, type, visibility, body, status, expires_at, created_at, journey_id, routine_id, product_id",
    )
    .eq("circle_id", circleId)
    .eq("type", "moment")
    .eq("status", "published")
    .order("created_at", { ascending: false })
    .limit(60);
  if (error) throw error;
  return (data as CircleContentRow[]) ?? [];
}

export async function getCircleActivity(activityId: string): Promise<CircleActivityRow | null> {
  const db = client();
  const { data, error } = await db
    .from("circle_activities")
    .select(
      "id, circle_id, creator_id, type, title, description, start_at, end_at, status, journey_id, routine_id, product_id, circle_journey_id, participation_mode",
    )
    .eq("id", activityId)
    .maybeSingle();
  if (error) throw error;
  return (data as CircleActivityRow) ?? null;
}

export async function getCircleActivities(circleId: string): Promise<CircleActivityRow[]> {
  const db = client();
  const { data, error } = await db
    .from("circle_activities")
    .select(
      "id, circle_id, creator_id, type, title, description, start_at, end_at, status, journey_id, routine_id, product_id, circle_journey_id, participation_mode",
    )
    .eq("circle_id", circleId)
  if (error) throw error;
  return (data as CircleActivityRow[]) ?? [];
}

export async function getCircleHistory(circleId: string): Promise<CircleActivityRow[]> {
  const db = client();
  const { data, error } = await db
    .from("circle_activities")
    .select(
      "id, circle_id, creator_id, type, title, description, start_at, end_at, status, journey_id, routine_id, product_id, circle_journey_id, participation_mode",
    )
    .eq("circle_id", circleId)
    .in("status", ["completed", "closed", "archived"])
    .order("end_at", { ascending: false });
  if (error) throw error;
  return (data as CircleActivityRow[]) ?? [];
}

export async function getCircleShowcase(circleId: string): Promise<CircleActivityRow[]> {
  const db = client();
  const { data: featured, error: fErr } = await db
    .from("circle_featured_activities")
    .select("activity_id, sort_order")
    .eq("circle_id", circleId)
    .order("sort_order", { ascending: true });
  if (fErr) throw fErr;
  const ids = (featured ?? []).map((f) => f.activity_id as string);
  if (ids.length === 0) return [];
  const { data, error } = await db
    .from("circle_activities")
    .select(
      "id, circle_id, creator_id, type, title, description, start_at, end_at, status, journey_id, routine_id, product_id, circle_journey_id, participation_mode",
    )
    .in("id", ids);
  if (error) throw error;
  const byId = new Map((data as CircleActivityRow[]).map((a) => [a.id, a]));
  return ids.map((id) => byId.get(id)).filter(Boolean) as CircleActivityRow[];
}

export async function saveStoryAsMoment(storyId: string): Promise<string> {
  const db = client();
  const { data, error } = await db.rpc("save_story_as_moment", { p_story_id: storyId });
  if (error) throw error;
  return String(data);
}

export type CircleContentReply = {
  id: string;
  contentId: string;
  authorId: string;
  authorName: string;
  body: string;
  createdAt: string;
};

export async function listCircleContentReplies(contentIds: string[]): Promise<CircleContentReply[]> {
  const ids = [...new Set(contentIds.filter(Boolean))];
  if (!ids.length) return [];
  const db = client();
  const { data, error } = await db
    .from("circle_content_replies")
    .select("id, content_id, author_id, body, status, created_at")
    .in("content_id", ids)
    .eq("status", "published")
    .order("created_at", { ascending: true });
  if (error) throw error;
  const rows = data ?? [];
  const profiles = await getPublicProfiles(db, rows.map((row) => String(row.author_id)));
  return rows.map((row) => ({
    id: String(row.id),
    contentId: String(row.content_id),
    authorId: String(row.author_id),
    authorName: profiles.get(String(row.author_id))?.displayName ?? "Member",
    body: String(row.body ?? ""),
    createdAt: String(row.created_at),
  }));
}

export async function addCircleContentReply(contentId: string, body: string): Promise<CircleContentReply> {
  const text = body.trim();
  if (!text) throw new Error("Write a reply first.");
  const db = client();
  const { data: session } = await db.auth.getSession();
  const uid = session.session?.user?.id;
  if (!uid) throw new Error("Sign in required.");
  const { data, error } = await db
    .from("circle_content_replies")
    .insert({ content_id: contentId, author_id: uid, body: text, status: "published" })
    .select("id, content_id, author_id, body, created_at")
    .single();
  if (error) throw error;
  const profiles = await getPublicProfiles(db, [uid]);
  return {
    id: String(data.id),
    contentId: String(data.content_id),
    authorId: uid,
    authorName: profiles.get(uid)?.displayName ?? "Member",
    body: String(data.body ?? text),
    createdAt: String(data.created_at),
  };
}

export async function listCircleQuestionsAndExperiences(
  circleId: string,
  limit = 80,
): Promise<CircleContentRow[]> {
  const db = client();
  const { data, error } = await db
    .from("circle_content")
    .select(
      "id, circle_id, activity_id, author_id, type, visibility, body, status, expires_at, created_at, journey_id, routine_id, product_id",
    )
    .eq("circle_id", circleId)
    .in("type", ["question", "experience"])
    .eq("status", "published")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data as CircleContentRow[]) ?? [];
}

export async function leaveCircle(circleId: string): Promise<void> {
  const { error } = await client().rpc("leave_circle", { p_circle_id: circleId });
  if (error) throw error;
}

export async function listPendingCircleMembers(circleId: string) {
  const db = client();
  const { data, error } = await db
    .from("circle_members")
    .select("circle_id, user_id, role, status, joined_at")
    .eq("circle_id", circleId)
    .eq("status", "pending");
  if (error) throw error;
  return data ?? [];
}

export async function approveCircleJoinRequest(
  circleId: string,
  userId: string,
  approve = true,
): Promise<string> {
  const db = client();
  const { data, error } = await db.rpc("approve_circle_join_request", {
    p_circle_id: circleId,
    p_user_id: userId,
    p_approve: approve,
  });
  if (error) throw error;
  return String(data);
}

export async function setCircleActivityStatus(
  activityId: string,
  status: string,
): Promise<void> {
  const db = client();
  const { error } = await db
    .from("circle_activities")
    .update({ status, updated_at: new Date().toISOString() })
    .eq("id", activityId);
  if (error) throw error;
}

export async function featureCircleActivity(
  circleId: string,
  activityId: string,
  sortOrder = 0,
  feature = true,
): Promise<void> {
  const db = client();
  const { error } = await db.rpc("feature_circle_activity", {
    p_circle_id: circleId,
    p_activity_id: activityId,
    p_sort_order: sortOrder,
    p_feature: feature,
  });
  if (error) throw error;
}

const inflightReactionToggles = new Map<string, Promise<boolean>>();

function isMissingRpcError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const code = "code" in error ? String((error as { code?: unknown }).code ?? "") : "";
  const msg = "message" in error ? String((error as { message?: unknown }).message ?? "") : "";
  return code === "42883" || code === "PGRST202" || msg.includes("Could not find the function");
}

export async function toggleCircleReaction(contentId: string, type: "like" | "save" | "reshare"): Promise<boolean> {
  const dedupeKey = `${contentId}:${type}`;
  const existingJob = inflightReactionToggles.get(dedupeKey);
  if (existingJob) return existingJob;

  const job = (async () => {
    const db = client();
    const { data, error } = await db.rpc("toggle_circle_reaction", {
      p_content_id: contentId,
      p_type: type,
    });
    if (!error) {
      if (data && typeof data === "object" && "on" in data) {
        return Boolean((data as { on?: unknown }).on);
      }
      return Boolean(data);
    }
    if (!isMissingRpcError(error)) throw error;

    // Fallback for environments where the sharded RPC migration hasn't been applied yet.
    const { data: session } = await db.auth.getSession();
    const uid = session.session?.user?.id;
    if (!uid) throw new Error("Sign in required.");
    const existing = await db
      .from("circle_content_reactions")
      .select("content_id")
      .eq("content_id", contentId)
      .eq("user_id", uid)
      .eq("reaction_type", type)
      .maybeSingle();
    if (existing.data) {
      const { error: delError } = await db
        .from("circle_content_reactions")
        .delete()
        .eq("content_id", contentId)
        .eq("user_id", uid)
        .eq("reaction_type", type);
      if (delError) throw delError;
      return false;
    }
    const { error: insError } = await db
      .from("circle_content_reactions")
      .insert({ content_id: contentId, user_id: uid, reaction_type: type });
    if (insError) throw insError;
    return true;
  })();

  inflightReactionToggles.set(dedupeKey, job);
  try {
    return await job;
  } finally {
    inflightReactionToggles.delete(dedupeKey);
  }
}

type ReactionSummaryResult = {
  counts: Map<string, Record<string, number>>;
  mine: Map<string, Set<string>>;
};

let pendingBatchIds = new Set<string>();
let pendingBatchWaiters: Array<{
  ids: string[];
  resolve: (val: ReactionSummaryResult) => void;
  reject: (err: unknown) => void;
}> = [];
let pendingBatchTimer: ReturnType<typeof setTimeout> | null = null;

async function fetchReactionSummariesBatch(ids: string[]): Promise<ReactionSummaryResult> {
  const db = client();
  const { data: rpcData, error: rpcError } = await db.rpc("get_circle_reaction_summaries", {
    p_content_ids: ids,
  });

  if (!rpcError && Array.isArray(rpcData)) {
    const counts = new Map<string, Record<string, number>>();
    const mine = new Map<string, Set<string>>();
    for (const row of rpcData as Array<{
      content_id: string;
      reaction_type: string;
      total_count: number | string;
      is_mine: boolean;
    }>) {
      const id = String(row.content_id);
      const type = String(row.reaction_type);
      const total = Number(row.total_count ?? 0);
      if (total > 0) {
        const tally = counts.get(id) ?? {};
        tally[type] = total;
        counts.set(id, tally);
      }
      if (row.is_mine) {
        const set = mine.get(id) ?? new Set<string>();
        set.add(type);
        mine.set(id, set);
      }
    }
    return { counts, mine };
  }

  if (rpcError && !isMissingRpcError(rpcError)) throw rpcError;

  // Fallback for environments where the sharded RPC migration hasn't been applied yet.
  const { data: session } = await db.auth.getSession();
  const uid = session.session?.user?.id ?? null;
  const { data, error } = await db
    .from("circle_content_reactions")
    .select("content_id, user_id, reaction_type")
    .in("content_id", ids);
  if (error) throw error;
  const counts = new Map<string, Record<string, number>>();
  const mine = new Map<string, Set<string>>();
  for (const row of data ?? []) {
    const id = String(row.content_id);
    const type = String(row.reaction_type);
    const tally = counts.get(id) ?? {};
    tally[type] = (tally[type] ?? 0) + 1;
    counts.set(id, tally);
    if (uid && row.user_id === uid) {
      const set = mine.get(id) ?? new Set<string>();
      set.add(type);
      mine.set(id, set);
    }
  }
  return { counts, mine };
}

function flushReactionBatch() {
  pendingBatchTimer = null;
  const ids = [...pendingBatchIds];
  const waiters = pendingBatchWaiters;
  pendingBatchIds = new Set();
  pendingBatchWaiters = [];
  if (!ids.length || !waiters.length) return;

  void fetchReactionSummariesBatch(ids)
    .then((batchResult) => {
      for (const waiter of waiters) {
        const counts = new Map<string, Record<string, number>>();
        const mine = new Map<string, Set<string>>();
        for (const id of waiter.ids) {
          const c = batchResult.counts.get(id);
          if (c) counts.set(id, c);
          const m = batchResult.mine.get(id);
          if (m) mine.set(id, m);
        }
        waiter.resolve({ counts, mine });
      }
    })
    .catch((err) => {
      for (const waiter of waiters) waiter.reject(err);
    });
}

export async function listCircleReactions(contentIds: string[]): Promise<ReactionSummaryResult> {
  const ids = [...new Set(contentIds.filter(Boolean))];
  if (!ids.length) return { counts: new Map<string, Record<string, number>>(), mine: new Map<string, Set<string>>() };

  // Coalesce concurrent per-card requests within the same 16ms frame into a single batched RPC.
  return new Promise<ReactionSummaryResult>((resolve, reject) => {
    for (const id of ids) pendingBatchIds.add(id);
    pendingBatchWaiters.push({ ids, resolve, reject });
    if (!pendingBatchTimer) {
      pendingBatchTimer = setTimeout(flushReactionBatch, 16);
    }
  });
}

export interface SavedCirclePost {
  id: string;
  circleId: string;
  authorId: string;
  authorName: string;
  authorAvatar: string | null;
  type: string;
  body: string;
  createdAt: string;
  mediaUrl: string | null;
  mediaType: "image" | "video" | "audio" | null;
}

export async function listMySavedCirclePosts(): Promise<SavedCirclePost[]> {
  const db = client();
  const { data: session } = await db.auth.getSession();
  const uid = session.session?.user?.id;
  if (!uid) return [];

  const { data: reactionRows, error: reactionErr } = await db
    .from("circle_content_reactions")
    .select("content_id, created_at")
    .eq("user_id", uid)
    .eq("reaction_type", "save")
    .order("created_at", { ascending: false })
    .limit(100);
  if (reactionErr) throw reactionErr;

  const contentIds = (reactionRows ?? []).map((row) => String(row.content_id)).filter(Boolean);
  if (!contentIds.length) return [];

  const { data: contentRows, error: contentErr } = await db
    .from("circle_content")
    .select("id, circle_id, author_id, type, body, created_at, status")
    .in("id", contentIds)
    .eq("status", "published");
  if (contentErr) throw contentErr;

  const rows = contentRows ?? [];
  if (!rows.length) return [];

  const visibleIds = rows.map((row) => String(row.id));
  const authorIds = [...new Set(rows.map((row) => String(row.author_id)))];

  const [mediaRes, profiles] = await Promise.all([
    db
      .from("circle_content_media")
      .select("content_id, storage_path, media_type, sort_order")
      .in("content_id", visibleIds)
      .order("sort_order", { ascending: true }),
    getPublicProfiles(db, authorIds),
  ]);

  const firstMediaByContent = new Map<string, { storage_path: string; media_type: string }>();
  for (const row of mediaRes.data ?? []) {
    const cid = String(row.content_id);
    if (!firstMediaByContent.has(cid)) {
      firstMediaByContent.set(cid, {
        storage_path: String(row.storage_path),
        media_type: String(row.media_type),
      });
    }
  }

  const pathsToSign = [...firstMediaByContent.values()]
    .map((m) => m.storage_path)
    .filter((p) => p && !/^(https?:|\/)/.test(p));
  const signedMap = new Map<string, string>();
  if (pathsToSign.length) {
    const { data: signedData } = await db.storage.from("circle-media").createSignedUrls(pathsToSign, 60 * 60);
    for (const item of signedData ?? []) {
      if (item.path && item.signedUrl) signedMap.set(item.path, item.signedUrl);
    }
  }

  const rowMap = new Map(rows.map((row) => [String(row.id), row]));
  const result: SavedCirclePost[] = [];
  for (const id of contentIds) {
    const row = rowMap.get(id);
    if (!row) continue;
    const authorId = String(row.author_id);
    const prof = profiles.get(authorId);
    const media = firstMediaByContent.get(id);
    const rawPath = media?.storage_path ?? null;
    const mediaUrl = rawPath ? (signedMap.get(rawPath) ?? (/^(https?:|\/)/.test(rawPath) ? rawPath : null)) : null;
    const mediaType =
      media?.media_type === "video" || media?.media_type === "image" || media?.media_type === "audio"
        ? media.media_type
        : null;
    result.push({
      id,
      circleId: String(row.circle_id),
      authorId,
      authorName: prof?.displayName || "Member",
      authorAvatar: prof?.avatarUrl ?? null,
      type: String(row.type || "update"),
      body: String(row.body || "").replace(/\s*Media:\s*\S+/gi, "").trim(),
      createdAt: String(row.created_at),
      mediaUrl,
      mediaType,
    });
  }
  return result;
}

