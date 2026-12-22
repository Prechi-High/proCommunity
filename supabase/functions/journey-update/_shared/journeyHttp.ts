import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";

export const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST,OPTIONS",
};

export function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });
}

export async function authedClient(req: Request): Promise<
  | { error: Response }
  | { db: SupabaseClient; user: { id: string }; token: string }
> {
  const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  if (!token) return { error: json({ error: "Authentication required." }, 401) };

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const pubKey =
    JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") || "{}").default ||
    Deno.env.get("SUPABASE_ANON_KEY")!;

  const db = createClient(supabaseUrl, pubKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
  });

  const { data: { user }, error: authErr } = await db.auth.getUser(token);
  if (authErr || !user) return { error: json({ error: "Authentication required." }, 401) };
  return { db, user, token };
}

export function computeTargetEndAt(body: {
  targetType?: string;
  targetValue?: number | null;
  targetEndAt?: string | null;
  startedAt?: string;
}): { targetType: string; targetValue: number | null; targetEndAt: string | null } {
  const targetType = ["weeks", "date", "none"].includes(String(body.targetType))
    ? String(body.targetType)
    : "none";
  let targetValue: number | null =
    targetType === "weeks" && Number.isFinite(Number(body.targetValue))
      ? Math.max(1, Math.floor(Number(body.targetValue)))
      : null;
  let targetEndAt: string | null = null;
  if (targetType === "date" && body.targetEndAt) {
    targetEndAt = new Date(body.targetEndAt).toISOString();
  } else if (targetType === "weeks" && targetValue) {
    const start = body.startedAt ? new Date(body.startedAt) : new Date();
    const end = new Date(start.getTime() + targetValue * 7 * 86400000);
    targetEndAt = end.toISOString();
  }
  return { targetType, targetValue, targetEndAt };
}

export async function assertJourneyOwned(
  db: SupabaseClient,
  userId: string,
  journeyId: string,
) {
  const { data, error } = await db
    .from("journeys")
    .select("*")
    .eq("id", journeyId)
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return data;
}

export async function attachRoutineToJourney(
  db: SupabaseClient,
  journeyId: string,
  routineId: string,
  userId: string,
  attachReason?: string,
) {
  const { data: routine, error: rErr } = await db
    .from("routines")
    .select("id,user_id,journey_id")
    .eq("id", routineId)
    .eq("user_id", userId)
    .maybeSingle();
  if (rErr) throw rErr;
  if (!routine) throw new Error("Routine not found.");

  const nowIso = new Date().toISOString();

  const { data: activeOnJourney } = await db
    .from("journey_routines")
    .select("id,routine_id,sequence_no")
    .eq("journey_id", journeyId)
    .is("detached_at", null)
    .maybeSingle();

  if (activeOnJourney && activeOnJourney.routine_id === routineId) {
    await db.from("routines").update({ journey_id: journeyId, updated_at: nowIso }).eq("id", routineId);
    return { linked: true, switched: false, sequenceNo: activeOnJourney.sequence_no };
  }

  if (activeOnJourney) {
    await db
      .from("journey_routines")
      .update({ detached_at: nowIso })
      .eq("id", activeOnJourney.id);
  }

  const { data: prev } = await db
    .from("journey_routines")
    .select("sequence_no")
    .eq("journey_id", journeyId)
    .order("sequence_no", { ascending: false })
    .limit(1);
  const sequenceNo = (prev?.[0]?.sequence_no ?? 0) + 1;

  const { error: linkErr } = await db.from("journey_routines").insert({
    journey_id: journeyId,
    routine_id: routineId,
    attached_at: nowIso,
    sequence_no: sequenceNo,
    attach_reason: attachReason ?? (activeOnJourney ? "routine_switch" : "attached"),
  });
  if (linkErr) throw linkErr;

  await db.from("routines").update({ journey_id: journeyId, updated_at: nowIso }).eq("id", routineId);
  return { linked: true, switched: Boolean(activeOnJourney), sequenceNo };
}