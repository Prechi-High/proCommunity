import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";

const cors = corsHeaders;
const json = (b: unknown, s = 200) =>
  Response.json(b, { status: s, headers: { ...cors, "Content-Type": "application/json" } });

function norm(v: string) {
  return v
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function key(v: string) {
  return norm(v).replace(/\s+/g, "-").replace(/^-+|-+$/g, "");
}

function sizeParts(v: string) {
  const m = v.match(/(\d+(?:\.\d+)?)\s*(ml|g|kg|oz|lb|lbs|cl|l|fl\.?\s?oz)/i);
  return m
    ? { value: Number(m[1]), unit: m[2].toLowerCase().replace(/\s+/g, " ") }
    : { value: null, unit: null };
}

async function findDuplicateProduct(admin: ReturnType<typeof createClient>, input: {
  brand: string;
  name: string;
  variantKey: string;
  barcode?: string;
}) {
  if (input.barcode) {
    const { data: byBarcode } = await admin
      .from("product_variants")
      .select("id,product_id,products(*)")
      .eq("barcode", input.barcode)
      .maybeSingle();
    if (byBarcode?.products) {
      return { product: byBarcode.products, variant: byBarcode };
    }
  }

  const normalizedName = norm(input.name);
  const brandNorm = norm(input.brand);
  let query = admin
    .from("products")
    .select("*,product_variants(*)")
    .eq("normalized_name", normalizedName)
    .neq("lifecycle_status", "rejected")
    .limit(5);

  if (brandNorm) {
    query = query.or(`brand_name.ilike.%${input.brand}%,normalized_name.ilike.%${brandNorm}%`);
  }

  const { data: products } = await query;
  const match = (products ?? []).find((p: any) => norm(p.brand_name || "") === brandNorm || !brandNorm);
  if (!match) return null;

  const variants = Array.isArray(match.product_variants) ? match.product_variants : [];
  const variant =
    variants.find((v: any) => v.normalized_variant_key === input.variantKey) ??
    variants.find((v: any) => v.variant_name && norm(v.variant_name) === norm(input.variantKey)) ??
  variants[0];

  return variant ? { product: match, variant } : { product: match, variant: null };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const authHeader = req.headers.get("authorization") || "";
    const token = authHeader.replace(/^Bearer\s+/i, "").trim();
    if (!token) throw new Error("Authentication required.");

    const base = Deno.env.get("SUPABASE_URL") || "";
    const secrets = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}");
    const service = secrets.default || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
    if (!base || !service) throw new Error("Catalog service is not configured.");

    const admin = createClient(base, service);
    const {
      data: { user },
    } = await admin.auth.getUser(token);
    if (!user) throw new Error("Authentication required.");

    const b = await req.json();
    const brand = String(b.brand || "").trim();
    const name = String(b.name || "").trim();
    if (!name) throw new Error("Product name is required.");

    const source = String(b.source || "search");
    const isUserSubmitted = source === "user" || source === "user_submitted" || source === "manual";

    const canonicalKey = String(b.canonicalKey || key(brand + " " + name));
    const normalizedName = norm(name);
    const variantName = String(b.variant || "Standard").trim() || "Standard";
    const variantKey = key(variantName + " " + String(b.form || "")) || "standard";
    const size = sizeParts(variantName);
    const barcode = b.barcode ? String(b.barcode).trim() : "";

    const duplicate = await findDuplicateProduct(admin, {
      brand,
      name,
      variantKey,
      barcode: barcode || undefined,
    });

    if (duplicate?.product && duplicate?.variant) {
      if (isUserSubmitted && b.mergeFromVariantId) {
        await admin.rpc("migrate_variant_references", {
          p_from_variant_id: String(b.mergeFromVariantId),
          p_to_variant_id: duplicate.variant.id,
        });
      }
      return json({
        product: duplicate.product,
        variant: duplicate.variant,
        canonical: true,
        deduped: true,
      });
    }

    let brandRow = null;
    if (brand) {
      const bn = norm(brand);
      const found = await admin.from("brands").select("*").eq("normalized_name", bn).maybeSingle();
      brandRow = found.data;
      if (!brandRow) {
        const created = await admin
          .from("brands")
          .insert({ canonical_name: brand, normalized_name: bn })
          .select()
          .single();
        if (created.error) throw created.error;
        brandRow = created.data;
      }
    }

    let product = (
      await admin.from("products").select("*").eq("canonical_key", canonicalKey).maybeSingle()
    ).data;

    if (!product && duplicate?.product) {
      product = duplicate.product;
    }

    if (!product) {
      const cat = await admin
        .from("product_categories")
        .select("id")
        .ilike("name", String(b.category || "Other"))
        .limit(1)
        .maybeSingle();
      const created = await admin
        .from("products")
        .insert({
          brand_id: brandRow?.id ?? null,
          brand_name: brand || "Unknown",
          canonical_name: name,
          normalized_name: normalizedName,
          description: String(b.description || ""),
          default_category_id: cat.data?.id ?? null,
          verification_status: isUserSubmitted ? "unverified" : "partially_verified",
          verification_confidence: Number(b.confidence ?? 0.75),
          canonical_key: canonicalKey,
          origin: isUserSubmitted ? "user" : "official",
          submitted_by: isUserSubmitted ? user.id : null,
          lifecycle_status: isUserSubmitted ? "pending" : "verified",
          metadata: { image_url: b.image || null, official_url: b.officialUrl || null },
        })
        .select()
        .single();
      if (created.error) throw created.error;
      product = created.data;

      if (isUserSubmitted) {
        await admin.from("product_jobs").upsert(
          {
            job_key: "enrich_user_submission:" + product.id,
            job_type: "enrich_user_submission",
            status: "queued",
            priority: 18,
            input_hash: product.id,
            input_payload: { product_id: product.id },
            next_run_at: new Date().toISOString(),
          },
          { onConflict: "job_key" },
        );
      }
    } else if (brandRow?.id && !product.brand_id) {
      await admin
        .from("products")
        .update({ brand_id: brandRow.id, updated_at: new Date().toISOString() })
        .eq("id", product.id);
    }

    const versionKey = String(b.versionKey || "default");
    let version = (
      await admin
        .from("product_versions")
        .select("*")
        .eq("product_id", product.id)
        .eq("version_key", versionKey)
        .maybeSingle()
    ).data;
    if (!version) {
      const created = await admin
        .from("product_versions")
        .insert({
          product_id: product.id,
          version_key: versionKey,
          version_name: String(b.versionName || "Current packaging"),
          packaging_fingerprint: b.packagingFingerprint || null,
          formulation_fingerprint: b.formulationFingerprint || null,
          evidence_confidence: Number(b.confidence ?? 0),
          metadata: { source: b.source || "system" },
        })
        .select()
        .single();
      if (created.error) throw created.error;
      version = created.data;
    }

    let variant = (
      await admin
        .from("product_variants")
        .select("*")
        .eq("product_id", product.id)
        .eq("normalized_variant_key", variantKey)
        .maybeSingle()
    ).data;
    if (!variant) {
      const created = await admin
        .from("product_variants")
        .insert({
          product_id: product.id,
          product_version_id: version.id,
          variant_name: variantName,
          form: b.form || null,
          size_value: size.value,
          size_unit: size.unit,
          barcode: barcode || null,
          normalized_variant_key: variantKey,
          metadata: { source: b.source || "system" },
        })
        .select()
        .single();
      if (created.error) throw created.error;
      variant = created.data;
    }

    if (b.officialUrl || b.image) {
      await admin.from("product_sources").insert({
        product_id: product.id,
        variant_id: variant.id,
        source_type: String(b.source || "discovery"),
        source_url: b.officialUrl || null,
        source_name: String(b.sourceName || "Product discovery"),
        evidence_type: "supporting",
        confidence: Number(b.confidence ?? 0.75),
        source_snapshot: { image: b.image || null, query: b.query || null },
      });
    }

    if (b.image) {
      const existing = await admin
        .from("product_images")
        .select("id")
        .eq("variant_id", variant.id)
        .eq("image_url", String(b.image))
        .maybeSingle();
      if (!existing.data) {
        await admin.from("product_images").insert({
          product_id: product.id,
          variant_id: variant.id,
          product_version_id: version.id,
          image_url: String(b.image),
          source: String(b.source || "discovery"),
          source_type: String(b.source || "discovery"),
          quality_score: Number(b.confidence ?? 0.5) * 100,
          is_canonical: false,
          provenance: { url: b.officialUrl || null },
        });
      }
    }

    const assetKey = key(product.id + " " + version.id + " " + variant.id);
    const asset = await admin
      .from("product_3d_assets")
      .select("id,status")
      .eq("asset_key", assetKey)
      .maybeSingle();
    if (!asset.data) {
      await admin.from("product_3d_assets").insert({
        product_version_id: version.id,
        variant_id: variant.id,
        asset_key: assetKey,
        status: "pending",
        metadata: { reason: "awaiting_shared_asset" },
      });
      await admin.from("product_jobs").upsert(
        {
          job_key: "generate_3d:" + assetKey,
          job_type: "generate_3d",
          status: "queued",
          priority: 10,
          input_hash: assetKey,
          input_payload: {
            product_id: product.id,
            product_version_id: version.id,
            variant_id: variant.id,
          },
          next_run_at: new Date().toISOString(),
        },
        { onConflict: "job_key" },
      );
    }

    return json({ product, version, variant, canonical: true });
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : "Could not resolve product" }, 400);
  }
});