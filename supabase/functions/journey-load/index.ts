import { authedClient, cors, json } from "./_shared/journeyHttp.ts";

function mapRoutineHistory(rows: any[]) {
  return (rows ?? []).map((r) => ({
    id: r.id,
    routineId: r.routine_id,
    attachedAt: r.attached_at,
    detachedAt: r.detached_at,
    sequenceNo: r.sequence_no,
    attachReason: r.attach_reason,
    routineName: r.routines?.name ?? null,
  }));
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  try {
    const auth = await authedClient(req);
    if ("error" in auth) return auth.error;
    const { db, user } = auth;
    const body = await req.json();
    const journeyId = body.journeyId ? String(body.journeyId) : null;
    const listActive = body.list === "active" || !journeyId;

    if (listActive) {
      const { data: journeys, error } = await db
        .from("journeys")
        .select("*")
        .eq("user_id", user.id)
        .order("started_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      return json({ ok: true, journeys: journeys ?? [] });
    }

    const { data: journey, error: jErr } = await db
      .from("journeys")
      .select("*")
      .eq("id", journeyId)
      .eq("user_id", user.id)
      .maybeSingle();
    if (jErr) throw jErr;
    if (!journey) return json({ error: "Journey not found." }, 404);

    const [{ data: routineHistory }, { data: milestones }, { data: participation }] = await Promise.all([
      db
        .from("journey_routines")
        .select("*, routines(name,status,start_at)")
        .eq("journey_id", journeyId)
        .order("sequence_no", { ascending: true }),
      db
        .from("journey_milestones")
        .select("*")
        .eq("journey_id", journeyId)
        .order("created_at", { ascending: true }),
      journey.circle_journey_id
        ? db
          .from("circle_journey_participations")
          .select("*, circle_journeys(title,routine_policy,product_policy,status)")
          .eq("journey_id", journeyId)
          .maybeSingle()
        : Promise.resolve({ data: null }),
    ]);

    const currentLink = (routineHistory ?? []).find((r) => !r.detached_at) ?? null;

    let circleProgram = null;
    if (journey.circle_journey_id) {
      const { data: cj } = await db
        .from("circle_journeys")
        .select("*")
        .eq("id", journey.circle_journey_id)
        .maybeSingle();
      circleProgram = cj;
    }

    return json({
      ok: true,
      journey,
      currentRoutineId: currentLink?.routine_id ?? journey.legacy_routine_id ?? null,
      routineHistory: mapRoutineHistory(routineHistory ?? []),
      milestones: milestones ?? [],
      circleParticipation: participation,
      circleProgram,
    });
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : "Failed to load journey" }, 400);
  }
});