/** Canonical Postgres uuid (any RFC version nibble). Non-catalog ids must never reach uuid columns. */
const CANONICAL_UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isCanonicalProductUuid(value: unknown): value is string {
  return typeof value === "string" && CANONICAL_UUID.test(value);
}

export type ShelfVariantPlan =
  | { action: "use-variant"; variantId: string }
  | { action: "lookup-catalog"; productId: string }
  | { action: "fail"; error: string };

/**
 * Decide how a Shelf add may touch `product_variants` / `shelf_items`.
 * Provisional ids (`candidate:`, `online:`, `lens:`, …) are never used as
 * uuid column values. A catalog lookup is allowed only for a real product uuid
 * after `product-upsert-normalize` did not return a canonical variant id.
 */
export function planShelfVariantResolution(input: {
  productId: string;
  normalizedVariantId?: unknown;
}): ShelfVariantPlan {
  const variantId =
    typeof input.normalizedVariantId === "string" ? input.normalizedVariantId.trim() : "";
  if (isCanonicalProductUuid(variantId)) {
    return { action: "use-variant", variantId };
  }
  if (isCanonicalProductUuid(input.productId)) {
    return { action: "lookup-catalog", productId: input.productId };
  }
  return { action: "fail", error: shelfAddFailureMessage() };
}

export function firstCanonicalUuid(...values: unknown[]): string | null {
  for (const value of values) {
    if (isCanonicalProductUuid(value)) return value;
  }
  return null;
}

/** User-facing Shelf save error. Hides Postgres/uuid and transport jargon. */
export function shelfAddFailureMessage(serverMessage?: string | null): string {
  const friendly = "We couldn't add this product to your Shelf. Please try again.";
  return softenServerMessage(serverMessage, friendly);
}

/** User-facing routine create/save error. Keeps actionable server copy when safe. */
export function routineCreateFailureMessage(serverMessage?: string | null): string {
  const friendly = "We couldn't create your routine. Please try again.";
  return softenServerMessage(serverMessage, friendly);
}

function softenServerMessage(serverMessage: string | null | undefined, friendly: string): string {
  const raw = (serverMessage ?? "").replace(/\s+/g, " ").trim();
  if (!raw) return friendly;
  if (
    /invalid input syntax|uuid|stack|password|jwt|bearer|non-2xx|edge function|product_variants|syntax error|failed to fetch|network/i.test(
      raw,
    )
  ) {
    return friendly;
  }
  if (raw.length > 180) return friendly;
  return raw;
}
