const BRAND_LOGO_URL = "/assets/brand/combination-white.png";

function loadImage(src: string, crossOrigin = true): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (crossOrigin) img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load image: ${src}`));
    img.src = src;
  });
}

function drawBrandOverlay(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  logo: HTMLImageElement | null,
  linkLabel: string,
) {
  const pad = Math.round(Math.max(14, Math.min(width, height) * 0.035));

  // Subtle top & bottom gradient scrims so the Unmask logo and link stay legible.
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

export async function createBrandedImageFile(
  imageUrl: string,
  shareUrl: string,
): Promise<File> {
  const [img, logo] = await Promise.all([
    loadImage(imageUrl, true),
    loadImage(BRAND_LOGO_URL, false).catch(() => null),
  ]);
  const canvas = document.createElement("canvas");
  canvas.width = img.naturalWidth || 1080;
  canvas.height = img.naturalHeight || 1350;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas context unavailable");

  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const host = (() => {
    try {
      return new URL(shareUrl).host;
    } catch {
      return "unmaskers.live";
    }
  })();
  drawBrandOverlay(ctx, canvas.width, canvas.height, logo, host);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Could not encode branded image"))),
      "image/jpeg",
      0.92,
    );
  });
  return new File([blob], "unmask-post.jpg", { type: "image/jpeg" });
}

function pickVideoMimeType(): string {
  if (typeof MediaRecorder === "undefined") return "";
  const candidates = [
    "video/mp4;codecs=avc1,mp4a.40.2",
    "video/mp4",
    "video/webm;codecs=vp9,opus",
    "video/webm;codecs=vp8,opus",
    "video/webm",
  ];
  for (const type of candidates) {
    if (MediaRecorder.isTypeSupported(type)) return type;
  }
  return "";
}

/**
 * Generates a real playable video file stamped with the Unmask logo and link
 * so external platforms like WhatsApp Status, Instagram, and TikTok play it
 * as an autoplaying video rather than a static image/link preview.
 * Falls back to the raw playable video blob if canvas re-encoding isn't available.
 */
export async function createBrandedVideoFile(
  videoUrl: string,
  shareUrl: string,
  onProgress?: (pct: number) => void,
): Promise<File> {
  const host = (() => {
    try {
      return new URL(shareUrl).host;
    } catch {
      return "unmaskers.live";
    }
  })();

  const response = await fetch(videoUrl);
  if (!response.ok) throw new Error("Could not load video for sharing");
  const sourceBlob = await response.blob();
  const sourceMime = sourceBlob.type && sourceBlob.type.startsWith("video/") ? sourceBlob.type : "video/mp4";
  const sourceExt = sourceMime.includes("webm") ? "webm" : "mp4";
  const rawFallback = () => new File([sourceBlob], `unmask-video.${sourceExt}`, { type: sourceMime });

  const mimeType = pickVideoMimeType();
  if (!mimeType || typeof document === "undefined") {
    return rawFallback();
  }

  const objectUrl = URL.createObjectURL(sourceBlob);
  try {
    const logo = await loadImage(BRAND_LOGO_URL, false).catch(() => null);
    const video = document.createElement("video");
    video.src = objectUrl;
    video.muted = false;
    video.playsInline = true;
    video.preload = "auto";
    video.crossOrigin = "anonymous";

    await new Promise<void>((resolve, reject) => {
      const timeout = window.setTimeout(() => reject(new Error("Video metadata timeout")), 8000);
      video.onloadedmetadata = () => {
        window.clearTimeout(timeout);
        resolve();
      };
      video.onerror = () => {
        window.clearTimeout(timeout);
        reject(new Error("Video decode error"));
      };
    });

    const duration = Number.isFinite(video.duration) && video.duration > 0 ? Math.min(video.duration, 60) : 0;
    if (!duration || !video.videoWidth || !video.videoHeight) {
      return rawFallback();
    }

    // Cap dimensions for reliable mobile MediaRecorder encoding.
    const maxDim = 1080;
    const scale = Math.min(1, maxDim / Math.max(video.videoWidth, video.videoHeight));
    const width = Math.round((video.videoWidth * scale) / 2) * 2;
    const height = Math.round((video.videoHeight * scale) / 2) * 2;

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx || typeof canvas.captureStream !== "function") {
      return rawFallback();
    }

    const canvasStream = canvas.captureStream(30);
    // Attach audio track from the source video if browser supports captureStream on <video>.
    const captureVideo = video as HTMLVideoElement & {
      captureStream?: () => MediaStream;
      mozCaptureStream?: () => MediaStream;
    };
    const mediaStream = captureVideo.captureStream?.() ?? captureVideo.mozCaptureStream?.();
    if (mediaStream) {
      for (const track of mediaStream.getAudioTracks()) {
        canvasStream.addTrack(track);
      }
    }

    const chunks: BlobPart[] = [];
    const recorder = new MediaRecorder(canvasStream, { mimeType });
    recorder.ondataavailable = (event) => {
      if (event.data && event.data.size > 0) chunks.push(event.data);
    };

    const done = new Promise<Blob>((resolve, reject) => {
      recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType.split(";")[0] }));
      recorder.onerror = () => reject(new Error("Recording failed"));
    });

    recorder.start(200);
    video.currentTime = 0;
    await video.play();

    await new Promise<void>((resolve) => {
      let stopped = false;
      const finish = () => {
        if (stopped) return;
        stopped = true;
        video.pause();
        if (recorder.state !== "inactive") recorder.stop();
        resolve();
      };

      const drawFrame = () => {
        if (stopped) return;
        ctx.drawImage(video, 0, 0, width, height);
        drawBrandOverlay(ctx, width, height, logo, host);
        const pct = Math.min(99, Math.round((video.currentTime / duration) * 100));
        onProgress?.(pct);
        if (video.ended || video.currentTime >= duration) {
          finish();
          return;
        }
        window.requestAnimationFrame(drawFrame);
      };

      video.onended = finish;
      window.setTimeout(finish, (duration + 2) * 1000);
      window.requestAnimationFrame(drawFrame);
    });

    const brandedBlob = await done;
    onProgress?.(100);
    if (!brandedBlob.size) return rawFallback();
    const outMime = brandedBlob.type || mimeType.split(";")[0];
    const outExt = outMime.includes("mp4") ? "mp4" : "webm";
    return new File([brandedBlob], `unmask-video.${outExt}`, { type: outMime });
  } catch {
    return rawFallback();
  } finally {
    URL.revokeObjectURL(objectUrl);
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
    return typeof navigator !== "undefined" && typeof navigator.canShare === "function" && navigator.canShare({ files: [file] });
  } catch {
    return false;
  }
}
