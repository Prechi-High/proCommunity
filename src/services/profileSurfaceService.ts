import { supabase } from "@/services/authClient";
import { mapCommunityPost, type CommunityPostRecord } from "@/services/communityPostService";

export type ProfileSurfaceStats = {
  following: number;
  followers: number;
  followersGained7d: number;
  helpful: number;
};

export type ProfileSurfacePayload = {
  available: boolean;
  isOwner: boolean;
  profile: {
    id: string;
    displayName: string;
    handle: string;
    avatarUrl: string | null;
  };
  stats: ProfileSurfaceStats;
  draftCount: number;
  posts: ProfileSurfacePost[];
  routines: Array<{ id: string; visibility: string }>;
  saved: Array<{ momentId: string; savedAt: string }>;
};

export type ProfileSurfacePost = CommunityPostRecord & {
  viewCount: number;
  profilePinnedAt: string | null;
};

function mapPostRow(row: Record<string, unknown>): ProfileSurfacePost {
  const mapped = mapCommunityPost(row);
  return {
    ...mapped,
    viewCount: Number(row.viewCount ?? row.view_count ?? 0),
    profilePinnedAt: (row.profilePinnedAt as string | null) ?? (row.profile_pinned_at as string | null) ?? null,
  };
}

export async function fetchProfileSurface(authorId: string): Promise<ProfileSurfacePayload | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.rpc("fetch_unmask_profile_surface", { p_author_id: authorId });
  if (error) throw new Error(error.message);
  if (!data || data.available === false) return null;

  const posts = Array.isArray(data.posts)
    ? (data.posts as Record<string, unknown>[]).map(mapPostRow)
    : [];

  return {
    available: true,
    isOwner: Boolean(data.isOwner),
    profile: {
      id: String(data.profile?.id ?? authorId),
      displayName: String(data.profile?.displayName ?? "Member"),
      handle: String(data.profile?.handle ?? ""),
      avatarUrl: (data.profile?.avatarUrl as string | null) ?? null,
    },
    stats: {
      following: Number(data.stats?.following ?? 0),
      followers: Number(data.stats?.followers ?? 0),
      followersGained7d: Number(data.stats?.followersGained7d ?? 0),
      helpful: Number(data.stats?.helpful ?? 0),
    },
    draftCount: Number(data.draftCount ?? 0),
    posts,
    routines: Array.isArray(data.routines) ? (data.routines as ProfileSurfacePayload["routines"]) : [],
    saved: Array.isArray(data.saved) ? (data.saved as ProfileSurfacePayload["saved"]) : [],
  };
}