/**
 * Shared community-post rules. The UI uses these for labels and checks;
 * the database RPCs enforce the same rules on every write.
 */

export type PostType = "question" | "experience";
export type PostStatus = "draft" | "published" | "under_review" | "hidden" | "removed";
export type TagType = "product" | "routine" | "circle" | "journey" | "user" | "skin_type";
export type SearchTagType = Exclude<TagType, "skin_type">;

export const PRODUCT_TAG_LIMIT = 5;
export const PRODUCT_TAG_LIMIT_MESSAGE = "You can tag up to 5 products.";
export const POST_BODY_MIN = 10;
export const POST_BODY_MAX = 1000;
export const POST_BODY_LIMIT_MESSAGE = "Posts can be up to 1,000 characters.";
export const POST_BODY_MIN_HINT = "Add at least 10 characters.";
export const TAG_THUMB_PX = 32;
export const INLINE_TAG_THUMB_PX = 16;
export const TAG_TOKEN_RE = /\{\{tag:(\d+)\}\}/g;

export const ALLOWED_STATUS_TRANSITIONS: Record<PostStatus, PostStatus[]> = {
  draft: ["published", "under_review", "removed"],
  published: ["hidden", "removed"],
  under_review: ["published", "removed", "hidden"],
  hidden: ["published", "removed"],
  removed: [],
};

export function validateStatusTransition(current: PostStatus, next: PostStatus): boolean {
  if (current === next) return true;
  return (ALLOWED_STATUS_TRANSITIONS[current] || []).includes(next);
}

const MEDICAL_CLAIM_RE =
  /\b(cures?|heals?|treats?|treatment for|diagnos(?:e|es|ed|is)|prescription(?:\s+strength)?|remission)\b/i;

export function detectMedicalClaims(text: string): boolean {
  return MEDICAL_CLAIM_RE.test(text || "");
}

export function productHandle(name: string): string {
  const words = (name || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length >= 2) return `@${words[0]}${words[1]}`;
  if (words.length === 1) return `@${words[0]}`;
  return "@product";
}

export function circleHandle(name: string): string {
  const trimmed = (name || "").trim();
  return trimmed ? `@${trimmed}` : "@circle";
}

export function userHandle(handle: string): string {
  const clean = (handle || "").replace(/^@/, "").trim();
  return clean ? `@${clean}` : "@user";
}

export function tagDisplayLabel(tag: {
  type: TagType;
  available?: boolean;
  name?: string | null;
  handle?: string | null;
  skinType?: string | null;
}): string {
  if (tag.available === false) return "Unavailable";
  switch (tag.type) {
    case "product":
      return tag.handle ? userHandle(tag.handle) : productHandle(tag.name || "");
    case "routine":
      return "@myroutines";
    case "journey":
      return "@myjourneys";
    case "circle":
      return circleHandle(tag.name || "");
    case "user":
      return userHandle(tag.handle || tag.name || "");
    case "skin_type":
      return "@skintype";
    default:
      return "Unavailable";
  }
}

export function visibleBodyLength(plainText: string, labels: string[]): number {
  let length = plainText.length;
  for (const label of labels) length += label.length;
  return length;
}

export function serializeComposeBody(
  segments: Array<{ kind: "text"; value: string } | { kind: "tag"; index: number }>,
): string {
  return segments
    .map((segment) => (segment.kind === "text" ? segment.value : `{{tag:${segment.index}}}`))
    .join("");
}

export function parseComposeBody(body: string): Array<{ kind: "text"; value: string } | { kind: "tag"; index: number }> {
  const segments: Array<{ kind: "text"; value: string } | { kind: "tag"; index: number }> = [];
  const re = new RegExp(TAG_TOKEN_RE.source, "g");
  let last = 0;
  let match: RegExpExecArray | null;
  while ((match = re.exec(body))) {
    if (match.index > last) segments.push({ kind: "text", value: body.slice(last, match.index) });
    segments.push({ kind: "tag", index: Number(match[1]) });
    last = match.index + match[0].length;
  }
  if (last < body.length) segments.push({ kind: "text", value: body.slice(last) });
  if (segments.length === 0) segments.push({ kind: "text", value: "" });
  return segments;
}

export function plainTextFromBody(body: string): string {
  return (body || "").replace(TAG_TOKEN_RE, "");
}

export function visibleComposeLength(body: string, labels: string[]): number {
  return visibleBodyLength(plainTextFromBody(body), labels);
}

export function trimComposeBodyToLimit(body: string, labels: string[], max = POST_BODY_MAX): string {
  const segments = parseComposeBody(body);
  let used = 0;
  let out = "";
  for (const segment of segments) {
    if (segment.kind === "tag") {
      const label = labels[segment.index] ?? "";
      if (used + label.length > max) break;
      used += label.length;
      out += `{{tag:${segment.index}}}`;
      continue;
    }
    const room = max - used;
    if (room <= 0) break;
    const piece = segment.value.slice(0, room);
    used += piece.length;
    out += piece;
    if (piece.length < segment.value.length) break;
  }
  return out;
}

export function clampComposeChange(
  previous: string,
  next: string,
  labels: string[],
  source: "input" | "paste",
): { body: string; limited: boolean } {
  if (visibleComposeLength(next, labels) <= POST_BODY_MAX) {
    return { body: next, limited: false };
  }
  if (source === "paste") {
    const trimmed = trimComposeBodyToLimit(next, labels, POST_BODY_MAX);
    return { body: trimmed || previous, limited: true };
  }
  return { body: previous, limited: true };
}

export function insertTagTokens(body: string, caret: number, startIndex: number, count: number): { body: string; caret: number } {
  const safeCaret = Math.max(0, Math.min(caret, body.length));
  const beforeRaw = body.slice(0, safeCaret).replace(/@$/, "");
  const after = body.slice(safeCaret);
  const tokens = Array.from({ length: count }, (_, index) => `{{tag:${startIndex + index}}}`).join(" ");
  const prefix = beforeRaw && !/\s$/.test(beforeRaw) ? `${beforeRaw} ` : beforeRaw;
  const suffix = after && !/^\s/.test(after) ? ` ${after}` : after;
  const next = `${prefix}${tokens}${suffix}`;
  return { body: next, caret: prefix.length + tokens.length };
}

export function composeBodyForSave(
  body: string,
  tags: Array<{ type: string }>,
  shareSkinType: boolean,
): string {
  const keep = new Map<number, number>();
  let nextIndex = 0;
  tags.forEach((tag, index) => {
    if (tag.type !== "skin_type") {
      keep.set(index, nextIndex);
      nextIndex += 1;
    }
  });
  let out = "";
  for (const segment of parseComposeBody(body)) {
    if (segment.kind === "text") out += segment.value;
    else if (keep.has(segment.index)) out += `{{tag:${keep.get(segment.index)}}}`;
  }
  out = out.replace(/[ \t]{2,}/g, " ").trim();
  if (shareSkinType) out = `${out} {{tag:${nextIndex}}}`.trim();
  return out;
}

export function removeTagToken(body: string, removeIndex: number): string {
  const next = (body || "").replace(new RegExp(`\\{\\{tag:${removeIndex}\\}\\}`, "g"), "");
  return next.replace(TAG_TOKEN_RE, (_match, raw) => {
    const index = Number(raw);
    return `{{tag:${index > removeIndex ? index - 1 : index}}}`;
  });
}

export interface TagWriteInput {
  type: TagType;
  targetId: string;
  usageDuration?: string | null;
}

export interface WriteContext {
  followedRoutineIds: string[];
  privateRoutineIds: string[];
  publicJourneyIds?: string[];
  visibleCircleIds?: string[];
  knownProductIds?: string[];
  knownUserIds?: string[];
}

export function validatePostWrite(input: {
  body: string;
  tags?: TagWriteInput[];
  optInSkinType?: boolean;
  skinType?: string | null;
  context: WriteContext;
}): { ok: true; skinTypeSnapshot: string | null } | { ok: false; error: string } {
  const body = input.body ?? "";
  const plain = plainTextFromBody(body).trim();
  if (plain.length < POST_BODY_MIN) {
    return { ok: false, error: "Post body must be at least 10 characters long." };
  }
  if (plain.length > POST_BODY_MAX) {
    return { ok: false, error: POST_BODY_LIMIT_MESSAGE };
  }

  const tags = input.tags ?? [];
  const productTags = tags.filter((tag) => tag.type === "product");
  if (productTags.length > PRODUCT_TAG_LIMIT) {
    return { ok: false, error: PRODUCT_TAG_LIMIT_MESSAGE };
  }

  const seen = new Set<string>();
  for (const tag of tags) {
    if (!tag.targetId) return { ok: false, error: "Each tag must store a target ID." };
    const key = `${tag.type}:${tag.targetId}`;
    if (seen.has(key)) return { ok: false, error: "Duplicate tags are not allowed." };
    seen.add(key);

    if (tag.type === "routine") {
      if (!input.context.followedRoutineIds.includes(tag.targetId)) {
        return {
          ok: false,
          error: "Routine ownership validation failed: You can only attach routines you follow or saved.",
        };
      }
      if (input.context.privateRoutineIds.includes(tag.targetId)) {
        return { ok: false, error: "Routine privacy validation failed: Cannot attach a private routine." };
      }
    }
    if (tag.type === "journey" && input.context.publicJourneyIds) {
      if (!input.context.publicJourneyIds.includes(tag.targetId)) {
        return { ok: false, error: "Only published journeys can be attached." };
      }
    }
    if (tag.type === "circle" && input.context.visibleCircleIds) {
      if (!input.context.visibleCircleIds.includes(tag.targetId)) {
        return { ok: false, error: "That circle is not visible to you." };
      }
    }
    if (tag.type === "product" && input.context.knownProductIds) {
      if (!input.context.knownProductIds.includes(tag.targetId)) {
        return { ok: false, error: "Unknown product tag." };
      }
    }
    if (tag.type === "user" && input.context.knownUserIds) {
      if (!input.context.knownUserIds.includes(tag.targetId)) {
        return { ok: false, error: "Unknown user tag." };
      }
    }
    if (tag.type === "skin_type") {
      return { ok: false, error: "Skin type is attached only through the share option." };
    }
  }

  const optIn = input.optInSkinType === true;
  const skinTypeSnapshot = optIn && input.skinType ? String(input.skinType) : null;
  return { ok: true, skinTypeSnapshot };
}

export function publicPostProjection<T extends { skinTypeSnapshot?: string | null; shareSkinType?: boolean }>(
  post: T,
): Omit<T, "skinTypeSnapshot"> & { skinTypeSnapshot: string | null } {
  const shared = post.shareSkinType === true && !!post.skinTypeSnapshot;
  return {
    ...post,
    skinTypeSnapshot: shared ? post.skinTypeSnapshot ?? null : null,
  };
}

export function isPubliclyVisible(status: PostStatus): boolean {
  return status === "published";
}

export function formatComposeCount(count: number): string {
  return Math.max(0, count).toLocaleString("en-US");
}

export function keepConfirmedSearchHits<T extends { id: string; name: string; subtitle: string; handle?: string | null; thumbnailUrl?: string | null }>(
  selectedIds: string[],
  hits: T[],
  previous: Array<{ targetId: string; name?: string | null; handle?: string | null; subtitle?: string | null; thumbnailUrl?: string | null; searchName?: string | null; label?: string | null }>,
): T[] {
  return selectedIds.flatMap((id) => {
    const hit = hits.find((row) => row.id === id);
    if (hit) return [hit];
    const prior = previous.find((row) => row.targetId === id);
    if (!prior) return [];
    return [{
      id,
      name: prior.searchName || prior.name || prior.label || "Attachment",
      handle: prior.handle,
      subtitle: prior.subtitle || "",
      thumbnailUrl: prior.thumbnailUrl,
    } as T];
  });
}

export function paginateFeed<T>(items: T[], page: number, pageSize: number): { items: T[]; hasMore: boolean } {
  if (!items.length) return { items: [], hasMore: false };
  const safePage = Math.max(1, page);
  const start = (safePage - 1) * pageSize;
  const end = start + pageSize;
  return { items: items.slice(start, end), hasMore: end < items.length };
}

export function searchByName<T extends { name: string }>(items: T[], query: string): T[] {
  const q = query.trim().toLowerCase();
  if (!q) return items;
  return items.filter((item) => item.name.toLowerCase().includes(q));
}

export function resolveUnavailable(entity: {
  deleted?: boolean;
  hidden?: boolean;
  private?: boolean;
} | null): boolean {
  return !entity || !!entity.deleted || !!entity.hidden || !!entity.private;
}

export function answerCountsTowardTotal(answerAuthorId: string, postAuthorId: string): boolean {
  return answerAuthorId !== postAuthorId;
}

export function sharedSkinChip(skinType?: string | null): string {
  const raw = (skinType || "").replace(/\s+skin$/i, "").trim();
  if (!raw || raw.toLowerCase() === "unknown") return "Skin type (Shared)";
  const label = raw.charAt(0).toUpperCase() + raw.slice(1).toLowerCase();
  return `${label} (Shared)`;
}

export function usedDurationChip(duration?: string | null): string | null {
  if (!duration || !duration.trim()) return null;
  const value = duration.trim();
  return /^used\s/i.test(value) ? value : `Used ${value}`;
}

export type HomeFeedTab = "for_you" | "following" | "circles";

export function formatPostTimeAgo(iso?: string | null, nowMs = Date.now()): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const diffMs = Math.max(0, nowMs - date.getTime());
  const minutes = Math.floor(diffMs / 60_000);
  if (minutes < 1) return "now";
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return `${hours}h`;
  const days = Math.floor(hours / 24);
  if (days < 14) return `${days}d`;
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export function postAudienceLabel(visibility?: string | null): string {
  if (visibility === "private" || visibility === "followers" || visibility === "circle_only") return "Private";
  return "Public";
}

export function feedSkinMetaLabel(postType: "question" | "experience", skinType?: string | null): string {
  if (postType === "experience") return sharedSkinChip(skinType);
  const raw = (skinType || "").replace(/\s+skin$/i, "").trim();
  if (!raw || raw.toLowerCase() === "unknown") return "Skin type";
  const label = raw.charAt(0).toUpperCase() + raw.slice(1).toLowerCase();
  return /skin$/i.test(raw) ? label : `${label} Skin`;
}

export function filterCommunityPostsForHomeTab<
  T extends { authorId: string; tags: Array<{ type: string }> },
>(posts: T[], tab: HomeFeedTab, followedCreators: Record<string, boolean>): T[] {
  if (tab === "following") return posts.filter((post) => !!followedCreators[post.authorId]);
  if (tab === "circles") return posts.filter((post) => post.tags.some((tag) => tag.type === "circle"));
  return posts;
}

export function routineCardSummary(stepCount: number, periods: string[]): string {
  const unique = Array.from(new Set(periods.filter(Boolean)));
  const periodLabel = unique.length ? unique.join(" + ") : "Daily";
  return `${stepCount} step${stepCount === 1 ? "" : "s"} · ${periodLabel}`;
}

export function journeyWeekLabel(currentWeek: number, totalWeeks: number | null | undefined): string {
  if (totalWeeks && totalWeeks > 0) return `Week ${Math.max(1, currentWeek)} of ${totalWeeks}`;
  return "Journey in progress";
}

export const SEARCH_PLACEHOLDERS: Record<SearchTagType, string> = {
  product: "Search products",
  routine: "Search routines",
  circle: "Search circles",
  journey: "Search journeys",
  user: "Search users",
};

export const TAG_MENU_OPTIONS: Array<{ type: SearchTagType; label: string }> = [
  { type: "product", label: "Products" },
  { type: "routine", label: "Routines" },
  { type: "circle", label: "Circles" },
  { type: "journey", label: "Journey" },
  { type: "user", label: "Other Users" },
];
