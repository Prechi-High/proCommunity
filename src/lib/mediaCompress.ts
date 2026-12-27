/**
 * Client-side media compression (TikTok / Instagram style).
 * All work happens in the user's browser so the site never does
 * heavy encoding, even if millions of posts are created at once.
 */

const IMAGE_MAX_EDGE = 1600;
const IMAGE_QUALITY = 0.8;
const VIDEO_MAX_BYTES = 80 * 1024 * 1024;

export type CompressedMedia = {
  file: File;
  kind: "image" | "video";
  width?: number;
  height?: number;
};

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Could not read image."));
    };
    img.src = url;
  });
}

async function compressImage(file: File): Promise<CompressedMedia> {
  const img = await loadImage(file);
  const scale = Math.min(1, IMAGE_MAX_EDGE / Math.max(img.width, img.height));
  const width = Math.max(1, Math.round(img.width * scale));
  const height = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not prepare image.");
  ctx.drawImage(img, 0, 0, width, height);

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", IMAGE_QUALITY),
  );
  if (!blob) throw new Error("Could not compress image.");

  const name = file.name.replace(/\.[^.]+$/, "") + ".jpg";
  return {
    file: new File([blob], name, { type: "image/jpeg" }),
    kind: "image",
    width,
    height,
  };
}

async function prepareVideo(file: File): Promise<CompressedMedia> {
  if (file.size > VIDEO_MAX_BYTES) {
    throw new Error("Video is larger than 25 MB. Trim or compress it before uploading.");
  }
  // Video re-encoding is left to the device/CDN. We only enforce a size cap
  // here so the upload stays safe under heavy concurrent use.
  return { file, kind: "video" };
}

export async function compressMedia(file: File): Promise<CompressedMedia> {
  if (file.type.startsWith("image/")) return compressImage(file);
  if (file.type.startsWith("video/")) return prepareVideo(file);
  throw new Error("Only images and videos can be attached.");
}
