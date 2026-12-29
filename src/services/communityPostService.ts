/**
 * Community Post Service for Unmask Ask a Question & Share Experience.
 * Persistence goes through SECURITY DEFINER RPCs so validation is not UI-only.
 */

import { supabase } from "@/services/authClient";
import { loadableProductImage } from "@/services/productImageUrl";
import {
  POST_BODY_LIMIT_MESSAGE,
  POST_BODY_MAX,
  detectMedicalClaims,
  plainTextFromBody,
  validatePostWrite,
  validateStatusTransition,
  type PostStatus,
  type PostType,
  type SearchTagType,
  type TagType,
  type TagWriteInput,
} from "@/services/communityPostRules";

export type {
  PostStatus,
  PostType,
  SearchTagType,
  TagType,
  TagWriteInput,
};
export {
  detectMedicalClaims,
  validateStatusTransition,
  ALLOWED_STATUS_TRANSITIONS,
} from "@/services/communityPostRules";

export interface ResolvedTag {
  type: TagType;
  targetId: string;
  available: boolean;
  label: string;
  name?: string | null;
  handle?: string | null;
  subtitle?: string | null;
  thumbnailUrl?: string | null;
  usageDuration?: string | null;
  stepCount?: number | null;
  periods?: string[];
  productThumbs?: string[];
  weekCurrent?: number | null;
  weekTotal?: number | null;
  memberCount?: number | null;
}

export interface CommunityPostRecord {
  id: string;
  type: PostType;
  authorId: string;
  authorName: string;
  authorHandle?: string;
  authorAvatar?: string;
  body: string;
  status: PostStatus;
  tags: ResolvedTag[];
  skinTypeSnapshot?: string | null;
  shareSkinType: boolean;
  createdAt: string;
  updatedAt: string;
  publishedAt?: string | null;
  answerCount: number;
  likeCount: number;
  shareCount: number;
  answers: PostAnswerRecord[];
  warning?: string | null;
}

export interface PostAnswerRecord {
  id: string;
  postId: string;
  authorId: string;
  authorName: string;
  authorAvatar?: string;
  body: string;
  isAuthor: boolean;
  usageDuration?: string | null;
  createdAt: string;
}

export interface TagSearchHit {
  id: string;
  name: string;
  subtitle: string;
  thumbnailUrl?: string | null;
  handle?: string | null;
}

export interface WritePostInput {
  postId?: string | null;
  type: PostType;
  body: string;
  tags: TagWriteInput[];
  shareSkinType?: boolean;
  publish?: boolean;
}

type EventCallback = (event: string, payload: unknown) => void;
const eventListeners: EventCallback[] = [];

export function emitPostEvent(event: string, payload: unknown) {
  eventListeners.forEach((fn) => {
    try {
      fn(event, payload);
    } catch (error) {
      console.error("Event listener error", error);
    }
  });
}

export function subscribeToPostEvents(cb: EventCallback) {
  eventListeners.push(cb);
  return () => {
    const idx = eventListeners.indexOf(cb);
    if (idx >= 0) eventListeners.splice(idx, 1);
  };
}

function client() {
  if (!supabase) throw new Error("Supabase client is not initialized.");
  return supabase;
}

function mapTag(row: Record<string, unknown>): ResolvedTag {
  return {
    type: row.type as TagType,
    targetId: String(row.targetId ?? row.target_id ?? ""),
    available: row.available !== false,
    label: String(row.label ?? "Unavailable"),
    name: (row.name as string | null) ?? null,
    handle: (row.handle as string | null) ?? null,
    subtitle: (row.subtitle as string | null) ?? null,
    thumbnailUrl: loadableProductImage((row.thumbnailUrl as string | null) ?? (row.thumbnail_url as string | null) ?? null),
    usageDuration: (row.usageDuration as string | null) ?? (row.usage_duration as string | null) ?? null,
    stepCount: row.stepCount != null ? Number(row.stepCount) : row.step_count != null ? Number(row.step_count) : null,
    periods: Array.isArray(row.periods) ? (row.periods as string[]) : [],
    productThumbs: (Array.isArray(row.productThumbs)
      ? (row.productThumbs as string[])
      : Array.isArray(row.product_thumbs)
        ? (row.product_thumbs as string[])
        : []
    )
      .map((url) => loadableProductImage(url))
      .filter((url): url is string => !!url),
    weekCurrent: row.weekCurrent != null ? Number(row.weekCurrent) : row.week_current != null ? Number(row.week_current) : null,
    weekTotal: row.weekTotal != null ? Number(row.weekTotal) : row.week_total != null ? Number(row.week_total) : null,
    memberCount: row.memberCount != null ? Number(row.memberCount) : row.member_count != null ? Number(row.member_count) : null,
  };
}

function mapAnswer(row: Record<string, unknown>): PostAnswerRecord {
  return {
    id: String(row.id),
    postId: String(row.postId ?? row.post_id ?? ""),
    authorId: String(row.authorId ?? row.author_id ?? ""),
    authorName: String(row.authorName ?? row.author_name ?? ""),
    authorAvatar: (row.authorAvatar as string | undefined) ?? (row.author_avatar as string | undefined),
    body: String(row.body ?? ""),
    isAuthor: Boolean(row.isAuthor ?? row.is_author),
    usageDuration: (row.usageDuration as string | null) ?? (row.usage_duration as string | null) ?? null,
    createdAt: String(row.createdAt ?? row.created_at ?? ""),
  };
}

export function mapCommunityPost(row: Record<string, unknown>): CommunityPostRecord {
  const tags = Array.isArray(row.tags) ? (row.tags as Record<string, unknown>[]).map(mapTag) : [];
  const answers = Array.isArray(row.answers) ? (row.answers as Record<string, unknown>[]).map(mapAnswer) : [];
  return {
    id: String(row.id),
    type: (row.type as PostType) || "question",
    authorId: String(row.authorId ?? row.author_id ?? ""),
    authorName: String(row.authorName ?? row.author_name ?? ""),
    authorHandle: (row.authorHandle as string | undefined) ?? (row.author_handle as string | undefined),
    authorAvatar: (row.authorAvatar as string | undefined) ?? (row.author_avatar as string | undefined),
    body: String(row.body ?? ""),
    status: (row.status as PostStatus) || "draft",
    tags,
    skinTypeSnapshot: (row.skinTypeSnapshot as string | null) ?? (row.skin_type_snapshot as string | null) ?? null,
    shareSkinType: Boolean(row.shareSkinType ?? row.share_skin_type),
    createdAt: String(row.createdAt ?? row.created_at ?? ""),
    updatedAt: String(row.updatedAt ?? row.updated_at ?? ""),
    publishedAt: (row.publishedAt as string | null) ?? (row.published_at as string | null) ?? null,
    answerCount: Number(row.answerCount ?? row.answer_count ?? 0),
    likeCount: Number(row.likeCount ?? row.like_count ?? 0),
    shareCount: Number(row.shareCount ?? row.share_count ?? 0),
    answers,
    warning: (row.warning as string | null) ?? null,
  };
}

async function rpc<T>(name: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await client().rpc(name, args);
  if (error) throw new Error(error.message);
  return data as T;
}

export async function saveCommunityPost(input: WritePostInput): Promise<CommunityPostRecord> {
  const plain = plainTextFromBody(input.body).trim();
  if (plain.length > POST_BODY_MAX) {
    throw new Error(POST_BODY_LIMIT_MESSAGE);
  }
  const data = await rpc<Record<string, unknown>>("save_community_post", {
    p_post_id: input.postId || null,
    p_type: input.type,
    p_body: input.body,
    p_tags: input.tags.filter((tag) => tag.type !== "skin_type").map((tag) => ({
      type: tag.type,
      target_id: tag.targetId,
      usage_duration: tag.usageDuration ?? null,
    })),
    p_share_skin_type: input.shareSkinType === true,
    p_publish: input.publish === true,
  });
  const post = mapCommunityPost(data);
  emitPostEvent(input.postId ? "post_edited" : "post_created", { postId: post.id, type: post.type });
  if (input.publish && post.status === "published") emitPostEvent("post_published", { postId: post.id });
  if (post.status === "under_review") emitPostEvent("post_moderated", { postId: post.id, reason: "medical_claim_detected" });
  input.tags.forEach((tag) => emitPostEvent("tag_attached", { postId: post.id, tagType: tag.type, targetId: tag.targetId }));
  return post;
}

export async function hideCommunityPost(postId: string): Promise<CommunityPostRecord> {
  const data = await rpc<Record<string, unknown>>("transition_community_post", {
    p_post_id: postId,
    p_next_status: "hidden",
  });
  emitPostEvent("post_moderated", { postId, status: "hidden" });
  return mapCommunityPost(data);
}

export async function answerCommunityPost(input: {
  postId: string;
  body: string;
  usageDuration?: string | null;
}): Promise<CommunityPostRecord> {
  const data = await rpc<Record<string, unknown>>("answer_community_post", {
    p_post_id: input.postId,
    p_body: input.body,
    p_usage_duration: input.usageDuration ?? null,
  });
  emitPostEvent("question_answered", { postId: input.postId });
  return mapCommunityPost(data);
}

export async function reactToCommunityPost(postId: string, kind: "like" | "share"): Promise<CommunityPostRecord> {
  const data = await rpc<Record<string, unknown>>("react_community_post", {
    p_post_id: postId,
    p_kind: kind,
  });
  emitPostEvent("experience_reacted", { postId, kind });
  return mapCommunityPost(data);
}

export async function fetchCommunityFeed(page = 1, pageSize = 10): Promise<{
  items: CommunityPostRecord[];
  hasMore: boolean;
}> {
  const data = await rpc<{ items?: Record<string, unknown>[]; hasMore?: boolean }>("fetch_community_feed", {
    p_page: page,
    p_page_size: pageSize,
  });
  return {
    items: (data.items ?? []).map(mapCommunityPost),
    hasMore: Boolean(data.hasMore),
  };
}

export async function fetchCommunityPost(postId: string): Promise<CommunityPostRecord | null> {
  const data = await rpc<Record<string, unknown> | null>("fetch_community_post", { p_post_id: postId });
  return data ? mapCommunityPost(data) : null;
}

export async function fetchProductCommunityPosts(productId: string): Promise<{
  posts: CommunityPostRecord[];
  routines: ResolvedTag[];
}> {
  const data = await rpc<{ posts?: Record<string, unknown>[]; routines?: Record<string, unknown>[] }>(
    "fetch_product_community_posts",
    { p_product_id: productId },
  );
  return {
    posts: (data.posts ?? []).map(mapCommunityPost),
    routines: (data.routines ?? []).map(mapTag),
  };
}

export async function fetchMyDrafts(): Promise<CommunityPostRecord[]> {
  const data = await rpc<Record<string, unknown>[]>("fetch_my_community_drafts", {});
  return (data ?? []).map(mapCommunityPost);
}

export async function searchTagTargets(
  type: SearchTagType,
  query: string,
  postText: string,
): Promise<TagSearchHit[]> {
  const data = await rpc<Record<string, unknown>[]>("search_community_tag_targets", {
    p_type: type,
    p_query: query,
    p_post_text: postText,
  });
  return (data ?? []).map((row) => ({
    id: String(row.id),
    name: String(row.name ?? ""),
    subtitle: String(row.subtitle ?? ""),
    thumbnailUrl: loadableProductImage((row.thumbnailUrl as string | null) ?? (row.thumbnail_url as string | null) ?? null),
    handle: (row.handle as string | null) ?? null,
  }));
}

export async function resolveTagPreview(type: TagType, targetId: string): Promise<ResolvedTag> {
  const data = await rpc<Record<string, unknown>>("resolve_community_tag", {
    p_type: type,
    p_target_id: targetId,
  });
  return mapTag(data);
}

/** Client-side write check used by tests and as a UX guard. Server RPCs remain authoritative. */
export function previewWriteValidation(input: {
  body: string;
  tags?: TagWriteInput[];
  optInSkinType?: boolean;
  skinType?: string | null;
  followedRoutineIds: string[];
  privateRoutineIds: string[];
}) {
  return validatePostWrite({
    body: input.body,
    tags: input.tags,
    optInSkinType: input.optInSkinType,
    skinType: input.skinType,
    context: {
      followedRoutineIds: input.followedRoutineIds,
      privateRoutineIds: input.privateRoutineIds,
    },
  });
}
