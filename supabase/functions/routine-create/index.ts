import { createClient } from "npm:@supabase/supabase-js@2";
import { attachRoutineToJourney } from "./_shared/journeyHttp.ts";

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

const VALID_FREQUENCIES = new Set([
  "daily",
  "interval",
  "weekly",
  "twice_daily",
  "custom",
  "anytime",
]);

const VALID_SECTION_TYPES = new Set([
  "morning",
  "afternoon",
  "night",
  "anytime",
  "custom",
]);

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

    const body = await req.json();
    const name = String(body.name ?? "").trim();
    if (!name) return json({ error: "Routine name is required." }, 400);

    const domain = String(body.domain ?? "Skincare").trim() || "Skincare";
    const goalType = body.goalType === "circle" ? "circle" : "personal";
    const circleGoalId = goalType === "circle" ? body.circleGoalId ?? null : null;
    const journeyId = body.journeyId ? String(body.journeyId) : null;
    const routineType = body.routineType === "time_based" ? "time_based" : "ongoing";
    const visibility = ["private", "followers", "circle", "public"].includes(body.visibility)
      ? body.visibility
      : "private";
    const timezone = String(body.timezone ?? "UTC").trim() || "UTC";
    const startAt = body.startAt ? new Date(body.startAt).toISOString() : new Date().toISOString();
    const plannedEndAt =
      routineType === "time_based" && body.plannedEndAt
        ? new Date(body.plannedEndAt).toISOString()
        : null;

    const rawProducts = Array.isArray(body.products) ? body.products : [];
    if (rawProducts.length === 0) {
      return json({ error: "Add at least one Shelf product before creating a routine." }, 400);
    }

    // 1. Validate user owns active Shelf items (batched)
    const shelfIds = [...new Set(rawProducts.map((p: any) => String(p.shelfItemId)))];
    if (shelfIds.length !== rawProducts.length) {
      return json({ error: "Duplicate Shelf product cannot be added twice to the same routine." }, 400);
    }

    const { data: shelfRows, error: shelfErr } = await db
      .from("shelf_items")
      .select("id,variant_id,category_id,product_variants(id,product_id)")
      .eq("user_id", user.id)
      .eq("status", "active")
      .in("id", shelfIds);
    if (shelfErr) throw shelfErr;
    if (!shelfRows || shelfRows.length !== shelfIds.length) {
      return json({ error: "One or more selected products are not active on your Shelf." }, 400);
    }

    // 2. Prevent exact duplicate product/variant identity in the same routine
    const seenVariantIds = new Set<string>();
    const shelfMap = new Map<string, any>();
    for (const s of shelfRows) {
      if (seenVariantIds.has(s.variant_id)) {
        return json({ error: "Exact duplicate product identity cannot appear twice in one routine." }, 400);
      }
      seenVariantIds.add(s.variant_id);
      shelfMap.set(s.id, s);
    }

    // 3. Validate each product's frequency rule
    for (const p of rawProducts) {
      const freq = String(p.frequencyType ?? "daily");
      if (!VALID_FREQUENCIES.has(freq)) {
        return json({ error: `Invalid frequency type: ${freq}` }, 400);
      }
      if (freq === "interval" && (!Number.isInteger(Number(p.intervalDays)) || Number(p.intervalDays) < 1)) {
        return json({ error: "Interval frequency requires intervalDays >= 1." }, 400);
      }
    }

    // 4. Validate Circle goal if goalType === "circle"
    let circleGoal: any = null;
    if (goalType === "circle") {
      if (!circleGoalId) return json({ error: "Circle goal ID is required for Circle routines." }, 400);
      const { data: cg, error: cgErr } = await db
        .from("circle_routine_goals")
        .select("id,status,start_at,end_at")
        .eq("id", circleGoalId)
        .eq("status", "active")
        .maybeSingle();
      if (cgErr) throw cgErr;
      if (!cg) return json({ error: "Selected Circle goal is not active or unavailable." }, 400);
      circleGoal = cg;
    }

    // 5. Create routine
    const { data: routine, error: rErr } = await db
      .from("routines")
      .insert({
        user_id: user.id,
        name,
        domain,
        goal_type: goalType,
        circle_goal_id: circleGoalId,
        routine_type: routineType,
        status: "active",
        start_at: startAt,
        planned_end_at: plannedEndAt,
        visibility,
        timezone,
        metadata: body.metadata && typeof body.metadata === "object" ? body.metadata : {},
      })
      .select()
      .single();
    if (rErr) throw rErr;

    // 6. Create sections (batched)
    const rawSections =
      Array.isArray(body.sections) && body.sections.length > 0
        ? body.sections
        : [{ key: "morning", name: "Morning", sectionType: "morning", startTime: "07:00", endTime: "12:00" }];

    const sectionInserts = rawSections.map((s: any, i: number) => ({
      routine_id: routine.id,
      name: String(s.name ?? "Section").trim() || "Section",
      section_type: VALID_SECTION_TYPES.has(s.sectionType) ? s.sectionType : "custom",
      sort_order: typeof s.sortOrder === "number" ? s.sortOrder : i,
      start_time: s.startTime ?? null,
      end_time: s.endTime ?? null,
    }));

    const { data: sections, error: secErr } = await db
      .from("routine_sections")
      .insert(sectionInserts)
      .select();
    if (secErr) throw secErr;

    const sectionByKey = new Map<string, any>();
    rawSections.forEach((raw: any, idx: number) => {
      const created = sections?.[idx];
      if (created) {
        if (raw.key) sectionByKey.set(String(raw.key), created);
        sectionByKey.set(String(raw.sectionType), created);
        sectionByKey.set(String(raw.name), created);
        sectionByKey.set(created.id, created);
      }
    });
    const fallbackSection = sections?.[0] ?? null;

    // 7. Create routine_categories per (categoryId, sectionId) pair so multi-section ordering is preserved
    const catIds = [
      ...new Set(
        rawProducts
          .map((p: any) => p.categoryId || shelfMap.get(p.shelfItemId)?.category_id)
          .filter(Boolean),
      ),
    ];
    let catCatalog: Array<{ id: string; name: string }> = [];
    if (catIds.length > 0) {
      const { data, error: catCatalogErr } = await db
        .from("product_categories")
        .select("id,name")
        .in("id", catIds);
      if (catCatalogErr) throw catCatalogErr;
      catCatalog = data ?? [];
    } else {
      const { data: otherCat } = await db
        .from("product_categories")
        .select("id,name")
        .eq("name", "Other")
        .eq("active", true)
        .limit(1)
        .maybeSingle();
      if (otherCat?.id) catCatalog = [otherCat];
    }
    const catNameMap = new Map(catCatalog.map((c: any) => [c.id, c.name]));
    const fallbackCategoryId = catCatalog[0]?.id ?? null;

    const catPairKeys: string[] = [];
    const catPairRows: any[] = [];
    for (const p of rawProducts) {
      const catId = p.categoryId || shelfMap.get(p.shelfItemId)?.category_id || fallbackCategoryId;
      if (!catId) {
        return json({ error: "Each routine product needs a category. Pick one in the builder." }, 400);
      }
      const sec = sectionByKey.get(String(p.sectionKey ?? p.sectionId ?? "")) ?? fallbackSection;
      const pairKey = `${catId}::${sec?.id ?? "none"}`;
      if (!catPairKeys.includes(pairKey)) {
        catPairKeys.push(pairKey);
        catPairRows.push({
          routine_id: routine.id,
          category_id: catId,
          display_name: String(p.categoryDisplayName || catNameMap.get(catId) || "Other"),
          sort_order: typeof p.categorySortOrder === "number" ? p.categorySortOrder : catPairRows.length,
          section_id: sec?.id ?? null,
        });
      }
    }

    const { data: createdCats, error: rcErr } = await db
      .from("routine_categories")
      .insert(catPairRows)
      .select();
    if (rcErr) throw rcErr;

    const rcMap = new Map<string, any>();
    catPairKeys.forEach((k, idx) => {
      if (createdCats?.[idx]) rcMap.set(k, createdCats[idx]);
    });

    // 8. Create routine_products (batched)
    const productRows = rawProducts.map((p: any, idx: number) => {
      const shelfRow = shelfMap.get(p.shelfItemId);
      const catId = p.categoryId || shelfRow.category_id || fallbackCategoryId;
      const sec = sectionByKey.get(String(p.sectionKey ?? p.sectionId ?? "")) ?? fallbackSection;
      const rc = rcMap.get(`${catId}::${sec?.id ?? "none"}`);
      return {
        routine_id: routine.id,
        routine_category_id: rc?.id,
        shelf_item_id: p.shelfItemId,
        variant_id: shelfRow.variant_id,
        introduced_at: startAt,
        status: "active",
        frequency_type: p.frequencyType ?? "daily",
        interval_days: p.intervalDays ?? null,
        weekdays: Array.isArray(p.weekdays) ? p.weekdays : null,
        times_of_day: Array.isArray(p.timesOfDay) ? p.timesOfDay : null,
        custom_schedule: p.customSchedule ?? null,
        required: p.required ?? true,
        sort_order: typeof p.sortOrder === "number" ? p.sortOrder : idx,
      };
    });

    const { data: routineProducts, error: rpErr } = await db
      .from("routine_products")
      .insert(productRows)
      .select();
    if (rpErr) throw rpErr;

    // 9. Link active containers in batch (create container #1 for any shelf item lacking one)
    const { data: existingContainers } = await db
      .from("product_containers")
      .select("id,shelf_item_id,remaining_percent,container_number")
      .eq("user_id", user.id)
      .eq("status", "active")
      .in("shelf_item_id", shelfIds)
      .order("container_number", { ascending: false });

    const containerByShelf = new Map<string, any>();
    for (const c of existingContainers ?? []) {
      if (!containerByShelf.has(c.shelf_item_id)) containerByShelf.set(c.shelf_item_id, c);
    }

    const missingShelfIds = shelfIds.filter((id) => !containerByShelf.has(id));
    if (missingShelfIds.length > 0) {
      const { data: newContainers } = await db
        .from("product_containers")
        .insert(
          missingShelfIds.map((sid) => ({
            shelf_item_id: sid,
            user_id: user.id,
            container_number: 1,
            status: "active",
            remaining_percent: 100,
            source: "initial",
          })),
        )
        .select();
      for (const c of newContainers ?? []) containerByShelf.set(c.shelf_item_id, c);
    }

    const nowIso = new Date().toISOString();
    const linkRows = (routineProducts ?? [])
      .map((rp: any) => {
        const c = containerByShelf.get(rp.shelf_item_id);
        return c
          ? { routine_product_id: rp.id, container_id: c.id, start_percent: c.remaining_percent ?? 100 }
          : null;
      })
      .filter(Boolean);

    const productEventRows = (routineProducts ?? []).map((rp: any) => ({
      routine_product_id: rp.id,
      event_type: "introduced",
      container_id: containerByShelf.get(rp.shelf_item_id)?.id ?? null,
      occurred_at: nowIso,
    }));

    // 10. Parallel batched side-effects: container links, product events, timeline, milestones, notifications, circle participation
    const ops: Promise<any>[] = [
      linkRows.length ? db.from("routine_product_containers").insert(linkRows) : Promise.resolve(),
      productEventRows.length ? db.from("routine_product_events").insert(productEventRows) : Promise.resolve(),
      db.from("routine_timeline_events").insert({
        routine_id: routine.id,
        event_type: "started",
        event_at: nowIso,
        routine_day: 1,
        title: "Day 1 started",
        description: `${name} routine started`,
      }),
      db.from("routine_milestones").insert(
        [1, 3, 7, 14, 21, 30, 45, 60, 66, 90, 120, 180, 365].map((n) => ({
          routine_id: routine.id,
          milestone_type: "day",
          threshold_value: n,
          title: `Day ${n}`,
          status: "pending",
        })),
      ),
      db.from("routine_notifications").insert(
        ["routine_reminder", "missed_session", "low_product", "milestone", "circle"].map((t) => ({
          user_id: user.id,
          routine_id: routine.id,
          notification_type: t,
          enabled: true,
        })),
      ),
    ];

    if (circleGoal) {
      const offsetDays = circleGoal.start_at
        ? Math.max(0, Math.floor((Date.now() - new Date(circleGoal.start_at).getTime()) / 86400000))
        : 0;
      ops.push(
        db.from("circle_routine_participations").insert({
          circle_goal_id: circleGoal.id,
          user_id: user.id,
          routine_id: routine.id,
          joined_at: nowIso,
          status: "active",
          progress_offset_days: offsetDays,
        }),
      );
    }

    await Promise.all(ops);

    if (journeyId) {
      await attachRoutineToJourney(db, journeyId, routine.id, user.id, "created_with_routine");
    }

    return json({
      ok: true,
      routineId: routine.id,
      journeyId: journeyId ?? null,
      sectionsCount: sections?.length ?? 0,
      productsCount: routineProducts?.length ?? 0,
    });
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : "Failed to create routine" }, 400);
  }
});
