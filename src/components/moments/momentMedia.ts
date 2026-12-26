export type MomentMediaKind = "image" | "video" | "audio";

export function isVideoSource(src?: string, mediaType?: string): boolean {
  if (mediaType === "video") return true;
  if (mediaType === "image" || mediaType === "audio") return false;
  if (!src) return false;
  return /\.(mp4|webm|mov|m4v)(\?.*)?$/i.test(src);
}

export function isAudioSource(src?: string, mediaType?: string): boolean {
  if (mediaType === "audio") return true;
  if (mediaType === "image" || mediaType === "video") return false;
  if (!src) return false;
  return /\.(mp3|m4a|wav|ogg|aac)(\?.*)?$/i.test(src);
}

export function mediaKindFromMime(type: string): MomentMediaKind {
  if (type.startsWith("video")) return "video";
  if (type.startsWith("audio")) return "audio";
  return "image";
}

export function beatFromStyles(styles: unknown): string | undefined {
  if (!Array.isArray(styles)) return undefined;
  const beat = styles.map(String).find((item) => item.startsWith("beat:"));
  const label = beat?.slice(5).trim();
  return label || undefined;
}

export function stylesForBeat(beat?: string): string[] {
  const label = beat?.trim();
  return label ? [`beat:${label}`] : [];
}

export function formatClock(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const whole = Math.floor(seconds);
  const minutes = Math.floor(whole / 60);
  const rest = whole % 60;
  return `${minutes}:${String(rest).padStart(2, "0")}`;
}
