import { supabase } from "@/services/authClient";
import type { Product } from "@/types/unmask";

function normalizedTokens(value: string): string[] {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9 ]+/g, " ")
    .split(/\s+/)
    .filter((token) => token.length > 1 && !["the", "and", "for", "with", "of", "a", "an"].includes(token));
}

function relevance(query: string, product: Product): number {
  const q = new Set(normalizedTokens(query));
  const p = new Set(normalizedTokens(product.brand + " " + product.name + " " + (product.variantLabel ?? "")));
  if (!q.size || !p.size) return 0;
  let hits = 0;
  for (const token of q) if (p.has(token)) hits += 1;
  return hits / q.size;
}

function mapCatalogRow(row: Record<string, unknown>): Product {
  const category = typeof row.category_name === "string" ? row.category_name : "";
  const normalizedCategory = category.toLowerCase();
  const domain: Product["domain"] =
    normalizedCategory.includes("makeup") ? "Makeup" :
    normalizedCategory.includes("hair") ? "Hair" :
    normalizedCategory.includes("body") ? "Body care" :
    normalizedCategory.includes("fragrance") ? "Fragrance" : "Skincare";
  const metadata = (row.metadata && typeof row.metadata === "object" ? row.metadata : {}) as Record<string, unknown>;
  return {
    id: String(row.id ?? ""),
    name: String(row.canonical_name ?? ""),
    brand: String(row.brand_name ?? ""),
    brandId: "",
    category,
    domain,
    heroImageUrl: String(metadata.image_url ?? ""),
    variantLabel: typeof row.variant_name === "string" ? row.variant_name : undefined,
    canonicalKey: typeof row.canonical_key === "string" ? row.canonical_key : undefined,
    officialUrl: typeof row.official_url === "string" ? row.official_url : undefined,
    source: typeof row.source === "string" ? row.source : undefined,
    subtitle: typeof row.form === "string" ? row.form : undefined,
    description: String(row.description ?? ""),
    rating: 0, ratingCount: 0, claimsSummary: [], watchFor: [], keyIngredients: [], whereToBuy: [], activeUsersCount: 0,
  };
}

export type ProductSuggestion = {
  name: string;
  brand: string;
  variant: string | null;
  officialUrl: string | null;
  image: string | null;
};

export async function suggestProducts(query: string): Promise<ProductSuggestion[]> {
  const q = query.trim();
  if (!supabase || q.length < 2) return [];
  try {
    const { data, error } = await supabase.functions.invoke("product-intelligence", {
      body: { action: "suggest", query: q, country: "ng" },
    });
    if (error || !Array.isArray(data?.suggestions)) return [];
    return data.suggestions as ProductSuggestion[];
  } catch (error) {
    console.warn("product suggestions failed", error);
    return [];
  }
}

export async function searchProducts(query: string): Promise<Product[]> {
  const q = query.trim();
  if (!supabase || q.length < 2) return [];

  // Use the canonical product-search function first so the UI has one stable
  // search contract. It searches the catalog and falls back to live discovery.
  try {
    const { data, error } = await supabase.functions.invoke("product-search", {
      body: { query: q },
    });
    if (!error && Array.isArray(data?.products)) {
      const products = data.products
        .map((p: any) => ({
          id: String(p.id ?? ""),
          name: String(p.name ?? ""),
          brand: String(p.brand ?? ""),
          brandId: "",
          category: String(p.category ?? "Other"),
          domain:
            /makeup/i.test(String(p.category)) ? "Makeup" :
            /hair/i.test(String(p.category)) ? "Hair" :
            /body/i.test(String(p.category)) ? "Body care" :
            /fragrance/i.test(String(p.category)) ? "Fragrance" : "Skincare",
          heroImageUrl: String(p.image ?? ""),
          variantLabel: p.variant ? String(p.variant) : undefined,
          canonicalKey: p.canonicalKey ? String(p.canonicalKey) : undefined,
          officialUrl: p.officialUrl ? String(p.officialUrl) : undefined,
          source: p.source ? String(p.source) : undefined,
          subtitle: p.form ? String(p.form) : undefined,
          description: String(p.description ?? ""),
          rating: 0, ratingCount: 0, claimsSummary: [], watchFor: [], keyIngredients: [],
          whereToBuy: [], activeUsersCount: 0,
        } satisfies Product))
        .filter((p: Product) => p.id && p.name);

      if (products.length) return products;
    }
  } catch (error) {
    console.warn("canonical product search failed", error);
  }

  // Final local fallback for transient function/network failures.
  const pattern = "%" + q.replace(/%/g, "\\%").replace(/_/g, "\\_") + "%";
  try {
    const { data, error } = await supabase
      .from("products")
      .select("id,brand_name,canonical_name,description,canonical_key,metadata,default_category_id,product_categories(name,domain),product_variants(id,variant_name,form,size_value,size_unit)")
      .or("canonical_name.ilike." + pattern + ",brand_name.ilike." + pattern + ",normalized_name.ilike." + pattern)
      .order("canonical_name", { ascending: true })
      .limit(30);

    if (error) {
      console.warn("catalog search fallback failed", error);
      return [];
    }

    return (data ?? []).flatMap((row: any) => {
      const category = Array.isArray(row.product_categories) ? row.product_categories[0] : row.product_categories;
      const variants = Array.isArray(row.product_variants) && row.product_variants.length ? row.product_variants : [null];
      return variants.map((v: any) => mapCatalogRow({
        ...row,
        category_name: category?.name ?? "",
        variant_name: v?.variant_name,
        form: v?.form,
      }));
    });
  } catch (error) {
    console.warn("catalog search fallback failed", error);
    return [];
  }
}

export async function listProducts(limit = 30): Promise<Product[]> {
  if (!supabase) return [];
  const { data, error } = await supabase.from("products")
    .select("id,brand_name,canonical_name,description,canonical_key,metadata,product_categories(name,domain),product_variants(id,variant_name,form)")
    .order("canonical_name",{ascending:true}).limit(limit);
  if(error || !Array.isArray(data)) return [];
  return data.flatMap((row:any) => {
    const category=Array.isArray(row.product_categories)?row.product_categories[0]:row.product_categories;
    const variants=Array.isArray(row.product_variants)&&row.product_variants.length?row.product_variants:[null];
    return variants.map((v:any)=>mapCatalogRow({...row,category_name:category?.name??"",variant_name:v?.variant_name,form:v?.form}));
  }).filter(p=>p.id&&p.name);
}

export async function getProductById(id: string): Promise<Product | null> {
  if (!supabase || !id) return null;
  const { data, error } = await supabase.from("products")
    .select("id,brand_name,canonical_name,description,canonical_key,metadata,product_categories(name,domain),product_variants(id,variant_name,form)")
    .eq("id", id).maybeSingle();
  if(error || !data) return null;
  const category=Array.isArray((data as any).product_categories)?(data as any).product_categories[0]:(data as any).product_categories;
  const variant=Array.isArray((data as any).product_variants)?(data as any).product_variants[0]:null;
  return mapCatalogRow({...data,category_name:category?.name??"",variant_name:variant?.variant_name,form:variant?.form});
}
