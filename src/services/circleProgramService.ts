import { getPublicProfiles } from "@/services/publicProfiles";
import { supabase } from "@/services/authClient";
import { compressMedia } from "@/lib/mediaCompress";

function client() {
  if (!supabase) throw new Error("Supabase client is not initialized.");
  return supabase;
}

export type CircleIdentity = {
  id: string;
  owner_id: string;
  name: string;
  description: string | null;
  category: string | null;
  topic: string | null;
  visibility: "public" | "private";
  member_count: number;
  cover_path: string | null;
  background_video_path: string | null;
  background_image_path: string | null;
  background_audio_enabled: boolean;
  guidelines: string | null;
  status: string;
  avatar_path: string | null;
};

export type CircleJourneyProgram = {
  id: string;
  circle_id: string;
  title: string;
  description: string | null;
  goal: string | null;
  status: string;
  routine_policy: "required" | "recommended" | "open";
  target_type: string | null;
  target_value: number | null;
  start_at: string | null;
  end_at: string | null;
  cover_path: string | null;
  linked_circle_routine_id: string | null;
  created_at: string;
};

export async function findCircleJourneyContext(journeyId: string): Promise<{ id: string; circleId: string } | null> {
  const db = client();
  const byId = await db.from("circle_journeys").select("id, circle_id").eq("id", journeyId).maybeSingle();
  if (byId.error) throw byId.error;
  if (byId.data) return { id: String(byId.data.id), circleId: String(byId.data.circle_id) };
  const byJourney = await db.from("circle_journeys").select("id, circle_id").eq("journey_id", journeyId).limit(1).maybeSingle();
  if (byJourney.error) throw byJourney.error;
  return byJourney.data ? { id: String(byJourney.data.id), circleId: String(byJourney.data.circle_id) } : null;
}

export type CircleRoutineProgram = {
  id: string;
  circle_id: string;
  name: string;
  description: string | null;
  definition: {
    products?: Array<{
      name: string;
      brand?: string;
      image?: string;
      sectionKey?: string;
      frequencyType?: string;
      sortOrder?: number;
    }>;
    durationDays?: number;
  };
  status: string;
  participation_mode: string;
  duration_days: number | null;
  cover_path: string | null;
};

export type CircleMoment = {
  id: string;
  author_id: string;
  circle_id: string | null;
  activity_id: string | null;
  journey_id: string | null;
  circle_journey_id: string | null;
  routine_id: string | null;
  product_id: string | null;
  shelf_item_id: string | null;
  pinned_at: string | null;
  body: string | null;
  visibility: string;
  created_at: string;
  authorName: string;
  authorAvatar: string | null;
  media: Array<{ storage_path: string; media_type: string; url: string }>;
};

const IDENTITY_SELECT =
  "id, owner_id, name, description, category, topic, visibility, member_count, cover_path, background_video_path, background_image_path, background_audio_enabled, guidelines, status, avatar_path";

export async function getCircleIdentity(circleId: string): Promise<CircleIdentity | null> {
  const { data, error } = await client().from("circles").select(IDENTITY_SELECT).eq("id", circleId).maybeSingle();
  if (error) throw error;
  return (data as CircleIdentity) ?? null;
}

/** Identity of a circle the caller cannot read yet (private, not an active member). */
export async function getCirclePreview(circleId: string): Promise<(CircleIdentity & { membership: string | null }) | null> {
  const { data, error } = await client().rpc("get_circle_preview", { p_circle_id: circleId });
  if (error) throw error;
  return (data as (CircleIdentity & { membership: string | null }) | null) ?? null;
}

export async function signedCircleMediaUrl(path: string | null | undefined): Promise<string | null> {
  if (!path) return null;
  if (path.startsWith("http") || path.startsWith("/")) return path;
  const { data, error } = await client().storage.from("circle-media").createSignedUrl(path, 60 * 30);
  if (error) return null;
  return data.signedUrl;
}

export async function listCircleJourneys(circleId: string): Promise<CircleJourneyProgram[]> {
  const { data, error } = await client()
    .from("circle_journeys")
    .select(
      "id, circle_id, title, description, goal, status, routine_policy, target_type, target_value, start_at, end_at, cover_path, linked_circle_routine_id, created_at",
    )
    .eq("circle_id", circleId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data as CircleJourneyProgram[]) ?? [];
}

export async function getCircleJourney(id: string): Promise<CircleJourneyProgram | null> {
  const { data, error } = await client()
    .from("circle_journeys")
    .select(
      "id, circle_id, title, description, goal, status, routine_policy, target_type, target_value, start_at, end_at, cover_path, linked_circle_routine_id, created_at",
    )
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return (data as CircleJourneyProgram) ?? null;
}

export async function listJourneyRoutines(circleJourneyId: string): Promise<CircleRoutineProgram[]> {
  const { data: links, error } = await client()
    .from("circle_journey_routines")
    .select("circle_routine_id, sort_order")
    .eq("circle_journey_id", circleJourneyId)
    .order("sort_order", { ascending: true });
  if (error) throw error;
  const ids = (links ?? []).map((row) => String(row.circle_routine_id));
  if (ids.length === 0) return [];
  const { data, error: rErr } = await client()
    .from("circle_routines")
    .select("id, circle_id, name, description, definition, status, participation_mode, duration_days, cover_path")
    .in("id", ids);
  if (rErr) throw rErr;
  const byId = new Map((data as CircleRoutineProgram[]).map((row) => [row.id, row]));
  return ids.map((id) => byId.get(id)).filter(Boolean) as CircleRoutineProgram[];
}

export async function myJourneyParticipation(circleJourneyId: string): Promise<string | null> {
  const db = client();
  const { data: session } = await db.auth.getSession();
  const uid = session.session?.user?.id;
  if (!uid) return null;
  const { data, error } = await db
    .from("circle_journey_participations")
    .select("journey_id")
    .eq("circle_journey_id", circleJourneyId)
    .eq("user_id", uid)
    .eq("status", "active")
    .maybeSingle();
  if (error) throw error;
  return data?.journey_id ? String(data.journey_id) : null;
}

export async function joinCircleJourneyProgram(circleJourneyId: string, circleRoutineId?: string | null) {
  const { data, error } = await client().rpc("join_circle_journey_program", {
    p_circle_journey_id: circleJourneyId,
    p_circle_routine_id: circleRoutineId ?? null,
  });
  if (error) throw error;
  return String(data);
}

export async function createCircleJourney(input: {
  circleId: string;
  title: string;
  goal?: string;
  description?: string;
  durationDays?: number | null;
  startAt?: string | null;
  routinePolicy: "required" | "recommended" | "open";
  status: "draft" | "scheduled" | "active";
  routineIds?: string[];
  endAt?: string | null;
  coverPath?: string | null;
}) {
  const db = client();
  const { data: session } = await db.auth.getSession();
  const uid = session.session?.user?.id;
  if (!uid) throw new Error("Sign in required.");
  const endAt =
    input.endAt ??
    (input.durationDays && input.startAt
      ? new Date(new Date(input.startAt).getTime() + input.durationDays * 86400000).toISOString()
      : null);
  const { data, error } = await db
    .from("circle_journeys")
    .insert({
      circle_id: input.circleId,
      creator_user_id: uid,
      title: input.title.trim(),
      goal: input.goal?.trim() || null,
      description: input.description?.trim() || null,
      target_type: input.durationDays ? "date" : "none",
      target_value: input.durationDays ?? null,
      start_at: input.startAt || null,
      end_at: endAt,
      cover_path: input.coverPath ?? null,
      routine_policy: input.routinePolicy,
      product_policy: "open",
      status: input.status,
      linked_circle_routine_id: input.routineIds?.[0] ?? null,
    })
    .select("id")
    .single();
  if (error) throw error;
  const journeyId = String(data.id);
  if (input.routineIds?.length) {
    const { error: linkErr } = await db.from("circle_journey_routines").insert(
      input.routineIds.map((routineId, index) => ({
        circle_journey_id: journeyId,
        circle_routine_id: routineId,
        sort_order: index,
      })),
    );
    if (linkErr) throw linkErr;
  }
  return journeyId;
}

export async function createCircleRoutineProgram(input: {
  circleId: string;
  name: string;
  description?: string;
  durationDays?: number | null;
  participationMode: "required" | "recommended" | "open";
  status: "draft" | "active";
  coverPath?: string | null;
  products: Array<{
    name: string;
    brand?: string;
    image?: string;
    productId?: string;
    variantId?: string;
    times: Array<"morning" | "night">;
    frequency: "daily" | "every_other_day" | "specific_days" | "custom";
    weekdays?: number[];
    intervalDays?: number;
    note?: string;
    sectionKey: string;
    frequencyType: string;
    sortOrder: number;
  }>;
}) {
  const db = client();
  const { data: session } = await db.auth.getSession();
  const uid = session.session?.user?.id;
  if (!uid) throw new Error("Sign in required.");
  const { data, error } = await db
    .from("circle_routines")
    .insert({
      circle_id: input.circleId,
      creator_user_id: uid,
      name: input.name.trim(),
      description: input.description?.trim() || null,
      duration_days: input.durationDays ?? null,
      participation_mode: input.participationMode,
      status: input.status,
      cover_path: input.coverPath ?? null,
      definition: {
        durationDays: input.durationDays ?? null,
        products: input.products,
      },
    })
    .select("id")
    .single();
  if (error) throw error;
  return String(data.id);
}

export async function listCircleRoutines(circleId: string): Promise<CircleRoutineProgram[]> {
  const { data, error } = await client()
    .from("circle_routines")
    .select("id, circle_id, name, description, definition, status, participation_mode, duration_days, cover_path")
    .eq("circle_id", circleId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data as CircleRoutineProgram[]) ?? [];
}

export async function listCircleMoments(circleId: string, limit = 40): Promise<CircleMoment[]> {
  const db = client();
  const { data, error } = await db
    .from("moments")
    .select(
      "id, author_id, circle_id, activity_id, journey_id, circle_journey_id, routine_id, product_id, shelf_item_id, pinned_at, body, visibility, created_at",
    )
    .eq("circle_id", circleId)
    .eq("status", "published")
    .order("pinned_at", { ascending: false, nullsFirst: false })
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  const rows = data ?? [];
  const authorIds = [...new Set(rows.map((row) => String(row.author_id)))];
  const momentIds = rows.map((row) => String(row.id));
  const [profileById, { data: media }] = await Promise.all([
    getPublicProfiles(db, authorIds),
    momentIds.length
      ? db.from("moment_media").select("moment_id, storage_path, media_type, sort_order").in("moment_id", momentIds)
      : Promise.resolve({ data: [] as Array<{ moment_id: string; storage_path: string; media_type: string }> }),
  ]);
  const mediaByMoment = new Map<string, Array<{ storage_path: string; media_type: string; url: string }>>();
  for (const item of media ?? []) {
    const url = (await signedCircleMediaUrl(item.storage_path)) ?? item.storage_path;
    const list = mediaByMoment.get(String(item.moment_id)) ?? [];
    list.push({ storage_path: item.storage_path, media_type: item.media_type, url });
    mediaByMoment.set(String(item.moment_id), list);
  }
  return rows.map((row) => {
    const profile = profileById.get(String(row.author_id));
    return {
      ...(row as Omit<CircleMoment, "authorName" | "authorAvatar" | "media">),
      authorName: profile?.displayName ?? "Member",
      authorAvatar: profile?.avatarUrl ?? null,
      media: mediaByMoment.get(String(row.id)) ?? [],
    };
  });
}

export async function getCircleAnalytics(circleId: string, days: number) {
  const { data, error } = await client().rpc("get_circle_analytics", { p_circle_id: circleId, p_days: days });
  if (error) throw error;
  return data as Record<string, number>;
}

export type CircleAnalyticsPoint = { day: string; members: number; checkins: number };

export async function getCircleAnalyticsSeries(circleId: string, days: number) {
  const { data, error } = await client().rpc("get_circle_analytics_series", { p_circle_id: circleId, p_days: days });
  if (error) throw error;
  return (data ?? []) as CircleAnalyticsPoint[];
}

export async function getCircleAudience(circleId: string) {
  const { data, error } = await client().rpc("get_circle_audience_insights", { p_circle_id: circleId });
  if (error) throw error;
  return data as {
    memberCount: number;
    minimumMembers: number;
    skinTypes: Array<{ skinType: string; count: number; percent: number }>;
    popularProducts: Array<{ productId: string; name: string; brand: string; members: number }>;
  };
}

export async function getCircleMembers(circleId: string, search?: string) {
  const { data, error } = await client().rpc("get_circle_member_directory", {
    p_circle_id: circleId,
    p_search: search ?? null,
  });
  if (error) throw error;
  return (data ?? []) as Array<{
    user_id: string;
    display_name: string;
    avatar_url: string | null;
    role: string;
    status: string;
    joined_at: string | null;
    checkin_count: number;
  }>;
}

export async function setCircleMemberStatus(circleId: string, userId: string, status: "removed" | "blocked" | "active") {
  const { error } = await client().rpc("set_circle_member_status", {
    p_circle_id: circleId,
    p_user_id: userId,
    p_status: status,
  });
  if (error) throw error;
}

export async function updateCircleIdentity(input: {
  circleId: string;
  name?: string;
  description?: string;
  category?: string;
  visibility?: "public" | "private";
  guidelines?: string;
  backgroundVideoPath?: string | null;
  backgroundImagePath?: string | null;
  backgroundAudioEnabled?: boolean;
}) {
  const { error } = await client().rpc("update_circle_identity", {
    p_circle_id: input.circleId,
    p_name: input.name ?? null,
    p_description: input.description ?? null,
    p_category: input.category ?? null,
    p_visibility: input.visibility ?? null,
    p_guidelines: input.guidelines ?? null,
    p_background_video_path: input.backgroundVideoPath === undefined ? null : input.backgroundVideoPath,
    p_background_image_path: input.backgroundImagePath === undefined ? null : input.backgroundImagePath,
    p_background_audio_enabled: input.backgroundAudioEnabled ?? null,
  });
  if (error) throw error;
}

export async function setProgramStatus(
  table: "circle_journeys" | "circle_routines",
  id: string,
  status: "active" | "paused" | "ended" | "archived",
) {
  const { data, error } = await client()
    .from(table)
    .update({ status, updated_at: new Date().toISOString() })
    .eq("id", id)
    .select("id");
  if (error) throw error;
  if (!data?.length) throw new Error("You do not have permission to change this.");
}

export async function acceptCircleTerms(circleId: string) {
  const { error } = await client()
    .from("circles")
    .update({ terms_accepted_at: new Date().toISOString() })
    .eq("id", circleId);
  if (error) throw error;
}

export async function uploadCircleMedia(circleId: string, file: File, kind: "video" | "image" | "moment") {
  const prepared = await compressMedia(file).catch(() => ({ file, kind: kind === "video" ? "video" as const : "image" as const }));
  file = prepared.file;
  const db = client();
  const { data: session } = await db.auth.getSession();
  const uid = session.session?.user?.id;
  if (!uid) throw new Error("Sign in required.");
  const ok =
    kind === "video"
      ? file.type.startsWith("video/") || ["video/mp4", "video/quicktime", "video/webm"].includes(file.type)
      : file.type.startsWith("image/") || ["image/jpeg", "image/png", "image/webp", "image/gif"].includes(file.type);
  if (kind !== "moment" && !ok) {
    throw new Error("That file type is not supported.");
  }
  if (file.size > 80 * 1024 * 1024) throw new Error("File is larger than 80 MB.");
  const ext = file.name.split(".").pop()?.replace(/[^a-zA-Z0-9]/g, "") || "bin";
  const path = `${uid}/${circleId}/${kind}-${Date.now()}.${ext}`;
  const { error } = await db.storage.from("circle-media").upload(path, file, {
    contentType: file.type || "application/octet-stream",
    cacheControl: "31536000",
    upsert: false,
  });
  if (error) throw error;
  return path;
}

export type CircleContentItem = { id: string; authorId: string; type: string; body: string | null; createdAt: string };

export type CircleJourneyDetailData = {
  participants: number;
  checkedInToday: number;
  sessionsCompleted: number;
  averagePercent: number | null;
  people: Array<{ userId: string; joinedAt: string }>;
  content: CircleContentItem[];
};

export async function getCircleJourneyDetail(circleJourneyId: string) {
  const { data, error } = await client().rpc("get_circle_journey_detail", { p_circle_journey_id: circleJourneyId });
  if (error) throw error;
  return data as CircleJourneyDetailData;
}

export type CircleActivityDetailData = {
  participants: number;
  completed: number;
  checkins: number;
  checkedInToday: number;
  joined: boolean;
  people: Array<{ userId: string; joinedAt: string; checkins: number }>;
  updates: Array<{ id: string; userId: string; date: string; note: string }>;
  content: CircleContentItem[];
};

export async function getCircleActivityDetail(activityId: string) {
  const { data, error } = await client().rpc("get_circle_activity_detail", { p_activity_id: activityId });
  if (error) throw error;
  return data as CircleActivityDetailData;
}

export type ProgramSummary = { participants: number; checkedInToday: number };
export type ProgramSummaries = Record<"journeys" | "routines" | "activities", Record<string, ProgramSummary>>;

export async function getCircleProgramSummaries(circleId: string) {
  const { data, error } = await client().rpc("get_circle_program_summaries", { p_circle_id: circleId });
  if (error) throw error;
  return data as ProgramSummaries;
}

export type ContentSettings = { questions: boolean; experiences: boolean; moments: boolean; activities: boolean };

export async function getCircleContentSettings(circleId: string): Promise<ContentSettings> {
  const { data, error } = await client().from("circle_settings")
    .select("questions_enabled, experiences_enabled, moments_enabled, activities_enabled")
    .eq("circle_id", circleId)
    .maybeSingle();
  if (error) throw error;
  return data ? {
    questions: data.questions_enabled !== false,
    experiences: data.experiences_enabled !== false,
    moments: data.moments_enabled !== false,
    activities: data.activities_enabled !== false,
  } : { questions: true, experiences: true, moments: true, activities: true };
}

export async function saveCircleContentSettings(circleId: string, settings: ContentSettings) {
  const { error } = await client()
    .from("circle_settings")
    .upsert(
      {
        circle_id: circleId,
        questions_enabled: settings.questions,
        experiences_enabled: settings.experiences,
        moments_enabled: settings.moments,
        activities_enabled: settings.activities,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "circle_id" },
    );
  if (error) throw error;
}

export async function updateCircleAvatar(circleId: string, avatarPath: string) {
  const { error } = await client().from("circles").update({ avatar_path: avatarPath }).eq("id", circleId);
  if (error) throw error;
}

export async function updateCircleCover(circleId: string, coverPath: string) {
  const { error } = await client().from("circles").update({ cover_path: coverPath }).eq("id", circleId);
  if (error) throw error;
}

export async function setCircleMemberRole(circleId: string, userId: string, role: "member" | "moderator") {
  const { error } = await client().rpc("set_circle_member_role", { p_circle_id: circleId, p_user_id: userId, p_role: role });
  if (error) throw error;
}

export async function updateCircleJourney(
  id: string,
  input: {
    title: string;
    goal: string;
    description: string;
    durationDays: number | null;
    startAt: string;
    endAt: string | null;
    routinePolicy: "required" | "recommended" | "open";
    routineIds: string[];
    coverPath?: string | null;
    status?: "scheduled" | "active";
  },
) {
  const db = client();
  const { data, error } = await db
    .from("circle_journeys")
    .update({
      title: input.title.trim(),
      goal: input.goal.trim() || null,
      description: input.description.trim() || null,
      target_type: input.durationDays ? "date" : "none",
      target_value: input.durationDays,
      start_at: input.startAt,
      end_at: input.endAt,
      routine_policy: input.routinePolicy,
      linked_circle_routine_id: input.routineIds[0] ?? null,
      ...(input.coverPath !== undefined ? { cover_path: input.coverPath } : {}),
      ...(input.status ? { status: input.status } : {}),
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .select("id");
  if (error) throw error;
  if (!data?.length) throw new Error("You do not have permission to change this.");
  const { error: unlinkError } = await db.from("circle_journey_routines").delete().eq("circle_journey_id", id);
  if (unlinkError) throw unlinkError;
  if (input.routineIds.length) {
    const { error: linkError } = await db
      .from("circle_journey_routines")
      .insert(input.routineIds.map((routineId, index) => ({ circle_journey_id: id, circle_routine_id: routineId, sort_order: index })));
    if (linkError) throw linkError;
  }
}
