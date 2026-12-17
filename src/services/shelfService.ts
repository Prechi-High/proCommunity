import { supabase } from "@/services/authClient";
import type { Product, ShelfItem } from "@/types/unmask";

function domainFromCategory(category:string): ShelfItem["domain"] {
  if(/makeup/i.test(category)) return "Makeup";
  if(/hair/i.test(category)) return "Hair";
  if(/body/i.test(category)) return "Body care";
  if(/fragrance/i.test(category)) return "Fragrance";
  return "Skincare";
}

export async function loadShelf(userId:string):Promise<ShelfItem[]> {
  if(!supabase || !userId) return [];
  const {data,error}=await supabase.from("shelf_items").select("id,variant_id,category_id,verification_status,added_at,notes,product_variants(id,variant_name,form,products(id,brand_name,canonical_name,metadata,product_categories(name,domain)))").eq("user_id",userId).eq("status","active").order("added_at",{ascending:false});
  if(error || !Array.isArray(data)) return [];
  return data.flatMap((row:any)=>{
    const v=row.product_variants; const p=v?.products; const cat=Array.isArray(p?.product_categories)?p.product_categories[0]:p?.product_categories;
    if(!p?.id) return [];
    return [{id:String(row.id),productId:String(p.id),productName:String(p.canonical_name),brand:String(p.brand_name??""),image:String(p.metadata?.image_url??""),
      domain:domainFromCategory(String(cat?.name??"")),ownershipState:"owned",verifiedShelf:row.verification_status!=="unverified",
      note:String(row.notes??""),usageContext:"",addedAt:row.added_at?new Date(row.added_at).toLocaleDateString():"Today",categoryId:row.category_id ?? cat?.id ?? undefined} satisfies ShelfItem];
  });
}

export async function addShelfProduct(userId:string,product:Product,purchased=true,verified=false):Promise<{ok:boolean;error?:string}> {
  if(!supabase||!userId) return {ok:false,error:"Sign in required."};
  let variantId:string|undefined;
  const {data:normalized,error:normalizeError}=await supabase.functions.invoke("product-upsert-normalize",{
    body:{
      name:product.name,
      brand:product.brand,
      category:product.category,
      image:product.heroImageUrl,
      variant:product.variantLabel,
      canonicalKey:product.canonicalKey,
      officialUrl:product.officialUrl,
      description:product.description,
      form:product.variantLabel,
    },
  });
  if(!normalizeError && normalized?.variant?.id) {
    variantId=String(normalized.variant.id);
  } else if(!product.id.startsWith("online:")) {
    const {data,error}=await supabase.from("product_variants").select("id").eq("product_id",product.id).limit(1).maybeSingle();
    if(error||!data?.id) return {ok:false,error:normalizeError?.message||"Product variant could not be resolved."};
    variantId=String(data.id);
  } else {
    return {ok:false,error:normalizeError?.message||normalized?.error||"Could not save the product."};
  }
  const {data:existing}=await supabase.from("shelf_items").select("id").eq("user_id",userId).eq("variant_id",variantId).eq("status","active").maybeSingle();
  if(existing?.id) return {ok:false,error:"That exact product is already on your Shelf."};
  const {data:variant}=await supabase.from("product_variants").select("id,product_id,products(default_category_id)").eq("id",variantId).maybeSingle();
  const defaultCategoryId=(variant as any)?.products?.default_category_id ?? null;
  const {data:item,error}=await supabase.from("shelf_items").insert({user_id:userId,variant_id:variantId,category_id:defaultCategoryId,status:"active",verification_status:verified||product.source==="product_photo"?"verified":"user_confirmed",added_via:"search"}).select("id").single();
  if(error||!item?.id) return {ok:false,error:error?.message||"Could not add product to Shelf."};
  const {data:containers}=await supabase.from("product_containers").select("id").eq("shelf_item_id",item.id).eq("status","active").limit(1);
  if(!containers?.length) await supabase.from("product_containers").insert({shelf_item_id:item.id,user_id:userId,container_number:1,status:purchased?"active":"finished",remaining_percent:purchased?100:0,source:"initial"});
  return {ok:true};
}

export async function verifyShelfProduct(
  product: Product,
  file: File,
  onStage?: (stage: "reading" | "identifying" | "matching") => void,
  visualAlreadyVerified = false,
): Promise<{ ok: boolean; verified: boolean; reason?: string }> {
  if (!supabase) return { ok: false, verified: false, reason: "Database connection unavailable." };

  const sessionResult = await supabase.auth.getSession();
  const session = sessionResult.data.session;
  if (!session) return { ok: false, verified: false, reason: "Please sign in to verify ownership." };

  let verified = visualAlreadyVerified;
  let reason = visualAlreadyVerified
    ? "The photographed item was visually matched to the selected product."
    : "";

  const dataUri = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () =>
      typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("Could not read image."));
    reader.onerror = () => reject(reader.error ?? new Error("Could not read image."));
    reader.readAsDataURL(file);
  });

  if (!visualAlreadyVerified) {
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

    if (error) return { ok: false, verified: false, reason: error.message || "Verification failed." };
    verified = data?.status === "verified";
    reason = data?.reason || data?.tip || "";
  }

  const { error: recordError } = await supabase.from("owner_verifications").upsert({
    user_id: session.user.id,
    product_id: product.id,
    product_name: product.name,
    brand: product.brand || null,
    category: product.category || null,
    product_image: product.heroImageUrl || null,
    status: verified ? "verified" : "rejected",
    confidence: verified ? 0.92 : 0.25,
    reason: reason || null,
    attempts: 1,
    last_attempt_at: new Date().toISOString(),
    verified_at: verified ? new Date().toISOString() : null,
    updated_at: new Date().toISOString(),
  }, { onConflict: "user_id,product_id" });

  if (recordError) console.warn("Could not persist owner verification:", recordError.message);

  return {
    ok: true,
    verified,
    reason: verified ? reason || "Product verified from your photo." : reason || "The photo could not be matched to this exact product.",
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

  // The vision model is the primary identity source because it reads the
  // actual label/logo/model on the photographed item. Reverse-image search
  // is only a fallback; raw Lens page titles can be social posts or articles
  // and must never become the product name by themselves.
  onStage?.("identifying");
  let visionData: any = null;
  try {
    const vision = await supabase.functions.invoke("product-vision", {
      body: {
        imageDataUri: dataUri,
        fileName: file.name,
        mimeType: file.type || "image/jpeg",
        format: "json",
      },
    });
    if (!vision.error && vision.data) visionData = vision.data;
  } catch (error) {
    console.warn("product vision failed", error);
  }

  const identityQuery = [
    visionData?.brand,
    visionData?.name,
    visionData?.model,
    visionData?.variant,
  ].filter(Boolean).join(" ").trim();
  const query = String(visionData?.searchQuery || identityQuery || visionData?.label || "").trim();

  if (query) {
    onStage?.("matching");
    const { searchProducts } = await import("@/services/catalogService");
    const products = await searchProducts(query);
    if (products.length) return { query, products };
  }

  // Only if label-based identification did not produce a catalog result do
  // we use visual search as a fallback. Its result is explicitly marked as a
  // visual match, never as an official/canonical product identity.
  onStage?.("identifying");
  try {
    const { data, error } = await supabase.functions.invoke("product-lens", {
      body: { imageDataUri: dataUri, fileName: file.name, mimeType: file.type || "image/jpeg" },
    });
    if (!error && Array.isArray(data?.candidates) && data.candidates.length) {
      onStage?.("matching");
      const products: Product[] = data.candidates.map((p: any) => ({
        id: String(p.id),
        name: String(p.name),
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
        source: "google_lens",
        description: String(p.description ?? ""),
        rating: 0, ratingCount: 0, claimsSummary: [], watchFor: [], keyIngredients: [],
        whereToBuy: [], activeUsersCount: 0,
      }));
      return { query: String(data?.query ?? products[0]?.name ?? ""), products };
    }
  } catch (error) {
    console.warn("visual product fallback failed", error);
  }

  if (query) return { query, products: [], error: "We identified the product but could not find a reliable live product match." };
  return {
    query: "",
    products: [],
    error: "We couldn't identify the exact product from this photo. Retake it with the full label, logo, and product front visible.",
  };
}
