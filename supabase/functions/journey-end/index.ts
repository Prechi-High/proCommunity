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

    const existing = await assertJourneyOwned(db, user.id, journeyId);
    if (!existing) return json({ error: "Journey not found." }, 404);
    if (existing.status === "ended") {
      return json({ ok: true, journey: existing, alreadyEnded: true, event: "journey.ended" });
    }

    const nowIso = new Date().toISOString();
    const { data: journey, error } = await db
      .from("journeys")
      .update({
        status: "ended",
        ended_at: nowIso,
        end_reason: body.endReason ? String(body.endReason) : "user_ended",
        updated_at: nowIso,
      })
      .eq("id", journeyId)
      .select()
      .single();
    if (error) throw error;

    await db
      .from("circle_journey_participations")
      .update({ status: "ended", left_at: nowIso, updated_at: nowIso })
      .eq("journey_id", journeyId)
      .eq("status", "active");

    return json({ ok: true, journey, event: "journey.ended" });
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : "Failed to end journey" }, 400);
  }
});