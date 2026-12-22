import { assertJourneyOwned, attachRoutineToJourney, authedClient, cors, json } from "./_shared/journeyHttp.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  try {
    const auth = await authedClient(req);
    if ("error" in auth) return auth.error;
    const { db, user } = auth;
    const body = await req.json();
    const journeyId = String(body.journeyId ?? "");
    const action = body.action === "detach" ? "detach" : "attach";

    if (!journeyId) return json({ error: "journeyId is required." }, 400);

    const journey = await assertJourneyOwned(db, user.id, journeyId);
    if (!journey) return json({ error: "Journey not found." }, 404);
    if (journey.status !== "active") return json({ error: "Journey is not active." }, 400);

    if (action === "detach") {
      const routineId = body.routineId ? String(body.routineId) : null;
      const nowIso = new Date().toISOString();
      let q = db
        .from("journey_routines")
        .update({ detached_at: nowIso })
        .eq("journey_id", journeyId)
        .is("detached_at", null);
      if (routineId) q = q.eq("routine_id", routineId);
      const { error } = await q;
      if (error) throw error;
      if (routineId) {
        await db.from("routines").update({ journey_id: null, updated_at: nowIso }).eq("id", routineId);
      }
      return json({ ok: true, detached: true, event: "journey.routine_changed" });
    }

    const routineId = String(body.routineId ?? "");
    if (!routineId) return json({ error: "routineId is required for attach." }, 400);

    const result = await attachRoutineToJourney(
      db,
      journeyId,
      routineId,
      user.id,
      body.attachReason ? String(body.attachReason) : undefined,
    );

    return json({
      ok: true,
      ...result,
      event: result.switched ? "journey.routine_changed" : "journey.routine_attached",
    });
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : "Failed to link routine" }, 400);
  }
});