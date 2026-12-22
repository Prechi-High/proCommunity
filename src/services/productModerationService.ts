import { supabase } from "@/services/authClient";
import { resolveInvokeFailure } from "@/services/supabaseInvoke";

export type PendingUserProduct = {
  id: string;
  brand_name: string;
  canonical_name: string;
  submitted_by: string;
  submitter_label?: string;
  lifecycle_status: string;
  product_variants?: Array<{
    id: string;
    variant_name: string;
    barcode: string | null;
    size_value: number | null;
    size_unit: string | null;
  }>;
};

export type CatalogSearchHit = {
  id: string;
  brand_name: string;
  canonical_name: string;
  product_variants?: Array<{ id: string; variant_name: string; barcode: string | null }>;
};

async function invokeModeration<T>(body: Record<string, unknown>): Promise<T> {
  if (!supabase) throw new Error("Supabase client is not initialized.");
  const { data: sessionData } = await supabase.auth.getSession();
  const token = sessionData.session?.access_token;
  if (!token) throw new Error("Sign in as a moderator to manage submissions.");

  const { data, error } = await supabase.functions.invoke("product-moderation", {
    body,
    headers: { Authorization: `Bearer ${token}` },
  });
  if (error) throw new Error(await resolveInvokeFailure(error, data));
  if (data && typeof data === "object" && "error" in data && (data as any).error) {
    throw new Error(String((data as any).error));
  }
  return data as T;
}

export async function listPendingUserProducts(q?: string): Promise<PendingUserProduct[]> {
  const res = await invokeModeration<{ items: PendingUserProduct[] }>({
    action: "list_pending",
    q: q?.trim() || undefined,
  });
  return Array.isArray(res.items) ? res.items : [];
}

export async function searchCatalogForMerge(q: string): Promise<CatalogSearchHit[]> {
  const res = await invokeModeration<{ results: CatalogSearchHit[] }>({
    action: "search_catalog",
    q,
  });
  return Array.isArray(res.results) ? res.results : [];
}

export async function approvePendingProduct(productId: string) {
  return invokeModeration({ action: "approve", productId });
}

export async function rejectPendingProduct(productId: string) {
  return invokeModeration({ action: "reject", productId });
}

export async function mergePendingProduct(productId: string, targetVariantId: string) {
  return invokeModeration({ action: "merge", productId, targetVariantId });
}