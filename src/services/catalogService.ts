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
