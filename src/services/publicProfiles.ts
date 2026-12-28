import type { SupabaseClient } from "@supabase/supabase-js";

export type PublicProfile = { displayName: string; avatarUrl: string | null };

/** `profiles` is owner-only under RLS; other people's names come from the public profile table. */
export async function getPublicProfiles(db: SupabaseClient, userIds: string[]): Promise<Map<string, PublicProfile>> {
  const ids = [...new Set(userIds.filter(Boolean))];
  if (ids.length === 0) return new Map();

  const { data } = await db
    .from("unmask_public_profiles")
    .select("user_id,display_name,handle,avatar_url")
    .in("user_id", ids);

  const map = new Map<string, PublicProfile>();
  for (const row of data ?? []) {
    const id = String(row.user_id);
    const displayName = String(row.display_name ?? "").trim();
    const handle = String(row.handle ?? "").trim();
    map.set(id, {
      displayName: displayName || handle || "Member",
      avatarUrl: row.avatar_url ?? null,
    });
  }

  // If the signed-in user is in `ids` and still lacks a public display name,
  // resolve from their private `profiles` row or auth metadata and sync it.
  const { data: sessionData } = await db.auth.getSession().catch(() => ({ data: { session: null } }));
  const user = sessionData?.session?.user;
  if (user && ids.includes(user.id)) {
    const existing = map.get(user.id);
    if (!existing || existing.displayName === "Member") {
      const { data: ownProfile } = await db
        .from("profiles")
        .select("display_name,avatar_url")
        .eq("id", user.id)
        .maybeSingle();

      const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
      const metaName =
        (typeof meta.display_name === "string" && meta.display_name.trim()) ||
        (typeof meta.full_name === "string" && meta.full_name.trim()) ||
        (typeof meta.name === "string" && meta.name.trim()) ||
        (typeof meta.username === "string" && meta.username.trim()) ||
        (typeof meta.handle === "string" && meta.handle.trim()) ||
        "";

      const resolvedName =
        String(ownProfile?.display_name ?? "").trim() ||
        metaName ||
        (user.email ? user.email.split("@")[0] : "") ||
        "Member";
      const resolvedAvatar = ownProfile?.avatar_url ?? existing?.avatarUrl ?? null;

      map.set(user.id, { displayName: resolvedName, avatarUrl: resolvedAvatar });

      if (resolvedName !== "Member") {
        void db
          .from("unmask_public_profiles")
          .upsert(
            { user_id: user.id, display_name: resolvedName, avatar_url: resolvedAvatar },
            { onConflict: "user_id" },
          )
          .then(() => undefined, () => undefined);
      }
    }
  }

  return map;
}

