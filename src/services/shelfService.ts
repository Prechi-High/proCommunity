import { supabase } from "@/services/authClient";
import {
  computeEstimatedFinishAt,
  formatSizeChip,
  variantHasTrackableSize,
} from "@/services/depletion";
import {
  firstCanonicalUuid,
  isCanonicalProductUuid,
  planShelfVariantResolution,
  shelfAddFailureMessage,
} from "@/services/productIdentity";
import { resolveInvokeFailure } from "@/services/supabaseInvoke";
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
  const {data,error}=await supabase.from("shelf_items").select("id,variant_id,category_id,verification_status,added_at,notes,product_containers(id,remaining_percent,daily_usage_amount,estimated_finish_at,status),product_variants(id,variant_name,form,size_value,size_unit,products(id,brand_name,canonical_name,metadata,default_category_id,product_categories(id,name,domain)))").eq("user_id",userId).eq("status","active").order("added_at",{ascending:false});
  if(error || !Array.isArray(data)) return [];
  return data.flatMap((row:any)=>{
    const v=row.product_variants; const p=v?.products; const cat=Array.isArray(p?.product_categories)?p.product_categories[0]:p?.product_categories;
    if(!p?.id) return [];
    const categoryId = firstCanonicalUuid(row.category_id, p?.default_category_id, cat?.id) ?? undefined;
    const containers = Array.isArray(row.product_containers) ? row.product_containers : row.product_containers ? [row.product_containers] : [];
    const activeContainer = containers.find((c: any) => c?.status === "active") ?? containers[0];
    return [{id:String(row.id),productId:String(p.id),variantId:String(row.variant_id??""),productName:String(p.canonical_name),brand:String(p.brand_name??""),image:String(p.metadata?.image_url??""),
      domain:domainFromCategory(String(cat?.name??"")),ownershipState:"owned",verifiedShelf:row.verification_status!=="unverified",
      note:String(row.notes??""),usageContext:"",addedAt:row.added_at?new Date(row.added_at).toLocaleDateString():"Today",categoryId,
      remainingPercent: activeContainer?.remaining_percent != null ? Number(activeContainer.remaining_percent) : undefined,
      dailyUsageAmount: activeContainer?.daily_usage_amount != null ? Number(activeContainer.daily_usage_amount) : undefined,
      estimatedFinishAt: activeContainer?.estimated_finish_at ? String(activeContainer.estimated_finish_at) : undefined,
      sizeValue: v?.size_value != null ? Number(v.size_value) : null,
      sizeUnit: v?.size_unit ? String(v.size_unit) : null,
    } satisfies ShelfItem];
  });
}

export type AddShelfOptions = {
  /** User-selected canonical variant (size chip). */
  variantId?: string;
  /** Daily usage in variant size units (ml, g, …). */
  dailyUsageAmount?: number;
  /** When variant has no catalog size, submit e.g. "50 ml" for normalization. */
  submittedSizeLabel?: string;
};

export async function addShelfProduct(
  userId:string,
  product:Product,
  purchased=true,
  verified=false,
  options: AddShelfOptions = {},
):Promise<{ok:boolean;error?:string;estimatedFinishAt?:string}> {
  if(!supabase||!userId) return {ok:false,error:"Sign in required."};
  const { data: sessionData } = await supabase.auth.getSession();
  const accessToken = sessionData.session?.access_token;
  if (!accessToken) return { ok: false, error: "Sign in required." };

  const {data:normalized,error:normalizeError}=await supabase.functions.invoke("product-upsert-normalize",{
    headers: { Authorization: `Bearer ${accessToken}` },
    body:{
      name:product.name,
      brand:product.brand,
      category:product.category,
      image:product.heroImageUrl,
      variant: options.submittedSizeLabel || product.variantLabel,
      canonicalKey:product.canonicalKey,
      officialUrl:product.officialUrl,
      description:product.description,
      form:product.variantLabel,
      source:product.source || "search",
      confidence: product.resolutionScore ? Number(product.resolutionScore) / 100 : undefined,
    },
  });
  const serverMessage =
    (normalizeError ? await resolveInvokeFailure(normalizeError, normalized) : undefined) ||
    (typeof normalized?.error === "string" ? normalized.error : undefined);
  const plan = planShelfVariantResolution({
    productId: product.id,
    normalizedVariantId: options.variantId ?? product.catalogVariantId ?? normalized?.variant?.id,
  });
  let variantId: string | undefined;
  if (plan.action === "use-variant") {
    variantId = plan.variantId;
  } else if (plan.action === "lookup-catalog") {
    const {data,error}=await supabase.from("product_variants").select("id").eq("product_id", plan.productId).limit(1).maybeSingle();
    if(error||!isCanonicalProductUuid(data?.id)) {
      return {ok:false,error:shelfAddFailureMessage(serverMessage || "Product variant could not be resolved.")};
    }
    variantId=data.id;
  } else {
    return {ok:false,error:shelfAddFailureMessage(serverMessage || plan.error)};
  }
  if (!isCanonicalProductUuid(variantId)) {
    return { ok: false, error: shelfAddFailureMessage(serverMessage) };
  }
  const {data:existing}=await supabase.from("shelf_items").select("id").eq("user_id",userId).eq("variant_id",variantId).eq("status","active").maybeSingle();
  if(existing?.id) return {ok:false,error:"That exact product is already on your Shelf."};
  const {data:variant}=await supabase.from("product_variants").select("id,product_id,products(default_category_id)").eq("id",variantId).maybeSingle();
  const embeddedProduct = (variant as any)?.products;
  const embeddedCategory = Array.isArray(embeddedProduct) ? embeddedProduct[0]?.default_category_id : embeddedProduct?.default_category_id;
  const defaultCategoryId = firstCanonicalUuid(
    embeddedCategory,
    normalized?.categoryId,
    normalized?.product?.default_category_id,
    normalized?.product?.category_id,
  );
  const {data:item,error}=await supabase.from("shelf_items").insert({user_id:userId,variant_id:variantId,category_id:defaultCategoryId,status:"active",verification_status:verified||product.source==="product_photo"||product.source==="camera_resolution"?"verified":"user_confirmed",added_via:product.source==="camera_resolution"||product.source==="product_photo"?"camera":"search"}).select("id").single();
  if(error||!item?.id) {
    if (error?.code === "23505") return {ok:false,error:"That exact product is already on your Shelf."};
    return {ok:false,error:shelfAddFailureMessage(error?.message || "Could not add product to Shelf.")};
  }
  const {data:containers}=await supabase.from("product_containers").select("id").eq("shelf_item_id",item.id).eq("status","active").limit(1);
  let containerId: string | undefined = containers?.[0]?.id;
  if(!containers?.length) {
    const { data: createdContainer, error: containerErr } = await supabase.from("product_containers").insert({
      shelf_item_id:item.id,
      user_id:userId,
      container_number:1,
      status:purchased?"active":"finished",
      remaining_percent:purchased?100:0,
      source:"initial",
      daily_usage_amount: options.dailyUsageAmount && options.dailyUsageAmount > 0 ? options.dailyUsageAmount : null,
    }).select("id").single();
    if (containerErr || !createdContainer?.id) {
      return { ok: false, error: shelfAddFailureMessage(containerErr?.message) };
    }
    containerId = createdContainer.id;
  } else if (options.dailyUsageAmount && options.dailyUsageAmount > 0) {
    await supabase.from("product_containers").update({
      daily_usage_amount: options.dailyUsageAmount,
      updated_at: new Date().toISOString(),
    }).eq("id", containerId);
  }

  let estimatedFinishAt: string | undefined;
  if (containerId && purchased) {
    const { data: finishIso } = await supabase.rpc("recompute_container_finish_date", {
      p_container_id: containerId,
    });
    if (typeof finishIso === "string") estimatedFinishAt = finishIso;

    const { data: variantRow } = await supabase
      .from("product_variants")
      .select("size_value,size_unit")
      .eq("id", variantId)
      .maybeSingle();
    const hasSize = variantHasTrackableSize(
      (variantRow as any)?.size_value,
      (variantRow as any)?.size_unit,
    );
    if (!hasSize && !options.submittedSizeLabel) {
      // Server may still lack size; client should prompt once — not a hard failure.
    } else if (!estimatedFinishAt && options.dailyUsageAmount && variantRow) {
      const finish = computeEstimatedFinishAt({
        sizeValue: Number((variantRow as any).size_value),
        remainingPercent: 100,
        dailyUsageAmount: options.dailyUsageAmount,
      });
      if (finish) estimatedFinishAt = finish.toISOString();
    }
  }
  const canonicalProductId = firstCanonicalUuid((variant as any)?.product_id, normalized?.product?.id);
  if (verified && canonicalProductId) {
    await supabase.from("owner_verifications").upsert({
      user_id:userId,
      product_id:canonicalProductId,
      product_name:product.name,
      brand:product.brand || null,
      category:product.category || null,
      product_image:product.heroImageUrl || null,
      status:"verified",
      confidence:product.source === "google_lens" ? 0.9 : 0.95,
      reason:"Verified from the product photo.",
      attempts:1,
      last_attempt_at:new Date().toISOString(),
      verified_at:new Date().toISOString(),
      updated_at:new Date().toISOString(),
    }, { onConflict:"user_id,product_id" });
  }
  return {ok:true, estimatedFinishAt};
}

export function formatShelfFinishHint(item: ShelfItem): string | null {
  if (!item.estimatedFinishAt) return null;
  const finish = new Date(item.estimatedFinishAt);
  if (Number.isNaN(finish.getTime())) return null;
  const label = finish.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  const size = formatSizeChip(item.sizeValue, item.sizeUnit);
  return `About ${size} left — est. empty ${label}`;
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

  onStage?.("identifying");
  try {
    const { data, error } = await supabase.functions.invoke("product-identify", {
      body: {
        imageDataUri: dataUri,
        fileName: file.name,
        mimeType: file.type || "image/jpeg",
      },
    });

    if (error) {
      return {
        query: "",
        products: [],
        error: error.message || "We couldn't identify the product from this photo.",
      };
    }

    onStage?.("matching");
    const products: Product[] = Array.isArray(data?.products)
      ? data.products.map((p: any) => ({
          id: String(p.id ?? ""),
          name: String(p.name ?? ""),
          brand: String(p.brand ?? ""),
          brandId: String(p.brandId ?? ""),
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
          source: "camera_resolution",
          subtitle: p.form ? String(p.form) : undefined,
          description: String(p.description ?? ""),
          rating: 0, ratingCount: 0, claimsSummary: [], watchFor: [], keyIngredients: [],
          whereToBuy: [], activeUsersCount: 0,
        }))
      : [];

    if (products.length) return { query: String(data?.query ?? ""), products };
    return {
      query: String(data?.query ?? ""),
      products: [],
      error: "We couldn't confidently resolve the exact product. Retake the photo with the front label, brand and product name clearly visible.",
    };
  } catch (error) {
    return {
      query: "",
      products: [],
      error: error instanceof Error ? error.message : "Could not process the photo.",
    };
  }
}
