/** Catalog matching helpers shared by product-job-worker and product-moderation. */

export function norm(v: string) {
  return v
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function variantKeyFromName(v: string) {
  return norm(v).replace(/\s+/g, "-").replace(/^-+|-+$/g, "");
}

export const AUTO_PROMOTION_MIN_DISTINCT_SUBMITTERS = 3;

export function evaluateAutoPromotion(input: {
  barcodeVerified: boolean;
  distinctSubmitterCount: number;
}): boolean {
  if (input.barcodeVerified) return true;
  return input.distinctSubmitterCount >= AUTO_PROMOTION_MIN_DISTINCT_SUBMITTERS;
}

export async function findCatalogMatch(
  admin: { from: (table: string) => any },
  input: {
    excludeProductId?: string;
    brand: string;
    normalizedName: string;
    variantKey: string;
    barcode?: string;
  },
) {
  if (input.barcode) {
    const { data: byBarcode } = await admin
      .from("product_variants")
      .select("id,product_id,barcode,products(id,origin,lifecycle_status,brand_name,normalized_name)")
      .eq("barcode", input.barcode)
      .maybeSingle();
    const product = byBarcode?.products;
    if (
      byBarcode &&
      product &&
      product.id !== input.excludeProductId &&
      (product.origin !== "user" || product.lifecycle_status === "verified")
    ) {
      return { product, variant: byBarcode, matchType: "barcode" as const };
    }
  }

  const brandNorm = norm(input.brand);
  let query = admin
    .from("products")
    .select("*,product_variants(*)")
    .eq("normalized_name", input.normalizedName)
    .neq("lifecycle_status", "rejected")
    .neq("lifecycle_status", "merged")
    .limit(8);

  const { data: products } = await query;
  const candidates = (products ?? []).filter((p: any) => {
    if (input.excludeProductId && p.id === input.excludeProductId) return false;
    if (p.origin === "user" && p.lifecycle_status !== "verified") return false;
    return norm(p.brand_name || "") === brandNorm || !brandNorm;
  });

  const match = candidates[0];
  if (!match) return null;

  const variants = Array.isArray(match.product_variants) ? match.product_variants : [];
  const variant =
    variants.find((v: any) => v.normalized_variant_key === input.variantKey) ??
    variants.find((v: any) => v.variant_name && norm(v.variant_name) === norm(input.variantKey)) ??
    variants[0];

  return variant
    ? { product: match, variant, matchType: "identity" as const }
    : { product: match, variant: null, matchType: "identity" as const };
}

export async function countDistinctSubmitters(
  admin: { from: (table: string) => any },
  normalizedName: string,
  brandName: string,
) {
  const brandNorm = norm(brandName);
  const { data: rows } = await admin
    .from("products")
    .select("submitted_by,brand_name")
    .eq("normalized_name", normalizedName)
    .eq("origin", "user")
    .in("lifecycle_status", ["pending", "verified"])
    .not("submitted_by", "is", null);

  const ids = new Set<string>();
  for (const row of rows ?? []) {
    const id = String(row.submitted_by ?? "");
    if (!id) continue;
    if (brandNorm && norm(String(row.brand_name ?? "")) !== brandNorm) continue;
    ids.add(id);
  }
  return ids.size;
}

export function isBarcodeVerifiedOnCatalog(
  pendingVariant: { barcode?: string | null },
  catalogVariant: { barcode?: string | null } | null,
  matchType: string,
): boolean {
  const bc = String(pendingVariant.barcode ?? "").trim();
  if (!bc) return false;
  if (matchType === "barcode") return true;
  if (catalogVariant && String(catalogVariant.barcode ?? "").trim() === bc) return true;
  return false;
}