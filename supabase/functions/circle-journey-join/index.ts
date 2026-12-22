import {
  attachRoutineToJourney,
  authedClient,
  computeTargetEndAt,
  cors,
  json,
} from "./_shared/journeyHttp.ts";

function validateRoutinePolicy(
  policy: string,
  opts: { usingCircleRoutine: boolean; circleRoutineId?: string | null; routineId?: string | null },
): string | null {
  if (policy === "required" && !opts.usingCircleRoutine) {
    return "This Circle Journey requires the Circle Routine.";
  }
  if (policy === "recommended" && opts.circleRoutineId && !opts.routineId) {
    return null;
  }
  return null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  try {
    const auth = await authedClient(req);
    if ("error" in auth) return auth.error;
    const { db, user } = auth;
    const body = await req.json();
    const circleJourneyId = String(body.circleJourneyId ?? "");
    if (!circleJourneyId) return json({ error: "circleJourneyId is required." }, 400);

    const { data: program, error: pErr } = await db
      .from("circle_journeys")
      .select("*")
      .eq("id", circleJourneyId)
      .eq("status", "active")
      .maybeSingle();
    if (pErr) throw pErr;
    if (!program) return json({ error: "Circle Journey program is not available." }, 404);

    const routineId = body.routineId ? String(body.routineId) : null;
    const usingCircleRoutine = Boolean(
      program.linked_circle_routine_id && routineId === program.linked_circle_routine_id,
    );
    const policyError = validateRoutinePolicy(program.routine_policy, {
      usingCircleRoutine,
      circleRoutineId: program.linked_circle_routine_id,
      routineId,
    });
    if (policyError) return json({ error: policyError }, 400);

    const { data: existingPart } = await db
      .from("circle_journey_participations")
      .select("*")
      .eq("circle_journey_id", circleJourneyId)
      .eq("user_id", user.id)
      .eq("status", "active")
      .maybeSingle();
    if (existingPart) {
      return json({ ok: true, participation: existingPart, alreadyJoined: true, event: "circle_journey.joined" });
    }

    const target = computeTargetEndAt({
      targetType: program.target_type,
      targetValue: program.target_value,
      targetEndAt: program.target_end_at,
    });

    const nowIso = new Date().toISOString();
    const { data: journey, error: jErr } = await db
      .from("journeys")
      .insert({
        user_id: user.id,
        title: program.title,
        description: program.description,
        focus: program.focus ?? [],
        target_type: target.targetType,
        target_value: target.targetValue,
        target_end_at: target.targetEndAt,
        status: "active",
        started_at: nowIso,
        circle_id: program.circle_id,
        circle_journey_id: program.id,
        visibility: "circle",
      })
      .select()
      .single();
    if (jErr) throw jErr;

    const { data: participation, error: partErr } = await db
      .from("circle_journey_participations")
      .insert({
        circle_journey_id: program.id,
        user_id: user.id,
        journey_id: journey.id,
        joined_at: nowIso,
        status: "active",
      })
      .select()
      .single();
    if (partErr) throw partErr;

    let routineLink = null;
    if (routineId) {
      routineLink = await attachRoutineToJourney(
        db,
        journey.id,
        routineId,
        user.id,
        "circle_journey_join",
      );
    }

    return json({
      ok: true,
      journey,
      participation,
      routineLink,
      circleProgram: {
        routinePolicy: program.routine_policy,
        productPolicy: program.product_policy,
      },
      event: "circle_journey.joined",
    });
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : "Failed to join Circle Journey" }, 400);
  }
});