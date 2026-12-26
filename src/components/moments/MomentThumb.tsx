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
    return <video src={src} muted playsInline preload="metadata" className={className} />;
  }
  return <SafeImage src={src} alt={alt} className={className} />;
}
