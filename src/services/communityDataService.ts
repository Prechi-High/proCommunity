import { supabase } from "@/services/authClient";
import type { CommunityQuestion, PulseMoment } from "@/types/unmask";

function mapMoment(row: Record<string, any>): PulseMoment {
  const createdAt = row.created_at ? new Date(row.created_at) : new Date();
  return {
    id: String(row.id),
    name: String(row.author_name ?? ""),
    creatorId: String(row.user_id ?? ""),
    face: String(row.author_avatar ?? ""),
    media: String(row.media_url ?? ""),
    caption: String(row.caption ?? ""),
    kind: (row.kind ?? "moment") as PulseMoment["kind"],
    productId: row.product_id ?? undefined,
    ritualId: row.ritual_id ?? undefined,
    journeyId: row.journey_id ?? undefined,
    circleId: row.circle_id ?? undefined,
    momentBeat: row.moment_beat ?? undefined,
    timeline: row.timeline ?? undefined,
    skinType: row.skin_type ?? undefined,
    occasion: row.occasion ?? undefined,
    location: row.location ?? undefined,
    taggedPeople: row.tagged_people ?? [],
    slides: row.slides ?? [],
    likes: 0,
    comments: 0,
    thread: [],
    verified: true,
    timeLabel: createdAt.toLocaleDateString(),
    isYours: false,
  };
}

function mapQuestion(row: Record<string, any>): CommunityQuestion {
  return {
    id: String(row.id),
    author: String(row.author_name ?? ""),
    authorId: String(row.user_id ?? ""),
    authorAvatar: undefined,
    title: String(row.body ?? ""),
    body: String(row.body ?? ""),
    productId: row.product_id ?? undefined,
    ritualId: row.routine_id ?? undefined,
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

  const [momentsResult, questionsResult] = await Promise.all([
    supabase
      .from("unmask_moments")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(100),
    supabase
      .from("unmask_questions")
      .select("id,user_id,author_name,product_id,routine_id,body,context,created_at,moderation_status,skin_type")
      .eq("moderation_status", "visible")
      .order("created_at", { ascending: false })
      .limit(100),
  ]);

  if (momentsResult.error) throw momentsResult.error;
  if (questionsResult.error) throw questionsResult.error;

  return {
    moments: (momentsResult.data ?? []).map(mapMoment),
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
  ritualId?: string;
  journeyId?: string;
  circleId?: string;
  skinType?: string;
  timeline?: string;
  occasion?: string;
  location?: string;
  taggedPeople?: string[];
  slides?: string[];
  kind?: PulseMoment["kind"];
}) {
  if (!supabase) throw new Error("Supabase client is not initialized.");

  const { data, error } = await supabase
    .from("unmask_moments")
    .insert({
      user_id: input.userId,
      author_name: input.authorName,
      author_handle: input.authorHandle,
      author_avatar: input.authorAvatar || null,
      caption: input.caption,
      moment_beat: input.momentBeat,
      media_url: input.media,
      product_id: input.productId || null,
      ritual_id: input.ritualId || null,
      journey_id: input.journeyId || null,
      circle_id: input.circleId || null,
      skin_type: input.skinType || null,
      timeline: input.timeline || null,
      occasion: input.occasion || null,
      location: input.location || null,
      tagged_people: input.taggedPeople ?? [],
      slides: input.slides ?? [],
      kind: input.kind ?? "moment",
    })
    .select("*")
    .single();

  if (error) throw error;
  return mapMoment(data);
}

export async function createQuestion(input: {
  userId: string;
  authorName: string;
  body: string;
  productId?: string;
  ritualId?: string;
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
      routine_id: input.ritualId || null,
      body: input.body,
      context: input.context || null,
      moderation_status: "visible",
      skin_type: input.skinType || null,
      audience: "community",
    })
    .select("id,user_id,author_name,product_id,routine_id,body,context,created_at,skin_type")
    .single();

  if (error) throw error;
  return mapQuestion(data);
}
