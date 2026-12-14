import { createClient } from "@supabase/supabase-js";
import type { Product } from "@/types/unmask";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;

const supabase =
  SUPABASE_URL && SUPABASE_ANON_KEY
    ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
    : null;

function mapCatalogRow(row: Record<string, unknown>): Product {
  const category = typeof row.category === "string" ? row.category : "";
  const normalizedCategory = category.toLowerCase();
  const domain: Product["domain"] =
    normalizedCategory.includes("makeup")
      ? "Makeup"
      : normalizedCategory.includes("hair")
        ? "Hair"
        : normalizedCategory.includes("body")
          ? "Body care"
          : normalizedCategory.includes("fragrance")
            ? "Fragrance"
            : "Skincare";

  return {
    id: String(row.id ?? ""),
    name: String(row.name ?? ""),
    brand: String(row.brand ?? ""),
    brandId: typeof row.company_id === "string" ? row.company_id : "",
    category,
    domain,
    heroImageUrl: typeof row.image_url === "string" ? row.image_url : "",
    subtitle: typeof row.formulation === "string" ? row.formulation : undefined,
    description: typeof row.formulation === "string" ? row.formulation : "",
    rating: 0,
    ratingCount: 0,
    claimsSummary: [],
    watchFor: [],
    keyIngredients: [],
    whereToBuy: [],
    activeUsersCount: 0,
  };
}

export async function searchProducts(query: string): Promise<Product[]> {
  const q = query.trim();
  if (!supabase || q.length < 2) return [];

  const escaped = q.replace(/%/g, "\\%").replace(/_/g, "\\_");
  const pattern = "%" + escaped + "%";
  const { data, error } = await supabase
    .from("products")
    .select("id,name,brand,category,hero_image_url,description")
    .or("name.ilike." + pattern + ",brand.ilike." + pattern)
    .order("name", { ascending: true })
    .limit(30);

  if (error) {
    console.warn("catalog search failed", error);
    return [];
  }

  const localProducts = (Array.isArray(data) ? data : [])
    .filter((row): row is Record<string, unknown> => Boolean(row && typeof row === "object"))
    .map((row) => mapCatalogRow({
      ...row,
      image_url: row.hero_image_url,
      formulation: row.description,
    }))
    .filter((product) => product.id && product.name);

  if (localProducts.length) return localProducts;

  // The catalog is the first source of truth. If the product is not in it,
  // fall back to the existing Supabase product-intelligence Edge Function,
  // which searches Serper and returns real online product candidates.
  try {
    const { data: online, error: onlineError } = await supabase.functions.invoke("product-intelligence", {
      body: { action: "search", query: q, country: "ng" },
    });
    if (onlineError || !Array.isArray(online?.products)) return [];

    const deduped = new Map<string, Product>();
    for (const row of online.products.filter((r: Record<string, unknown>) => r && r.name).slice(0, 16) as Record<string, unknown>[]) {
      const name = String(row.name ?? "").trim();
      const brand = String(row.brand ?? "").trim();
      const category = String(row.category ?? "Product").trim();
      const image = typeof row.image === "string" ? row.image : "";
      const id = `online:${String(row.id ?? `${brand} ${name}`).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 100)}`;
      const product = {
        id,
        name,
        brand,
        brandId: "",
        category,
        domain:
          category.toLowerCase().includes("makeup") ? "Makeup" :
          category.toLowerCase().includes("hair") ? "Hair" :
          category.toLowerCase().includes("body") ? "Body care" :
          category.toLowerCase().includes("fragrance") ? "Fragrance" : "Skincare",
        heroImageUrl: image,
        subtitle: typeof row.source === "string" ? `Found online via ${row.source}` : "Found online",
        description: typeof row.link === "string" ? row.link : "Found online",
        rating: typeof row.rating === "number" ? row.rating : 0,
        ratingCount: typeof row.ratingCount === "number" ? row.ratingCount : 0,
        claimsSummary: [],
        watchFor: [],
        keyIngredients: [],
        whereToBuy: [],
        activeUsersCount: 0,
      } satisfies Product;

      // Search providers often return the same product from multiple sellers.
      // Keep one selectable product per canonical brand + product name.
      const key = `${brand}|${name}`.toLowerCase().replace(/\s+/g, " ").trim();
      const existing = deduped.get(key);
      if (!existing || (!existing.heroImageUrl && product.heroImageUrl)) {
        deduped.set(key, product);
      }
      if (deduped.size >= 8) break;
    }
    return Array.from(deduped.values()).filter((product) => product.id && product.name);
  } catch (fallbackError) {
    console.warn("online product search failed", fallbackError);
    return [];
  }
}

export async function listProducts(limit = 30): Promise<Product[]> {
  if (!supabase) return [];

  const { data, error } = await supabase
    .from("products")
    .select("id,name,brand,category,hero_image_url,description")
    .order("name", { ascending: true })
    .limit(limit);

  if (error || !Array.isArray(data)) return [];

  return data
    .filter((row): row is Record<string, unknown> => Boolean(row && typeof row === "object"))
    .map((row) => mapCatalogRow({
      ...row,
      image_url: row.hero_image_url,
      formulation: row.description,
    }))
    .filter((product) => product.id && product.name);
}


export async function getProductById(id: string): Promise<Product | null> {
  if (!supabase || !id) return null;
  const { data, error } = await supabase
    .from("products")
    .select("id,name,brand,category,hero_image_url,description")
    .eq("id", id)
    .maybeSingle();

  if (error || !data) return null;
  const product = mapCatalogRow({
    ...data,
    image_url: data.hero_image_url,
    formulation: data.description,
  });
  return product.id && product.name ? product : null;
}
