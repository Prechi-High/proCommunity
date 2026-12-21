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

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  try {
    const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
    if (!token) return json({ error: "Authentication required." }, 401);

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const pubKey =
      JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") || "{}").default ||
      Deno.env.get("SUPABASE_ANON_KEY")!;

    const db = createClient(supabaseUrl, pubKey, {
      global: { headers: { Authorization: `Bearer ${token}` } },
    });

    const { data: { user }, error: authErr } = await db.auth.getUser(token);
    if (authErr || !user) return json({ error: "Authentication required." }, 401);

    const b = await req.json();
    const routineId = String(b.routineId ?? "");
    const storagePath = String(b.storagePath ?? "").trim();
    if (!routineId || !storagePath) {
      return json({ error: "routineId and storagePath are required." }, 400);
    }

    // Enforce user-scoped Storage path ownership
    if (!storagePath.startsWith(`${user.id}/`) || storagePath.includes("..")) {
      return json({ error: "Storage path must be scoped to the authenticated user." }, 403);
    }

    const { data: routine, error: rErr } = await db
      .from("routines")
      .select("id,user_id,start_at")
      .eq("id", routineId)
      .eq("user_id", user.id)
      .maybeSingle();
    if (rErr) throw rErr;
    if (!routine) return json({ error: "Routine not found." }, 404);

    const now = new Date();
    const capturedAt = b.capturedAt ? new Date(b.capturedAt).toISOString() : now.toISOString();
    const routineDay = routine.start_at
      ? Math.max(1, Math.floor((new Date(capturedAt).getTime() - new Date(routine.start_at).getTime()) / 86400000) + 1)
      : 1;

    const { data: photo, error: pErr } = await db
      .from("routine_progress_photos")
      .insert({
        routine_id: routine.id,
        user_id: user.id,
        session_id: b.sessionId ?? null,
        storage_path: storagePath,
        captured_at: capturedAt,
        routine_day: routineDay,
        note: b.note ?? null,
      })
      .select()
      .single();
    if (pErr) throw pErr;

    await db.from("routine_timeline_events").insert({
      routine_id: routine.id,
      event_type: "progress_photo",
      event_at: capturedAt,
      routine_day: routineDay,
      title: `Day ${routineDay} progress photo`,
      description: b.note || "Captured progress photo",
      related_entity_type: "routine_progress_photo",
      related_entity_id: photo.id,
    });

    return json({ ok: true, photo });
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : "Failed to save progress photo" }, 400);
  }
});
