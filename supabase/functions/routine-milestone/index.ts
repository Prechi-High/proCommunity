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
    if (!routineId) return json({ error: "routineId is required." }, 400);

    const { data: routine, error: rErr } = await db
      .from("routines")
      .select("id,user_id,start_at")
      .eq("id", routineId)
      .eq("user_id", user.id)
      .maybeSingle();
    if (rErr) throw rErr;
    if (!routine) return json({ error: "Routine not found." }, 404);

    const now = new Date();
    const nowIso = now.toISOString();
    const dayNumber = routine.start_at
      ? Math.max(1, Math.floor((now.getTime() - new Date(routine.start_at).getTime()) / 86400000) + 1)
      : 1;

    // Fetch pending milestones + existing achievements in parallel (dedup-safe)
    const [{ data: pending }, { data: existingAch }, { count: completedSessions }] = await Promise.all([
      db
        .from("routine_milestones")
        .select("id,milestone_type,threshold_value,title,status")
        .eq("routine_id", routine.id)
        .eq("status", "pending"),
      db
        .from("routine_achievements")
        .select("achievement_key")
        .eq("routine_id", routine.id),
      db
        .from("routine_sessions")
        .select("id", { count: "exact", head: true })
        .eq("routine_id", routine.id)
        .eq("status", "completed"),
    ]);

    const earnedKeys = new Set((existingAch ?? []).map((a: any) => a.achievement_key));
    const newlyEarnedMilestones = (pending ?? []).filter((m: any) => {
      if (m.milestone_type === "day") return dayNumber >= Number(m.threshold_value);
      if (m.milestone_type === "session") return (completedSessions ?? 0) >= Number(m.threshold_value);
      return false;
    });

    const newAchievements: any[] = [];
    for (const m of newlyEarnedMilestones) {
      const key = `${m.milestone_type}_${m.threshold_value}`;
      if (!earnedKeys.has(key)) {
        earnedKeys.add(key);
        newAchievements.push({
          routine_id: routine.id,
          achievement_key: key,
          achieved_at: nowIso,
          metadata: { milestone_id: m.id, title: m.title },
        });
      }
    }

    if (newlyEarnedMilestones.length > 0) {
      const ids = newlyEarnedMilestones.map((m: any) => m.id);
      // Conditional update (.eq("status", "pending")) ensures idempotency under concurrency
      const { data: updated } = await db
        .from("routine_milestones")
        .update({ status: "achieved", achieved_at: nowIso })
        .in("id", ids)
        .eq("status", "pending")
        .select();

      const updatedIds = new Set((updated ?? []).map((u: any) => u.id));
      const confirmed = newlyEarnedMilestones.filter((m: any) => updatedIds.has(m.id));
      if (confirmed.length > 0) {
        await Promise.all([
          newAchievements.length ? db.from("routine_achievements").insert(newAchievements) : Promise.resolve(),
          db.from("routine_timeline_events").insert(
            confirmed.map((m: any) => ({
              routine_id: routine.id,
              event_type: "milestone",
              event_at: nowIso,
              routine_day: dayNumber,
              title: `${m.title} milestone reached`,
              description: `Earned ${m.title}`,
              related_entity_type: "routine_milestone",
              related_entity_id: m.id,
            })),
          ),
        ]);
      }
      return json({ ok: true, newlyEarned: confirmed, dayNumber, completedSessions: completedSessions ?? 0 });
    }

    return json({ ok: true, newlyEarned: [], dayNumber, completedSessions: completedSessions ?? 0 });
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : "Failed to evaluate milestones" }, 400);
  }
});
