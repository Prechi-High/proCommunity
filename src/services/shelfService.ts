import { createClient } from "@supabase/supabase-js";
import type { Product, ShelfItem } from "@/types/unmask";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;

const supabase =
  SUPABASE_URL && SUPABASE_ANON_KEY
    ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
    : null;

function domainFromCategory(category: string): ShelfItem["domain"] {
  const c = category.toLowerCase();
  if (c.includes("makeup")) return "Makeup";
  if (c.includes("hair")) return "Hair";
  if (c.includes("body")) return "Body care";
  if (c.includes("fragrance")) return "Fragrance";
  return "Skincare";
}

export async function loadShelf(userId: string): Promise<ShelfItem[]> {
  if (!supabase || !userId) return [];

  const { data, error } = await supabase
    .from("satchel_items")
    .select("id,product_id,added_at,purchased,products(id,name,brand,category,hero_image_url)")
    .eq("user_id", userId)
    .order("added_at", { ascending: false });

  if (error || !Array.isArray(data)) return [];

  const productIds = data.map((row) => String(row.product_id)).filter(Boolean);
  const verifiedIds = new Set<string>();

  if (productIds.length) {
    const { data: verifications } = await supabase
      .from("owner_verifications")
      .select("product_id,status")
      .eq("user_id", userId)
      .eq("status", "verified")
      .in("product_id", productIds);

    for (const row of verifications ?? []) {
      if (row?.product_id) verifiedIds.add(String(row.product_id));
    }
  }

  return data.flatMap((row) => {
    const product = Array.isArray(row.products) ? row.products[0] : row.products;
    if (!product?.id || !product.name) return [];

    const category = String(product.category ?? "");
    const addedAt = row.added_at ? new Date(row.added_at).toLocaleDateString() : "Today";

    return [{
      id: String(row.id),
      productId: String(product.id),
      productName: String(product.name),
      brand: String(product.brand ?? ""),
      image: String(product.hero_image_url ?? ""),
      domain: domainFromCategory(category),
      ownershipState: row.purchased ? "owned" : "wishlist",
      verifiedShelf: verifiedIds.has(String(product.id)),
      note: "",
      usageContext: "",
      addedAt,
    } satisfies ShelfItem];
  });
}

export async function addShelfProduct(
  userId: string,
  product: Product,
  purchased = true,
): Promise<{ ok: boolean; error?: string }> {
  if (!supabase || !userId) return { ok: false, error: "Sign in required." };

  let productId = product.id;

  // Online fallback products are provisional until the user confirms the
  // result by adding it to their Shelf. Persist the confirmed product into
  // the shared catalog first so satchel_items can keep its FK to products.id.
  if (productId.startsWith("online:")) {
    const { data: saved, error: saveError } = await supabase.functions.invoke("save-external-product", {
      body: {
        name: product.name,
        brand: product.brand,
        category: product.category,
        imageUrl: product.heroImageUrl,
        sourceLink: product.description,
        variantLabel: product.variantLabel,
        canonicalKey: product.canonicalKey,
        officialUrl: product.officialUrl,
      },
    });

    if (saveError || !saved?.product?.id) {
      return {
        ok: false,
        error: saveError?.message || saved?.error || "Could not save the online product.",
      };
    }
    productId = String(saved.product.id);
  }

  const { error } = await supabase
    .from("satchel_items")
    .upsert(
      {
        user_id: userId,
        product_id: productId,
        purchased,
        purchased_at: purchased ? new Date().toISOString() : null,
      },
      { onConflict: "user_id,product_id" },
    );

  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export async function verifyShelfProduct(
  product: Product,
  file: File,
): Promise<{ ok: boolean; verified: boolean; reason?: string }> {
  if (!supabase) return { ok: false, verified: false, reason: "Database connection unavailable." };

  const sessionResult = await supabase.auth.getSession();
  const session = sessionResult.data.session;
  if (!session) return { ok: false, verified: false, reason: "Please sign in to verify ownership." };

  const dataUri = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () =>
      typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("Could not read image."));
    reader.onerror = () => reject(reader.error ?? new Error("Could not read image."));
    reader.readAsDataURL(file);
  });

  onStage?.("identifying");
  const { data, error } = await supabase.functions.invoke("product-vision", {
    body: {
      action: "verify_owner",
      source: "camera",
      imageDataUri: dataUri,
      fileName: file.name,
      mimeType: file.type || "image/jpeg",
      product: {
        id: product.id,
        name: product.name,
        brand: product.brand,
        category: product.category,
        image: product.heroImageUrl,
      },
    },
  });

  if (error) {
    return { ok: false, verified: false, reason: error.message || "Verification failed." };
  }

  return {
    ok: true,
    verified: data?.status === "verified",
    reason: data?.reason || data?.tip || undefined,
  };
}


export async function identifyProductsFromPhoto(
  file: File,
  onStage?: (stage: "reading" | "identifying" | "matching") => void,
): Promise<{ query: string; products: Product[]; error?: string }> {
  if (!supabase) return { query: "", products: [], error: "Database connection unavailable." };

  onStage?.("reading");
  const dataUri = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () =>
      typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("Could not read image."));
    reader.onerror = () => reject(reader.error ?? new Error("Could not read image."));
    reader.readAsDataURL(file);
  });

  onStage?.("identifying");
  const { data, error } = await supabase.functions.invoke("product-vision", {
    body: {
      imageDataUri: dataUri,
      fileName: file.name,
      mimeType: file.type || "image/jpeg",
      format: "json",
    },
  });

  if (error) return { query: "", products: [], error: error.message || "Could not identify the product." };

  const identityQuery = [data?.brand, data?.name].filter(Boolean).join(" ").trim() || String(data?.label ?? "").trim();
  const query = String(data?.searchQuery ?? identityQuery).trim() || identityQuery;
  if (!query) return { query: "", products: [], error: "No clear product was identified. Try a closer photo." };

  onStage?.("matching");
  const { searchProducts } = await import("@/services/catalogService");
  const products = await searchProducts(query);
  return { query, products };
}
