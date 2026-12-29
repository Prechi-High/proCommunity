import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";

export type CirclePostMediaAsset = { url: string; media_type: string };

export function CirclePostMediaGrid({
  media,
  previewLimit = 4,
  renderVideo,
  className = "",
}: {
  media: CirclePostMediaAsset[];
  previewLimit?: number;
  renderVideo?: (asset: CirclePostMediaAsset, className: string) => ReactNode;
  className?: string;
}) {
  const [focusIndex, setFocusIndex] = useState<number | null>(null);
  const focusTriggerRef = useRef<HTMLButtonElement | null>(null);
  const visible = media.slice(0, Math.max(1, previewLimit));
  const hasMore = visible.length < media.length;

  if (!media.length) return null;

  const count = visible.length;
  const openFocus = (event: MouseEvent<HTMLButtonElement>, index: number) => {
    event.stopPropagation();
    focusTriggerRef.current = event.currentTarget;
    setFocusIndex(index);
  };
  const closeFocus = () => {
    setFocusIndex(null);
    requestAnimationFrame(() => focusTriggerRef.current?.focus());
  };
  const layout = count === 1
    ? "aspect-[4/5]"
    : count === 3
      ? "grid aspect-square grid-cols-2 grid-rows-2 gap-1"
      : count === 5 || count === 6
        ? "grid aspect-[3/2] grid-cols-3 grid-rows-2 gap-1"
        : count === 7 || count === 8
          ? "grid aspect-[2/1] grid-cols-4 grid-rows-2 gap-1"
          : count === 9
            ? "grid aspect-square grid-cols-3 grid-rows-3 gap-1"
            : count === 10
              ? "grid aspect-[3/4] grid-cols-3 grid-rows-4 gap-1"
              : "grid grid-cols-2 gap-1";

  return (
    <>
      <div className={`overflow-hidden rounded-[18px] ${layout} ${className}`}>
        {visible.map((asset, index) => {
          const tileClass = count === 1
            ? "h-full"
            : (count === 3 || count === 5 || count === 7) && index === 0
              ? "row-span-2"
              : count === 10 && index < 2
                ? "row-span-2"
                : count === 2 || count === 4
                  ? "aspect-square"
                  : "h-full";
          const mediaClass = "h-full min-h-0 w-full object-cover";
          const isVideo = asset.media_type === "video";
          const showMore = hasMore && index === visible.length - 1;

          return (
            <div key={`${asset.url}-${index}`} className={`relative min-w-0 overflow-hidden bg-black ${tileClass}`}>
              {isVideo && renderVideo ? (
                renderVideo(asset, mediaClass)
              ) : isVideo ? (
                <button type="button" onClick={(event) => openFocus(event, index)} aria-label={`View video ${index + 1}`} className="block h-full w-full">
                  <video src={asset.url} muted playsInline preload="metadata" className={mediaClass} />
                </button>
              ) : (
                <button type="button" onClick={(event) => openFocus(event, index)} aria-label={`View photo ${index + 1}`} className="block h-full w-full">
                  <img src={asset.url} alt={`Circle post image ${index + 1}`} className={mediaClass} />
                </button>
              )}
              {showMore ? (
                <button
                  type="button"
                  onClick={(event) => openFocus(event, visible.length)}
                  aria-label={`View ${media.length - visible.length} more media assets`}
                  className="absolute inset-0 flex items-center justify-center bg-black/60 text-2xl font-bold text-white"
                >
                  +{media.length - visible.length}
                </button>
              ) : null}
            </div>
          );
        })}
      </div>
      {focusIndex !== null ? (
        <CirclePostMediaFocus media={media} initialIndex={focusIndex} onClose={closeFocus} />
      ) : null}
    </>
  );
}

function CirclePostMediaFocus({
  media,
  initialIndex,
  onClose,
}: {
  media: CirclePostMediaAsset[];
  initialIndex: number;
  onClose: () => void;
}) {
  const [index, setIndex] = useState(initialIndex);
  const [playing, setPlaying] = useState(true);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const asset = media[index];

  useEffect(() => {
    const previousBodyOverflow = document.body.style.overflow;
    const previousDocumentOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousBodyOverflow;
      document.documentElement.style.overflow = previousDocumentOverflow;
    };
  }, []);

  const move = (step: number) => {
    setIndex((current) => (current + step + media.length) % media.length);
    setPlaying(true);
  };

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
      if (event.key === "ArrowLeft" && media.length > 1) move(-1);
      if (event.key === "ArrowRight" && media.length > 1) move(1);
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [media.length, onClose]);

  useEffect(() => {
    if (asset?.media_type !== "video") return;
    const video = videoRef.current;
    if (!video) return;
    if (playing) void video.play().catch(() => setPlaying(false));
    else video.pause();
    return () => video.pause();
  }, [asset?.media_type, asset?.url, playing]);

  if (!asset) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Post media ${index + 1} of ${media.length}`}
      className="fixed inset-0 z-[110] flex items-center justify-center bg-black/95 p-4 text-white"
      onClick={onClose}
    >
      <button type="button" autoFocus aria-label="Close media focus" onClick={(event) => { event.stopPropagation(); onClose(); }} className="absolute right-4 top-[max(16px,env(safe-area-inset-top))] z-10 flex h-11 w-11 items-center justify-center rounded-full bg-white/15">
        <X size={20} />
      </button>
      <div className="absolute left-1/2 top-[max(20px,env(safe-area-inset-top))] -translate-x-1/2 text-[14px] font-semibold tabular-nums" aria-live="polite">
        {index + 1} / {media.length}
      </div>
      <div className="flex h-full w-full items-center justify-center" onClick={(event) => event.stopPropagation()}>
        {asset.media_type === "video" ? (
          <video
            key={asset.url}
            ref={videoRef}
            src={asset.url}
            autoPlay
            muted
            loop
            playsInline
            aria-label={`Post video ${index + 1}`}
            onClick={() => setPlaying((value) => !value)}
            className="max-h-full max-w-full cursor-pointer object-contain"
          />
        ) : (
          <img src={asset.url} alt={`Circle post image ${index + 1}`} className="max-h-full max-w-full object-contain" />
        )}
      </div>
      {media.length > 1 ? (
        <>
          <button type="button" aria-label="Previous media" onClick={(event) => { event.stopPropagation(); move(-1); }} className="absolute left-3 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/15">
            <ChevronLeft size={22} />
          </button>
          <button type="button" aria-label="Next media" onClick={(event) => { event.stopPropagation(); move(1); }} className="absolute right-3 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/15">
            <ChevronRight size={22} />
          </button>
        </>
      ) : null}
    </div>
  );
}
