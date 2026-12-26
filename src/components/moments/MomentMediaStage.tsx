import { useEffect, useRef, useState, type TouchEvent } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { SafeImage } from "@/components/ui/Primitives";
import { isAudioSource, isVideoSource } from "@/components/moments/momentMedia";
import type { PulseMoment } from "@/types/unmask";

export { isAudioSource, isVideoSource } from "@/components/moments/momentMedia";

export function MomentMediaStage({
  moment,
  videoRef,
  audioRef,
  playing,
  onPlayback,
}: {
  moment: PulseMoment;
  videoRef?: React.RefObject<HTMLVideoElement | null>;
  audioRef?: React.RefObject<HTMLAudioElement | null>;
  playing: boolean;
  onPlayback?: (state: { current: number; duration: number }) => void;
}) {
  const frames = [moment.media, ...(moment.slides ?? [])].filter((src) => src && !isAudioSource(src, moment.mediaType));
  const [index, setIndex] = useState(0);
  const [muted, setMuted] = useState(false);
  const localVideo = useRef<HTMLVideoElement | null>(null);
  const localAudio = useRef<HTMLAudioElement | null>(null);
  const swipeStart = useRef<number | null>(null);
  const active = frames[Math.min(index, Math.max(frames.length - 1, 0))] ?? moment.media;
  const video = isVideoSource(active, moment.mediaType);
  const sound = moment.soundUrl;

  useEffect(() => {
    setIndex(0);
  }, [moment.id]);

  useEffect(() => {
    const el = videoRef?.current ?? localVideo.current;
    if (el) {
      el.muted = muted;
      if (playing) void el.play().catch(() => {
        el.muted = true;
        setMuted(true);
        void el.play().catch(() => {});
      });
      else el.pause();
    }
    const audio = audioRef?.current ?? localAudio.current;
    if (audio) {
      audio.muted = muted;
      if (playing && !video) void audio.play().catch(() => {});
      else audio.pause();
    }
  }, [playing, muted, active, video, sound, videoRef, audioRef, moment.id]);

  const setVideoNode = (node: HTMLVideoElement | null) => {
    localVideo.current = node;
    if (videoRef) videoRef.current = node;
  };

  const setAudioNode = (node: HTMLAudioElement | null) => {
    localAudio.current = node;
    if (audioRef) audioRef.current = node;
  };

  const report = (media: HTMLMediaElement) => {
    onPlayback?.({ current: media.currentTime, duration: media.duration });
  };

  const showFrame = (next: number) => {
    if (frames.length < 2) return;
    setIndex((next + frames.length) % frames.length);
  };

  const onTouchStart = (event: TouchEvent<HTMLDivElement>) => {
    swipeStart.current = event.changedTouches[0]?.clientX ?? null;
  };

  const onTouchEnd = (event: TouchEvent<HTMLDivElement>) => {
    const start = swipeStart.current;
    swipeStart.current = null;
    if (start == null) return;
    const delta = (event.changedTouches[0]?.clientX ?? start) - start;
    if (Math.abs(delta) < 40) return;
    showFrame(index + (delta < 0 ? 1 : -1));
  };

  return (
    <div className="absolute inset-0" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
      {video ? (
        <video
          ref={setVideoNode}
          src={active}
          playsInline
          loop
          muted={muted}
          onLoadedMetadata={(event) => report(event.currentTarget)}
          onTimeUpdate={(event) => report(event.currentTarget)}
          className="absolute inset-0 h-full w-full object-cover"
        />
      ) : isAudioSource(active) || (!active && sound) ? (
        <div className="absolute inset-0 flex items-center justify-center bg-[#1A0C10] text-[15px] font-semibold">
          Sound moment
        </div>
      ) : (
        <SafeImage key={active} src={active} alt={moment.caption} className="absolute inset-0 h-full w-full object-cover" />
      )}
      {sound ? (
        <audio
          ref={setAudioNode}
          src={sound}
          loop
          preload="auto"
          onLoadedMetadata={(event) => report(event.currentTarget)}
          onDurationChange={(event) => report(event.currentTarget)}
          onTimeUpdate={(event) => report(event.currentTarget)}
        />
      ) : null}
      {frames.length > 1 ? (
        <div className="absolute bottom-52 left-0 right-0 z-30 flex justify-center gap-1">
          {frames.map((frame, frameIndex) => (
            <button
              key={`${frame}-${frameIndex}`}
              type="button"
              aria-label={`Show photo ${frameIndex + 1}`}
              aria-pressed={frameIndex === index}
              onClick={() => setIndex(frameIndex)}
              className="flex h-11 w-8 items-center justify-center"
            >
              <span className={`h-2 w-2 rounded-full ${frameIndex === index ? "bg-white" : "bg-white/40"}`} />
            </button>
          ))}
        </div>
      ) : null}
      {video || sound ? (
        <button
          type="button"
          aria-label={muted ? "Unmute moment" : "Mute moment"}
          onClick={() => setMuted((value) => !value)}
          className="absolute right-4 top-16 z-30 flex h-10 w-10 items-center justify-center rounded-full bg-black/40 text-white"
        >
          {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
        </button>
      ) : null}
    </div>
  );
}
