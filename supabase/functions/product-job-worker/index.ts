import { createClient } from "npm:@supabase/supabase-js@2";
import {
  countDistinctSubmitters,
  evaluateAutoPromotion,
  findCatalogMatch,
  isBarcodeVerifiedOnCatalog,
  variantKeyFromName,
} from "../_shared/productCatalogMatch.ts";

const json = (body: unknown, status = 200) =>
  Response.json(body, {
    status,
    headers: { "Content-Type": "application/json" },
  });

type Provider = "stable-fast-3d" | "triposr";
type Stage =
  | "sf3d_prepare"
  | "sf3d_generate"
  | "triposr_preprocess"
  | "triposr_generate";

const PROVIDERS: Provider[] = ["stable-fast-3d", "triposr"];
const SPACE_BASE: Record<Provider, string> = {
  "stable-fast-3d": "https://stabilityai-stable-fast-3d.hf.space",
  triposr: "https://stabilityai-triposr.hf.space",
};

const HF_TOKEN = Deno.env.get("HF_TOKEN") || "";

function providerHeaders(extra: Record<string, string> = {}) {
  return {
    ...extra,
    ...(HF_TOKEN ? { Authorization: `Bearer ${HF_TOKEN}` } : {}),
  };
}

function unwrapFile(value: any, base: string): string | null {
  if (!value) return null;
  if (typeof value === "string") {
    if (/^https?:\/\//i.test(value)) return value;
    if (value.startsWith("/")) return base + value;
    return null;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = unwrapFile(item, base);
      if (found) return found;
    }
    return null;
  }
  if (typeof value === "object") {
    for (const key of ["url", "path"]) {
      const found = unwrapFile(value[key], base);
      if (found) return found;
    }
  }
  return null;
}

function normalizeFileRef(value: any, base: string): Record<string, unknown> | null {
  if (!value) return null;
  if (typeof value === "string") {
    return { path: /^https?:\/\//i.test(value) ? value : base + value };
  }
  if (typeof value === "object") {
    if (value.path || value.url) return value;
  }
  return null;
}

async function startGradio(
  provider: Provider,
  endpoint: string,
  data: unknown[],
): Promise<string> {
  const base = SPACE_BASE[provider];
  const res = await fetch(base + "/call/" + endpoint.replace(/^\//, ""), {
    method: "POST",
    headers: providerHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({ data }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.event_id) {
    throw new Error(
      `${provider} start failed (${res.status}): ${JSON.stringify(body).slice(0, 800)}`,
    );
  }
  return String(body.event_id);
}

async function pollGradio(
  provider: Provider,
  endpoint: string,
  eventId: string,
): Promise<
  | { status: "pending"; message?: string }
  | { status: "complete"; data: any }
  | { status: "error"; message: string }
> {
  const base = SPACE_BASE[provider];
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch(
      base + "/call/" + endpoint.replace(/^\//, "") + "/" + encodeURIComponent(eventId),
      {
        headers: providerHeaders({ Accept: "text/event-stream" }),
        signal: controller.signal,
      },
    );
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      return {
        status: "error",
        message: `${provider} poll failed (${res.status}): ${text.slice(0, 800)}`,
      };
    }
    const text = await res.text();
    let lastData: any = null;
    const lines = text.split("\n");
    let event = "";
    for (const line of lines) {
      if (line.startsWith("event:")) event = line.slice(6).trim();
      if (line.startsWith("data:")) {
        const raw = line.slice(5).trim();
        try {
          lastData = JSON.parse(raw);
        } catch {
          lastData = raw;
        }
        if (event === "complete") {
          return { status: "complete", data: lastData };
        }
        if (event === "error") {
          return {
            status: "error",
            message: typeof lastData === "string" ? lastData : JSON.stringify(lastData),
          };
        }
      }
    }
    return { status: "pending", message: "Generation is still queued or processing." };
  } catch (e) {
    if (e instanceof DOMException && e.name === "AbortError") {
      return { status: "pending", message: "Provider is still processing." };
    }
    return {
      status: "error",
      message: e instanceof Error ? e.message : "Provider poll failed",
    };
  } finally {
    clearTimeout(timeout);
  }
}

async function downloadGlb(url: string): Promise<ArrayBuffer> {
  const res = await fetch(url, {
    headers: HF_TOKEN ? { Authorization: `Bearer ${HF_TOKEN}` } : {},
  });
  if (!res.ok) throw new Error(`Could not download generated GLB (${res.status})`);
  const bytes = await res.arrayBuffer();
  if (bytes.byteLength < 1024) throw new Error("Generated GLB is unexpectedly small.");
  const header = new TextDecoder().decode(bytes.slice(0, 4));
  if (header !== "glTF") throw new Error("Generated output is not a valid GLB file.");
  return bytes;
}

function providerAttempt(meta: Record<string, unknown>, provider: Provider): number {
  const attempts = (meta.provider_attempts || {}) as Record<string, number>;
  return Number(attempts[provider] || 0);
}

function withProviderAttempt(
  meta: Record<string, unknown>,
  provider: Provider,
): Record<string, unknown> {
  const attempts = { ...((meta.provider_attempts || {}) as Record<string, number>) };
  attempts[provider] = Number(attempts[provider] || 0) + 1;
  return { ...meta, provider_attempts: attempts };
}

function nextProvider(provider: Provider): Provider | null {
  const index = PROVIDERS.indexOf(provider);
  return index >= 0 && index < PROVIDERS.length - 1 ? PROVIDERS[index + 1] : null;
}

function providerFailureMessage(provider: Provider, message: string) {
  return `${provider}: ${message}`;
}

async function setJob(db: any, jobId: string, patch: Record<string, unknown>) {
  await db.from("product_jobs").update({
    ...patch,
    updated_at: new Date().toISOString(),
  }).eq("id", jobId);
}

async function startProvider(
  db: any,
  job: any,
  asset: any,
  imageUrl: string,
  provider: Provider,
  meta: Record<string, unknown>,
) {
  const nextMeta = withProviderAttempt(meta, provider);
  if (provider === "stable-fast-3d") {
    const eventId = await startGradio(provider, "/run_button", [
      "Remove Background",
      { path: imageUrl },
      null,
      0.85,
      "None",
      -1,
      1024,
    ]);
    await db.from("product_3d_assets").update({
      status: "processing",
      provider,
      metadata: {
        ...nextMeta,
        provider,
        stage: "sf3d_prepare" as Stage,
        event_id: eventId,
        source_image: imageUrl,
        started_at: new Date().toISOString(),
      },
      updated_at: new Date().toISOString(),
    }).eq("id", asset.id);
    await setJob(db, job.id, {
      status: "processing",
      attempts: Number(job.attempts || 0) + 1,
      next_run_at: new Date(Date.now() + 30000).toISOString(),
      error_message: null,
      result_ref: null,
    });
    return;
  }

  const eventId = await startGradio(provider, "/preprocess", [
    { path: imageUrl },
    true,
    0.85,
  ]);
  await db.from("product_3d_assets").update({
    status: "processing",
    provider,
    metadata: {
      ...nextMeta,
      provider,
      stage: "triposr_preprocess" as Stage,
      event_id: eventId,
      source_image: imageUrl,
      started_at: new Date().toISOString(),
    },
    updated_at: new Date().toISOString(),
  }).eq("id", asset.id);
  await setJob(db, job.id, {
    status: "processing",
    attempts: Number(job.attempts || 0) + 1,
    next_run_at: new Date(Date.now() + 30000).toISOString(),
    error_message: null,
    result_ref: null,
  });
}

async function fallback(
  db: any,
  job: any,
  asset: any,
  meta: Record<string, unknown>,
  message: string,
  failedProvider: Provider,
) {
  const next = nextProvider(failedProvider);
  const nextMeta = {
    ...meta,
    last_provider_error: providerFailureMessage(failedProvider, message),
    failed_provider: failedProvider,
  };
  if (!next) {
    await db.from("product_3d_assets").update({
      status: "failed",
      metadata: nextMeta,
      updated_at: new Date().toISOString(),
    }).eq("id", asset.id);
    await setJob(db, job.id, {
      status: "permanent_failure",
      error_message: providerFailureMessage(failedProvider, message),
      next_run_at: new Date(Date.now() + 86400000).toISOString(),
    });
    return;
  }

  await db.from("product_3d_assets").update({
    status: "processing",
    provider: next,
    metadata: { ...nextMeta, provider: next, stage: null, event_id: null },
    updated_at: new Date().toISOString(),
  }).eq("id", asset.id);

  const imageUrl = String(meta.source_image || "");
  if (!imageUrl) {
    await setJob(db, job.id, {
      status: "permanent_failure",
      error_message: "No trusted source image available for 3D generation.",
    });
    return;
  }

  try {
    await startProvider(db, job, asset, imageUrl, next, nextMeta);
  } catch (e) {
    await setJob(db, job.id, {
      status: "retryable_failure",
      error_message: e instanceof Error ? e.message : "Fallback provider could not be started.",
      next_run_at: new Date(Date.now() + 300000).toISOString(),
    });
  }
}

const JOB_DEQUEUE_LIMITS: Record<string, number> = {
  recompute_finish_date: 6,
  enrich_user_submission: 4,
  generate_3d: 2,
};

const NEAR_FINISH_MS = 7 * 86_400_000;
const LOW_PRODUCT_DEDUPE_PREFIX = "low_product:container:";

async function handleRecomputeFinishDate(db: any, job: any) {
  const payload = job.input_payload || {};
  const containerId = String(payload.container_id || "");
  if (!containerId) {
    await setJob(db, job.id, {
      status: "permanent_failure",
      error_message: "Missing container_id in job payload",
    });
    return false;
  }
  const { error } = await db.rpc("recompute_container_finish_date", {
    p_container_id: containerId,
  });
  if (error) {
    await setJob(db, job.id, {
      status: "retryable_failure",
      error_message: error.message,
      next_run_at: new Date(Date.now() + 120000).toISOString(),
    });
    return false;
  }
  await setJob(db, job.id, {
    status: "succeeded",
    result_ref: { container_id: containerId },
    error_message: null,
  });
  return true;
}

async function handleEnrichUserSubmission(db: any, job: any) {
  const payload = job.input_payload || {};
  const productId = String(payload.product_id || "");
  if (!productId) {
    await setJob(db, job.id, {
      status: "permanent_failure",
      error_message: "Missing product_id in job payload",
    });
    return false;
  }

  const { data: product, error: pErr } = await db
    .from("products")
    .select("*,product_variants(*)")
    .eq("id", productId)
    .maybeSingle();
  if (pErr) throw pErr;
  if (!product) {
    await setJob(db, job.id, {
      status: "permanent_failure",
      error_message: "Product not found",
    });
    return false;
  }
  if (product.origin !== "user" || product.lifecycle_status !== "pending") {
    await setJob(db, job.id, {
      status: "succeeded",
      result_ref: { skipped: true, reason: "not_pending_user_submission" },
    });
    return true;
  }

  const variants = Array.isArray(product.product_variants) ? product.product_variants : [];
  const primary = variants[0];
  const variantKey = String(primary?.normalized_variant_key || variantKeyFromName(String(primary?.variant_name || "standard")));

  const catalog = await findCatalogMatch(db, {
    excludeProductId: product.id,
    brand: String(product.brand_name ?? ""),
    normalizedName: String(product.normalized_name ?? ""),
    variantKey,
    barcode: primary?.barcode ? String(primary.barcode) : undefined,
  });

  let merged = false;
  if (catalog?.variant && catalog.product?.id !== product.id) {
    for (const v of variants) {
      await db.rpc("migrate_variant_references", {
        p_from_variant_id: v.id,
        p_to_variant_id: catalog.variant.id,
      });
    }
    await db
      .from("products")
      .update({
        lifecycle_status: "merged",
        merged_into_id: catalog.product.id,
        updated_at: new Date().toISOString(),
      })
      .eq("id", product.id);
    merged = true;
    await setJob(db, job.id, {
      status: "succeeded",
      result_ref: {
        action: "merged",
        merged_into_id: catalog.product.id,
        match_type: catalog.matchType,
      },
    });
    return true;
  }

  const submitters = await countDistinctSubmitters(
    db,
    String(product.normalized_name ?? ""),
    String(product.brand_name ?? ""),
  );
  const barcodeVerified = primary
    ? isBarcodeVerifiedOnCatalog(primary, catalog?.variant ?? null, catalog?.matchType ?? "")
    : false;
  const promoted = evaluateAutoPromotion({
    barcodeVerified,
    distinctSubmitterCount: submitters,
  });

  if (promoted) {
    await db
      .from("products")
      .update({
        lifecycle_status: "verified",
        verification_status: "partially_verified",
        updated_at: new Date().toISOString(),
      })
      .eq("id", product.id);
    await setJob(db, job.id, {
      status: "succeeded",
      result_ref: {
        action: "promoted",
        barcodeVerified,
        distinctSubmitters: submitters,
      },
    });
    return true;
  }

  await setJob(db, job.id, {
    status: "succeeded",
    result_ref: {
      action: "noop",
      barcodeVerified,
      distinctSubmitters: submitters,
      catalog_hint: catalog?.product?.id ?? null,
    },
  });
  return true;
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

async function scanNearFinishNotifications(db: any, limit = 15) {
  const now = new Date();
  const horizon = new Date(now.getTime() + NEAR_FINISH_MS).toISOString();
  const { data: containers, error } = await db
    .from("product_containers")
    .select(
      "id,estimated_finish_at,remaining_percent,shelf_items(id,user_id,routine_products(routine_id,status))",
    )
    .not("estimated_finish_at", "is", null)
    .lte("estimated_finish_at", horizon)
    .gte("estimated_finish_at", now.toISOString())
    .order("estimated_finish_at", { ascending: true })
    .limit(limit);
  if (error) throw error;

  let inserted = 0;
  for (const row of containers ?? []) {
    const shelf = row.shelf_items;
    if (!shelf?.user_id) continue;
    const userId = String(shelf.user_id);
    const routineIds = (Array.isArray(shelf.routine_products) ? shelf.routine_products : [])
      .filter((rp: any) => ["planned", "active"].includes(String(rp.status)))
      .map((rp: any) => String(rp.routine_id));

    const { data: prefs } = await db
      .from("routine_notifications")
      .select("enabled,routine_id")
      .eq("user_id", userId)
      .eq("notification_type", "low_product");
    if (!lowProductEnabled(prefs ?? [], routineIds)) continue;

    const dedupeKey = LOW_PRODUCT_DEDUPE_PREFIX + row.id;
    const { data: existing } = await db
      .from("user_in_app_notifications")
      .select("id")
      .eq("user_id", userId)
      .eq("dedupe_key", dedupeKey)
      .maybeSingle();
    if (existing?.id) continue;

    const finishLabel = new Date(row.estimated_finish_at).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
    });
    const { error: insErr } = await db.from("user_in_app_notifications").insert({
      user_id: userId,
      notification_type: "low_product",
      dedupe_key: dedupeKey,
      title: "Product running low",
      body: `One of your shelf products may run out around ${finishLabel}.`,
      payload: {
        container_id: row.id,
        estimated_finish_at: row.estimated_finish_at,
      },
    });
    if (!insErr) inserted++;
  }
  return inserted;
}

async function dispatchJob(db: any, job: any) {
  if (job.job_type === "recompute_finish_date") return handleRecomputeFinishDate(db, job);
  if (job.job_type === "enrich_user_submission") return handleEnrichUserSubmission(db, job);
  if (job.job_type === "generate_3d") return handleGenerate3dJob(db, job);
  await setJob(db, job.id, {
    status: "permanent_failure",
    error_message: `Unsupported job_type: ${job.job_type}`,
  });
  return false;
}

async function dequeueJobs(db: any) {
  const all: any[] = [];
  for (const [jobType, limit] of Object.entries(JOB_DEQUEUE_LIMITS)) {
    const { data, error } = await db
      .from("product_jobs")
      .select("*")
      .eq("job_type", jobType)
      .in("status", ["queued", "processing", "retryable_failure"])
      .lte("next_run_at", new Date().toISOString())
      .order("priority", { ascending: false })
      .order("created_at", { ascending: true })
      .limit(limit);
    if (error) throw error;
    all.push(...(data ?? []));
  }
  all.sort((a, b) => {
    const pr = Number(b.priority || 0) - Number(a.priority || 0);
    if (pr !== 0) return pr;
    return String(a.created_at).localeCompare(String(b.created_at));
  });
  return all;
}

async function handleGenerate3dJob(db: any, job: any) {
  const payload = job.input_payload || {};
  const assetId = String(payload.asset_id || "");
  const productId = String(payload.product_id || "");
  const versionId = String(payload.product_version_id || "");
  const variantId = String(payload.variant_id || "");

  const { data: asset } = await db.from("product_3d_assets").select("*").eq("id", assetId).maybeSingle();
  if (!asset) {
    await setJob(db, job.id, {
      status: "permanent_failure",
      error_message: "Asset not found",
    });
    return false;
  }
  if (asset.status === "ready") {
    await setJob(db, job.id, {
      status: "succeeded",
      result_ref: { asset_id: asset.id, model_url: asset.model_url },
    });
    return true;
  }

  const meta = (asset.metadata || {}) as Record<string, unknown>;
  let provider = String(meta.provider || asset.provider || "stable-fast-3d") as Provider;
  if (!PROVIDERS.includes(provider)) provider = "stable-fast-3d";

  const images = await db.from("product_images")
    .select("image_url,quality_score,is_canonical,source,source_type")
    .eq("product_version_id", versionId)
    .order("is_canonical", { ascending: false })
    .order("quality_score", { ascending: false })
    .limit(6);

  const imageUrl =
    String(meta.source_image || "") ||
    String(images.data?.[0]?.image_url || "");

  if (!imageUrl || !/^https:\/\//i.test(imageUrl)) {
    await setJob(db, job.id, {
      status: "queued",
      error_message: "Waiting for a trusted HTTPS product image.",
      next_run_at: new Date(Date.now() + 300000).toISOString(),
    });
    return false;
  }

  const currentStage = String(meta.stage || "");

  try {
    if (!meta.event_id) {
      if (providerAttempt(meta, provider) >= 2) {
        const next = nextProvider(provider);
        if (next) {
          await fallback(db, job, asset, { ...meta, source_image: imageUrl }, "Provider retry limit reached.", provider);
          return false;
        }
        await setJob(db, job.id, {
          status: "permanent_failure",
          error_message: "3D providers exhausted after retries.",
        });
        return false;
      }
      await startProvider(db, job, asset, imageUrl, provider, { ...meta, source_image: imageUrl });
      return true;
    }

    const endpoint = provider === "stable-fast-3d" ? "/run_button" : currentStage === "triposr_preprocess" ? "/preprocess" : "/generate";
    const poll = await pollGradio(provider, endpoint, String(meta.event_id));

    if (poll.status === "pending") {
      await setJob(db, job.id, {
        status: "processing",
        next_run_at: new Date(Date.now() + 30000).toISOString(),
        error_message: poll.message || null,
      });
      return true;
    }

    if (poll.status === "error") {
      await fallback(db, job, asset, { ...meta, source_image: imageUrl }, poll.message, provider);
      return false;
    }

    const data = poll.data;
    if (provider === "stable-fast-3d" && currentStage === "sf3d_prepare") {
      const state = Array.isArray(data) ? data[2] : null;
      const stateRef = normalizeFileRef(state, SPACE_BASE[provider]);
      if (!stateRef) {
        await fallback(db, job, asset, { ...meta, source_image: imageUrl }, "SF3D background preparation returned no usable image state.", provider);
        return false;
      }
      const eventId = await startGradio(provider, "/run_button", [
        "Run",
        { path: imageUrl },
        stateRef,
        0.85,
        "None",
        -1,
        1024,
      ]);
      await db.from("product_3d_assets").update({
        metadata: {
          ...meta,
          stage: "sf3d_generate" as Stage,
          event_id: eventId,
          prepared_image: stateRef,
        },
        updated_at: new Date().toISOString(),
      }).eq("id", asset.id);
      await setJob(db, job.id, {
        status: "processing",
        next_run_at: new Date(Date.now() + 30000).toISOString(),
        error_message: null,
      });
      return true;
    }

    if (provider === "stable-fast-3d" && currentStage === "sf3d_generate") {
      const glbUrl = unwrapFile(Array.isArray(data) ? data[4] : data, SPACE_BASE[provider]);
      if (!glbUrl) {
        await fallback(db, job, asset, { ...meta, source_image: imageUrl }, "SF3D returned no GLB.", provider);
        return false;
      }
      const bytes = await downloadGlb(glbUrl);
      const path = `models/${productId}/${versionId}/${variantId || "default"}.glb`;
      const up = await db.storage.from("product-3d").upload(path, bytes, {
        contentType: "model/gltf-binary",
        upsert: true,
        cacheControl: "31536000",
      });
      if (up.error) throw up.error;
      const modelUrl = db.storage.from("product-3d").getPublicUrl(path).data.publicUrl;
      await db.from("product_3d_assets").update({
        status: "ready",
        provider: "stable-fast-3d",
        model_url: modelUrl,
        quality_score: 90,
        metadata: {
          ...meta,
          stage: "complete",
          event_id: null,
          source_image: imageUrl,
          completed_at: new Date().toISOString(),
        },
        updated_at: new Date().toISOString(),
      }).eq("id", asset.id);
      await setJob(db, job.id, {
        status: "succeeded",
        result_ref: { asset_id: asset.id, model_url: modelUrl, provider: "stable-fast-3d" },
      });
      return true;
    }

    if (provider === "triposr" && currentStage === "triposr_preprocess") {
      const processed = Array.isArray(data) ? data[0] : data;
      const processedRef = normalizeFileRef(processed, SPACE_BASE[provider]);
      if (!processedRef) {
        await fallback(db, job, asset, { ...meta, source_image: imageUrl }, "TripoSR preprocessing returned no usable image.", provider);
        return false;
      }
      const eventId = await startGradio(provider, "/generate", [
        processedRef,
        256,
      ]);
      await db.from("product_3d_assets").update({
        metadata: {
          ...meta,
          stage: "triposr_generate" as Stage,
          event_id: eventId,
          prepared_image: processedRef,
        },
        updated_at: new Date().toISOString(),
      }).eq("id", asset.id);
      await setJob(db, job.id, {
        status: "processing",
        next_run_at: new Date(Date.now() + 30000).toISOString(),
        error_message: null,
      });
      return true;
    }

    if (provider === "triposr" && currentStage === "triposr_generate") {
      const glbUrl = unwrapFile(Array.isArray(data) ? data[1] : data, SPACE_BASE[provider]);
      if (!glbUrl) {
        await setJob(db, job.id, {
          status: "retryable_failure",
          attempts: Number(job.attempts || 0) + 1,
          error_message: "TripoSR returned no GLB.",
          next_run_at: new Date(Date.now() + 300000).toISOString(),
        });
        return false;
      }
      const bytes = await downloadGlb(glbUrl);
      const path = `models/${productId}/${versionId}/${variantId || "default"}.glb`;
      const up = await db.storage.from("product-3d").upload(path, bytes, {
        contentType: "model/gltf-binary",
        upsert: true,
        cacheControl: "31536000",
      });
      if (up.error) throw up.error;
      const modelUrl = db.storage.from("product-3d").getPublicUrl(path).data.publicUrl;
      await db.from("product_3d_assets").update({
        status: "ready",
        provider: "triposr",
        model_url: modelUrl,
        quality_score: 82,
        metadata: {
          ...meta,
          stage: "complete",
          event_id: null,
          source_image: imageUrl,
          completed_at: new Date().toISOString(),
        },
        updated_at: new Date().toISOString(),
      }).eq("id", asset.id);
      await setJob(db, job.id, {
        status: "succeeded",
        result_ref: { asset_id: asset.id, model_url: modelUrl, provider: "triposr" },
      });
      return true;
    }

    await fallback(db, job, asset, { ...meta, source_image: imageUrl }, "Unknown provider stage.", provider);
    return false;
  } catch (e) {
    const message = e instanceof Error ? e.message : "3D worker error";
    if (provider === "triposr" && currentStage === "triposr_generate") {
      const attempts = providerAttempt(meta, provider);
      if (attempts < 2) {
        await setJob(db, job.id, {
          status: "retryable_failure",
          error_message: message,
          next_run_at: new Date(Date.now() + 300000).toISOString(),
        });
        return false;
      }
    }
    await fallback(db, job, asset, { ...meta, source_image: imageUrl }, message, provider);
    return false;
  }
}

Deno.serve(async (req) => {
  if (req.method !== "POST" && req.method !== "GET") return json({ error: "Method not allowed" }, 405);

  try {
    const base = Deno.env.get("SUPABASE_URL") || "";
    const sk = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}");
    const service = sk.default || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
    if (!base || !service) return json({ error: "Worker not configured" }, 503);

    const db = createClient(base, service);
    const supplied = req.headers.get("x-unmask-worker-token") || "";
    const cfg = await db.from("product_worker_config").select("worker_token").eq("id", true).maybeSingle();
    if (!supplied || supplied !== cfg.data?.worker_token) return json({ error: "Unauthorized" }, 401);

    const jobs = await dequeueJobs(db);

    let processed = 0;
    for (const job of jobs) {
      await dispatchJob(db, job);
      processed++;
    }

    let nearFinishInserted = 0;
    try {
      nearFinishInserted = await scanNearFinishNotifications(db, 12);
    } catch (scanErr) {
      console.error("near-finish scan failed", scanErr);
    }

    return json({
      ok: true,
      processed,
      checked: jobs.length,
      near_finish_inserted: nearFinishInserted,
      job_types: Object.keys(JOB_DEQUEUE_LIMITS),
      providers: PROVIDERS,
      primary: "stable-fast-3d",
      fallback: "triposr",
    });
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : "Worker failed" }, 500);
  }
});
