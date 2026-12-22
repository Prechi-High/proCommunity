import { createClient } from "npm:@supabase/supabase-js@2";

const json = (body: unknown, status = 200) =>
  Response.json(body, {
    status,
    headers: { "Content-Type": "application/json" },
  });

const NEAR_FINISH_MS = 7 * 86_400_000;
const DEDUPE_PREFIX = "low_product:container:";

function isNearFinish(iso: string | null, now: Date): boolean {
  if (!iso) return false;
  const finish = new Date(iso);
  if (Number.isNaN(finish.getTime())) return false;
  const ms = finish.getTime() - now.getTime();
  return ms >= 0 && ms <= NEAR_FINISH_MS;
}

function lowProductEnabled(
  prefs: Array<{ enabled: boolean; routine_id: string | null }>,
  routineIds: string[],
): boolean {
  if (!prefs.length) return true;
  const global = prefs.find((p) => !p.routine_id);
  if (global && !global.enabled) return false;
  const scoped = prefs.filter((p) => p.routine_id && routineIds.includes(p.routine_id));
  if (!scoped.length) return global?.enabled !== false;
  return scoped.some((p) => p.enabled);
}

async function authorizeWorker(db: ReturnType<typeof createClient>, req: Request) {
  const supplied = req.headers.get("x-unmask-worker-token") || "";
  const cfg = await db.from("product_worker_config").select("worker_token").eq("id", true).maybeSingle();
  if (!supplied || supplied !== cfg.data?.worker_token) return false;
  return true;
}

Deno.serve(async (req) => {
  if (req.method !== "POST" && req.method !== "GET") return json({ error: "Method not allowed" }, 405);

  try {
    const base = Deno.env.get("SUPABASE_URL") || "";
    const sk = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}");
    const service = sk.default || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
    if (!base || !service) return json({ error: "Not configured" }, 503);

    const db = createClient(base, service);
    if (!(await authorizeWorker(db, req))) return json({ error: "Unauthorized" }, 401);

    const now = new Date();
    const limit = Math.min(40, Number(new URL(req.url).searchParams.get("limit") || 25));
    const horizon = new Date(now.getTime() + NEAR_FINISH_MS).toISOString();

    const { data: containers, error } = await db
      .from("product_containers")
      .select(
        "id,estimated_finish_at,remaining_percent,shelf_item_id,shelf_items(id,user_id,variant_id,product_id,routine_products(routine_id,status))",
      )
      .not("estimated_finish_at", "is", null)
      .lte("estimated_finish_at", horizon)
      .gte("estimated_finish_at", now.toISOString())
      .order("estimated_finish_at", { ascending: true })
      .limit(limit);

    if (error) throw error;

    let inserted = 0;
    let skipped = 0;

    for (const row of containers ?? []) {
      if (!isNearFinish(row.estimated_finish_at, now)) {
        skipped++;
        continue;
      }
      const shelf = row.shelf_items as any;
      if (!shelf?.user_id) {
        skipped++;
        continue;
      }
      const userId = String(shelf.user_id);
      const routineIds = (Array.isArray(shelf.routine_products) ? shelf.routine_products : [])
        .filter((rp: any) => ["planned", "active"].includes(String(rp.status)))
        .map((rp: any) => String(rp.routine_id))
        .filter(Boolean);

      const { data: prefs } = await db
        .from("routine_notifications")
        .select("enabled,routine_id")
        .eq("user_id", userId)
        .eq("notification_type", "low_product");

      if (!lowProductEnabled(prefs ?? [], routineIds)) {
        skipped++;
        continue;
      }

      const dedupeKey = DEDUPE_PREFIX + row.id;
      const finishLabel = new Date(row.estimated_finish_at).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      });

      const { error: insErr } = await db.from("user_in_app_notifications").upsert(
        {
          user_id: userId,
          notification_type: "low_product",
          dedupe_key: dedupeKey,
          title: "Product running low",
          body: `One of your shelf products may run out around ${finishLabel}.`,
          payload: {
            container_id: row.id,
            shelf_item_id: shelf.id,
            estimated_finish_at: row.estimated_finish_at,
            remaining_percent: row.remaining_percent,
          },
        },
        { onConflict: "user_id,dedupe_key", ignoreDuplicates: true },
      );

      if (insErr) {
        if (insErr.code === "23505") skipped++;
        else throw insErr;
      } else {
        inserted++;
      }
    }

    return json({
      ok: true,
      scanned: (containers ?? []).length,
      inserted,
      skipped,
    });
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : "near-finish scan failed" }, 500);
  }
});