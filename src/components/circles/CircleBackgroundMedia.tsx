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
  const [visible, setVisible] = useState(true);
  const [brokenImage, setBrokenImage] = useState<string | null>(null);
  const [muted, setMuted] = useState(() => {
    // Always start muted so mobile browsers will render and autoplay the video surface.
    // Unmute can happen after a user gesture.
    if (mode === "discover") return true;
    try {
      return localStorage.getItem(MUTE_KEY) !== "0";
    } catch {
      return true;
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
    if (!video || reducedMotion || failed || !videoUrl) return;
    if (suspended || paused) {
      video.pause();
      return;
    }
    // Force muted for the initial play so the video surface actually appears on mobile.
    video.muted = true;
    video.playsInline = true;
    const attempt = () => {
      video.play()?.catch(() => {
        // Retry once muted if the first play is blocked.
        video.muted = true;
        void video.play().catch(() => setFailed(true));
      });
    };
    attempt();
    // After it starts, restore the user's mute preference if they previously unmuted.
    const onPlaying = () => {
      if (mode === "circle-home" && !muted) {
        video.muted = false;
      }
    };
    video.addEventListener("playing", onPlaying, { once: true });
    return () => video.removeEventListener("playing", onPlaying);
  }, [videoUrl, muted, mode, reducedMotion, failed, visible, suspended, paused]);

  const still = [imageUrl, fallbackImage].find((url) => url && url !== brokenImage);
  const showVideo = Boolean(videoUrl) && !failed && !reducedMotion;

  return (
    <div className={`relative overflow-hidden bg-[#1A060A] ${className ?? ""}`} style={{ minHeight: "100%" }}>
      {still ? (
        <img
          src={still}
          alt=""
          referrerPolicy="no-referrer"
          onError={() => setBrokenImage(still)}
          className="absolute inset-0 h-full w-full object-cover"
          style={{ zIndex: 0 }}
        />
      ) : null}
      {showVideo ? (
        <video
          ref={videoRef}
          src={videoUrl ?? undefined}
          poster={imageUrl ?? undefined}
          className="absolute inset-0 h-full w-full object-cover"
          style={{ zIndex: 1, width: "100%", height: "100%", objectFit: "cover", background: "transparent" }}
          loop
          playsInline
          // @ts-expect-error webkit prefix for older iOS
          webkit-playsinline="true"
          autoPlay
          muted
          preload="auto"
          onError={() => setFailed(true)}
        />
      ) : null}
      {!showVideo && !still ? <div className="absolute inset-0 bg-gradient-to-br from-[#4A1020] to-[#1A060A]" /> : null}
      <div className="pointer-events-none absolute inset-0" style={{ zIndex: 2, background: "linear-gradient(to top, rgba(20,6,10,0.35), transparent 40%)" }} />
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
              if (videoRef.current) videoRef.current.muted = next;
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
