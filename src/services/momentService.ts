import { supabase } from "@/services/authClient";

function client() {
  if (!supabase) throw new Error("Supabase client is not initialized.");
  return supabase;
}

export type MomentVisibility = "public" | "followers" | "circle" | "private";

const MEDIA_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "video/mp4",
  "video/quicktime",
  "video/webm",
  "audio/mpeg",
  "audio/mp3",
  "audio/mp4",
  "audio/wav",
  "audio/x-wav",
  "audio/webm",
  "audio/ogg",
];

function guessMediaType(name: string): string {
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  if (ext === "mp4" || ext === "m4v") return "video/mp4";
  if (ext === "mov") return "video/quicktime";
  if (ext === "webm") return "video/webm";
  if (ext === "jpg" || ext === "jpeg") return "image/jpeg";
  if (ext === "png") return "image/png";
  if (ext === "webp") return "image/webp";
  if (ext === "gif") return "image/gif";
  if (ext === "mp3") return "audio/mpeg";
  if (ext === "m4a") return "audio/mp4";
  if (ext === "wav") return "audio/wav";
  if (ext === "ogg") return "audio/ogg";
  return "";
}

function mediaKind(type: string): "image" | "video" | "audio" {
  if (type.startsWith("video")) return "video";
  if (type.startsWith("audio")) return "audio";
  return "image";
}

export async function publishMoment(input: {
  body: string;
  visibility: MomentVisibility;
  circleId?: string | null;
  activityId?: string | null;
  journeyId?: string | null;
  circleJourneyId?: string | null;
  routineId?: string | null;
  productId?: string | null;
  shelfItemId?: string | null;
  styles?: string[];
  files?: File[];
}): Promise<{ id: string; mediaType?: "image" | "video" | "audio" }> {
  const db = client();
  const { data: session } = await db.auth.getSession();
  const uid = session.session?.user?.id;
  if (!uid) throw new Error("Sign in required.");
  const files = input.files ?? [];
  if (!input.body.trim() && files.length === 0) throw new Error("Add text or media before publishing.");
  if (input.visibility === "circle" && !input.circleId) throw new Error("Circle visibility needs a circle.");
  for (const file of files) {
    const type = file.type || guessMediaType(file.name);
    if (!MEDIA_TYPES.includes(type)) throw new Error("Use a photo, video, or sound file.");
    if (file.size > 50 * 1024 * 1024) throw new Error("Each file must be smaller than 50 MB.");
  }

  // Media is uploaded before the moment exists so a failed upload never leaves a
  // published moment without it. The bucket is private; access follows the moment.
  const folder = `${uid}/${input.circleId || "moments"}`;
  const paths: string[] = [];
  const discardUploads = async () => {
    if (paths.length) await db.storage.from("circle-media").remove(paths);
  };
  for (let index = 0; index < files.length; index += 1) {
    const file = files[index];
    const ext = file.name.split(".").pop()?.replace(/[^a-zA-Z0-9]/g, "") || "bin";
    const path = `${folder}/moment-${Date.now()}-${index}.${ext}`;
    const contentType = file.type === "audio/mp3" ? "audio/mpeg" : file.type || guessMediaType(file.name);
    const { error } = await db.storage.from("circle-media").upload(path, file, { contentType, upsert: false });
    if (error) {
      await discardUploads();
      throw error;
    }
    paths.push(path);
  }

  const { data, error } = await db
    .from("moments")
    .insert({
      author_id: uid,
      circle_id: input.circleId || null,
      activity_id: input.activityId || null,
      journey_id: input.journeyId || null,
      circle_journey_id: input.circleJourneyId || null,
      routine_id: input.routineId || null,
      product_id: input.productId || null,
      shelf_item_id: input.shelfItemId || null,
      body: input.body.trim() || null,
      styles: input.styles ?? [],
      visibility: input.visibility,
      status: "published",
    })
    .select("id")
    .single();
  if (error) {
    await discardUploads();
    throw error;
  }

  const momentId = String(data.id);
  if (paths.length) {
    const { error: mediaError } = await db.from("moment_media").insert(
      paths.map((storage_path, index) => ({
        moment_id: momentId,
        storage_path,
        media_type: mediaKind(files[index].type || guessMediaType(files[index].name)),
        sort_order: index,
      })),
    );
    if (mediaError) {
      await db.from("moments").update({ status: "removed" }).eq("id", momentId);
      await discardUploads();
      throw mediaError;
    }
  }
  const firstVisual = files.find((file) => mediaKind(file.type || guessMediaType(file.name)) !== "audio");
  return {
    id: momentId,
    mediaType: firstVisual ? mediaKind(firstVisual.type || guessMediaType(firstVisual.name)) : files[0] ? "audio" : undefined,
  };
}

/** Reads the catalog table only; it never starts a product research request. */
export async function findCatalogProducts(query: string): Promise<Array<{ id: string; label: string }>> {
  const term = query.replace(/[%,()*\\]/g, " ").trim();
  if (term.length < 2) return [];
  const { data, error } = await client()
    .from("products")
    .select("id, brand_name, canonical_name")
    .or(`canonical_name.ilike.%${term}%,brand_name.ilike.%${term}%`)
    .limit(20);
  if (error) throw error;
  return (data ?? []).map((row) => ({ id: String(row.id), label: `${row.brand_name ?? ""} ${row.canonical_name}`.trim() }));
}
