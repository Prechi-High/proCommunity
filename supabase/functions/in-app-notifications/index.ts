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

    const {
      data: { user },
      error: authErr,
    } = await db.auth.getUser(token);
    if (authErr || !user) return json({ error: "Authentication required." }, 401);

    if (req.method === "GET") {
      const limit = Math.min(50, Number(new URL(req.url).searchParams.get("limit") || 40));
      const { data, error } = await db
        .from("user_in_app_notifications")
        .select("id,notification_type,title,body,payload,read_at,created_at,dedupe_key")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(limit);
      if (error) throw error;
      const unread = (data ?? []).filter((n) => !n.read_at).length;
      return json({ ok: true, notifications: data ?? [], unread });
    }

    if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

    const body = await req.json().catch(() => ({}));
    const action = String(body.action ?? "mark_read");
    const nowIso = new Date().toISOString();

    if (action === "mark_all_read") {
      const { error } = await db
        .from("user_in_app_notifications")
        .update({ read_at: nowIso })
        .eq("user_id", user.id)
        .is("read_at", null);
      if (error) throw error;
      return json({ ok: true });
    }

    const ids = Array.isArray(body.ids) ? body.ids.map(String) : body.id ? [String(body.id)] : [];
    if (!ids.length) return json({ error: "id or ids required" }, 400);

    const { error } = await db
      .from("user_in_app_notifications")
      .update({ read_at: nowIso })
      .eq("user_id", user.id)
      .in("id", ids);
    if (error) throw error;
    return json({ ok: true, marked: ids.length });
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : "Notification request failed" }, 400);
  }
});