import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });
}

function getLocalDateParts(now: Date, tz: string) {
  try {
    const fmt = new Intl.DateTimeFormat("en-CA", {
      timeZone: tz || "UTC",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      weekday: "short",
    });
    const parts = Object.fromEntries(fmt.formatToParts(now).map((p) => [p.type, p.value]));
    const weekdayMap: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
    return {
      dateStr: `${parts.year}-${parts.month}-${parts.day}`,
      hhmm: `${parts.hour === "24" ? "00" : parts.hour}:${parts.minute}`,
      weekday: weekdayMap[parts.weekday] ?? now.getUTCDay(),
    };
  } catch {
    return {
      dateStr: now.toISOString().slice(0, 10),
      hhmm: now.toISOString().slice(11, 16),
      weekday: now.getUTCDay(),
    };
  }
}

function computeDayNumber(startAt: string | null, now = new Date()) {
  if (!startAt) return 1;
  return Math.max(1, Math.floor((now.getTime() - new Date(startAt).getTime()) / 86400000) + 1);
}

function isProductDueInSection(rp: any, routine: any, section: any, localWeekday: number, now: Date) {
  const start = new Date(routine.start_at ?? routine.created_at);
  const dayOffset = Math.floor((now.getTime() - start.getTime()) / 86400000);
  if (dayOffset < 0) return false;

  // Check if category is bound to a different section (except twice_daily which runs morning + night)
  const catSectionId = rp._sectionId;
  if (
    rp.frequency_type !== "twice_daily" &&
    rp.frequency_type !== "anytime" &&
    catSectionId &&
    section?.id &&
    catSectionId !== section.id
  ) {
    return false;
  }

  switch (rp.frequency_type) {
    case "anytime":
    case "daily":
      return true;
    case "interval":
      return dayOffset % Math.max(1, Number(rp.interval_days ?? 1)) === 0;
    case "weekly": {
      const weekdays = Array.isArray(rp.weekdays) ? rp.weekdays.map(Number) : [];
      return weekdays.length === 0 || weekdays.includes(localWeekday);
    }
    case "twice_daily":
      return section?.section_type === "morning" || section?.section_type === "night";
    case "custom": {
      const sched = rp.custom_schedule ?? {};
      if (Array.isArray(sched.weekdays) && sched.weekdays.length && !sched.weekdays.includes(localWeekday)) {
        return false;
      }
      if (Array.isArray(sched.section_types) && sched.section_types.length && section?.section_type) {
        return sched.section_types.includes(section.section_type);
      }
      return true;
    }
    default:
      return true;
  }
}

function isCurrentSection(section: any, hhmm: string) {
  if (!section || section.section_type === "anytime") return true;
  const start = section.start_time ? String(section.start_time).slice(0, 5) : null;
  const end = section.end_time ? String(section.end_time).slice(0, 5) : null;
  if (!start || !end) {
    if (section.section_type === "morning") return hhmm < "12:00";
    if (section.section_type === "afternoon") return hhmm >= "12:00" && hhmm < "18:00";
    if (section.section_type === "night") return hhmm >= "18:00";
    return true;
  }
  return start <= end ? hhmm >= start && hhmm <= end : hhmm >= start || hhmm <= end;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });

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

    const body = req.method === "POST" ? await req.json().catch(() => ({})) : {};
    const action = body.action ?? "resolve";
    const now = new Date();
    const nowIso = now.toISOString();

    // Lifecycle actions: pause, resume, extend, end, reorder
    if (action === "pause" && body.routineId) {
      const { data: r } = await db.from("routines").select("id,start_at").eq("id", body.routineId).eq("user_id", user.id).maybeSingle();
      if (!r) return json({ error: "Routine not found." }, 404);
      await Promise.all([
        db.from("routines").update({ status: "paused", updated_at: nowIso }).eq("id", r.id),
        db.from("routine_pauses").insert({ routine_id: r.id, paused_at: nowIso, reason: body.reason ?? null }),
        db.from("routine_timeline_events").insert({
          routine_id: r.id,
          event_type: "paused",
          event_at: nowIso,
          routine_day: computeDayNumber(r.start_at, now),
          title: "Routine paused",
          description: body.reason || "Routine paused by user",
        }),
      ]);
      return json({ ok: true, status: "paused" });
    }

    if (action === "resume" && body.routineId) {
      const { data: r } = await db.from("routines").select("id,start_at").eq("id", body.routineId).eq("user_id", user.id).maybeSingle();
      if (!r) return json({ error: "Routine not found." }, 404);
      const { data: openPause } = await db
        .from("routine_pauses")
        .select("id")
        .eq("routine_id", r.id)
        .is("resumed_at", null)
        .order("paused_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      await Promise.all([
        db.from("routines").update({ status: "active", updated_at: nowIso }).eq("id", r.id),
        openPause ? db.from("routine_pauses").update({ resumed_at: nowIso }).eq("id", openPause.id) : Promise.resolve(),
        db.from("routine_timeline_events").insert({
          routine_id: r.id,
          event_type: "resumed",
          event_at: nowIso,
          routine_day: computeDayNumber(r.start_at, now),
          title: "Routine resumed",
          description: "Routine resumed without resetting Day numbering",
        }),
      ]);
      return json({ ok: true, status: "active" });
    }

    if (action === "extend" && body.routineId && body.newPlannedEndAt) {
      const { data: r } = await db.from("routines").select("id,start_at,planned_end_at").eq("id", body.routineId).eq("user_id", user.id).maybeSingle();
      if (!r) return json({ error: "Routine not found." }, 404);
      const newEnd = new Date(body.newPlannedEndAt).toISOString();
      await Promise.all([
        // Never touch start_at: preserves Day numbering & history
        db.from("routines").update({ planned_end_at: newEnd, status: "active", updated_at: nowIso }).eq("id", r.id),
        db.from("routine_timeline_events").insert({
          routine_id: r.id,
          event_type: "extended",
          event_at: nowIso,
          routine_day: computeDayNumber(r.start_at, now),
          title: "Routine extended",
          description: `Extended through ${newEnd.slice(0, 10)}`,
          metadata: { previous_planned_end_at: r.planned_end_at, new_planned_end_at: newEnd },
        }),
      ]);
      return json({ ok: true, plannedEndAt: newEnd });
    }

    if (action === "end" && body.routineId) {
      const { data: r } = await db.from("routines").select("id,start_at").eq("id", body.routineId).eq("user_id", user.id).maybeSingle();
      if (!r) return json({ error: "Routine not found." }, 404);
      const finalStatus = body.status === "stopped" ? "stopped" : "completed";
      const endedIncomplete = Boolean(body.endedIncomplete);
      await Promise.all([
        db.from("routines").update({
          status: finalStatus,
          completed_at: nowIso,
          updated_at: nowIso,
          metadata: { ended_incomplete: endedIncomplete },
        }).eq("id", r.id),
        db.from("routine_timeline_events").insert({
          routine_id: r.id,
          event_type: finalStatus,
          event_at: nowIso,
          routine_day: computeDayNumber(r.start_at, now),
          title: finalStatus === "completed" ? "Routine completed" : "Routine ended",
          description: endedIncomplete ? "Ended with incomplete scheduled tracking" : "Routine finished",
        }),
      ]);
      return json({ ok: true, status: finalStatus });
    }

    if (action === "circlePreview" && body.circleId && body.routineId) {
      const circleId = String(body.circleId);
      const routineId = String(body.routineId);
      const { data, error } = await db.rpc("get_circle_routine_preview", {
        p_circle_id: circleId,
        p_routine_id: routineId,
      });
      if (error) throw error;
      if (!data || typeof data !== "object") {
        return json({ error: "Routine preview unavailable." }, 404);
      }
      return json({ ok: true, routine: data, preview: true });
    }

    // Default action: resolve current due sessions (batched, zero N+1)
    let query = db
      .from("routines")
      .select(
        "*,routine_sections(*),routine_categories(*,product_categories(*)),routine_products(*,routine_product_containers(*,product_containers(id,remaining_percent,estimated_finish_at,daily_usage_amount,status,container_number)),shelf_items(*,product_variants(*,products(*),product_3d_assets(*))))",
      )
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    if (body.routineId) query = query.eq("id", body.routineId);

    const { data: routines, error: rErr } = await query;
    if (rErr) throw rErr;
    const rows = Array.isArray(routines) ? routines : [];
    const activeRows = rows.filter((r: any) => r.status === "active");
    const activeIds = activeRows.map((r: any) => r.id);

    // Fetch all open/today sessions for active routines in ONE batched query
    let sessionsByRoutine = new Map<string, any[]>();
    if (activeIds.length > 0) {
      const { data: allSessions, error: sErr } = await db
        .from("routine_sessions")
        .select("*,routine_session_items(*)")
        .in("routine_id", activeIds)
        .in("status", ["pending", "in_progress", "completed"])
        .gte("session_date", new Date(now.getTime() - 7 * 86400000).toISOString().slice(0, 10));
      if (sErr) throw sErr;
      for (const s of allSessions ?? []) {
        const list = sessionsByRoutine.get(s.routine_id) ?? [];
        list.push(s);
        sessionsByRoutine.set(s.routine_id, list);
      }
    }

    // Batched missed-session marking & today session creation
    const overdueSessionIds: string[] = [];
    const missedEvents: any[] = [];
    const sessionsToCreate: any[] = [];
    const routineContextMap = new Map<string, { local: ReturnType<typeof getLocalDateParts>; sections: any[] }>();

    for (const r of activeRows) {
      const local = getLocalDateParts(now, r.timezone || "UTC");
      const sections = (r.routine_sections ?? []).sort((a: any, b: any) => a.sort_order - b.sort_order);
      routineContextMap.set(r.id, { local, sections });

      const rSessions = sessionsByRoutine.get(r.id) ?? [];
      for (const s of rSessions) {
        if ((s.status === "pending" || s.status === "in_progress") && s.session_date < local.dateStr) {
          overdueSessionIds.push(s.id);
          const dueItems = (s.routine_session_items ?? []).filter((it: any) => it.state === "due");
          for (const it of dueItems) {
            missedEvents.push({
              routine_id: r.id,
              routine_product_id: it.routine_product_id,
              session_id: s.id,
              event_type: "missed",
              occurred_at: nowIso,
              source: "system",
            });
          }
        }
      }

      // Ensure today's sessions exist for each section
      for (const sec of sections) {
        const exists = rSessions.some((s: any) => s.section_id === sec.id && s.session_date === local.dateStr);
        if (!exists) {
          sessionsToCreate.push({
            routine_id: r.id,
            section_id: sec.id,
            scheduled_for: nowIso,
            session_date: local.dateStr,
            status: "pending",
          });
        }
      }
    }

    if (overdueSessionIds.length > 0) {
      await Promise.all([
        db.from("routine_sessions").update({ status: "missed" }).in("id", overdueSessionIds),
        db.from("routine_session_items").update({ state: "missed" }).in("session_id", overdueSessionIds).eq("state", "due"),
        missedEvents.length ? db.from("routine_usage_events").insert(missedEvents) : Promise.resolve(),
      ]);
    }

    if (sessionsToCreate.length > 0) {
      const { data: createdSessions } = await db
        .from("routine_sessions")
        .insert(sessionsToCreate)
        .select();
      const newItems: any[] = [];
      for (const s of createdSessions ?? []) {
        const r = activeRows.find((x: any) => x.id === s.routine_id);
        const ctx = routineContextMap.get(s.routine_id);
        const sec = ctx?.sections.find((x: any) => x.id === s.section_id);
        const catSecMap = new Map((r?.routine_categories ?? []).map((c: any) => [c.id, c.section_id]));
        const dueProds = (r?.routine_products ?? [])
          .filter((rp: any) => ["planned", "active"].includes(rp.status))
          .map((rp: any) => ({ ...rp, _sectionId: catSecMap.get(rp.routine_category_id) }))
          .filter((rp: any) => isProductDueInSection(rp, r, sec, ctx!.local.weekday, now));

        const itemsForSession = dueProds.map((rp: any) => ({
          session_id: s.id,
          routine_product_id: rp.id,
          state: "due",
        }));
        newItems.push(...itemsForSession);
        const list = sessionsByRoutine.get(s.routine_id) ?? [];
        list.push({ ...s, routine_session_items: itemsForSession });
        sessionsByRoutine.set(s.routine_id, list);
      }
      if (newItems.length > 0) {
        await db.from("routine_session_items").upsert(newItems, { onConflict: "session_id,routine_product_id" });
      }
    }

    // Build response: due-now items + routine models
    const result = rows.map((r: any) => {
      const local = getLocalDateParts(now, r.timezone || "UTC");
      const sections = (r.routine_sections ?? []).sort((a: any, b: any) => a.sort_order - b.sort_order);
      const catMap = new Map((r.routine_categories ?? []).map((c: any) => [c.id, c]));
      const rSessions = (sessionsByRoutine.get(r.id) ?? []).filter((s: any) => s.session_date === local.dateStr);
      const activeSection = sections.find((s: any) => isCurrentSection(s, local.hhmm)) ?? null;
      const currentSession = activeSection ? rSessions.find((s: any) => s.section_id === activeSection.id) ?? null : null;
      const itemStateMap = new Map(
        (currentSession?.routine_session_items ?? []).map((it: any) => [it.routine_product_id, it]),
      );

      const allActiveProducts = (r.routine_products ?? [])
        .filter((rp: any) => ["planned", "active"].includes(rp.status))
        .sort((a: any, b: any) => a.sort_order - b.sort_order)
        .map((rp: any, idx: number) => {
          const cat: any = catMap.get(rp.routine_category_id);
          const product = rp.shelf_items?.product_variants?.products;
          const variant = rp.shelf_items?.product_variants;
          const activeContainerLink = (rp.routine_product_containers ?? []).find((c: any) => !c.ended_at) ??
            rp.routine_product_containers?.[0];
          const container = activeContainerLink?.product_containers;
          const asset3d = (variant?.product_3d_assets ?? []).find((a: any) => a.status === "ready") ?? null;
          const productSection = sections.find((s: any) => s.id === cat?.section_id);
          const productSession = rSessions.find((s: any) => s.section_id === productSection?.id);
          const sessionItem: any = (productSession?.routine_session_items ?? []).find((it: any) => it.routine_product_id === rp.id) ?? itemStateMap.get(rp.id);
          const dueNow = activeSection
            ? isProductDueInSection({ ...rp, _sectionId: cat?.section_id }, r, activeSection, local.weekday, now)
            : false;
          const sectionEnd = productSection?.end_time ? String(productSection.end_time).slice(0, 5)
            : productSection?.section_type === "morning" ? "12:00"
            : productSection?.section_type === "afternoon" ? "18:00" : "24:00";
          const started = getLocalDateParts(new Date(r.start_at ?? r.created_at), r.timezone || "UTC");
          const passed = productSection && productSection.section_type !== "anytime" && local.hhmm >= sectionEnd
            && (started.dateStr < local.dateStr || (started.dateStr === local.dateStr && started.hhmm < sectionEnd))
            && isProductDueInSection({ ...rp, _sectionId: cat?.section_id }, r, productSection, local.weekday, now);

          return {
            id: rp.id,
            order: idx + 1,
            productId: String(product?.id ?? rp.variant_id),
            variantId: rp.variant_id,
            shelfItemId: rp.shelf_item_id,
            productName: String(product?.canonical_name ?? "Product"),
            brand: String(product?.brand_name ?? ""),
            image: String(product?.metadata?.image_url ?? ""),
            actionTitle: String(cat?.display_name ?? "Step"),
            formatLabel: String(cat?.display_name ?? "Product"),
            frequencyType: rp.frequency_type,
            intervalDays: rp.interval_days ?? undefined,
            weekdays: Array.isArray(rp.weekdays) ? rp.weekdays.map(Number) : undefined,
            sectionId: cat?.section_id ?? activeSection?.id ?? null,
            sectionType: sections.find((s: any) => s.id === cat?.section_id)?.section_type ?? activeSection?.section_type ?? "anytime",
            remainingPercent: Number(container?.remaining_percent ?? 100),
            estimatedFinishAt: container?.estimated_finish_at ?? null,
            sizeValue: variant?.size_value ?? null,
            sizeUnit: variant?.size_unit ?? null,
            containerId: container?.id ?? null,
            containerNumber: container?.container_number ?? 1,
            model3dUrl: asset3d?.model_url ?? null,
            model3dThumbnailUrl: asset3d?.thumbnail_url ?? null,
            dueNow,
            sessionState: sessionItem?.state === "completed" || sessionItem?.state === "skipped" ? sessionItem.state : dueNow ? "due" : passed ? "missed" : "not_due",
            completedToday: sessionItem?.state === "completed",
            skippedToday: sessionItem?.state === "skipped",
          };
        });

      const dueItems = allActiveProducts.filter((p: any) => p.dueNow);
      const needsCompletionChoice =
        r.routine_type === "time_based" &&
        r.status === "active" &&
        r.planned_end_at &&
        new Date(r.planned_end_at).getTime() <= now.getTime();

      return {
        id: r.id,
        name: r.name,
        domain: r.domain,
        goalType: r.goal_type,
        circleGoalId: r.circle_goal_id,
        journeyId: r.journey_id ?? null,
        routineType: r.routine_type,
        status: r.status,
        visibility: r.visibility,
        timezone: r.timezone,
        startAt: r.start_at,
        plannedEndAt: r.planned_end_at,
        dayNumber: computeDayNumber(r.start_at, now),
        totalDays: r.planned_end_at ? Math.max(1, computeDayNumber(r.start_at, new Date(r.planned_end_at))) : undefined,
        needsCompletionChoice,
        currentSessionId: currentSession?.id ?? null,
        currentSessionStatus: currentSession?.status ?? "pending",
        currentSection: activeSection
          ? { id: activeSection.id, name: activeSection.name, sectionType: activeSection.section_type }
          : null,
        sections: sections.map((s: any) => ({
          id: s.id,
          name: s.name,
          sectionType: s.section_type,
          sortOrder: s.sort_order,
          startTime: s.start_time,
          endTime: s.end_time,
        })),
        dueItems,
        allProducts: allActiveProducts,
        allDueComplete: dueItems.length > 0 && dueItems.every((it: any) => it.sessionState === "completed" || it.sessionState === "skipped"),
      };
    });

    return json({ ok: true, routines: result });
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : "Failed to resolve routine session" }, 400);
  }
});
