import { createClient } from "@supabase/supabase-js";
import { CATALOG_PRODUCTS } from "@/data/runtimeData";
import type { Product } from "@/types/unmask";

const SUPABASE_URL =
  import.meta.env.VITE_SUPABASE_URL || "https://aqdptcuwpneuyzjavjak.supabase.co";
const SUPABASE_ANON_KEY =
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFxZHB0Y3V3cG5ldXl6amF2amFrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODk0NjQzNjYsImV4cCI6MjEwNTA0MDM2Nn0.jbIzvkqQ7qnYhH45uvIwDI97-tjdHsPY4S-0yv9XBXg";

const supabase =
  SUPABASE_URL && SUPABASE_ANON_KEY
    ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
    : null;

function withTimeout<T>(promise: Promise<T>, ms = 2200): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("timeout")), ms);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      },
    );
  });
}

export async function searchProducts(query: string): Promise<Product[]> {
  const q = query.trim().toLowerCase();
  const localMatches = CATALOG_PRODUCTS.filter(
    (p) =>
      !q ||
      `${p.name} ${p.brand} ${p.category} ${p.subtitle || ""} ${p.keyIngredients.join(" ")} ${(p.concerns || []).join(" ")} ${p.description}`
        .toLowerCase()
        .includes(q),
  );

  if (!supabase || q.length < 2) {
    return localMatches;
  }

  try {
    const { data, error } = await withTimeout(
      Promise.resolve(supabase.rpc("unmask_find_products", { p_query: query.trim() })),
    );
    if (error || !Array.isArray(data)) return localMatches;

    const remoteMapped: Product[] = data
      .filter((row: Record<string, unknown>) => row && row.id && row.name)
      .slice(0, 8)
      .map((row: Record<string, unknown>) => {
        const brandName = String(row.brand || "Beauty");
        const categoryName = String(row.category || "Skincare");
        const normalizedDomain = categoryName.toLowerCase();
        const domain: Product["domain"] = normalizedDomain.includes("makeup")
          ? "Makeup"
          : normalizedDomain.includes("hair")
            ? "Hair"
            : normalizedDomain.includes("body")
              ? "Body care"
              : normalizedDomain.includes("fragrance")
                ? "Fragrance"
                : "Skincare";

        return {
          id: String(row.id),
          name: String(row.name),
          brand: brandName,
          brandId: `brand-${brandName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
          category: categoryName,
          domain,
          heroImageUrl:
            typeof row.image_url === "string" && row.image_url
              ? row.image_url
              : CATALOG_PRODUCTS[0].heroImageUrl,
          description: `Real community experiences, usage timelines, and context for ${String(row.name)}.`,
          rating: 4.5,
          ratingCount: 120,
          claimsSummary: [
            "Gathered from verified Unmask community timelines",
            "Compare skin type and routine duration before buying",
          ],
          watchFor: ["Check batch & seller authenticity before purchase"],
          keyIngredients: ["Community-tracked formula"],
          whereToBuy: [{ store: "Authorized Retailers", note: "Verify seal" }],
          activeUsersCount: 240,
        };
      });

    const seen = new Set(localMatches.map((p) => p.name.toLowerCase()));
    const merged = [
      ...localMatches,
      ...remoteMapped.filter((r) => !seen.has(r.name.toLowerCase())),
    ];
    return merged;
  } catch {
    return localMatches;
  }
}
