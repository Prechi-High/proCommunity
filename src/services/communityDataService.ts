import { getPublicProfiles } from "@/services/publicProfiles";
import { isUuidId } from "@/lib/circleCompat";
import { supabase } from "@/services/authClient";
import { publishMoment } from "@/services/momentService";
import type { CommunityQuestion, PulseMoment } from "@/types/unmask";

type MediaRow = { moment_id: string; storage_path: string; media_type?: string; sort_order?: number };

function mapQuestion(row: Record<string, any>): CommunityQuestion {
  return {
    id: String(row.id),
    author: String(row.author_name ?? ""),
    authorId: String(row.user_id ?? ""),
    authorAvatar: undefined,
    title: String(row.body ?? ""),
    body: String(row.body ?? ""),
    productId: row.product_id ?? undefined,
    routineId: row.routine_id ?? undefined,
    journeyId: row.journey_id ?? undefined,
    journeyTitle: row.journey_title ?? undefined,
    skinType: row.skin_type ?? undefined,
    context: row.context ?? undefined,
    category: "Skincare",
    helpful: 0,
    answersCountLabel: 0,
    views: 0,
    createdAt: row.created_at ? new Date(row.created_at).toLocaleDateString() : "",
    answers: [],
  };
}

export async function loadPublicCommunityContent(viewerId?: string | null) {
  if (!supabase) return { moments: [] as PulseMoment[], questions: [] as CommunityQuestion[] };

  const [moments, questionsResult] = await Promise.all([
    listPublicMoments(viewerId).catch((error) => {
      console.error("Could not load public moments.", error);
      return [] as PulseMoment[];
    }),
    supabase
      .from("unmask_questions")
      .select("id,user_id,author_name,product_id,routine_id,journey_id,body,context,created_at,moderation_status,skin_type")
      .eq("moderation_status", "visible")
      .order("created_at", { ascending: false })
      .limit(100),
  ]);

  if (questionsResult.error) console.error("Could not load public questions.", questionsResult.error);

  return {
    moments,
    questions: (questionsResult.data ?? []).map(mapQuestion),
  };
}

export async function createMoment(input: {
  userId: string;
  authorName: string;
  authorHandle: string;
  authorAvatar?: string;
  caption: string;
  momentBeat: string;
  media: string;
  productId?: string;
  routineId?: string;
  journeyId?: string;
  circleId?: string;
  skinType?: string;
  timeline?: string;
  occasion?: string;
  location?: string;
  taggedPeople?: string[];
  slides?: string[];
  sound?: string;
  kind?: PulseMoment["kind"];
  mediaFiles?: File[];
}): Promise<PulseMoment> {
  // Keep the original File objects when the composer has them. This is important
  // for camera recordings: converting a blob URL back into a File with fetch()
  // can fail or become unnecessarily expensive on mobile browsers.
  const sources = [input.media, ...(input.slides ?? []).filter((slide) => slide !== input.media), input.sound].filter(
    (source): source is string => Boolean(source),
  );
  const files =
    input.mediaFiles && input.mediaFiles.length > 0
      ? input.mediaFiles
      : await Promise.all(sources.map((source, index) => toMediaFile(source, index)));
  const uuid = (value?: string) => (value && isUuidId(value) ? value : null);
  const circleId = uuid(input.circleId);
  const published = await publishMoment({
    body: input.caption,
    visibility: circleId ? "circle" : "public",
    circleId,
    journeyId: uuid(input.journeyId),
    routineId: uuid(input.routineId),
    productId: uuid(input.productId),
    styles: input.momentBeat.trim() ? [`beat:${input.momentBeat.trim()}`] : [],
    files,
  });
  return {
    id: published.id,
    name: input.authorName,
    creatorId: input.userId,
    face: input.authorAvatar ?? "",
    media: input.media,
    mediaType: published.mediaType,
    caption: input.caption,
    kind: input.kind ?? "moment",
    productId: input.productId,
    routineId: input.routineId,
    journeyId: input.journeyId,
    circleId: input.circleId,
    momentBeat: input.momentBeat,
    timeline: input.timeline,
    skinType: input.skinType,
    occasion: input.occasion,
    location: input.location,
    taggedPeople: input.taggedPeople ?? [],
    slides: input.slides ?? [],
    soundUrl: input.sound,
    likes: 0,
    comments: 0,
    thread: [],
    verified: true,
    timeLabel: "Now",
    isYours: true,
  };
}

async function toMediaFile(source: string, index: number): Promise<File> {
  const blob = await (await fetch(source)).blob();
  const extension = blob.type.split("/")[1]?.split(";")[0]?.replace("jpeg", "jpg") || "bin";
  return new File([blob], `moment-${index}.${extension}`, { type: blob.type });
}

async function signMedia(paths: string[]) {
  if (!supabase || paths.length === 0) return new Map<string, string>();
  const { data: signed } = await supabase.storage.from("circle-media").createSignedUrls(paths, 60 * 60);
  return new Map((signed ?? []).filter((item) => item.path && item.signedUrl).map((item) => [String(item.path), String(item.signedUrl)]));
}

async function mapMomentRows(
  rows: Array<Record<string, unknown>>,
  viewerId?: string | null,
): Promise<PulseMoment[]> {
  if (!supabase || rows.length === 0) return [];
  const ids = rows.map((row) => String(row.id));
  const [profileById, mediaResult, reactionResult, commentResult] = await Promise.all([
    getPublicProfiles(supabase, rows.map((row) => String(row.author_id))),
    supabase.from("moment_media").select("moment_id,storage_path,media_type,sort_order").in("moment_id", ids).order("sort_order"),
    supabase.from("moment_reactions").select("moment_id, kind").in("moment_id", ids),
    supabase.from("moment_comments").select("moment_id").in("moment_id", ids).eq("status", "published"),
  ]);
  const media = (mediaResult.data ?? []) as MediaRow[];
  const urlByPath = await signMedia(media.map((item) => String(item.storage_path)));
  const likes = new Map<string, number>();
  const reposts = new Map<string, number>();
  for (const row of reactionResult.data ?? []) {
    const id = String(row.moment_id);
    if (row.kind === "like") likes.set(id, (likes.get(id) ?? 0) + 1);
    if (row.kind === "repost") reposts.set(id, (reposts.get(id) ?? 0) + 1);
  }
  const comments = new Map<string, number>();
  for (const row of commentResult.data ?? []) {
    const id = String(row.moment_id);
    comments.set(id, (comments.get(id) ?? 0) + 1);
  }
  return rows.map((row) => {
    const id = String(row.id);
    const items = media.filter((item) => item.moment_id === id);
    const visual = items.filter((item) => item.media_type !== "audio");
    const sound = items.find((item) => item.media_type === "audio");
    const urls = visual.map((item) => urlByPath.get(String(item.storage_path)) ?? "").filter(Boolean);
    const profile = profileById.get(String(row.author_id));
    return {
      id,
      name: profile?.displayName ?? "Member",
      creatorId: String(row.author_id),
      face: profile?.avatarUrl ?? "",
      media: urls[0] ?? (sound ? urlByPath.get(String(sound.storage_path)) ?? "" : ""),
      mediaType: visual[0]?.media_type === "video" || visual[0]?.media_type === "image" || visual[0]?.media_type === "audio"
        ? visual[0].media_type
        : sound
          ? "audio"
          : undefined,
      momentBeat: Array.isArray(row.styles) ? String(row.styles.find((item) => String(item).startsWith("beat:")) ?? "").slice(5).trim() || undefined : undefined,
      caption: String(row.body ?? ""),
      kind: "moment",
      productId: (row.product_id as string | null) ?? undefined,
      routineId: (row.routine_id as string | null) ?? undefined,
      journeyId: (row.journey_id as string | null) ?? undefined,
      circleId: (row.circle_id as string | null) ?? undefined,
      taggedPeople: [],
      slides: urls.slice(1),
      soundUrl: sound ? urlByPath.get(String(sound.storage_path)) : undefined,
      likes: likes.get(id) ?? 0,
      comments: comments.get(id) ?? 0,
      reposts: reposts.get(id) ?? 0,
      thread: [],
      verified: true,
      timeLabel: row.created_at ? new Date(String(row.created_at)).toLocaleDateString() : "",
      isYours: Boolean(viewerId && viewerId === row.author_id),
    } satisfies PulseMoment;
  });
}

export async function loadMomentById(momentId: string, viewerId?: string | null): Promise<PulseMoment | null> {
  if (!supabase || !isUuidId(momentId)) return null;
  const { data, error } = await supabase
    .from("moments")
    .select("id,author_id,circle_id,journey_id,routine_id,product_id,body,styles,created_at,visibility,status")
    .eq("id", momentId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const [moment] = await mapMomentRows([data as Record<string, unknown>], viewerId);
  return moment ?? null;
}

async function listPublicMoments(viewerId?: string | null): Promise<PulseMoment[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("moments")
    .select("id,author_id,circle_id,journey_id,routine_id,product_id,body,styles,created_at")
    .eq("visibility", "public")
    .eq("status", "published")
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) throw error;
  return mapMomentRows((data ?? []) as Array<Record<string, unknown>>, viewerId);
}

export async function createQuestion(input: {
  userId: string;
  authorName: string;
  body: string;
  productId?: string;
  routineId?: string;
  journeyId?: string;
  skinType?: string;
  context?: string;
}) {
  if (!supabase) throw new Error("Supabase client is not initialized.");

  const { data, error } = await supabase
    .from("unmask_questions")
    .insert({
      user_id: input.userId,
      author_name: input.authorName,
      product_id: input.productId || null,
      routine_id: input.routineId || null,
      journey_id: input.journeyId || null,
      body: input.body,
      context: input.context || null,
      moderation_status: "visible",
      skin_type: input.skinType || null,
      audience: "community",
    })
    .select("id,user_id,author_name,product_id,routine_id,journey_id,body,context,created_at,skin_type")
    .single();

  if (error) throw error;
  return mapQuestion(data);
}
