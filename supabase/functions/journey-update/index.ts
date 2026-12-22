import { assertJourneyOwned, authedClient, computeTargetEndAt, cors, json } from "./_shared/journeyHttp.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  try {
    const auth = await authedClient(req);
    if ("error" in auth) return auth.error;
    const { db, user } = auth;
    const body = await req.json();
    const journeyId = String(body.journeyId ?? "");
    if (!journeyId) return json({ error: "journeyId is required." }, 400);

    const existing = await assertJourneyOwned(db, user.id, journeyId);
    if (!existing) return json({ error: "Journey not found." }, 404);
    if (existing.status !== "active") {
      return json({ error: "Only active journeys can be edited." }, 400);
    }

    const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (body.title !== undefined) patch.title = String(body.title).trim();
    if (body.description !== undefined) patch.description = body.description ? String(body.description) : null;
    if (body.focus !== undefined) patch.focus = Array.isArray(body.focus) ? body.focus : [];
    if (body.visibility !== undefined && ["private", "public", "followers", "circle"].includes(body.visibility)) {
      patch.visibility = body.visibility;
    }

    if (body.targetType !== undefined || body.targetValue !== undefined || body.targetEndAt !== undefined) {
      const target = computeTargetEndAt({
        targetType: body.targetType ?? existing.target_type,
        targetValue: body.targetValue ?? existing.target_value,
        targetEndAt: body.targetEndAt,
        startedAt: existing.started_at,
      });
      patch.target_type = target.targetType;
      patch.target_value = target.targetValue;
      patch.target_end_at = target.targetEndAt;
    }

    const { data, error } = await db.from("journeys").update(patch).eq("id", journeyId).select().single();
    if (error) throw error;
    return json({ ok: true, journey: data });
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : "Failed to update journey" }, 400);
  }
});