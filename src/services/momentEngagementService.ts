import { supabase } from "@/services/authClient";
import { getPublicProfiles } from "@/services/publicProfiles";
import { isUuidId } from "@/lib/circleCompat";
import type { VideoComment, VideoCommentReply } from "@/types/videoComments";

function client() {
  if (!supabase) throw new Error("Supabase client is not initialized.");
  return supabase;
}

export type MomentReactionKind = "like" | "save" | "repost";

export async function reactMoment(momentId: string, kind: MomentReactionKind) {
  const { data, error } = await client().rpc("react_moment", {
    p_moment_id: momentId,
    p_kind: kind,
  });
  if (error) throw new Error(error.message);
  const row = (data ?? {}) as { on?: boolean; likes?: number; saves?: number; reposts?: number };
  return {
    on: Boolean(row.on),
    likes: Number(row.likes ?? 0),
    saves: Number(row.saves ?? 0),
    reposts: Number(row.reposts ?? 0),
  };
}

export async function loadViewerMomentState(userId: string) {
  const liked: Record<string, boolean> = {};
  const saved: Record<string, boolean> = {};
  const reposted: Record<string, boolean> = {};
  const followed: Record<string, boolean> = {};
  const db = client();
  const [{ data: reactions }, { data: follows }] = await Promise.all([
    db.from("moment_reactions").select("moment_id, kind").eq("user_id", userId),
    db.from("profile_follows").select("followee_id").eq("follower_id", userId),
  ]);
  for (const row of reactions ?? []) {
    const id = String(row.moment_id);
    if (row.kind === "like") liked[id] = true;
    if (row.kind === "save") saved[id] = true;
    if (row.kind === "repost") reposted[id] = true;
  }
  for (const row of follows ?? []) followed[String(row.followee_id)] = true;
  return { liked, saved, reposted, followed };
}

export async function toggleProfileFollow(followeeId: string) {
  const { data, error } = await client().rpc("toggle_profile_follow", { p_followee_id: followeeId });
  if (error) throw new Error(error.message);
  const row = (data ?? {}) as { on?: boolean; followers?: number };
  return { on: Boolean(row.on), followers: Number(row.followers ?? 0) };
}

export async function loadFollowCounts(userId: string) {
  const db = client();
  const [{ count: followers }, { count: following }] = await Promise.all([
    db.from("profile_follows").select("follower_id", { count: "exact", head: true }).eq("followee_id", userId),
    db.from("profile_follows").select("followee_id", { count: "exact", head: true }).eq("follower_id", userId),
  ]);
  return { followers: followers ?? 0, following: following ?? 0 };
}

export async function loadMomentComments(momentId: string): Promise<VideoComment[]> {
  if (!isUuidId(momentId)) return [];
  const db = client();
  const { data, error } = await db
    .from("moment_comments")
    .select("id, author_id, parent_id, body, created_at")
    .eq("moment_id", momentId)
    .eq("status", "published")
    .order("created_at", { ascending: true });
  if (error) throw new Error(error.message);
  const rows = data ?? [];
  const ids = rows.map((row) => String(row.id));
  const [{ data: likes }, profiles] = await Promise.all([
    ids.length
      ? db.from("moment_comment_likes").select("comment_id, user_id").in("comment_id", ids)
      : Promise.resolve({ data: [] as Array<{ comment_id: string; user_id: string }> }),
    getPublicProfiles(db, rows.map((row) => String(row.author_id))),
  ]);
  const likesByComment = new Map<string, string[]>();
  for (const like of likes ?? []) {
    const list = likesByComment.get(String(like.comment_id)) ?? [];
    list.push(String(like.user_id));
    likesByComment.set(String(like.comment_id), list);
  }
  const replies = new Map<string, VideoCommentReply[]>();
  const roots: VideoComment[] = [];
  for (const row of rows) {
    const profile = profiles.get(String(row.author_id));
    const createdAt = new Date(String(row.created_at)).getTime();
    if (row.parent_id) {
      const parentId = String(row.parent_id);
      const list = replies.get(parentId) ?? [];
      list.push({
        id: String(row.id),
        parentId,
        videoId: momentId,
        authorId: String(row.author_id),
        authorName: profile?.displayName ?? "Member",
        text: String(row.body),
        createdAt,
        likedBy: likesByComment.get(String(row.id)) ?? [],
      });
      replies.set(parentId, list);
    } else {
      roots.push({
        id: String(row.id),
        videoId: momentId,
        authorId: String(row.author_id),
        authorName: profile?.displayName ?? "Member",
        text: String(row.body),
        createdAt,
        likedBy: likesByComment.get(String(row.id)) ?? [],
        replies: [],
      });
    }
  }
  return roots
    .map((comment) => ({ ...comment, replies: replies.get(comment.id) ?? [] }))
    .sort((a, b) => b.createdAt - a.createdAt);
}

export async function addMomentComment(momentId: string, body: string, parentId?: string) {
  const { data, error } = await client().rpc("add_moment_comment", {
    p_moment_id: momentId,
    p_body: body,
    p_parent_id: parentId ?? null,
  });
  if (error) throw new Error(error.message);
  return data as { id: string };
}

export async function toggleMomentCommentLike(commentId: string) {
  const { data, error } = await client().rpc("toggle_moment_comment_like", { p_comment_id: commentId });
  if (error) throw new Error(error.message);
  const row = (data ?? {}) as { on?: boolean; likes?: number };
  return { on: Boolean(row.on), likes: Number(row.likes ?? 0) };
}

export async function searchPublicProfiles(query: string) {
  const term = query.replace(/[%,()*\\]/g, " ").trim();
  if (term.length < 1) return [];
  const { data, error } = await client()
    .from("unmask_public_profiles")
    .select("user_id, display_name, handle, bio, avatar_url")
    .or(`display_name.ilike.%${term}%,handle.ilike.%${term}%`)
    .limit(20);
  if (error) throw new Error(error.message);
  return (data ?? []).map((row) => ({
    id: String(row.user_id),
    name: String(row.display_name || "Member"),
    handle: String(row.handle || ""),
    avatar: String(row.avatar_url || ""),
    headline: String(row.bio || ""),
  }));
}

export async function loadPublicProfileCard(userId: string) {
  const { data, error } = await client()
    .from("unmask_public_profiles")
    .select("user_id, display_name, handle, bio, avatar_url")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  return {
    id: String(data.user_id),
    name: String(data.display_name || "Member"),
    handle: String(data.handle || ""),
    avatar: String(data.avatar_url || ""),
    headline: String(data.bio || ""),
  };
}
