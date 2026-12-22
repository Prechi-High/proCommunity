import { assertJourneyOwned, authedClient, cors, json } from "./_shared/journeyHttp.ts";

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

    const journey = await assertJourneyOwned(db, user.id, journeyId);
    if (!journey) return json({ error: "Journey not found." }, 404);

    const nowIso = new Date().toISOString();

    if (body.milestoneId) {
      const { data, error } = await db
        .from("journey_milestones")
        .update({
          achieved_at: body.achieved === false ? null : (body.achievedAt ?? nowIso),
          note: body.note !== undefined ? String(body.note) : undefined,
          updated_at: nowIso,
        })
        .eq("id", String(body.milestoneId))
        .eq("journey_id", journeyId)
        .select()
        .single();
      if (error) throw error;
      return json({ ok: true, milestone: data, event: "journey.milestone_reached" });
    }

    const title = String(body.title ?? "").trim();
    if (!title) return json({ error: "Milestone title is required." }, 400);

    const { data, error } = await db
      .from("journey_milestones")
      .insert({
        journey_id: journeyId,
        milestone_type: body.milestoneType ? String(body.milestoneType) : "custom",
        title,
        target_value: body.targetValue ?? null,
        achieved_at: body.markAchieved ? nowIso : null,
        note: body.note ? String(body.note) : null,
        photo_id: body.photoId ?? null,
      })
      .select()
      .single();
    if (error) throw error;

    return json({
      ok: true,
      milestone: data,
      event: body.markAchieved ? "journey.milestone_reached" : undefined,
    });
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : "Failed to record milestone" }, 400);
  }
});