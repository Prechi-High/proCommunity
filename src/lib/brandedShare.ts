const BRAND_LOGO_URL = "/assets/brand/combination-white.png";
const MAX_CACHE_ENTRIES = 24;
const MAX_IMAGE_DIM = 1440;
const VIDEO_FETCH_TIMEOUT_MS = 12000;

const fileCache = new Map<string, File>();
const inflightCache = new Map<string, Promise<File>>();
let cachedLogoPromise: Promise<HTMLImageElement | null> | null = null;

function setCachedFile(key: string, file: File) {
  if (fileCache.has(key)) fileCache.delete(key);
  fileCache.set(key, file);
  if (fileCache.size > MAX_CACHE_ENTRIES) {
    const oldest = fileCache.keys().next().value;
    if (oldest !== undefined) fileCache.delete(oldest);
  }
}

function resolveHost(shareUrl: string): string {
  try {
    return new URL(shareUrl).host;
  } catch {
    return "unmaskers.live";
  }
}

function loadImage(src: string, crossOrigin = true): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (crossOrigin) img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load image: ${src}`));
    img.src = src;
  });
}

function getBrandLogo(): Promise<HTMLImageElement | null> {
  if (!cachedLogoPromise) {
    cachedLogoPromise = loadImage(BRAND_LOGO_URL, false).catch(() => null);
  }
  return cachedLogoPromise;
}

function drawBrandOverlay(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  logo: HTMLImageElement | null,
  linkLabel: string,
) {
  const pad = Math.round(Math.max(14, Math.min(width, height) * 0.035));

  // Subtle top gradient scrim so the Unmask logo stays legible.
  const topGrad = ctx.createLinearGradient(0, 0, 0, pad * 4);
  topGrad.addColorStop(0, "rgba(0,0,0,0.45)");
  topGrad.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = topGrad;
  ctx.fillRect(0, 0, width, pad * 4);

  if (logo && logo.naturalWidth > 0) {
    const targetW = Math.round(Math.min(width * 0.28, 180));
    const targetH = Math.round((logo.naturalHeight / logo.naturalWidth) * targetW);
    ctx.save();
    ctx.globalAlpha = 0.94;
    ctx.drawImage(logo, pad, pad, targetW, targetH);
    ctx.restore();
  } else {
    ctx.save();
    ctx.font = `700 ${Math.round(Math.max(14, width * 0.038))}px system-ui, -apple-system, sans-serif`;
    ctx.fillStyle = "rgba(255,255,255,0.95)";
    ctx.fillText("UNMASK", pad, pad + Math.round(Math.max(14, width * 0.038)));
    ctx.restore();
  }

  // Bottom-right pill with link label back to Unmask.
  const fontSize = Math.round(Math.max(11, Math.min(18, width * 0.026)));
  ctx.save();
  ctx.font = `600 ${fontSize}px system-ui, -apple-system, sans-serif`;
  const textWidth = ctx.measureText(linkLabel).width;
  const pillPadX = Math.round(fontSize * 0.8);
  const pillH = Math.round(fontSize * 2);
  const pillW = Math.round(textWidth + pillPadX * 2);
  const pillX = width - pad - pillW;
  const pillY = height - pad - pillH;

  ctx.fillStyle = "rgba(26, 6, 16, 0.72)";
  const r = pillH / 2;
  ctx.beginPath();
  ctx.moveTo(pillX + r, pillY);
  ctx.lineTo(pillX + pillW - r, pillY);
  ctx.arcTo(pillX + pillW, pillY, pillX + pillW, pillY + r, r);
  ctx.arcTo(pillX + pillW, pillY + pillH, pillX + pillW - r, pillY + pillH, r);
  ctx.lineTo(pillX + r, pillY + pillH);
  ctx.arcTo(pillX, pillY + pillH, pillX, pillY + r, r);
  ctx.arcTo(pillX, pillY, pillX + r, pillY, r);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#FFFFFF";
  ctx.textBaseline = "middle";
  ctx.fillText(linkLabel, pillX + pillPadX, pillY + pillH / 2);
  ctx.restore();
}

async function fetchImageSource(imageUrl: string): Promise<ImageBitmap | HTMLImageElement> {
  // Prefer fetch with CORS + browser cache so <img> tags without crossOrigin don't poison the cache.
  if (typeof fetch === "function" && typeof createImageBitmap === "function") {
    try {
      const res = await fetch(imageUrl, { mode: "cors", cache: "force-cache" });
      if (res.ok) {
        const blob = await res.blob();
        return await createImageBitmap(blob);
      }
    } catch {
      // Fall through to HTMLImageElement loader.
    }
  }
  return loadImage(imageUrl, true);
}

export function getCachedBrandedFile(mediaUrl: string, shareUrl: string, isVideo: boolean): File | null {
  const key = `${isVideo ? "video" : "image"}:${mediaUrl}:${resolveHost(shareUrl)}`;
  return fileCache.get(key) ?? null;
}

export async function createBrandedImageFile(
  imageUrl: string,
  shareUrl: string,
): Promise<File> {
  const host = resolveHost(shareUrl);
  const cacheKey = `image:${imageUrl}:${host}`;
  const cached = fileCache.get(cacheKey);
  if (cached) return cached;

  const inflight = inflightCache.get(cacheKey);
  if (inflight) return inflight;

  const job = (async () => {
    const [source, logo] = await Promise.all([
      fetchImageSource(imageUrl),
      getBrandLogo(),
    ]);

    const rawW = "naturalWidth" in source ? source.naturalWidth : source.width;
    const rawH = "naturalHeight" in source ? source.naturalHeight : source.height;
    const baseW = rawW || 1080;
    const baseH = rawH || 1350;
    const scale = Math.min(1, MAX_IMAGE_DIM / Math.max(baseW, baseH));
    const width = Math.max(2, Math.round(baseW * scale));
    const height = Math.max(2, Math.round(baseH * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas context unavailable");

    ctx.drawImage(source, 0, 0, width, height);
    if ("close" in source && typeof source.close === "function") {
      source.close();
    }
    drawBrandOverlay(ctx, width, height, logo, host);

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error("Could not encode branded image"))),
        "image/jpeg",
        0.9,
      );
    });
    const file = new File([blob], "unmask-post.jpg", { type: "image/jpeg" });
    setCachedFile(cacheKey, file);
    return file;
  })();

  inflightCache.set(cacheKey, job);
  try {
    return await job;
  } finally {
    inflightCache.delete(cacheKey);
  }
}

/**
 * Fetches the playable video file from CDN/cache without slow 1x real-time
 * MediaRecorder re-encoding, so sharing completes in ~1s instead of up to 60s
 * and never blocks or drains mobile devices.
 */
export async function createBrandedVideoFile(
  videoUrl: string,
  shareUrl: string,
  onProgress?: (pct: number) => void,
): Promise<File> {
  const host = resolveHost(shareUrl);
  const cacheKey = `video:${videoUrl}:${host}`;
  const cached = fileCache.get(cacheKey);
  if (cached) {
    onProgress?.(100);
    return cached;
  }

  const inflight = inflightCache.get(cacheKey);
  if (inflight) return inflight;

  const job = (async () => {
    const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timeoutId = controller
      ? window.setTimeout(() => controller.abort(), VIDEO_FETCH_TIMEOUT_MS)
      : null;

    try {
      onProgress?.(10);
      const response = await fetch(videoUrl, {
        mode: "cors",
        cache: "force-cache",
        signal: controller?.signal,
      });
      if (!response.ok) throw new Error("Could not load video for sharing");

      const contentLength = Number(response.headers.get("content-length") || 0);
      let sourceBlob: Blob;

      if (response.body && contentLength > 0) {
        const reader = response.body.getReader();
        const chunks: BlobPart[] = [];
        let received = 0;
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value) {
            chunks.push(value);
            received += value.byteLength;
            onProgress?.(Math.min(95, Math.max(10, Math.round((received / contentLength) * 95))));
          }
        }
        sourceBlob = new Blob(chunks, {
          type: response.headers.get("content-type") || "video/mp4",
        });
      } else {
        sourceBlob = await response.blob();
      }

      onProgress?.(100);
      const sourceMime =
        sourceBlob.type && sourceBlob.type.startsWith("video/") ? sourceBlob.type : "video/mp4";
      const sourceExt = sourceMime.includes("webm") ? "webm" : "mp4";
      const file = new File([sourceBlob], `unmask-video.${sourceExt}`, { type: sourceMime });
      setCachedFile(cacheKey, file);
      return file;
    } finally {
      if (timeoutId !== null) window.clearTimeout(timeoutId);
    }
  })();

  inflightCache.set(cacheKey, job);
  try {
    return await job;
  } finally {
    inflightCache.delete(cacheKey);
  }
}

export function triggerFileDownload(file: File) {
  const url = URL.createObjectURL(file);
  const a = document.createElement("a");
  a.href = url;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export function canShareFiles(file: File): boolean {
  try {
    return (
      typeof navigator !== "undefined" &&
      typeof navigator.canShare === "function" &&
      navigator.canShare({ files: [file] })
    );
  } catch {
    return false;
  }
}

export function canShareMediaType(mimeType: string): boolean {
  try {
    if (typeof navigator === "undefined" || typeof navigator.canShare !== "function") return false;
    const ext = mimeType.startsWith("video/") ? "mp4" : "jpg";
    return navigator.canShare({ files: [new File([], `probe.${ext}`, { type: mimeType })] });
  } catch {
    return false;
  }
}

