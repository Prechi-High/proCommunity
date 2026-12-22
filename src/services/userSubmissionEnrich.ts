/** User-submitted product enrich / auto-promotion rules (spec §3.6). */

export const AUTO_PROMOTION_MIN_DISTINCT_SUBMITTERS = 3;

export function evaluateAutoPromotion(input: {
  barcodeVerified: boolean;
  distinctSubmitterCount: number;
  minDistinctSubmitters?: number;
}): boolean {
  if (input.barcodeVerified) return true;
  const min = input.minDistinctSubmitters ?? AUTO_PROMOTION_MIN_DISTINCT_SUBMITTERS;
  return input.distinctSubmitterCount >= min;
}

export function enrichJobKey(productId: string): string {
  return `enrich_user_submission:${productId}`;
}

export function parseEnrichJobPayload(payload: unknown): { productId: string } | null {
  if (!payload || typeof payload !== "object") return null;
  const productId = String((payload as { product_id?: string }).product_id ?? "").trim();
  if (!productId) return null;
  return { productId };
}

export function parseRecomputeFinishPayload(payload: unknown): { containerId: string } | null {
  if (!payload || typeof payload !== "object") return null;
  const containerId = String((payload as { container_id?: string }).container_id ?? "").trim();
  if (!containerId) return null;
  return { containerId };
}