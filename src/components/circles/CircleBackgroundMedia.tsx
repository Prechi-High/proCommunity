import { useEffect, useRef, useState } from "react";
import { Pause, Play, Volume2, VolumeX } from "lucide-react";
import { getCircleIdentity, signedCircleMediaUrl } from "@/services/circleProgramService";
import { useUnmaskStore } from "@/store/useUnmaskStore";

const MUTE_KEY = "unmask-circle-mute";

type Props = {
  circleId: string;
  mode: "discover" | "circle-home" | "entrance";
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
  const containerRef = useRef<HTMLDivElement>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [paused, setPaused] = useState(false);
  const [brokenImage, setBrokenImage] = useState<string | null>(null);
  const [muted, setMuted] = useState(() => {
    // Discover stays muted. Entrance / circle-home plays with sound.
    if (mode === "discover") return true;
    return false;
  });

  useEffect(() => {
    let cancelled = false;
    setFailed(false);
    void getCircleIdentity(circleId)
      .then(async (circle) => {
        if (!circle || cancelled) return;
        const [video, image] = await Promise.all([
          signedCircleMediaUrl(mode === "circle-home" ? null : circle.background_video_path),
          signedCircleMediaUrl(mode === "circle-home" ? circle.cover_path || circle.avatar_path : circle.background_image_path || circle.cover_path),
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
  }, [circleId, mode]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || reducedMotion || failed || !videoUrl || suspended || paused) return;
    // Start muted so mobile autoplay is allowed, then unmute on entrance.
    video.muted = true;
    video.defaultMuted = true;
    video.playsInline = true;
    video.setAttribute("playsinline", "true");
    video.setAttribute("webkit-playsinline", "true");
    const unmute = () => {
      if (mode === "circle-home" && !muted) {
        video.muted = false;
        setMuted(false);
      }
    };
    const inViewRef = { current: false };
    const canPlay = () => {
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect || document.visibilityState !== "visible" || !inViewRef.current) return false;
      const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
      const overlay = hit?.closest('[role="dialog"], [aria-modal="true"], .fixed.inset-0');
      return !overlay || Boolean(containerRef.current && overlay.contains(containerRef.current));
    };
    const play = () => {
      if (!canPlay()) {
        video.pause();
        return;
      }
      void video.play().then(unmute).catch(() => {
        video.muted = true;
        if (canPlay()) void video.play().then(unmute).catch(() => setFailed(true));
      });
    };
    const container = containerRef.current;
    const intersection = new IntersectionObserver((entries) => {
      inViewRef.current = Boolean(entries[0]?.isIntersecting && entries[0].intersectionRatio >= 0.35);
      if (inViewRef.current) play(); else video.pause();
    }, { threshold: [0, 0.35] });
    if (container) intersection.observe(container);
    const sync = () => { if (canPlay()) play(); else video.pause(); };
    const mutations = new MutationObserver(sync);
    mutations.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["role", "aria-modal", "class"] });
    document.addEventListener("visibilitychange", sync);
    play();
    video.addEventListener("canplay", play);
    // If the browser blocks unmuted autoplay, unmute on the first tap.
    const onGesture = () => unmute();
    document.addEventListener("pointerdown", onGesture, { once: true });
    return () => {
      video.removeEventListener("canplay", play);
      document.removeEventListener("pointerdown", onGesture);
      document.removeEventListener("visibilitychange", sync);
      mutations.disconnect();
      intersection.disconnect();
      video.pause();
    };
  }, [videoUrl, reducedMotion, failed, suspended, paused, mode, muted]);

  const still = [imageUrl, fallbackImage].find((url) => url && url !== brokenImage);
  const showVideo = Boolean(videoUrl) && !failed && !reducedMotion;

  return (
    <div
      ref={containerRef}
      className={`relative overflow-hidden bg-black ${className ?? ""}`}
      style={{ minHeight: "100%", height: "100%", width: "100%" }}
    >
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
          style={{
            zIndex: 1,
            width: "100%",
            height: "100%",
            objectFit: "cover",
            backgroundColor: "transparent",
            // Force a compositor layer so Android paints the video surface.
            transform: "translateZ(0)",
            WebkitTransform: "translateZ(0)",
          }}
          loop
          playsInline
          webkit-playsinline="true"
          autoPlay
          muted
          preload="auto"
          onError={() => setFailed(true)}
        />
      ) : null}
      {!showVideo && !still ? <div className="absolute inset-0 bg-gradient-to-br from-[#4A1020] to-[#1A060A]" /> : null}
      <div
        className="pointer-events-none absolute inset-0"
        style={{ zIndex: 2, background: "linear-gradient(to top, rgba(20,6,10,0.45) 0%, rgba(20,6,10,0.05) 45%, transparent 70%)" }}
      />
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
