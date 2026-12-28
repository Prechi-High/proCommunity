const BRAND_LOGO_URL = "/assets/brand/combination-white.png";
const MAX_CACHE_ENTRIES = 24;
const MAX_IMAGE_DIM = 2048;
const IMAGE_JPEG_QUALITY = 0.95;
const MAX_VIDEO_LONG_EDGE = 1920;
const MAX_VIDEO_SHORT_EDGE = 1080;
const VIDEO_FETCH_TIMEOUT_MS = 60000;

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
    const targetW = Math.round(Math.min(width * 0.28, 220));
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
  const fontSize = Math.round(Math.max(11, Math.min(22, width * 0.026)));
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
        try {
          return await createImageBitmap(blob, { imageOrientation: "from-image" });
        } catch {
          return await createImageBitmap(blob);
        }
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
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) throw new Error("Canvas context unavailable");

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(source, 0, 0, width, height);
    if ("close" in source && typeof source.close === "function") {
      source.close();
    }
    drawBrandOverlay(ctx, width, height, logo, host);

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error("Could not encode branded image"))),
        "image/jpeg",
        IMAGE_JPEG_QUALITY,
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

function alignDimension8(value: number): number {
  return Math.max(16, Math.round(value / 8) * 8);
}

/**
 * Fetches the video from CDN/cache and stamps the Unmask logo + link pill onto
 * every frame using hardware-accelerated WebCodecs (via mediabunny), encoding
 * strictly to WhatsApp-compatible H.264 (AVC) + AAC MP4 at up to 1080p HD.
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
    let timedOut = false;
    const timeoutId = controller
      ? window.setTimeout(() => {
          timedOut = true;
          controller.abort();
        }, VIDEO_FETCH_TIMEOUT_MS)
      : null;

    let sourceBlob: Blob;
    try {
      onProgress?.(5);
      const response = await fetch(videoUrl, {
        mode: "cors",
        cache: "force-cache",
        signal: controller?.signal,
      });
      if (!response.ok) throw new Error("Could not load video for sharing.");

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
    } catch (err) {
      if (timedOut) {
        throw new Error("Video took too long to load. Please check your connection and try again.");
      }
      throw err;
    } finally {
      if (timeoutId !== null) window.clearTimeout(timeoutId);
    }

    const rawContentType = (sourceBlob.type || "").split(";")[0].trim().toLowerCase();
    const isMp4Source =
      rawContentType === "video/mp4" ||
      rawContentType === "application/mp4" ||
      (!rawContentType.startsWith("video/") && /\.mp4(\?|$)/i.test(videoUrl));
    const mp4Fallback = (): File | null =>
      isMp4Source ? new File([sourceBlob], "unmask-video.mp4", { type: "video/mp4" }) : null;

    if (typeof VideoEncoder === "undefined" || typeof VideoDecoder === "undefined" || typeof document === "undefined") {
      const fallback = mp4Fallback();
      if (!fallback) {
        throw new Error("This browser cannot convert non-MP4 videos for external sharing.");
      }
      onProgress?.(100);
      setCachedFile(cacheKey, fallback);
      return fallback;
    }

    try {
      const [
        { Input, Output, Conversion, BlobSource, BufferTarget, Mp4OutputFormat, ALL_FORMATS, Quality },
        logo,
      ] = await Promise.all([import("mediabunny"), getBrandLogo()]);

      const probeInput = new Input({
        source: new BlobSource(sourceBlob),
        formats: ALL_FORMATS,
      });
      const durationSec = await probeInput.computeDuration().catch(() => 30);
      const isLongClip = durationSec > 20;
      // Keep final MP4 under ~14 MB so WhatsApp Status and Android's share-sheet metadata stripper never choke on file size.
      const targetBitrate = Math.round(
        Math.min(4_500_000, Math.max(1_500_000, (14 * 8 * 1024 * 1024) / Math.max(durationSec, 1) - 128_000)),
      );
      const videoQuality = new Quality({ bitrate: targetBitrate });

      const runConversion = async (
        audioCodec: "aac" | "mp3" | null,
        maxLongEdge: number,
        maxShortEdge: number,
      ) => {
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
          // Strip all private/camera metadata boxes (udta/meta) so Android Share Sheet doesn't corrupt the MP4 while "Removing private info".
          tags: () => ({}),
          video: (track) => {
            const rawW = track.displayWidth || 720;
            const rawH = track.displayHeight || 1280;
            const scale = Math.min(
              1,
              maxLongEdge / Math.max(rawW, rawH),
              maxShortEdge / Math.min(rawW, rawH),
            );
            outWidth = alignDimension8(rawW * scale);
            outHeight = alignDimension8(rawH * scale);
            return {
              codec: "avc",
              quality: videoQuality,
              width: outWidth,
              height: outHeight,
              fit: "fill",
              processedWidth: outWidth,
              processedHeight: outHeight,
              forceTranscode: true,
              process: (sample) => {
                if (!canvas || !ctx) {
                  canvas = document.createElement("canvas");
                  canvas.width = outWidth;
                  canvas.height = outHeight;
                  ctx = canvas.getContext("2d", { alpha: false });
                  if (ctx) {
                    ctx.imageSmoothingEnabled = true;
                    ctx.imageSmoothingQuality = "high";
                  }
                }
                if (!ctx || !canvas) return sample;
                sample.draw(ctx, 0, 0, outWidth, outHeight);
                drawBrandOverlay(ctx, outWidth, outHeight, logo, host);
                return canvas;
              },
            };
          },
          audio: audioCodec
            ? {
                // Omit quality so existing AAC audio is copied losslessly without needing AudioEncoder.
                codec: audioCodec,
              }
            : {
                discard: true,
              },
        });

        return { conversion, target };
      };

      const attemptConversion = async (maxLongEdge: number, maxShortEdge: number) => {
        let res = await runConversion("aac", maxLongEdge, maxShortEdge);
        if (!res.conversion.isValid) {
          res = await runConversion("mp3", maxLongEdge, maxShortEdge);
        }
        if (!res.conversion.isValid) {
          res = await runConversion(null, maxLongEdge, maxShortEdge);
        }
        return res;
      };

      let result = await attemptConversion(
        isLongClip ? 1280 : MAX_VIDEO_LONG_EDGE,
        isLongClip ? 720 : MAX_VIDEO_SHORT_EDGE,
      );
      if (!result.conversion.isValid && !isLongClip) {
        result = await attemptConversion(1280, 720);
      }

      if (!result.conversion.isValid) {
        const fallback = mp4Fallback();
        if (fallback) {
          onProgress?.(100);
          setCachedFile(cacheKey, fallback);
          return fallback;
        }
        throw new Error("Could not prepare this video format for sharing.");
      }

      result.conversion.onProgress = (progress) => {
        onProgress?.(Math.min(99, Math.max(30, 30 + Math.round(progress * 69))));
      };

      await result.conversion.execute();
      onProgress?.(100);

      if (!result.target.buffer || result.target.buffer.byteLength === 0) {
        const fallback = mp4Fallback();
        if (fallback) {
          setCachedFile(cacheKey, fallback);
          return fallback;
        }
        throw new Error("Prepared video was empty.");
      }

      const file = new File([result.target.buffer], "unmask-video.mp4", { type: "video/mp4" });
      setCachedFile(cacheKey, file);
      return file;
    } catch (err) {
      const fallback = mp4Fallback();
      if (fallback) {
        onProgress?.(100);
        setCachedFile(cacheKey, fallback);
        return fallback;
      }
      throw err instanceof Error ? err : new Error("Could not prepare video for sharing.");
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

