import { createClient } from "npm:@supabase/supabase-js@2";
import { findCatalogMatch, norm } from "../_shared/productCatalogMatch.ts";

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

function moderatorIds(): Set<string> {
  const raw = Deno.env.get("UNMASK_MODERATOR_USER_IDS") || "";
  return new Set(raw.split(",").map((s) => s.trim()).filter(Boolean));
}

function isModerator(user: { id: string; app_metadata?: Record<string, unknown> }) {
  if (moderatorIds().has(user.id)) return true;
  const role = user.app_metadata?.role ?? user.app_metadata?.unmask_role;
  return role === "moderator" || role === "admin";
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });

  try {
    const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
    if (!token) return json({ error: "Authentication required." }, 401);

    const base = Deno.env.get("SUPABASE_URL") || "";
    const secrets = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}");
    const service = secrets.default || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
    if (!base || !service) return json({ error: "Moderation API not configured." }, 503);

    const admin = createClient(base, service);
    const {
      data: { user },
      error: authErr,
    } = await admin.auth.getUser(token);
    if (authErr || !user) return json({ error: "Authentication required." }, 401);
    if (!isModerator(user)) return json({ error: "Moderator access required." }, 403);

    const body = req.method === "POST" ? await req.json().catch(() => ({})) : {};
    const action = String(
      body.action ?? (req.method === "GET" ? "list_pending" : ""),
    );

    if (action === "list_pending") {
      const q = String(body.q ?? new URL(req.url).searchParams.get("q") ?? "").trim();
      let query = admin
        .from("products")
        .select(
          "id,brand_name,canonical_name,normalized_name,submitted_by,lifecycle_status,origin,created_at,product_variants(id,variant_name,barcode,size_value,size_unit,normalized_variant_key)",
        )
        .eq("origin", "user")
        .eq("lifecycle_status", "pending")
        .order("created_at", { ascending: false })
        .limit(50);

      if (q) {
        query = query.or(`canonical_name.ilike.%${q}%,brand_name.ilike.%${q}%`);
      }

      const { data, error } = await query;
      if (error) throw error;

      const submitterIds = [...new Set((data ?? []).map((p: any) => p.submitted_by).filter(Boolean))];
      let profiles: Record<string, string> = {};
      if (submitterIds.length) {
        const { data: profs } = await admin
          .from("profiles")
          .select("id,display_name")
          .in("id", submitterIds);
        profiles = Object.fromEntries((profs ?? []).map((p: any) => [p.id, p.display_name || p.id]));
      }

      const items = (data ?? []).map((p: any) => ({
        ...p,
        submitter_label: profiles[p.submitted_by] ?? p.submitted_by,
      }));

      return json({ ok: true, items });
    }

    if (action === "search_catalog") {
      const q = String(body.q ?? "").trim();
      if (q.length < 2) return json({ ok: true, results: [] });
      const { data, error } = await admin
        .from("products")
        .select("id,brand_name,canonical_name,origin,lifecycle_status,product_variants(id,variant_name,barcode)")
        .neq("lifecycle_status", "rejected")
        .or(`canonical_name.ilike.%${q}%,brand_name.ilike.%${q}%`)
        .limit(20);
      if (error) throw error;
      const results = (data ?? []).filter((p: any) => p.origin !== "user" || p.lifecycle_status === "verified");
      return json({ ok: true, results });
    }

    const productId = String(body.productId ?? "");
    if (!productId) return json({ error: "productId is required." }, 400);

    if (action === "approve") {
      const { data, error } = await admin
        .from("products")
        .update({
          lifecycle_status: "verified",
          verification_status: "partially_verified",
          updated_at: new Date().toISOString(),
        })
        .eq("id", productId)
        .eq("lifecycle_status", "pending")
        .select()
        .maybeSingle();
      if (error) throw error;
      if (!data) return json({ error: "Product not found or not pending." }, 404);
      return json({ ok: true, product: data });
    }

    if (action === "reject") {
      const { data, error } = await admin
        .from("products")
        .update({
          lifecycle_status: "rejected",
          updated_at: new Date().toISOString(),
        })
        .eq("id", productId)
        .eq("lifecycle_status", "pending")
        .select()
        .maybeSingle();
      if (error) throw error;
      if (!data) return json({ error: "Product not found or not pending." }, 404);
      return json({ ok: true, product: data });
    }

    if (action === "merge") {
      const targetVariantId = String(body.targetVariantId ?? "");
      if (!targetVariantId) return json({ error: "targetVariantId is required." }, 400);

      const { data: pending } = await admin
        .from("products")
        .select("id,lifecycle_status,product_variants(id)")
        .eq("id", productId)
        .eq("lifecycle_status", "pending")
        .maybeSingle();
      if (!pending) return json({ error: "Pending product not found." }, 404);

      const { data: targetVariant } = await admin
        .from("product_variants")
        .select("id,product_id,products(id,lifecycle_status)")
        .eq("id", targetVariantId)
        .maybeSingle();
      if (!targetVariant) return json({ error: "Target variant not found." }, 404);

      const variants = Array.isArray(pending.product_variants) ? pending.product_variants : [];
      const migrateResults: unknown[] = [];
      for (const v of variants) {
        const { data: result, error: migErr } = await admin.rpc("migrate_variant_references", {
          p_from_variant_id: v.id,
          p_to_variant_id: targetVariantId,
        });
        if (migErr) throw migErr;
        migrateResults.push(result);
      }

      const { data: updated, error } = await admin
        .from("products")
        .update({
          lifecycle_status: "merged",
          merged_into_id: targetVariant.product_id,
          updated_at: new Date().toISOString(),
        })
        .eq("id", productId)
        .select()
        .maybeSingle();
      if (error) throw error;

      return json({ ok: true, product: updated, migrateResults });
    }

    if (action === "suggest_match") {
      const { data: product } = await admin
        .from("products")
        .select("*,product_variants(*)")
        .eq("id", productId)
        .maybeSingle();
      if (!product) return json({ error: "Product not found." }, 404);
      const primary = (product.product_variants ?? [])[0];
      const match = await findCatalogMatch(admin, {
        excludeProductId: product.id,
        brand: String(product.brand_name ?? ""),
        normalizedName: String(product.normalized_name ?? norm(product.canonical_name)),
        variantKey: String(primary?.normalized_variant_key ?? "standard"),
        barcode: primary?.barcode ? String(primary.barcode) : undefined,
      });
      return json({ ok: true, match });
    }

    return json({ error: `Unknown action: ${action}` }, 400);
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : "Moderation failed" }, 400);
  }
});