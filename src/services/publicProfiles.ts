import type { SupabaseClient } from "@supabase/supabase-js";

export type PublicProfile = { displayName: string; avatarUrl: string | null };

/** `profiles` is owner-only under RLS; other people's names come from the public profile table. */
export async function getPublicProfiles(db: SupabaseClient, userIds: string[]): Promise<Map<string, PublicProfile>> {
  const ids = [...new Set(userIds)];
  if (ids.length === 0) return new Map();
  const { data } = await db.from("unmask_public_profiles").select("user_id,display_name,avatar_url").in("user_id", ids);
  return new Map(
    (data ?? []).map((row) => [
      String(row.user_id),
      { displayName: row.display_name || "Member", avatarUrl: row.avatar_url ?? null },
    ]),
  );
}
