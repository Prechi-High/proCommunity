import { supabase } from "@/services/authClient";
import { isCanonicalProductUuid } from "@/services/productIdentity";
import type { CatalogVariant, Product } from "@/types/unmask";

function domainFromCategory(category: string): Product["domain"] {
  if (/makeup/i.test(category)) return "Makeup";
  if (/hair/i.test(category)) return "Hair";
  if (/body/i.test(category)) return "Body care";
  if (/fragrance/i.test(category)) return "Fragrance";
  return "Skincare";
}

function mapProduct(p: any): Product {
  const category = String(p?.category ?? "Other");
  return {
    id: String(p?.id ?? ""),
    name: String(p?.name ?? ""),
    brand: String(p?.brand ?? ""),
    brandId: String(p?.brandId ?? ""),
    category,
    domain: domainFromCategory(category),
    heroImageUrl: String(p?.image ?? ""),
    canonicalKey: p?.canonicalKey ? String(p.canonicalKey) : undefined,
    officialUrl: p?.officialUrl ? String(p.officialUrl) : undefined,
    source: p?.source ? String(p.source) : undefined,
    subtitle: p?.form ? String(p.form) : undefined,
    description: String(p?.description ?? ""),
    rating: 0, ratingCount: 0, claimsSummary: [], watchFor: [], keyIngredients: [],
    whereToBuy: [], activeUsersCount: 0,
    resolutionScore: typeof p?.score === "number" ? p.score : undefined,
    resolutionDecision: p?.decision ? String(p.decision) as Product["resolutionDecision"] : undefined,
    resolutionRequestId: p?.requestId ? String(p.requestId) : undefined,
    catalogVariantId: p?.variantId ? String(p.variantId) : undefined,
    variantLabel:
      p?.variant != null
        ? String(p.variant)
        : p?.sizeValue != null && p?.sizeUnit
          ? `${p.sizeValue} ${p.sizeUnit}`
          : undefined,
  };
}

export type ProductSuggestion = {
  name: string; brand: string; variant: string | null; officialUrl: string | null; image: string | null;
};

export type ProductSearchStatus = "success" | "provider_error" | "error";

export class ProductSearchError extends Error {
  code: string;
  status: ProductSearchStatus;
  httpStatus?: number;
  constructor(message: string, code = "SEARCH_FAILED", status: ProductSearchStatus = "error", httpStatus?: number) {
    super(message);
    this.name = "ProductSearchError";
    this.code = code;
    this.status = status;
    this.httpStatus = httpStatus;
  }
}

async function invokeProductSearch(query: string): Promise<any> {
  if (!supabase) {
    throw new ProductSearchError(
      "Product search is temporarily unavailable. Please try again.",
      "CLIENT_NOT_INITIALIZED",
      "error",
    );
  }
  const { data, error } = await supabase.functions.invoke("product-search", { body: { query } });

  if (error) {
    throw new ProductSearchError(
      "Product search is temporarily unavailable. Please try again.",
      "FUNCTION_ERROR",
      "error",
    );
  }

  if (data?.searchStatus === "provider_error") {
    throw new ProductSearchError(
      String(data?.error || "Live product search is temporarily unavailable. Please try again."),
      String(data?.errorCode || "PROVIDER_ERROR"),
      "provider_error",
      typeof data?.status === "number" ? data.status : undefined,
    );
  }

  if (data?.searchStatus === "error") {
    throw new ProductSearchError(
      String(data?.error || "Product search failed. Please try again."),
      String(data?.errorCode || "SEARCH_FAILED"),
      "error",
    );
  }

  if (!Array.isArray(data?.products)) {
    throw new ProductSearchError(
      "Product search returned an invalid response. Please try again.",
      "INVALID_RESPONSE",
      "error",
    );
  }

  return data;
}

export async function suggestProducts(query: string): Promise<ProductSuggestion[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  const data = await invokeProductSearch(q);
  return data.products.slice(0, 5).map((p: any) => ({
    name: String(p.name ?? ""), brand: String(p.brand ?? ""),
    variant: p.variant ? String(p.variant) : null,
    officialUrl: p.officialUrl ? String(p.officialUrl) : null,
    image: p.image ? String(p.image) : null,
  })).filter((p: ProductSuggestion) => p.name);
}

export async function searchProducts(query: string): Promise<Product[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  const data = await invokeProductSearch(q);
  return data.products
    .map((p: any) => mapProduct({ ...p, requestId: data?.requestId }))
    .filter((p: Product) => p.id && p.name);
}

export async function listProducts(limit = 30): Promise<Product[]> {
  if (!supabase) return [];
  const { data, error } = await supabase.from("products")
    .select("id,brand_name,canonical_name,description,canonical_key,metadata,product_categories(name),product_variants(id,variant_name,form)")
    .order("canonical_name", { ascending: true }).limit(limit);
  if (error || !Array.isArray(data)) return [];
  return data.flatMap((row: any) => {
    const c = Array.isArray(row.product_categories) ? row.product_categories[0] : row.product_categories;
    const vs = Array.isArray(row.product_variants) && row.product_variants.length ? row.product_variants : [null];
    return vs.map((v: any) => mapProduct({
      id: row.id, name: row.canonical_name, brand: row.brand_name, category: c?.name ?? "Other",
      variant: v?.variant_name, canonicalKey: row.canonical_key, image: row.metadata?.image_url ?? "",
      officialUrl: row.metadata?.official_url ?? "", description: row.description, form: v?.form, source: "catalog",
    }));
  }).filter((p: Product) => p.id && p.name);
}

export async function listCatalogVariants(productId: string): Promise<CatalogVariant[]> {
  if (!isCanonicalProductUuid(productId) || !supabase) return [];
  const { data, error } = await supabase
    .from("product_variants")
    .select("id,variant_name,form,size_value,size_unit")
    .eq("product_id", productId)
    .order("size_value", { ascending: true, nullsFirst: false });
  if (error || !Array.isArray(data)) return [];
  return data.map((row: any) => ({
    id: String(row.id),
    variantName: String(row.variant_name ?? "Standard"),
    sizeValue: row.size_value != null ? Number(row.size_value) : null,
    sizeUnit: row.size_unit ? String(row.size_unit) : null,
    form: row.form ? String(row.form) : null,
  }));
}

export async function getProductById(id: string): Promise<Product | null> {
  if (!isCanonicalProductUuid(id) || !supabase) return null;
  const { data, error } = await supabase.from("products")
    .select("id,brand_name,canonical_name,description,canonical_key,metadata,product_categories(name),product_variants(id,variant_name,form)")
    .eq("id", id).maybeSingle();
  if (error || !data) return null;
  const c = Array.isArray((data as any).product_categories) ? (data as any).product_categories[0] : (data as any).product_categories;
  const v = Array.isArray((data as any).product_variants) ? (data as any).product_variants[0] : null;
  let image = (data as any).metadata?.image_url ?? "";
  if (!image) {
    const images = await supabase
      .from("product_images")
      .select("image_url")
      .eq("product_id", id)
      .order("is_canonical", { ascending: false })
      .limit(1);
    image = images.data?.[0]?.image_url ?? "";
  }
  return mapProduct({
    id: data.id, name: data.canonical_name, brand: data.brand_name, category: c?.name ?? "Other",
    variant: v?.variant_name, canonicalKey: data.canonical_key, image,
    officialUrl: (data as any).metadata?.official_url ?? "", description: data.description, form: v?.form, source: "catalog",
  });
}
