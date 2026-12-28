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

const BRANDING_VERSION = "v3";

function normalizeVideoCacheKey(videoUrl: string): string {
  try {
    const parsed = new URL(videoUrl);
    // Signed URLs rotate; the pathname identifies the same underlying Storage object.
    return `${parsed.host}${parsed.pathname}`;
  } catch {
    return videoUrl.split("?")[0];
  }
}

/**
 * Fetches the video from CDN/cache and stamps the Unmask logo + link pill onto
 * every frame using hardware-accelerated WebCodecs (via mediabunny), which runs
 * many times faster than real-time while keeping audio intact. Falls back to the
 * raw playable video if WebCodecs isn't available on the device.
 */
export async function createBrandedVideoFile(
  videoUrl: string,
  shareUrl: string,
  onProgress?: (pct: number) => void,
): Promise<File> {
  const host = resolveHost(shareUrl);
  const cacheKey = `video:${normalizeVideoCacheKey(videoUrl)}:${host}:${BRANDING_VERSION}`;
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

    let sourceBlob: Blob;
    try {
      onProgress?.(5);
      const response = await fetch(videoUrl, {
        mode: "cors",
        cache: "force-cache",
        signal: controller?.signal,
      });
      if (!response.ok) throw new Error("Could not load video for sharing");

      const contentLength = Number(response.headers.get("content-length") || 0);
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
            onProgress?.(Math.min(30, Math.max(5, Math.round((received / contentLength) * 30))));
          }
        }
        sourceBlob = new Blob(chunks, {
          type: response.headers.get("content-type") || "video/mp4",
        });
      } else {
        sourceBlob = await response.blob();
        onProgress?.(30);
      }
    } finally {
      if (timeoutId !== null) window.clearTimeout(timeoutId);
    }

    const sourceMime =
      sourceBlob.type && sourceBlob.type.startsWith("video/") ? sourceBlob.type : "video/mp4";
    const sourceExt = sourceMime.includes("webm") ? "webm" : "mp4";
    const failBranded = (reason: string): never => {
      throw new Error(`BRANDED_VIDEO_ENCODE_FAILED: ${reason}`);
    };

    if (typeof VideoEncoder === "undefined" || typeof VideoDecoder === "undefined" || typeof document === "undefined") {
      return failBranded("This browser cannot encode a branded video.");
    }

    try {
      const [{ Input, Output, Conversion, BlobSource, BufferTarget, Mp4OutputFormat, ALL_FORMATS, Quality }, logo] =
        await Promise.all([import("mediabunny"), getBrandLogo()]);

      const input = new Input({
        source: new BlobSource(sourceBlob),
        formats: ALL_FORMATS,
      });
      const target = new BufferTarget();
      const output = new Output({
        format: new Mp4OutputFormat({ fastStart: "in-memory" }),
        target,
      });

      let canvas: HTMLCanvasElement | null = null;
      let ctx: CanvasRenderingContext2D | null = null;
      let outWidth = 0;
      let outHeight = 0;

      const conversion = await Conversion.init({
        input,
        output,
        audio: async (track) => {
          // WhatsApp/Android expects a single AAC audio stream. Keep only the
          // first source track and normalize it to AAC-LC-compatible settings.
          if (track.number > 1) return { discard: true };
          return {
            codec: "aac",
            fullCodecString: "mp4a.40.2",
            quality: new Quality({ bitrate: 128_000 }),
            numberOfChannels: 2,
            sampleRate: 48_000,
            forceTranscode: true,
          };
        },
        video: (track) => {
          const rawW = track.displayWidth || 720;
          const rawH = track.displayHeight || 1280;
          // Preserve the source resolution. The previous 720px cap was the main
          // reason shared exports looked noticeably softer than the circle video.
          outWidth = Math.max(2, Math.round(rawW / 2) * 2);
          outHeight = Math.max(2, Math.round(rawH / 2) * 2);
          return {
            width: outWidth,
            height: outHeight,
            // Mediabunny requires an explicit fit whenever both dimensions are set.
            // The output dimensions match the source, so contain preserves the
            // original aspect ratio without stretching the branded export.
            fit: "contain",
            codec: "avc",
            // Force a conservative H.264 Main profile/Level 4.0 bitstream.
            // Android/WhatsApp is much more reliable with this than the
            // browser's automatically selected High profile.
            fullCodecString: "avc1.4D4028",
            quality: new Quality("high"),
            keyFrameInterval: 2,
            hardwareAcceleration: "no-preference",
            processedWidth: outWidth,
            processedHeight: outHeight,
            process: (sample) => {
              if (!canvas || !ctx) {
                canvas = document.createElement("canvas");
                canvas.width = outWidth;
                canvas.height = outHeight;
                ctx = canvas.getContext("2d");
              }
              if (!ctx || !canvas) return sample;
              sample.draw(ctx, 0, 0, outWidth, outHeight);
              drawBrandOverlay(ctx, outWidth, outHeight, logo, host);
              return canvas;
            },
          };
        },
      });

      if (!conversion.isValid) {
        return failBranded("No compatible HD video encoder is available on this device.");
      }

      conversion.onProgress = (progress) => {
        onProgress?.(Math.min(99, Math.max(30, 30 + Math.round(progress * 69))));
      };

      await conversion.execute();
      onProgress?.(100);

      if (!target.buffer || target.buffer.byteLength === 0) {
        return failBranded("The branded MP4 encoder produced no output.");
      }

      const file = new File([target.buffer], "unmask-video.mp4", { type: "video/mp4" });
      setCachedFile(cacheKey, file);
      return file;
    } catch (error) {
      onProgress?.(0);
      throw error instanceof Error ? error : new Error("Branded video encoding failed");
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

