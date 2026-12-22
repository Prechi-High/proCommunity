import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST,OPTIONS",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });
}

/** Deletes storage objects for stories expired past retentionHours (default 72). */
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  try {
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const authHeader = req.headers.get("Authorization") ?? "";
    if (!serviceKey || authHeader !== `Bearer ${serviceKey}`) {
      return json({ error: "Unauthorized" }, 401);
    }

    const body = await req.json().catch(() => ({}));
    const retentionHours = Math.max(24, Number(body.retentionHours ?? 72));
    const cutoff = new Date(Date.now() - retentionHours * 3600 * 1000).toISOString();

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const db = createClient(supabaseUrl, serviceKey);

    const { data: expiredStories, error: sErr } = await db
      .from("circle_content")
      .select("id")
      .eq("type", "story")
      .eq("status", "expired")
      .lt("updated_at", cutoff)
      .limit(200);
    if (sErr) throw sErr;
    const contentIds = (expiredStories ?? []).map((r) => r.id as string);
    if (contentIds.length === 0) {
      return json({ ok: true, removed: 0, cutoff });
    }

    const { data: mediaRows, error } = await db
      .from("circle_content_media")
      .select("id, storage_path")
      .in("content_id", contentIds);
    if (error) throw error;

    const paths = (mediaRows ?? []).map((r) => r.storage_path as string).filter(Boolean);
    let removed = 0;
    if (paths.length > 0) {
      const { error: rmErr } = await db.storage.from("circle-media").remove(paths);
      if (rmErr) throw rmErr;
      removed = paths.length;
      const ids = (mediaRows ?? []).map((r) => r.id);
      await db.from("circle_content_media").delete().in("id", ids);
    }

    return json({ ok: true, removed, cutoff });
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : "Cleanup failed" }, 500);
  }
});