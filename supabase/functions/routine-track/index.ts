import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST,OPTIONS",
};

const USE_ML: Record<string, number> = {
  cleanser: 2,
  toner: 1.5,
  serum: 0.3,
  moisturizer: 0.84,
  sunscreen: 1.25,
  eye: 0.05,
  body_lotion: 3.45,
  body_wash: 9.5,
  shampoo: 9.56,
  conditioner: 8,
  lip: 0.01,
  mask: 5,
  other: 0.5,
};
const TYPICAL_ML: Record<string, number> = {
  cleanser: 150,
  toner: 150,
  serum: 30,
  moisturizer: 50,
  sunscreen: 50,
  eye: 15,
  body_lotion: 250,
  body_wash: 250,
  shampoo: 250,
  conditioner: 200,
  lip: 4,
  mask: 50,
  other: 50,
};

function usageKind(label: string) {
  const text = label.toLowerCase();
  if (/sun|spf/.test(text)) return "sunscreen";
  if (/eye/.test(text)) return "eye";
  if (/lip/.test(text)) return "lip";
  if (/shampoo/.test(text)) return "shampoo";
  if (/condition|hair mask/.test(text)) return "conditioner";
  if (/body wash|shower|body cleanser/.test(text)) return "body_wash";
  if (/body (lotion|cream|butter)|body care/.test(text)) return "body_lotion";
  if (/mask/.test(text)) return "mask";
  if (/cleanse|cleanser|face wash|foam/.test(text)) return "cleanser";
  if (/toner|essence/.test(text)) return "toner";
  if (/serum|ampoule|treatment|niacinamide|retin/.test(text)) return "serum";
  if (/moistur|cream|lotion|balm/.test(text)) return "moisturizer";
  return "other";
}

function sizeToMl(value: number | null, unit: string | null) {
  if (value == null || !unit || !Number.isFinite(value) || value <= 0) return null;
  const u = unit.toLowerCase().trim();
  if (u === "ml" || u === "g") return value;
  if (u === "l" || u === "kg") return value * 1000;
  if (u === "cl") return value * 10;
  if (u === "oz" || u === "fl oz" || u === "fl. oz") return value * 29.5735;
  return null;
}

async function estimateUseDecrement(db: ReturnType<typeof createClient>, routineProductId: string) {
  const { data } = await db
    .from("routine_products")
    .select("variant_id, product_variants(size_value, size_unit, products(canonical_name, product_categories(name)))")
    .eq("id", routineProductId)
    .maybeSingle();
  const variant: any = data?.product_variants;
  const product: any = Array.isArray(variant?.products) ? variant.products[0] : variant?.products;
  const category: any = Array.isArray(product?.product_categories) ? product.product_categories[0] : product?.product_categories;
  const kind = usageKind(`${category?.name ?? ""} ${product?.canonical_name ?? ""}`);
  const sizeMl = sizeToMl(variant?.size_value == null ? null : Number(variant.size_value), variant?.size_unit ?? null) ?? TYPICAL_ML[kind];
  const raw = (USE_ML[kind] / sizeMl) * 100;
  return Math.min(25, Math.max(0.2, Math.round(raw * 10) / 10));
}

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
    const action = String(b.action ?? "");
    if (!["used", "skipped", "adjust", "complete_session"].includes(action)) {
      return json({ error: "Unsupported tracking action." }, 400);
    }

    const routineId = String(b.routineId ?? "");
    if (!routineId) return json({ error: "routineId is required." }, 400);

    const { data: routine, error: rErr } = await db
      .from("routines")
      .select("id,user_id,start_at,timezone")
      .eq("id", routineId)
      .eq("user_id", user.id)
      .maybeSingle();
    if (rErr) throw rErr;
    if (!routine) return json({ error: "Routine not found." }, 404);

    const now = new Date();
    const nowIso = now.toISOString();
    if (action === "used" || action === "skipped") {
      const { data: product, error: productError } = await db.from("routine_products")
        .select("routine_category_id").eq("id", String(b.routineProductId ?? "")).eq("routine_id", routineId).maybeSingle();
      if (productError) throw productError;
      if (!product) return json({ error: "Routine product not found." }, 404);
      const { data: category } = await db.from("routine_categories").select("section_id").eq("id", product.routine_category_id).maybeSingle();
      const { data: section } = category?.section_id
        ? await db.from("routine_sections").select("section_type,start_time,end_time").eq("id", category.section_id).maybeSingle()
        : { data: null };
      if (section && section.section_type !== "anytime") {
        const parts = Object.fromEntries(new Intl.DateTimeFormat("en-GB", {
          timeZone: routine.timezone || "UTC", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
        }).formatToParts(now).map((part) => [part.type, part.value]));
        const time = `${parts.hour}:${parts.minute}`;
        const start = section.start_time?.slice(0, 5) || (section.section_type === "morning" ? "00:00" : section.section_type === "afternoon" ? "12:00" : "18:00");
        const end = section.end_time?.slice(0, 5) || (section.section_type === "morning" ? "12:00" : section.section_type === "afternoon" ? "18:00" : "24:00");
        const within = start <= end ? time >= start && time < end : time >= start || time < end;
        if (!within) return json({ error: "This scheduled time has passed or has not started. Check in during the next scheduled session." }, 400);
      }
    }
    const dayNumber = routine.start_at
      ? Math.max(1, Math.floor((now.getTime() - new Date(routine.start_at).getTime()) / 86400000) + 1)
      : 1;

    let sessionId: string | undefined = b.sessionId;
    if (!sessionId) {
      const { data: existingSession } = await db
        .from("routine_sessions")
        .select("id")
        .eq("routine_id", routineId)
        .eq("session_date", nowIso.slice(0, 10))
        .order("scheduled_for", { ascending: true })
        .limit(1)
        .maybeSingle();
      sessionId = existingSession?.id;
    }
    if (!sessionId) {
      const { data: created, error: sErr } = await db
        .from("routine_sessions")
        .insert({
          routine_id: routineId,
          scheduled_for: nowIso,
          session_date: nowIso.slice(0, 10),
          status: "in_progress",
          started_at: nowIso,
        })
        .select("id")
        .single();
      if (sErr) throw sErr;
      sessionId = created.id;
    }

    if (action === "complete_session") {
      await db
        .from("routine_sessions")
        .update({ status: "completed", completed_at: nowIso })
        .eq("id", sessionId);
      return json({ ok: true, sessionId, sessionComplete: true, offerProgressCamera: true });
    }

    const routineProductId = String(b.routineProductId ?? "");
    if (!routineProductId) return json({ error: "routineProductId is required." }, 400);

    // Fetch active container link
    const { data: containerLink } = await db
      .from("routine_product_containers")
      .select("id,container_id,product_containers(id,remaining_percent,status)")
      .eq("routine_product_id", routineProductId)
      .is("ended_at", null)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    const container: any = containerLink?.product_containers;
    const beforePercent = Number(container?.remaining_percent ?? 100);
    let afterPercent = beforePercent;

    if (action === "adjust") {
      if (typeof b.percent !== "number" || Number.isNaN(b.percent)) {
        return json({ error: "Numeric percent (0-100) is required for adjust." }, 400);
      }
      afterPercent = Math.max(0, Math.min(100, Math.round(b.percent * 10) / 10));
    } else if (action === "used") {
      const defaultUseDecrement = await estimateUseDecrement(db, routineProductId);
      const decrement =
        typeof b.decrementPercent === "number" && b.decrementPercent > 0
          ? b.decrementPercent
          : defaultUseDecrement;
      if (typeof b.percent === "number") {
        afterPercent = Math.max(0, Math.min(100, Math.round(b.percent * 10) / 10));
      } else {
        afterPercent = Math.max(0, Math.min(100, Math.round((beforePercent - decrement) * 10) / 10));
      }
    }

    const sideEffects: Promise<any>[] = [];

    if (action === "used" || action === "skipped") {
      const state = action === "used" ? "completed" : "skipped";
      sideEffects.push(
        db.from("routine_session_items").upsert(
          {
            session_id: sessionId,
            routine_product_id: routineProductId,
            state,
            used_at: action === "used" ? nowIso : null,
            note: b.note ?? null,
            updated_at: nowIso,
          },
          { onConflict: "session_id,routine_product_id" },
        ),
      );
      sideEffects.push(
        db.from("routine_usage_events").insert({
          routine_id: routineId,
          routine_product_id: routineProductId,
          session_id: sessionId,
          event_type: action,
          occurred_at: nowIso,
          quantity_before_percent: beforePercent,
          quantity_after_percent: afterPercent,
          source: "user",
        }),
      );
    }

    if (afterPercent !== beforePercent && container?.id) {
      sideEffects.push(
        db
          .from("product_containers")
          .update({
            remaining_percent: afterPercent,
            status: afterPercent === 0 ? "finished" : "active",
            finished_at: afterPercent === 0 ? nowIso : null,
            updated_at: nowIso,
          })
          .eq("id", container.id),
      );
      if (afterPercent === 0 && containerLink?.id) {
        sideEffects.push(
          db
            .from("routine_product_containers")
            .update({ ended_at: nowIso, end_percent: 0 })
            .eq("id", containerLink.id),
        );
        // Idempotently record First Empty achievement
        const { data: existingEmpty } = await db
          .from("routine_achievements")
          .select("id")
          .eq("routine_id", routineId)
          .eq("achievement_key", "first_empty")
          .maybeSingle();
        if (!existingEmpty) {
          sideEffects.push(
            db.from("routine_achievements").insert({
              routine_id: routineId,
              achievement_key: "first_empty",
              achieved_at: nowIso,
              metadata: { routine_product_id: routineProductId, title: "First Empty" },
            }),
          );
        }
      }
      sideEffects.push(
        db.from("routine_quantity_events").insert({
          routine_product_id: routineProductId,
          container_id: container.id,
          percent_before: beforePercent,
          percent_after: afterPercent,
          reason: action === "adjust" ? "manual_correction" : "usage",
          occurred_at: nowIso,
        }),
      );
    }

    sideEffects.push(
      db.from("routine_timeline_events").insert({
        routine_id: routineId,
        event_type: action,
        event_at: nowIso,
        routine_day: dayNumber,
        title:
          action === "used"
            ? "Product used"
            : action === "skipped"
              ? "Product skipped"
              : "Quantity adjusted",
        description:
          action === "adjust"
            ? `Remaining quantity set to ${afterPercent}%`
            : `Tracked in session (${afterPercent}% left)`,
        related_entity_type: "routine_product",
        related_entity_id: routineProductId,
      }),
    );

    await Promise.all(sideEffects);

    if (container?.id && (action === "used" || action === "adjust")) {
      await db.rpc("enqueue_recompute_finish_date", { p_container_id: container.id });
    }

    // Evaluate milestones idempotently when action === "used"
    let achievedMilestones: any[] = [];
    if (action === "used") {
      const { data: pendingMilestones } = await db
        .from("routine_milestones")
        .select("id,threshold_value,title")
        .eq("routine_id", routineId)
        .eq("milestone_type", "day")
        .eq("status", "pending")
        .lte("threshold_value", dayNumber);

      if (pendingMilestones && pendingMilestones.length > 0) {
        const ids = pendingMilestones.map((m: any) => m.id);
        await Promise.all([
          db
            .from("routine_milestones")
            .update({ status: "achieved", achieved_at: nowIso })
            .in("id", ids)
            .eq("status", "pending"),
          db.from("routine_timeline_events").insert(
            pendingMilestones.map((m: any) => ({
              routine_id: routineId,
              event_type: "milestone",
              event_at: nowIso,
              routine_day: m.threshold_value,
              title: `${m.title} milestone reached`,
              description: `Completed Day ${m.threshold_value} of your routine`,
              related_entity_type: "routine_milestone",
              related_entity_id: m.id,
            })),
          ),
        ]);
        achievedMilestones = pendingMilestones;
      }
    }

    // Check remaining due items in this session
    const { data: sessionItems } = await db
      .from("routine_session_items")
      .select("routine_product_id,state")
      .eq("session_id", sessionId);

    const remainingDue = (sessionItems ?? []).filter((it: any) => it.state === "due");
    const sessionComplete = (sessionItems ?? []).length > 0 && remainingDue.length === 0;

    if (sessionComplete) {
      await db
        .from("routine_sessions")
        .update({ status: "completed", completed_at: nowIso })
        .eq("id", sessionId);
    } else if (action === "used" || action === "skipped") {
      await db
        .from("routine_sessions")
        .update({ status: "in_progress", started_at: nowIso })
        .eq("id", sessionId)
        .eq("status", "pending");
    }

    return json({
      ok: true,
      sessionId,
      remainingPercent: afterPercent,
      nextDueProductId: remainingDue[0]?.routine_product_id ?? null,
      sessionComplete,
      offerProgressCamera: sessionComplete,
      achievedMilestones,
    });
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : "Tracking failed" }, 400);
  }
});
