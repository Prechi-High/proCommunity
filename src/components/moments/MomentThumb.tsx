import { SafeImage } from "@/components/ui/Primitives";
import { isVideoSource } from "@/components/moments/MomentMediaStage";

export function MomentThumb({
  src,
  alt,
  className = "",
}: {
  src?: string;
  alt: string;
  className?: string;
}) {
  if (isVideoSource(src)) {
    return <video src={src} muted playsInline preload="metadata" className={className} />;
  }
  return <SafeImage src={src} alt={alt} className={className} />;
}
