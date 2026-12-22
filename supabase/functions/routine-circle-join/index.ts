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
    const circleGoalId = String(b.circleGoalId ?? "");
    const routineId = String(b.routineId ?? "");
    if (!circleGoalId || !routineId) {
      return json({ error: "circleGoalId and routineId are required." }, 400);
    }

    const [{ data: goal, error: gErr }, { data: routine, error: rErr }] = await Promise.all([
      db
        .from("circle_routine_goals")
        .select("id,name,status,start_at,end_at")
        .eq("id", circleGoalId)
        .eq("status", "active")
        .maybeSingle(),
      db
        .from("routines")
        .select("id,user_id,start_at")
        .eq("id", routineId)
        .eq("user_id", user.id)
        .maybeSingle(),
    ]);
    if (gErr) throw gErr;
    if (rErr) throw rErr;
    if (!goal) return json({ error: "Circle goal is not active or unavailable." }, 404);
    if (!routine) return json({ error: "Routine not found." }, 404);

    const { data: routineRow } = await db
      .from("routines")
      .select("circle_goal_id,goal_type")
      .eq("id", routineId)
      .eq("user_id", user.id)
      .maybeSingle();

    if (
      routineRow?.circle_goal_id &&
      routineRow.circle_goal_id !== goal.id &&
      routineRow.goal_type === "circle"
    ) {
      return json(
        { error: "This routine is already linked to another active Circle program." },
        409,
      );
    }

    const now = new Date();
    const nowIso = now.toISOString();
    const progressOffsetDays = goal.start_at
      ? Math.max(0, Math.floor((now.getTime() - new Date(goal.start_at).getTime()) / 86400000))
      : 0;
    const routineDay = routine.start_at
      ? Math.max(1, Math.floor((now.getTime() - new Date(routine.start_at).getTime()) / 86400000) + 1)
      : 1;

    // Check existing active participation to stay idempotent
    const { data: existing } = await db
      .from("circle_routine_participations")
      .select("*")
      .eq("circle_goal_id", goal.id)
      .eq("user_id", user.id)
      .eq("status", "active")
      .maybeSingle();

    if (existing) {
      return json({ ok: true, participation: existing, alreadyJoined: true });
    }

    // Link routine to circle WITHOUT modifying start_at or resetting personal history
    const [{ data: participation, error: pErr }] = await Promise.all([
      db
        .from("circle_routine_participations")
        .insert({
          circle_goal_id: goal.id,
          user_id: user.id,
          routine_id: routine.id,
          joined_at: nowIso,
          status: "active",
          progress_offset_days: progressOffsetDays,
          metadata: { original_routine_start_at: routine.start_at },
        })
        .select()
        .single(),
      db
        .from("routines")
        .update({ goal_type: "circle", circle_goal_id: goal.id, updated_at: nowIso })
        .eq("id", routine.id),
      db.from("routine_timeline_events").insert({
        routine_id: routine.id,
        event_type: "circle_joined",
        event_at: nowIso,
        routine_day: routineDay,
        title: `Joined Circle: ${goal.name}`,
        description: "Personal routine history and Day numbering preserved",
        related_entity_type: "circle_routine_goal",
        related_entity_id: goal.id,
      }),
    ]);
    if (pErr) throw pErr;

    return json({ ok: true, participation, progressOffsetDays });
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : "Failed to join Circle goal" }, 400);
  }
});
