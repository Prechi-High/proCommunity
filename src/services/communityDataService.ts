import { isUuidId } from "@/lib/circleCompat";
import { supabase } from "@/services/authClient";
import { publishMoment } from "@/services/momentService";
import type { CommunityQuestion, PulseMoment } from "@/types/unmask";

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

export async function loadPublicCommunityContent() {
  if (!supabase) return { moments: [] as PulseMoment[], questions: [] as CommunityQuestion[] };

  const [moments, questionsResult] = await Promise.all([
    listPublicMoments().catch((error) => {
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
  kind?: PulseMoment["kind"];
}): Promise<PulseMoment> {
  const sources = [input.media, ...(input.slides ?? []).filter((slide) => slide !== input.media)].filter(Boolean);
  const files = await Promise.all(sources.map(toMediaFile));
  const uuid = (value?: string) => (value && isUuidId(value) ? value : null);
  const circleId = uuid(input.circleId);
  const id = await publishMoment({
    body: input.caption,
    visibility: circleId ? "circle" : "public",
    circleId,
    journeyId: uuid(input.journeyId),
    routineId: uuid(input.routineId),
    productId: uuid(input.productId),
    files,
  });
  return {
    id,
    name: input.authorName,
    creatorId: input.userId,
    face: input.authorAvatar ?? "",
    media: input.media,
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

async function listPublicMoments(): Promise<PulseMoment[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("moments")
    .select("id,author_id,circle_id,journey_id,routine_id,product_id,body,created_at")
    .eq("visibility", "public")
    .eq("status", "published")
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) throw error;
  const rows = data ?? [];
  if (rows.length === 0) return [];
  const [{ data: profiles }, { data: media }] = await Promise.all([
    supabase.from("profiles").select("id,display_name,avatar_url").in("id", [...new Set(rows.map((row) => row.author_id))]),
    supabase.from("moment_media").select("moment_id,storage_path,sort_order").in("moment_id", rows.map((row) => row.id)).order("sort_order"),
  ]);
  const paths = (media ?? []).map((item) => String(item.storage_path));
  const { data: signed } = paths.length
    ? await supabase.storage.from("circle-media").createSignedUrls(paths, 60 * 60)
    : { data: [] as Array<{ path: string | null; signedUrl: string }> };
  const urlByPath = new Map((signed ?? []).map((item) => [item.path, item.signedUrl]));
  const profileById = new Map((profiles ?? []).map((profile) => [profile.id, profile]));
  return rows.map((row) => {
    const urls = (media ?? [])
      .filter((item) => item.moment_id === row.id)
      .map((item) => urlByPath.get(String(item.storage_path)) ?? "")
      .filter(Boolean);
    const profile = profileById.get(row.author_id);
    return {
      id: String(row.id),
      name: profile?.display_name || "Member",
      creatorId: String(row.author_id),
      face: profile?.avatar_url ?? "",
      media: urls[0] ?? "",
      caption: row.body ?? "",
      kind: "moment",
      productId: row.product_id ?? undefined,
      routineId: row.routine_id ?? undefined,
      journeyId: row.journey_id ?? undefined,
      circleId: row.circle_id ?? undefined,
      taggedPeople: [],
      slides: urls.slice(1),
      likes: 0,
      comments: 0,
      thread: [],
      verified: true,
      timeLabel: new Date(row.created_at).toLocaleDateString(),
      isYours: false,
    } satisfies PulseMoment;
  });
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
