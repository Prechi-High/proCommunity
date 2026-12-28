import { useState } from "react";
import { Check, Copy, Link2, Loader2, Repeat2, Share2, X } from "lucide-react";
import {
  canShareFiles,
  createBrandedImageFile,
  createBrandedVideoFile,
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
  const [busyPlatform, setBusyPlatform] = useState<string | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [preparedFile, setPreparedFile] = useState<File | null>(null);
  const [pendingShare, setPendingShare] = useState<{ platform: "whatsapp" | "instagram" | "tiktok" | "more"; file: File } | null>(null);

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

  const snippet = target.body.trim().slice(0, 140);
  const shareText = `${snippet ? `${snippet}\n\n` : `${target.authorName} on Unmask\n\n`}Watch on Unmask: ${shareUrl}`;

  // Pre-prepare branded image on open so tapping any share button calls navigator.share synchronously.
  useState(() => {
    if (target.mediaUrl && target.mediaType !== "video") {
      void createBrandedImageFile(target.mediaUrl, shareUrl)
        .then((file) => setPreparedFile(file))
        .catch(() => undefined);
    }
  });

  const copyLink = async (note?: string) => {
    try {
      await navigator.clipboard?.writeText(shareText);
      setCopied(true);
      setStatus(note ?? "Link copied with Unmask back-link.");
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setStatus("Could not copy automatically. Share link: " + shareUrl);
    }
  };

  const invokeShareWithFile = async (platform: "whatsapp" | "instagram" | "tiktok" | "more", file: File) => {
    try {
      await navigator.share({
        files: [file],
        title: `${target.authorName} on Unmask`,
        text: shareText,
        url: shareUrl,
      });
      setPendingShare(null);
      setStatus(
        platform === "whatsapp"
          ? "Shared as a playable video with the Unmask logo and link."
          : "Shared with the Unmask logo and link.",
      );
      return true;
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        setPendingShare(null);
        setStatus(null);
        return true;
      }
      if (err instanceof DOMException && err.name === "NotAllowedError") {
        // User gesture expired during async video encoding; show a 1-tap button so the next tap is synchronous.
        setPendingShare({ platform, file });
        setStatus("Your branded video is ready. Tap below to open the share sheet.");
        return true;
      }
      throw err;
    }
  };

  const handleExternalShare = async (platform: "whatsapp" | "instagram" | "tiktok" | "more") => {
    setBusyPlatform(platform);
    setProgress(null);
    setStatus(null);
    setPendingShare(null);

    try {
      // If we already have the branded file ready, call navigator.share IMMEDIATELY inside the user gesture.
      if (preparedFile && canShareFiles(preparedFile)) {
        const handled = await invokeShareWithFile(platform, preparedFile);
        if (handled) {
          void navigator.clipboard?.writeText(shareText).catch(() => undefined);
          return;
        }
      }

      let brandedFile: File | null = preparedFile;
      if (!brandedFile) {
        if (target.mediaUrl && target.mediaType === "video") {
          setStatus("Preparing Unmask-branded video...");
          brandedFile = await createBrandedVideoFile(target.mediaUrl, shareUrl, (pct) => {
            setProgress(pct);
          });
        } else if (target.mediaUrl) {
          setStatus("Adding Unmask logo...");
          brandedFile = await createBrandedImageFile(target.mediaUrl, shareUrl);
        }
        if (brandedFile) setPreparedFile(brandedFile);
      }

      // Copy the caption + Unmask back-link so users can paste it cleanly on Instagram/TikTok/WhatsApp.
      try {
        await navigator.clipboard?.writeText(shareText);
      } catch {
        /* ignore clipboard restrictions */
      }

      if (brandedFile && canShareFiles(brandedFile)) {
        const handled = await invokeShareWithFile(platform, brandedFile);
        if (handled) return;
      }

      if (brandedFile) {
        triggerFileDownload(brandedFile);
      }

      if (platform === "whatsapp") {
        window.open(`https://wa.me/?text=${encodeURIComponent(shareText)}`, "_blank", "noopener,noreferrer");
        setStatus(
          target.mediaType === "video"
            ? "Branded video saved — attach it to WhatsApp Status so it autoplays, and paste the copied Unmask link."
            : "WhatsApp opened with your Unmask link. Attach the saved image with the Unmask logo.",
        );
      } else if (platform === "instagram") {
        setStatus(
          target.mediaType === "video"
            ? "Branded video saved with Unmask logo & link copied. Upload it to Instagram Stories/Reels."
            : "Branded image saved with Unmask logo & link copied. Share it to Instagram.",
        );
      } else if (platform === "tiktok") {
        setStatus(
          target.mediaType === "video"
            ? "Branded video saved with Unmask logo & link copied. Upload it directly to TikTok."
            : "Branded image saved with Unmask logo & link copied. Share it on TikTok.",
        );
      } else if (navigator.share) {
        await navigator.share({
          title: `${target.authorName} on Unmask`,
          text: shareText,
          url: shareUrl,
        });
      } else {
        setStatus("Branded media saved & Unmask link copied.");
      }
    } catch (err) {
      // Ignore user cancelling the native share sheet.
      if (err instanceof DOMException && err.name === "AbortError") {
        setStatus(null);
      } else {
        setStatus(err instanceof Error ? err.message : "Could not prepare share.");
      }
    } finally {
      setBusyPlatform(null);
      setProgress(null);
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
          onClick={async () => {
            await onToggleUnmaskReshare();
            onClose();
          }}
          className={`mt-4 flex w-full items-center gap-3 rounded-[16px] px-4 py-3.5 text-left transition-colors ${
            target.isReshared
              ? "border border-[#FF4FA0]/60 bg-[#FF4FA0]/15 text-white"
              : "bg-[#FF4FA0] text-white"
          }`}
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/20">
            <Repeat2 size={20} />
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
            onClick={() => void invokeShareWithFile(pendingShare.platform, pendingShare.file)}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-full bg-white px-4 py-3 text-[14px] font-bold text-[#1A0610]"
          >
            <Share2 size={16} />
            Tap to share {target.mediaType === "video" ? "video" : "image"}
          </button>
        ) : null}

        {status ? (
          <p className="mt-2.5 text-center text-[12px] text-[#FFC7DC]">{status}</p>
        ) : null}
      </div>
    </div>
  );
}
