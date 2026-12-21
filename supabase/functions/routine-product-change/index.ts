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
    const op = String(b.operation ?? "");
    if (!["remove", "replace", "finish", "refill"].includes(op)) {
      return json({ error: "Unsupported operation. Use remove, replace, finish, or refill." }, 400);
    }

    const { data: rp, error: rpErr } = await db
      .from("routine_products")
      .select("*,routines!inner(id,user_id,start_at)")
      .eq("id", b.routineProductId)
      .eq("routines.user_id", user.id)
      .maybeSingle();
    if (rpErr) throw rpErr;
    if (!rp) return json({ error: "Routine product not found." }, 404);

    const now = new Date();
    const nowIso = now.toISOString();
    const routineDay = rp.routines?.start_at
      ? Math.max(1, Math.floor((now.getTime() - new Date(rp.routines.start_at).getTime()) / 86400000) + 1)
      : 1;

    if (op === "remove") {
      await Promise.all([
        db.from("routine_products").update({ status: "removed", removed_at: nowIso, updated_at: nowIso }).eq("id", rp.id),
        db.from("routine_product_events").insert({
          routine_product_id: rp.id,
          event_type: "removed",
          occurred_at: nowIso,
          reason: b.reason ?? null,
          note: b.note ?? null,
        }),
        db.from("routine_timeline_events").insert({
          routine_id: rp.routine_id,
          event_type: "product_removed",
          event_at: nowIso,
          routine_day: routineDay,
          title: "Product removed",
          description: b.reason || "Removed from routine (history preserved)",
          related_entity_type: "routine_product",
          related_entity_id: rp.id,
        }),
      ]);
      return json({ ok: true, operation: "remove", routineProductId: rp.id });
    }

    if (op === "replace") {
      const newShelfItemId = String(b.newShelfItemId ?? "");
      if (!newShelfItemId) return json({ error: "newShelfItemId is required for replace." }, 400);

      const { data: newShelf } = await db
        .from("shelf_items")
        .select("id,variant_id")
        .eq("id", newShelfItemId)
        .eq("user_id", user.id)
        .eq("status", "active")
        .maybeSingle();
      if (!newShelf) return json({ error: "Replacement product is not active on your Shelf." }, 400);

      // Block exact duplicate in the same routine
      const { data: dup } = await db
        .from("routine_products")
        .select("id")
        .eq("routine_id", rp.routine_id)
        .eq("variant_id", newShelf.variant_id)
        .in("status", ["planned", "active"])
        .neq("id", rp.id)
        .maybeSingle();
      if (dup) return json({ error: "That exact product is already active in this routine." }, 400);

      // Mark old product replaced (history preserved)
      await db.from("routine_products").update({ status: "replaced", removed_at: nowIso, updated_at: nowIso }).eq("id", rp.id);

      // Create new routine_product in same category/order
      const { data: createdRp, error: crErr } = await db
        .from("routine_products")
        .insert({
          routine_id: rp.routine_id,
          routine_category_id: rp.routine_category_id,
          shelf_item_id: newShelf.id,
          variant_id: newShelf.variant_id,
          introduced_at: nowIso,
          status: "active",
          frequency_type: b.frequencyType ?? rp.frequency_type,
          interval_days: b.intervalDays ?? rp.interval_days,
          weekdays: b.weekdays ?? rp.weekdays,
          times_of_day: b.timesOfDay ?? rp.times_of_day,
          custom_schedule: b.customSchedule ?? rp.custom_schedule,
          required: rp.required,
          sort_order: rp.sort_order,
        })
        .select()
        .single();
      if (crErr) throw crErr;

      // Link active container for new shelf item
      let { data: container } = await db
        .from("product_containers")
        .select("id,remaining_percent")
        .eq("shelf_item_id", newShelf.id)
        .eq("user_id", user.id)
        .eq("status", "active")
        .order("container_number", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (!container) {
        const res = await db
          .from("product_containers")
          .insert({
            shelf_item_id: newShelf.id,
            user_id: user.id,
            container_number: 1,
            status: "active",
            remaining_percent: 100,
            source: "initial",
          })
          .select("id,remaining_percent")
          .single();
        container = res.data;
      }

      await Promise.all([
        container
          ? db.from("routine_product_containers").insert({
              routine_product_id: createdRp.id,
              container_id: container.id,
              start_percent: container.remaining_percent ?? 100,
            })
          : Promise.resolve(),
        db.from("routine_product_events").insert([
          {
            routine_product_id: rp.id,
            event_type: "replaced",
            related_routine_product_id: createdRp.id,
            occurred_at: nowIso,
            reason: b.reason ?? null,
            note: b.note ?? null,
          },
          {
            routine_product_id: createdRp.id,
            event_type: "introduced",
            related_routine_product_id: rp.id,
            container_id: container?.id ?? null,
            occurred_at: nowIso,
          },
        ]),
        db.from("routine_timeline_events").insert({
          routine_id: rp.routine_id,
          event_type: "product_replaced",
          event_at: nowIso,
          routine_day: routineDay,
          title: "Product replaced",
          description: b.reason || "Swapped product while preserving routine history",
          related_entity_type: "routine_product",
          related_entity_id: createdRp.id,
        }),
      ]);

      return json({ ok: true, operation: "replace", oldRoutineProductId: rp.id, newRoutineProductId: createdRp.id });
    }

    // finish or refill
    const { data: activeLink } = await db
      .from("routine_product_containers")
      .select("id,container_id,product_containers(id,remaining_percent,container_number)")
      .eq("routine_product_id", rp.id)
      .is("ended_at", null)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    const oldContainer: any = activeLink?.product_containers;

    if (op === "finish") {
      await Promise.all([
        oldContainer
          ? db
              .from("product_containers")
              .update({ remaining_percent: 0, status: "finished", finished_at: nowIso, updated_at: nowIso })
              .eq("id", oldContainer.id)
          : Promise.resolve(),
        activeLink
          ? db.from("routine_product_containers").update({ ended_at: nowIso, end_percent: 0 }).eq("id", activeLink.id)
          : Promise.resolve(),
        db.from("routine_quantity_events").insert({
          routine_product_id: rp.id,
          container_id: oldContainer?.id ?? null,
          percent_before: Number(oldContainer?.remaining_percent ?? 0),
          percent_after: 0,
          reason: "finished",
          occurred_at: nowIso,
        }),
        db.from("routine_product_events").insert({
          routine_product_id: rp.id,
          event_type: "finished",
          container_id: oldContainer?.id ?? null,
          occurred_at: nowIso,
          note: b.note ?? null,
        }),
        db.from("routine_timeline_events").insert({
          routine_id: rp.routine_id,
          event_type: "container_finished",
          event_at: nowIso,
          routine_day: routineDay,
          title: "Container finished",
          description: "Product reached 0% remaining",
          related_entity_type: "routine_product",
          related_entity_id: rp.id,
        }),
      ]);
      return json({ ok: true, operation: "finish", remainingPercent: 0 });
    }

    // op === "refill": new container without resetting routine
    const { data: latestContainer } = await db
      .from("product_containers")
      .select("container_number")
      .eq("shelf_item_id", rp.shelf_item_id)
      .eq("user_id", user.id)
      .order("container_number", { ascending: false })
      .limit(1)
      .maybeSingle();

    const nextNum = Number(latestContainer?.container_number ?? 0) + 1;

    if (oldContainer) {
      await Promise.all([
        db
          .from("product_containers")
          .update({ status: "finished", finished_at: nowIso, updated_at: nowIso })
          .eq("id", oldContainer.id),
        activeLink
          ? db
              .from("routine_product_containers")
              .update({ ended_at: nowIso, end_percent: Number(oldContainer.remaining_percent ?? 0) })
              .eq("id", activeLink.id)
          : Promise.resolve(),
      ]);
    }

    const { data: newContainer, error: ncErr } = await db
      .from("product_containers")
      .insert({
        shelf_item_id: rp.shelf_item_id,
        user_id: user.id,
        container_number: nextNum,
        status: "active",
        remaining_percent: 100,
        source: "refill",
      })
      .select()
      .single();
    if (ncErr) throw ncErr;

    await Promise.all([
      db.from("routine_product_containers").insert({
        routine_product_id: rp.id,
        container_id: newContainer.id,
        start_percent: 100,
      }),
      db.from("routine_product_events").insert({
        routine_product_id: rp.id,
        event_type: "refill",
        container_id: newContainer.id,
        occurred_at: nowIso,
        note: b.note ?? `Started container #${nextNum}`,
      }),
      db.from("routine_timeline_events").insert({
        routine_id: rp.routine_id,
        event_type: "refill",
        event_at: nowIso,
        routine_day: routineDay,
        title: `Container #${nextNum} started`,
        description: "Refilled product without resetting routine journey",
        related_entity_type: "routine_product",
        related_entity_id: rp.id,
      }),
    ]);

    return json({ ok: true, operation: "refill", containerId: newContainer.id, containerNumber: nextNum, remainingPercent: 100 });
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : "Product change failed" }, 400);
  }
});
