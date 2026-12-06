import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronRight,
  FileText,
  Image as ImageIcon,
  Layers,
  Plus,
  Sparkles,
} from "lucide-react";
import { SafeImage } from "@/components/ui/Primitives";
import { MOMENT_FORMAT_PREVIEWS } from "@/data/runtimeCreatorStudio";
import { useUnmaskStore } from "@/store/useUnmaskStore";

interface PostToCircleScreenProps {
  circleId: string;
  onBack: () => void;
  onFinished: () => void;
}

export function PostToCircleScreen({
  circleId,
  onBack,
  onFinished,
}: PostToCircleScreenProps) {
  const circles = useUnmaskStore((s) => s.circles);
  const moments = useUnmaskStore((s) => s.moments);
  const profile = useUnmaskStore((s) => s.profile);
  const postToCircle = useUnmaskStore((s) => s.postToCircle);
  const openMomentComposer = useUnmaskStore((s) => s.openMomentComposer);

  const circle = circles.find((c) => c.id === circleId) || circles[0];

  const [mode, setMode] = useState<"new" | "existing">("new");
  const [selectedFormat, setSelectedFormat] = useState("my-morning");
  const [selectedMomentId, setSelectedMomentId] = useState<string | null>(null);
  const [caption, setCaption] = useState("");
  const [postedSuccess, setPostedSuccess] = useState(false);

  const myMoments = moments.filter(
    (m) => m.creatorId === profile.id || m.isYours,
  );

  const handlePublish = () => {
    if (mode === "existing") {
      const chosen = moments.find((m) => m.id === selectedMomentId);
      postToCircle(circle?.id || "circle-glow", {
        caption: caption.trim() || chosen?.caption || "Shared moment with Circle",
        media: chosen?.media,
        category: "media",
      });
    } else {
      // Create new post
      postToCircle(circle?.id || "circle-glow", {
        caption: caption.trim() || `Update from ${profile.displayName} for ${circle?.name}`,
        media: MOMENT_FORMAT_PREVIEWS.find((f) => f.id === selectedFormat)?.image,
        category: "experiences",
      });
    }
    setPostedSuccess(true);
    setTimeout(() => {
      onFinished();
    }, 1200);
  };

  return (
    <div className="space-y-6 pb-28 animate-in fade-in duration-200">
      {/* Top Header */}
      <div className="flex items-center gap-3 pt-1">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to Circle"
          className="w-10 h-10 rounded-full bg-[#FAF2F2] dark:bg-[#1B1316] border border-[#EFE2E2] dark:border-[#2C2023] flex items-center justify-center text-[#22070B] dark:text-[#F5F3F2] cursor-pointer hover:bg-[#F3E5E7] dark:hover:bg-[#251A1E] transition-colors shrink-0"
        >
          <ArrowLeft size={19} />
        </button>

        <div>
          <h1 className="font-serif text-[24px] sm:text-[28px] font-bold text-[#22070B] dark:text-[#F5F3F2]">
            Post to Circle
          </h1>
          <p className="text-[13px] text-[#6B575A] dark:text-[#A8A1A2]">
            Share something with {circle?.name || "your Circle"}.
          </p>
        </div>
      </div>

      {/* Option 1: Create something new */}
      <button
        type="button"
        onClick={() => setMode("new")}
        className={`w-full p-4 rounded-[22px] border text-left cursor-pointer transition-all flex items-center justify-between gap-3 shadow-xs ${
          mode === "new"
            ? "bg-[#FFFFFF] dark:bg-[#120C0E] border-[#690719] dark:border-[#D1687A] ring-2 ring-[#690719]/15"
            : "bg-[#FFFFFF] dark:bg-[#120C0E] border-[#EFE2E2] dark:border-[#261C1F] hover:border-[#690719]/40"
        }`}
      >
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-11 h-11 rounded-full bg-[#FAF2F2] dark:bg-[#1B1316] text-[#690719] dark:text-[#D1687A] flex items-center justify-center shrink-0">
            <Plus size={22} strokeWidth={2.2} />
          </div>
          <div className="min-w-0">
            <p className="text-[15px] font-bold text-[#22070B] dark:text-[#F5F3F2]">
              Create something new
            </p>
            <p className="text-[12px] text-[#6B575A] dark:text-[#A8A1A2] truncate">
              Make a new Moment, text post, photo, or video
            </p>
          </div>
        </div>
        <ChevronRight size={19} className="text-[#6B575A] dark:text-[#A8A1A2] shrink-0" />
      </button>

      {/* Option 2: Use an existing Moment */}
      <button
        type="button"
        onClick={() => setMode("existing")}
        className={`w-full p-4 rounded-[22px] border text-left cursor-pointer transition-all flex items-center justify-between gap-3 shadow-xs ${
          mode === "existing"
            ? "bg-[#FFFFFF] dark:bg-[#120C0E] border-[#690719] dark:border-[#D1687A] ring-2 ring-[#690719]/15"
            : "bg-[#FFFFFF] dark:bg-[#120C0E] border-[#EFE2E2] dark:border-[#261C1F] hover:border-[#690719]/40"
        }`}
      >
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-11 h-11 rounded-full bg-[#FAF2F2] dark:bg-[#1B1316] text-[#690719] dark:text-[#D1687A] flex items-center justify-center shrink-0">
            <Layers size={21} />
          </div>
          <div className="min-w-0">
            <p className="text-[15px] font-bold text-[#22070B] dark:text-[#F5F3F2]">
              Use an existing Moment
            </p>
            <p className="text-[12px] text-[#6B575A] dark:text-[#A8A1A2] truncate">
              Share one of your previously created Moments
            </p>
          </div>
        </div>
        <ChevronRight size={19} className="text-[#6B575A] dark:text-[#A8A1A2] shrink-0" />
      </button>

      {/* If Mode is "new": Format Selection Tiles */}
      {mode === "new" ? (
        <div className="space-y-3">
          <h2 className="text-[16px] font-bold text-[#22070B] dark:text-[#F5F3F2]">
            Create a Moment
          </h2>

          <div className="grid grid-cols-4 gap-2 sm:gap-3">
            {MOMENT_FORMAT_PREVIEWS.map((f) => {
              const active = selectedFormat === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setSelectedFormat(f.id)}
                  className={`p-1.5 rounded-[18px] border text-center transition-all cursor-pointer flex flex-col items-center gap-2 ${
                    active
                      ? "bg-[#FFFFFF] dark:bg-[#1B1316] border-[#690719] dark:border-[#D1687A] ring-2 ring-[#690719]/20"
                      : "bg-[#FFFFFF] dark:bg-[#120C0E] border-[#EFE2E2] dark:border-[#261C1F] hover:border-[#690719]/40"
                  }`}
                >
                  <div className="w-full aspect-square rounded-[14px] overflow-hidden bg-[#FAF2F2] dark:bg-[#1B1316] relative">
                    <SafeImage
                      src={f.image}
                      alt={f.title}
                      className="w-full h-full object-cover"
                    />
                    {active && (
                      <div className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-[#690719] text-white flex items-center justify-center shadow-xs">
                        <Check size={12} strokeWidth={3} />
                      </div>
                    )}
                  </div>
                  <span className="text-[11px] font-bold text-[#22070B] dark:text-[#F5F3F2] leading-tight pb-1">
                    {f.title}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Caption Input */}
          <div className="space-y-1.5 pt-2">
            <label className="text-[13px] font-semibold text-[#22070B] dark:text-[#F5F3F2]">
              Circle message or note
            </label>
            <textarea
              rows={3}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder={`Write an update for ${circle?.name || "your Circle"}...`}
              className="w-full p-3.5 rounded-[18px] bg-[#FFFFFF] dark:bg-[#120C0E] border border-[#EFE2E2] dark:border-[#261C1F] text-[14px] text-[#22070B] dark:text-[#F5F3F2] placeholder-[#6B575A]/60 dark:placeholder-[#A8A1A2]/60 focus:outline-none focus:border-[#690719] dark:focus:border-[#D1687A] resize-none shadow-xs"
            />
          </div>
        </div>
      ) : (
        /* If Mode is "existing": Select from user moments */
        <div className="space-y-3">
          <h2 className="text-[16px] font-bold text-[#22070B] dark:text-[#F5F3F2]">
            Select an existing Moment
          </h2>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {myMoments.slice(0, 6).map((m) => {
              const active = selectedMomentId === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setSelectedMomentId(m.id)}
                  className={`p-2 rounded-[18px] border text-left transition-all cursor-pointer ${
                    active
                      ? "bg-[#FFFFFF] dark:bg-[#1B1316] border-[#690719] dark:border-[#D1687A] ring-2 ring-[#690719]/20"
                      : "bg-[#FFFFFF] dark:bg-[#120C0E] border-[#EFE2E2] dark:border-[#261C1F] hover:border-[#690719]/40"
                  }`}
                >
                  <div className="aspect-[4/5] rounded-[14px] overflow-hidden bg-[#FAF2F2] dark:bg-[#1B1316] relative mb-2">
                    <SafeImage
                      src={m.media}
                      alt={m.caption}
                      className="w-full h-full object-cover"
                    />
                    {active && (
                      <div className="absolute top-2 right-2 w-6 h-6 rounded-full bg-[#690719] text-white flex items-center justify-center shadow-md">
                        <Check size={14} strokeWidth={3} />
                      </div>
                    )}
                  </div>
                  <p className="text-[12px] font-medium text-[#22070B] dark:text-[#F5F3F2] line-clamp-1">
                    {m.caption}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Optional Caption Addition */}
          <div className="space-y-1.5 pt-2">
            <label className="text-[13px] font-semibold text-[#22070B] dark:text-[#F5F3F2]">
              Add a note for the Circle (optional)
            </label>
            <input
              type="text"
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="e.g. Here is my current morning layering!"
              className="w-full min-h-[44px] px-3.5 rounded-[14px] bg-[#FFFFFF] dark:bg-[#120C0E] border border-[#EFE2E2] dark:border-[#261C1F] text-[14px] text-[#22070B] dark:text-[#F5F3F2] focus:outline-none focus:border-[#690719] shadow-xs"
            />
          </div>
        </div>
      )}

      {/* Primary Action Button */}
      <button
        type="button"
        disabled={postedSuccess}
        onClick={handlePublish}
        className="w-full min-h-[50px] rounded-[24px] bg-gradient-to-r from-[#800A20] via-[#690719] to-[#500412] hover:opacity-95 text-white font-semibold text-[15px] flex items-center justify-center gap-2 shadow-md cursor-pointer transition-all active:scale-[0.99] disabled:opacity-70"
      >
        {postedSuccess ? (
          <>
            <Check size={19} />
            <span>Posted to {circle?.name || "Circle"}!</span>
          </>
        ) : (
          <>
            <span>Continue</span>
            <ArrowRight size={18} />
          </>
        )}
      </button>
    </div>
  );
}
