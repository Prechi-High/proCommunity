import { useEffect, useRef, useState } from "react";
import { Check, Copy, Link2, Loader2, Repeat2, Share2, X } from "lucide-react";
import {
  canShareFiles,
  canShareMediaType,
  createBrandedImageFile,
  createBrandedVideoFile,
  getCachedBrandedFile,
  triggerFileDownload,
} from "@/lib/brandedShare";

export interface ResharePostTarget {
  circleId: string;
  contentId?: string;
  momentId?: string;
  authorName: string;
  body: string;
  mediaUrl?: string | null;
  mediaType?: string | null;
  isReshared: boolean;
}

export function CircleReshareSheet({
  target,
  onToggleUnmaskReshare,
  onClose,
}: {
  target: ResharePostTarget;
  onToggleUnmaskReshare: () => Promise<void> | void;
  onClose: () => void;
}) {
  const shareUrl = target.momentId
    ? `${window.location.origin}/moment/${target.momentId}`
    : `${window.location.origin}/circles/${target.circleId}`;
  const shareHost = (() => {
    try {
      return new URL(shareUrl).host;
    } catch {
      return "unmaskers.live";
    }
  })();

  const isVideo =
    target.mediaType === "video" ||
    Boolean(target.mediaType?.startsWith("video/")) ||
    /\.(mp4|webm|mov|m4v)(\?|$)/i.test(target.mediaUrl ?? "");
  const [busyPlatform, setBusyPlatform] = useState<string | null>(null);
  const [resharing, setResharing] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [preparedFile, setPreparedFile] = useState<File | null>(() =>
    target.mediaUrl ? getCachedBrandedFile(target.mediaUrl, shareUrl, isVideo) : null,
  );
  const [pendingShare, setPendingShare] = useState<{
    platform: "whatsapp" | "instagram" | "tiktok" | "more";
    file: File | null;
  } | null>(null);
  const mountedRef = useRef(true);

  const snippet = target.body.trim().slice(0, 140);
  const shareText = `${snippet ? `${snippet}\n\n` : `${target.authorName} on Unmask\n\n`}Watch on Unmask: ${shareUrl}`;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Prepare media as the sheet opens so the final share tap can call navigator.share synchronously.
  useEffect(() => {
    if (!target.mediaUrl || preparedFile) return;
    let cancelled = false;
    const prepare = isVideo
      ? createBrandedVideoFile(target.mediaUrl, shareUrl, (pct) => {
          if (!cancelled && mountedRef.current) setProgress(pct);
        })
      : createBrandedImageFile(target.mediaUrl, shareUrl);
    void prepare
      .then((file) => {
        if (!cancelled && mountedRef.current) {
          setPreparedFile(file);
          setProgress(null);
        }
      })
      .catch((error: unknown) => {
        if (!cancelled && mountedRef.current) {
          setProgress(null);
          setStatus(error instanceof Error ? error.message : "Could not prepare branded media.");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [target.mediaUrl, isVideo, shareUrl, preparedFile]);

  const copyLink = async (note?: string) => {
    try {
      await navigator.clipboard?.writeText(shareText);
      setCopied(true);
      setStatus(note ?? "Link copied with Unmask back-link.");
      window.setTimeout(() => {
        if (mountedRef.current) setCopied(false);
      }, 2200);
    } catch {
      setStatus("Could not copy automatically. Share link: " + shareUrl);
    }
  };

  const buildSharePayload = (file: File | null): ShareData => {
    const base: ShareData = {
      title: `${target.authorName} on Unmask`,
      text: shareText,
      url: shareUrl,
    };
    if (!file) return base;
    if (typeof navigator !== "undefined" && typeof navigator.canShare === "function") {
      try {
        if (navigator.canShare({ ...base, files: [file] })) return { ...base, files: [file] };
        if (navigator.canShare({ title: base.title, text: shareText, files: [file] })) {
          return { title: base.title, text: shareText, files: [file] };
        }
        if (navigator.canShare({ files: [file] })) {
          return { files: [file] };
        }
      } catch {
        // Fall through to minimal file payload.
      }
    }
    return { files: [file], title: base.title, text: shareText };
  };

  const invokeShareSynchronously = (
    platform: "whatsapp" | "instagram" | "tiktok" | "more",
    file: File | null,
  ): Promise<boolean> => {
    if (typeof navigator === "undefined" || typeof navigator.share !== "function") {
      return Promise.resolve(false);
    }
    // Call navigator.share synchronously before any await to preserve transient user activation.
    return navigator
      .share(buildSharePayload(file))
      .then(() => {
        if (!mountedRef.current) return true;
        setPendingShare(null);
        setStatus(
          file
            ? platform === "whatsapp"
              ? isVideo
                ? "Shared as a playable video with the Unmask logo and link."
                : "Shared image with the Unmask logo and link."
              : "Shared with the Unmask logo and link."
            : "Shared Unmask link.",
        );
        return true;
      })
      .catch((err) => {
        if (!mountedRef.current) return true;
        if (err instanceof DOMException && err.name === "AbortError") {
          setPendingShare(null);
          setStatus(null);
          return true;
        }
        if (err instanceof DOMException && err.name === "NotAllowedError") {
          setPendingShare({ platform, file });
          setStatus(
            file
              ? `Your ${isVideo ? "video" : "branded image"} is ready. Tap below to open the share sheet.`
              : "Tap below to open the share sheet.",
          );
          return true;
        }
        throw err;
      });
  };

  const handleExternalShare = async (platform: "whatsapp" | "instagram" | "tiktok" | "more") => {
    setBusyPlatform(platform);
    setProgress(null);
    setStatus(null);
    setPendingShare(null);

    try {
      // Fast-path 1: Prepared file is already in memory -> invoke navigator.share synchronously (0ms).
      if (preparedFile && canShareFiles(preparedFile)) {
        void navigator.clipboard?.writeText(shareText).catch(() => undefined);
        const handled = await invokeShareSynchronously(platform, preparedFile);
        if (handled) return;
      }

      // Fast-path 2: "More" with no media, or browser cannot share media files -> share link synchronously (0ms).
      const supportsFileShare = target.mediaUrl
        ? canShareMediaType(isVideo ? "video/mp4" : "image/jpeg")
        : false;
      if (platform === "more" && typeof navigator !== "undefined" && typeof navigator.share === "function" && (!target.mediaUrl || !supportsFileShare)) {
        void navigator.clipboard?.writeText(shareText).catch(() => undefined);
        const handled = await invokeShareSynchronously(platform, null);
        if (handled) return;
      }

      // Fast-path 3: WhatsApp with no media (or browser can't share files) -> open wa.me synchronously.
      if (platform === "whatsapp" && (!target.mediaUrl || !supportsFileShare)) {
        void navigator.clipboard?.writeText(shareText).catch(() => undefined);
        window.open(`https://wa.me/?text=${encodeURIComponent(shareText)}`, "_blank", "noopener,noreferrer");
        setStatus("WhatsApp opened with your Unmask link.");
        return;
      }

      // Prepare media file (cached + fast fetch/canvas, no 60s real-time video re-encode).
      let brandedFile: File | null = preparedFile;
      if (!brandedFile && target.mediaUrl) {
        if (isVideo) {
          setStatus("Preparing video...");
          brandedFile = await createBrandedVideoFile(target.mediaUrl, shareUrl, (pct) => {
            if (mountedRef.current) setProgress(pct);
          });
        } else {
          setStatus("Adding Unmask logo...");
          brandedFile = await createBrandedImageFile(target.mediaUrl, shareUrl);
        }
        if (brandedFile && mountedRef.current) setPreparedFile(brandedFile);
      }

      void navigator.clipboard?.writeText(shareText).catch(() => undefined);

      if (brandedFile && canShareFiles(brandedFile)) {
        const handled = await invokeShareSynchronously(platform, brandedFile);
        if (handled) return;
      }

      if (brandedFile) {
        triggerFileDownload(brandedFile);
      }

      if (platform === "whatsapp") {
        setStatus(
          isVideo
            ? "Video saved & Unmask link copied. Attach it to WhatsApp Status so it autoplays."
            : "Image saved with Unmask logo & link copied. Attach it in WhatsApp.",
        );
      } else if (platform === "instagram") {
        setStatus(
          isVideo
            ? "Video saved & Unmask link copied. Upload it to Instagram Stories/Reels."
            : "Branded image saved with Unmask logo & link copied. Share it to Instagram.",
        );
      } else if (platform === "tiktok") {
        setStatus(
          isVideo
            ? "Video saved & Unmask link copied. Upload it directly to TikTok."
            : "Branded image saved with Unmask logo & link copied. Share it on TikTok.",
        );
      } else if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
        // Never call navigator.share after await without user gesture; offer 1-tap button instead.
        setPendingShare({ platform, file: brandedFile });
        setStatus("Ready to share. Tap below to open the share sheet.");
      } else {
        setStatus("Branded media saved & Unmask link copied.");
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        setStatus(null);
      } else {
        setStatus(err instanceof Error ? err.message : "Could not prepare share.");
      }
    } finally {
      if (mountedRef.current) {
        setBusyPlatform(null);
        setProgress(null);
      }
    }
  };

  return (
    <div
      className="fixed inset-0 z-[95] flex items-end justify-center bg-black/60 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Reshare post"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[480px] rounded-t-[26px] border-t border-white/10 bg-[#1A0610] px-4 pb-[calc(24px+env(safe-area-inset-bottom,0px))] pt-3 text-white shadow-2xl"
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-white/20" />
        <div className="flex items-center justify-between">
          <h2 className="text-[16px] font-bold">Reshare</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close reshare sheet"
            className="flex h-9 w-9 items-center justify-center rounded-full text-white/70 hover:bg-white/10"
          >
            <X size={18} />
          </button>
        </div>

        {/* Branded preview showing the Unmask logo and link back to Unmask */}
        <div className="mt-3 overflow-hidden rounded-[18px] border border-white/10 bg-[#2A0A1A]">
          {target.mediaUrl ? (
            <div className="relative aspect-[16/9] w-full overflow-hidden">
              {target.mediaType === "video" ? (
                <video
                  src={target.mediaUrl}
                  muted
                  autoPlay
                  loop
                  playsInline
                  className="h-full w-full object-cover"
                />
              ) : (
                <img src={target.mediaUrl} alt="" className="h-full w-full object-cover" />
              )}
              <span className="pointer-events-none absolute inset-x-0 top-0 h-14 bg-gradient-to-b from-black/55 to-transparent" />
              <img
                src="/assets/brand/combination-white.png"
                alt="Unmask"
                className="pointer-events-none absolute left-3 top-2.5 h-5 w-auto object-contain drop-shadow"
              />
              <span className="pointer-events-none absolute bottom-2.5 right-2.5 rounded-full bg-[#1A0610]/75 px-2.5 py-1 text-[10px] font-semibold text-white backdrop-blur-sm">
                {shareHost}
              </span>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-3 px-3.5 py-3">
              <div className="min-w-0">
                <p className="truncate text-[13px] font-semibold">{target.authorName}</p>
                <p className="mt-0.5 line-clamp-2 text-[12px] text-white/75">{target.body || "Shared from Unmask"}</p>
              </div>
              <img
                src="/assets/brand/combination-white.png"
                alt="Unmask"
                className="h-5 w-auto shrink-0 object-contain opacity-90"
              />
            </div>
          )}
        </div>

        {/* Option 1: Reshare inside Unmask */}
        <button
          type="button"
          disabled={resharing}
          onClick={async () => {
            setResharing(true);
            setStatus(null);
            try {
              await onToggleUnmaskReshare();
              onClose();
            } catch (err) {
              if (mountedRef.current) {
                setStatus(err instanceof Error ? err.message : "Could not reshare right now. Please try again.");
              }
            } finally {
              if (mountedRef.current) setResharing(false);
            }
          }}
          className={`mt-4 flex w-full items-center gap-3 rounded-[16px] px-4 py-3.5 text-left transition-colors disabled:opacity-60 ${
            target.isReshared
              ? "border border-[#FF4FA0]/60 bg-[#FF4FA0]/15 text-white"
              : "bg-[#FF4FA0] text-white"
          }`}
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/20">
            {resharing ? <Loader2 size={20} className="animate-spin" /> : <Repeat2 size={20} />}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[14px] font-bold">
              {target.isReshared ? "Reshared in Unmask" : "Reshare as a post in Unmask"}
            </span>
            <span className="block text-[12px] text-white/80">
              {target.isReshared
                ? "Tap to remove your reshare from Unmask"
                : "Share this post to your Unmask profile & followers"}
            </span>
          </span>
        </button>

        {/* Option 2: Share outside Unmask */}
        <p className="mt-4 text-[11px] font-semibold uppercase tracking-wide text-white/50">
          Share outside Unmask (with logo & link)
        </p>
        <div className="mt-2.5 grid grid-cols-5 gap-2">
          <button
            type="button"
            disabled={busyPlatform !== null}
            onClick={() => void handleExternalShare("whatsapp")}
            className="flex flex-col items-center gap-1.5 rounded-[14px] py-2 text-center hover:bg-white/5 disabled:opacity-60"
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#25D366] text-[13px] font-bold text-white">
              {busyPlatform === "whatsapp" ? <Loader2 size={18} className="animate-spin" /> : "WA"}
            </span>
            <span className="text-[11px] text-white/85">WhatsApp</span>
          </button>

          <button
            type="button"
            disabled={busyPlatform !== null}
            onClick={() => void handleExternalShare("instagram")}
            className="flex flex-col items-center gap-1.5 rounded-[14px] py-2 text-center hover:bg-white/5 disabled:opacity-60"
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-gradient-to-tr from-[#F58529] via-[#DD2A7B] to-[#8134AF] text-[13px] font-bold text-white">
              {busyPlatform === "instagram" ? <Loader2 size={18} className="animate-spin" /> : "IG"}
            </span>
            <span className="text-[11px] text-white/85">Instagram</span>
          </button>

          <button
            type="button"
            disabled={busyPlatform !== null}
            onClick={() => void handleExternalShare("tiktok")}
            className="flex flex-col items-center gap-1.5 rounded-[14px] py-2 text-center hover:bg-white/5 disabled:opacity-60"
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-full border border-white/25 bg-black text-[13px] font-bold text-white">
              {busyPlatform === "tiktok" ? <Loader2 size={18} className="animate-spin" /> : "TT"}
            </span>
            <span className="text-[11px] text-white/85">TikTok</span>
          </button>

          <button
            type="button"
            disabled={busyPlatform !== null}
            onClick={() => void copyLink()}
            className="flex flex-col items-center gap-1.5 rounded-[14px] py-2 text-center hover:bg-white/5 disabled:opacity-60"
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white">
              {copied ? <Check size={18} /> : <Copy size={18} />}
            </span>
            <span className="text-[11px] text-white/85">{copied ? "Copied" : "Copy link"}</span>
          </button>

          <button
            type="button"
            disabled={busyPlatform !== null}
            onClick={() => void handleExternalShare("more")}
            className="flex flex-col items-center gap-1.5 rounded-[14px] py-2 text-center hover:bg-white/5 disabled:opacity-60"
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white">
              {busyPlatform === "more" ? <Loader2 size={18} className="animate-spin" /> : <Share2 size={18} />}
            </span>
            <span className="text-[11px] text-white/85">More</span>
          </button>
        </div>

        {/* Link back to Unmask */}
        <div className="mt-3 flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-2 text-[12px] text-white/70">
          <Link2 size={14} className="shrink-0 text-[#FF4FA0]" />
          <span className="min-w-0 flex-1 truncate">{shareUrl}</span>
        </div>

        {target.mediaUrl ? (
          <button
            type="button"
            disabled={busyPlatform !== null}
            onClick={async () => {
              setBusyPlatform("save");
              setProgress(null);
              setStatus(null);
              try {
                let file = preparedFile;
                if (!file && target.mediaUrl) {
                  file = isVideo
                    ? await createBrandedVideoFile(target.mediaUrl, shareUrl, (pct) => {
                        if (mountedRef.current) setProgress(pct);
                      })
                    : await createBrandedImageFile(target.mediaUrl, shareUrl);
                  if (mountedRef.current) setPreparedFile(file);
                }
                if (file) triggerFileDownload(file);
                void navigator.clipboard?.writeText(shareText).catch(() => undefined);
                if (mountedRef.current) {
                  setStatus(
                    `${isVideo ? "Video" : "Image"} saved to your device & link copied. Attach it directly in WhatsApp if your phone's share menu fails.`,
                  );
                }
              } catch (err) {
                if (mountedRef.current) {
                  setStatus(err instanceof Error ? err.message : "Could not save media.");
                }
              } finally {
                if (mountedRef.current) {
                  setBusyPlatform(null);
                  setProgress(null);
                }
              }
            }}
            className="mt-2.5 w-full rounded-full border border-white/15 bg-white/5 px-3 py-2 text-[12px] font-medium text-white/80 hover:bg-white/10 disabled:opacity-60"
          >
            {busyPlatform === "save"
              ? "Preparing file to save..."
              : `Save ${isVideo ? "video" : "image"} to phone & copy link`}
          </button>
        ) : null}

        {progress !== null ? (
          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-white/15">
            <div
              className="h-full bg-[#FF4FA0] transition-[width] duration-150"
              style={{ width: `${progress}%` }}
            />
          </div>
        ) : null}

        {pendingShare ? (
          <button
            type="button"
            onClick={() => void invokeShareSynchronously(pendingShare.platform, pendingShare.file)}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-full bg-white px-4 py-3 text-[14px] font-bold text-[#1A0610]"
          >
            <Share2 size={16} />
            Tap to share {pendingShare.file ? (isVideo ? "video" : "image") : "link"}
          </button>
        ) : null}

        {status ? (
          <p className="mt-2.5 text-center text-[12px] text-[#FFC7DC]">{status}</p>
        ) : null}
      </div>
    </div>
  );
}
