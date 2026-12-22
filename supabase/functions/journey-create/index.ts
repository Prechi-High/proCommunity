import {
  attachRoutineToJourney,
  authedClient,
  computeTargetEndAt,
  cors,
  json,
} from "./_shared/journeyHttp.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  try {
    const auth = await authedClient(req);
    if ("error" in auth) return auth.error;
    const { db, user } = auth;
    const body = await req.json();

    const title = String(body.title ?? "").trim();
    if (!title) return json({ error: "Journey title is required." }, 400);

    const startedAt = body.startedAt ? new Date(body.startedAt).toISOString() : new Date().toISOString();
    const target = computeTargetEndAt({
      targetType: body.targetType,
      targetValue: body.targetValue,
      targetEndAt: body.targetEndAt,
      startedAt,
    });

    const focus = Array.isArray(body.focus) ? body.focus : [];
    const circleJourneyId = body.circleJourneyId ? String(body.circleJourneyId) : null;
    let circleId = body.circleId ? String(body.circleId) : null;

    if (circleJourneyId) {
      const { data: prog, error: pErr } = await db
        .from("circle_journeys")
        .select("id,circle_id,status")
        .eq("id", circleJourneyId)
        .eq("status", "active")
        .maybeSingle();
      if (pErr) throw pErr;
      if (!prog) return json({ error: "Circle Journey program is not available." }, 404);
      circleId = prog.circle_id;
    }

    const { data: journey, error: jErr } = await db
      .from("journeys")
      .insert({
        user_id: user.id,
        title,
        description: body.description ? String(body.description) : null,
        focus,
        target_type: target.targetType,
        target_value: target.targetValue,
        target_end_at: target.targetEndAt,
        status: "active",
        started_at: startedAt,
        circle_id: circleId,
        circle_journey_id: circleJourneyId,
        visibility: ["private", "public", "followers", "circle"].includes(body.visibility)
          ? body.visibility
          : "private",
        legacy_product_id: body.legacyProductId ?? null,
        legacy_product_name: body.legacyProductName ?? null,
        legacy_brand: body.legacyBrand ?? null,
        legacy_image: body.legacyImage ?? null,
        metadata: body.metadata && typeof body.metadata === "object" ? body.metadata : {},
      })
      .select()
      .single();
    if (jErr) throw jErr;

    let routineLink = null;
    const routineId = body.routineId ? String(body.routineId) : null;
    if (routineId) {
      routineLink = await attachRoutineToJourney(db, journey.id, routineId, user.id, "created_with_journey");
    }

    if (circleJourneyId) {
      const nowIso = new Date().toISOString();
      await db.from("circle_journey_participations").insert({
        circle_journey_id: circleJourneyId,
        user_id: user.id,
        journey_id: journey.id,
        joined_at: nowIso,
        status: "active",
      });
    }

    return json({ ok: true, journey, routineLink, event: "journey.created" });
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : "Failed to create journey" }, 400);
  }
});