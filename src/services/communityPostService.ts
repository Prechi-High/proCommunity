/**
 * Community Post Service for Unmask Ask a Question & Share Experience features.
 * Handles server-side validation, 5 tag types (product, routine, circle, journey, user),
 * skin type privacy snapshots, routine ownership, medical claim moderation, status transitions, and events.
 */

export type PostType = "question" | "experience";
export type PostStatus = "draft" | "published" | "under_review" | "hidden" | "removed";
export type TagType = "product" | "routine" | "circle" | "journey" | "user" | "skin_type";

export interface PostTagItem {
  type: TagType;
  targetId: string;
  label?: string;
  usageDuration?: string; // e.g. "Used 21 days"
}

export type PostTag = PostTagItem;

export interface CommunityPostRecord {
  id: string;
  type: PostType;
  authorId: string;
  authorName: string;
  authorAvatar?: string;
  body: string;
  status: PostStatus;
  tags: PostTagItem[];
  skinTypeSnapshot?: string | null;
  createdAt: string;
  updatedAt: string;
  publishedAt?: string | null;
  helpfulCount: number;
  answersCount: number;
  reactionsCount: number;
  answers: PostAnswerRecord[];
  reactions: PostReactionRecord[];
}

export interface PostAnswerRecord {
  id: string;
  postId: string;
  authorId: string;
  authorName: string;
  authorAvatar?: string;
  body: string;
  isAuthor: boolean; // question author's reply labeled "Author" and does not count toward answer count
  createdAt: string;
}

export interface PostReactionRecord {
  id: string;
  postId: string;
  userId: string;
  emoji: string;
  createdAt: string;
}

export const ALLOWED_STATUS_TRANSITIONS: Record<PostStatus, PostStatus[]> = {
  draft: ["published", "under_review", "removed"],
  published: ["hidden", "removed"],
  under_review: ["published", "removed", "hidden"],
  hidden: ["published", "removed"],
  removed: [],
};

export function validateStatusTransition(current: PostStatus, next: PostStatus): boolean {
  if (current === next) return true;
  const allowed = ALLOWED_STATUS_TRANSITIONS[current] || [];
  return allowed.includes(next);
}

export function detectMedicalClaims(text: string): boolean {
  const medicalRegex = /cure|heal|treat psoriasis|prescription strength|fda approved|doctor diagnosed|remission|cured|heals acne instantly/i;
  return medicalRegex.test(text);
}

type EventCallback = (event: string, payload: any) => void;
const eventListeners: EventCallback[] = [];

export function emitPostEvent(event: string, payload: any) {
  console.log(`[Event Emitted] ${event}`, payload);
  eventListeners.forEach((fn) => {
    try {
      fn(event, payload);
    } catch (e) {
      console.error("Event listener error", e);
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

export function createCommunityPost(params: {
  type: PostType;
  authorId: string;
  authorName: string;
  authorAvatar?: string;
  body: string;
  tags?: PostTagItem[];
  skinType?: string;
  optInSkinType?: boolean;
  followedRoutineIds: string[];
  routineVisibilityMap: Record<string, boolean>; // routineId -> isPrivate
  productCountLimit?: number; // default 5
}): { post?: CommunityPostRecord; error?: string; warning?: string } {
  const {
    type,
    authorId,
    authorName,
    authorAvatar,
    body,
    tags = [],
    skinType,
    optInSkinType = false,
    followedRoutineIds,
    routineVisibilityMap,
    productCountLimit = 5,
  } = params;

  if (!body || body.trim().length < 10) {
    return { error: "Post body must be at least 10 characters long." };
  }
  if (body.length > 280) {
    return { error: "Post body cannot exceed 280 characters." };
  }

  // 1. Product limit check (max 5)
  const productTags = tags.filter((t) => t.type === "product");
  if (productTags.length > productCountLimit) {
    return { error: `You can attach a maximum of ${productCountLimit} products per post.` };
  }

  // 2. Routine ownership & privacy validation
  for (const tag of tags) {
    if (tag.type === "routine") {
      if (!followedRoutineIds.includes(tag.targetId)) {
        return { error: "Routine ownership validation failed: You can only attach routines you follow or saved." };
      }
      if (routineVisibilityMap[tag.targetId]) {
        return { error: "Routine privacy validation failed: Cannot attach a private routine." };
      }
    }
    if (tag.type === "journey") {
      if (routineVisibilityMap[`journey:${tag.targetId}`]) {
        return { error: "Journey privacy validation failed: Cannot attach a private journey." };
      }
    }
  }

  // 3. Medical claims check
  const hasMedical = detectMedicalClaims(body);
  const status: PostStatus = hasMedical ? "under_review" : "published";

  // 4. Skin type snapshot
  const skinTypeSnapshot = optInSkinType && skinType ? skinType : null;

  const now = new Date().toISOString();
  const post: CommunityPostRecord = {
    id: `post_${Math.random().toString(36).substring(2, 9)}`,
    type,
    authorId,
    authorName,
    authorAvatar,
    body: body.trim(),
    status,
    tags: skinTypeSnapshot && optInSkinType ? [...tags, { type: "skin_type", targetId: skinTypeSnapshot, label: skinTypeSnapshot }] : tags,
    skinTypeSnapshot,
    createdAt: now,
    updatedAt: now,
    publishedAt: status === "published" ? now : null,
    helpfulCount: 0,
    answersCount: 0,
    reactionsCount: 0,
    answers: [],
    reactions: [],
  };

  emitPostEvent("post_created", { postId: post.id, type: post.type, authorId });
  if (status === "published") {
    emitPostEvent("post_published", { postId: post.id });
  } else if (status === "under_review") {
    emitPostEvent("post_moderated", { postId: post.id, reason: "medical_claim_detected" });
  }

  tags.forEach((t) => {
    emitPostEvent("tag_attached", { postId: post.id, tagType: t.type, targetId: t.targetId });
  });

  const warning = hasMedical
    ? "Notice: Your post contains language that appears to make medical treatment or diagnosis claims. It has been set to Under Review and is currently visible only to you and administrators."
    : undefined;

  return { post, warning };
}
