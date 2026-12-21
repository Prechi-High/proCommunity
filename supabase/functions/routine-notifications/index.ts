import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });
}

const VALID_TYPES = new Set([
  "routine_reminder",
  "missed_session",
  "low_product",
  "milestone",
  "circle",
]);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });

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

    const body = req.method === "POST" ? await req.json().catch(() => ({})) : {};
    const action = body.action ?? (req.method === "GET" ? "list" : "upsert");

    if (action === "list") {
      let q = db.from("routine_notifications").select("*").eq("user_id", user.id);
      if (body.routineId) q = q.eq("routine_id", body.routineId);
      const { data, error } = await q;
      if (error) throw error;
      return json({ ok: true, preferences: data ?? [] });
    }

    const routineId = body.routineId ?? null;
    if (routineId) {
      const { data: r } = await db.from("routines").select("id").eq("id", routineId).eq("user_id", user.id).maybeSingle();
      if (!r) return json({ error: "Routine not found." }, 404);
    }

    const updates = Array.isArray(body.preferences)
      ? body.preferences
      : [
          {
            notification_type: body.notificationType,
            enabled: body.enabled,
            lead_minutes: body.leadMinutes,
            time_of_day: body.timeOfDay,
          },
        ];

    const nowIso = new Date().toISOString();
    const results: any[] = [];

    for (const u of updates) {
      const type = String(u.notification_type ?? u.notificationType ?? "");
      if (!VALID_TYPES.has(type)) {
        return json({ error: `Invalid notification type: ${type}` }, 400);
      }

      let existingQuery = db
        .from("routine_notifications")
        .select("id")
        .eq("user_id", user.id)
        .eq("notification_type", type);
      existingQuery = routineId ? existingQuery.eq("routine_id", routineId) : existingQuery.is("routine_id", null);
      const { data: existing } = await existingQuery.maybeSingle();

      const payload = {
        enabled: typeof u.enabled === "boolean" ? u.enabled : true,
        lead_minutes: typeof u.lead_minutes === "number" ? u.lead_minutes : (typeof u.leadMinutes === "number" ? u.leadMinutes : null),
        time_of_day: u.time_of_day ?? u.timeOfDay ?? null,
        updated_at: nowIso,
      };

      if (existing?.id) {
        const { data, error } = await db
          .from("routine_notifications")
          .update(payload)
          .eq("id", existing.id)
          .select()
          .single();
        if (error) throw error;
        results.push(data);
      } else {
        const { data, error } = await db
          .from("routine_notifications")
          .insert({
            user_id: user.id,
            routine_id: routineId,
            notification_type: type,
            ...payload,
          })
          .select()
          .single();
        if (error) throw error;
        results.push(data);
      }
    }

    return json({ ok: true, preferences: results });
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : "Failed to update notifications" }, 400);
  }
});
