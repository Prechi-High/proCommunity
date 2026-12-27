import { useEffect, useRef, useState } from "react";
import { Pause, Play, Volume2, VolumeX } from "lucide-react";
import { getCircleIdentity, signedCircleMediaUrl } from "@/services/circleProgramService";
import { useUnmaskStore } from "@/store/useUnmaskStore";

const MUTE_KEY = "unmask-circle-mute";

type Props = {
  circleId: string;
  mode: "discover" | "circle-home";
  className?: string;
  /** Shown when the circle has no background image of its own. */
  fallbackImage?: string;
  /** Another screen is covering the media. */
  suspended?: boolean;
  /** Pause and mute buttons. The Circle entry screen leaves these off. */
  chrome?: boolean;
};

export function CircleBackgroundMedia({ circleId, mode, className, fallbackImage, suspended = false, chrome = true }: Props) {
  const reducedMotion = useUnmaskStore((s) => s.settings.reducedMotion);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [paused, setPaused] = useState(false);
  const [visible, setVisible] = useState(false);
  const [brokenImage, setBrokenImage] = useState<string | null>(null);
  const [muted, setMuted] = useState(() => {
    if (mode === "discover") return true;
    try {
      return localStorage.getItem(MUTE_KEY) === "1";
    } catch {
      return false;
    }
  });

  useEffect(() => {
    let cancelled = false;
    setFailed(false);
    void getCircleIdentity(circleId)
      .then(async (circle) => {
        if (!circle || cancelled) return;
        const [video, image] = await Promise.all([
          signedCircleMediaUrl(circle.background_video_path),
          signedCircleMediaUrl(circle.background_image_path || circle.cover_path),
        ]);
        if (cancelled) return;
        setVideoUrl(video);
        setImageUrl(image);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [circleId]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    observer.observe(video);
    return () => observer.disconnect();
  }, [videoUrl, reducedMotion, failed]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || reducedMotion || failed) return;
    if (!visible || suspended || paused) {
      video.pause();
      return;
    }
    video.muted = mode === "discover" || muted;
    video.play()?.catch((error: DOMException) => {
      // A pause() that interrupts a pending play() is not a playback failure.
      if (error.name === "AbortError") return;
      if (mode === "discover") return;
      video.muted = true;
      setMuted(true);
      void video.play().catch(() => setFailed(true));
    });
  }, [videoUrl, muted, mode, reducedMotion, failed, visible, suspended, paused]);

  const still = [imageUrl, fallbackImage].find((url) => url && url !== brokenImage);
  const showVideo = Boolean(videoUrl) && !failed && !reducedMotion;

  return (
    <div className={`relative overflow-hidden bg-[#2A060D] ${className ?? ""}`}>
      {showVideo ? (
        <video
          ref={videoRef}
          src={videoUrl ?? undefined}
          poster={imageUrl ?? undefined}
          className="absolute inset-0 h-full w-full object-cover"
          style={{ zIndex: 1 }}
          loop
          playsInline
          autoPlay
          muted={mode === "discover" || muted}
          preload={mode === "discover" ? "none" : "auto"}
          onError={() => setFailed(true)}
        />
      ) : still ? (
        <img
          src={still}
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setBrokenImage(still)}
          className="absolute inset-0 h-full w-full object-cover"
        />
      ) : (
        <div className="absolute inset-0 bg-gradient-to-br from-[#4A1020] to-[#1A060A]" />
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-[#14060A]/40 via-transparent to-[#14060A]/15 pointer-events-none" style={{ zIndex: 2 }} />
      {chrome && mode === "circle-home" && showVideo ? (
        <div className="absolute bottom-3 right-3 z-10 flex gap-2">
          <button
            type="button"
            aria-label={paused ? "Play background video" : "Pause background video"}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-black/45 text-white"
            onClick={() => setPaused((value) => !value)}
          >
            {paused ? <Play size={16} /> : <Pause size={16} />}
          </button>
          <button
            type="button"
            aria-label={muted ? "Unmute background video" : "Mute background video"}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-black/45 text-white"
            onClick={() => {
              const next = !muted;
              setMuted(next);
              try {
                localStorage.setItem(MUTE_KEY, next ? "1" : "0");
              } catch {
                /* preference is optional */
              }
            }}
          >
            {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
          </button>
        </div>
      ) : null}
    </div>
  );
}
