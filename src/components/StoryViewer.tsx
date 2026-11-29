import { useEffect, useState } from "react";
import { Calendar, Heart, RefreshCw, Share2, Sun, UserCheck, X } from "lucide-react";
import { useUnmaskStore } from "@/store/useUnmaskStore";

const STORY_DURATION_MS = 6000;

export function StoryViewer() {
  const queue = useUnmaskStore((s) => s.storyViewerQueue);
  const startIndex = useUnmaskStore((s) => s.storyViewerIndex);
  const closeStoryViewer = useUnmaskStore((s) => s.closeStoryViewer);
  const storyLikes = useUnmaskStore((s) => s.storyLikes);
  const toggleStoryLike = useUnmaskStore((s) => s.toggleStoryLike);
  const setSelectedProductId = useUnmaskStore((s) => s.setSelectedProductId);

  const [index, setIndex] = useState(startIndex);
  const [progress, setProgress] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    setIndex(startIndex);
    setProgress(0);
    setPaused(false);
  }, [startIndex, queue]);

  useEffect(() => {
    if (!queue.length || paused) return;
    const step = 60;
    const timer = window.setInterval(() => {
      setProgress((prev) => {
        const next = prev + step / STORY_DURATION_MS;
        if (next >= 1) {
          if (index < queue.length - 1) {
            setIndex((i) => i + 1);
            return 0;
          }
          closeStoryViewer();
          return 1;
        }
        return next;
      });
    }, step);
    return () => window.clearInterval(timer);
  }, [queue.length, index, paused, closeStoryViewer]);

  if (!queue.length) return null;
  const item = queue[index] ?? queue[0];
  const loved = !!storyLikes[item.id];

  const goPrev = () => {
    setProgress(0);
    if (index > 0) setIndex((i) => i - 1);
    else closeStoryViewer();
  };

  const goNext = () => {
    setProgress(0);
    if (index < queue.length - 1) setIndex((i) => i + 1);
    else closeStoryViewer();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black flex items-center justify-center"
      role="dialog"
      aria-modal="true"
      aria-label={`${item.name} story`}
    >
      <div className="relative w-full max-w-[460px] h-full sm:h-[92vh] sm:rounded-[32px] overflow-hidden bg-[#1A0A14] shadow-2xl flex flex-col justify-between">
        {/* Background Media */}
        <img
          src={item.media}
          alt={item.caption}
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              "linear-gradient(180deg, rgba(20,8,14,0.68) 0%, rgba(20,8,14,0.08) 38%, rgba(20,8,14,0.22) 60%, rgba(15,6,10,0.88) 100%)",
          }}
        />

        {/* Tap Zones */}
        <div className="absolute inset-0 z-10 flex">
          <button
            type="button"
            aria-label="Previous story"
            onClick={goPrev}
            onMouseDown={() => setPaused(true)}
            onMouseUp={() => setPaused(false)}
            onTouchStart={() => setPaused(true)}
            onTouchEnd={() => setPaused(false)}
            className="flex-1 h-full bg-transparent cursor-pointer"
          />
          <button
            type="button"
            aria-label="Next story"
            onClick={goNext}
            onMouseDown={() => setPaused(true)}
            onMouseUp={() => setPaused(false)}
            onTouchStart={() => setPaused(true)}
            onTouchEnd={() => setPaused(false)}
            className="flex-1 h-full bg-transparent cursor-pointer"
          />
        </div>

        {/* Top Progress & Header */}
        <div className="relative z-20 p-4 space-y-3 pointer-events-none">
          <div className="flex gap-1.5">
            {queue.map((row, i) => (
              <div
                key={row.id}
                className="flex-1 h-1 rounded-full bg-white/30 overflow-hidden"
              >
                <div
                  className="h-full bg-[#FFF8F4] transition-all duration-75"
                  style={{
                    width:
                      i < index ? "100%" : i === index ? `${progress * 100}%` : "0%",
                  }}
                />
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between pointer-events-auto">
            <div className="flex items-center gap-2.5">
              <img
                src={item.face}
                alt={item.name}
                className="w-9 h-9 rounded-full object-cover border border-white/60"
              />
              <div>
                <p className="text-sm font-semibold text-[#FFF8F4] leading-tight">
                  {item.name}
                </p>
                <p className="text-xs text-white/75">
                  Unmask · {item.timeLabel || "24h"}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={closeStoryViewer}
              aria-label="Close stories"
              className="w-9 h-9 rounded-full bg-black/40 text-white flex items-center justify-center hover:bg-black/60 cursor-pointer"
            >
              <X size={20} />
            </button>
          </div>

          {item.momentBeat || item.stickers?.[0] ? (
            <span className="inline-block px-3 py-1 rounded-full bg-[#4A152C]/90 text-[11px] font-semibold text-[#FFF8F4]">
              {item.momentBeat || item.stickers?.[0]}
            </span>
          ) : null}
        </div>

        {/* Bottom Overlay */}
        <div className="relative z-20 p-5 space-y-3">
          {item.product ? (
            <button
              type="button"
              onClick={() => {
                if (item.productId) {
                  closeStoryViewer();
                  setSelectedProductId(item.productId);
                }
              }}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-black/55 text-xs font-medium text-[#FFF8F4] hover:bg-black/75 cursor-pointer"
            >
              <span className="w-2 h-2 rounded-full bg-[#FF6B9D]" />
              {item.product}
            </button>
          ) : null}

          <div className="flex flex-wrap gap-1.5">
            {item.skinType ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/50 text-[11px] font-medium text-[#FFF8F4]">
                <UserCheck size={12} /> {item.skinType} Skin
              </span>
            ) : null}
            {item.usageFrequency ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/50 text-[11px] font-medium text-[#FFF8F4]">
                <RefreshCw size={12} /> {item.usageFrequency}
              </span>
            ) : null}
            {item.usageDuration || item.timeline ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/50 text-[11px] font-medium text-[#FFF8F4]">
                <Calendar size={12} /> {item.usageDuration || item.timeline}
              </span>
            ) : null}
            {item.occasion ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/50 text-[11px] font-medium text-[#FFF8F4]">
                <Sun size={12} /> {item.occasion}
              </span>
            ) : null}
          </div>

          <p className="text-[15px] leading-relaxed text-[#FFF8F4] font-normal">
            {item.caption}
          </p>

          <div className="flex items-center gap-5 pt-1">
            <button
              type="button"
              onClick={() => toggleStoryLike(item.id)}
              className="flex items-center gap-1.5 text-white cursor-pointer"
            >
              <Heart
                size={22}
                className={loved ? "fill-[#FF6B9D] text-[#FF6B9D]" : "text-white"}
              />
              <span className="text-sm font-semibold">
                {item.likes + (loved ? 1 : 0)}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (navigator.share) {
                  void navigator.share({
                    title: `${item.name} on Unmask`,
                    text: item.caption,
                  });
                }
              }}
              className="flex items-center gap-1.5 text-white/90 hover:text-white text-sm font-medium cursor-pointer"
            >
              <Share2 size={19} />
              Share
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
