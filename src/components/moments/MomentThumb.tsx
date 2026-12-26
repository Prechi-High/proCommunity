import { SafeImage } from "@/components/ui/Primitives";
import { isVideoSource } from "@/components/moments/momentMedia";

export function MomentThumb({
  src,
  alt,
  mediaType,
  className = "",
}: {
  src?: string;
  alt: string;
  mediaType?: string;
  className?: string;
}) {
  if (isVideoSource(src, mediaType)) {
    return (
      <video
        src={src}
        muted
        playsInline
        preload="metadata"
        className={className}
        onLoadedMetadata={(event) => {
          const video = event.currentTarget;
          if (!Number.isFinite(video.duration) || video.duration <= 0) return;
          if (video.currentTime < 0.05) video.currentTime = Math.min(0.12, video.duration / 5);
        }}
      />
    );
  }
  return <SafeImage src={src} alt={alt} className={className} />;
}
