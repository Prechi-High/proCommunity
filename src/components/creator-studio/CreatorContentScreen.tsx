import { useState } from "react";
import {
  ArrowLeft,
  ChevronRight,
  Heart,
  MessageCircle,
  Plus,
  Sparkles,
} from "lucide-react";
import { SafeImage } from "@/components/ui/Primitives";
import { useUnmaskStore } from "@/store/useUnmaskStore";

interface CreatorContentScreenProps {
  onBack: () => void;
  onNewMoment: () => void;
}

export function CreatorContentScreen({
  onBack,
  onNewMoment,
}: CreatorContentScreenProps) {
  const moments = useUnmaskStore((s) => s.moments);
  const profile = useUnmaskStore((s) => s.profile);
  const drafts = useUnmaskStore((s) => s.momentDrafts);

  const [activeTab, setActiveTab] = useState<"published" | "drafts">("published");

  const myMoments = moments.filter(
    (m) => m.creatorId === profile.id || m.isYours,
  );

  return (
    <div className="space-y-6 pb-28 animate-in fade-in duration-200">
      {/* Top Header */}
      <div className="flex items-center justify-between pt-1">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back"
            className="w-10 h-10 rounded-full bg-[#FAF2F2] dark:bg-[#1B1316] border border-[#EFE2E2] dark:border-[#2C2023] flex items-center justify-center text-[#22070B] dark:text-[#F5F3F2] cursor-pointer hover:bg-[#F3E5E7] dark:hover:bg-[#251A1E] transition-colors shrink-0"
          >
            <ArrowLeft size={19} />
          </button>
          <div>
            <h1 className="font-serif text-[24px] sm:text-[28px] font-bold text-[#22070B] dark:text-[#F5F3F2]">
              Content & Moments
            </h1>
            <p className="text-[13px] text-[#6B575A] dark:text-[#A8A1A2]">
              Your published routines, GRWMs, and stories.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onNewMoment}
          className="px-3.5 py-1.5 rounded-full text-[12px] font-bold bg-[#690719] text-white flex items-center gap-1.5 hover:opacity-95 shadow-sm cursor-pointer"
        >
          <Plus size={14} strokeWidth={2.5} />
          <span>New</span>
        </button>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setActiveTab("published")}
          className={`px-4 py-1.5 rounded-full text-[13px] font-bold transition-all cursor-pointer ${
            activeTab === "published"
              ? "bg-[#690719] text-white shadow-xs"
              : "bg-[#FFFFFF] dark:bg-[#120C0E] border border-[#EFE2E2] dark:border-[#261C1F] text-[#6B575A] dark:text-[#A8A1A2]"
          }`}
        >
          Published ({myMoments.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("drafts")}
          className={`px-4 py-1.5 rounded-full text-[13px] font-bold transition-all cursor-pointer ${
            activeTab === "drafts"
              ? "bg-[#690719] text-white shadow-xs"
              : "bg-[#FFFFFF] dark:bg-[#120C0E] border border-[#EFE2E2] dark:border-[#261C1F] text-[#6B575A] dark:text-[#A8A1A2]"
          }`}
        >
          Drafts ({drafts.length})
        </button>
      </div>

      {/* Content List */}
      {activeTab === "published" ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {myMoments.map((moment) => (
            <div
              key={moment.id}
              className="rounded-[20px] bg-[#FFFFFF] dark:bg-[#120C0E] border border-[#EFE2E2] dark:border-[#261C1F] overflow-hidden shadow-xs space-y-2 p-2"
            >
              <div className="aspect-[4/5] rounded-[16px] overflow-hidden bg-[#FAF2F2] dark:bg-[#1B1316] relative">
                <SafeImage
                  src={moment.media}
                  alt={moment.caption}
                  className="w-full h-full object-cover"
                />
                <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded-md text-[10px] font-bold bg-black/60 text-white backdrop-blur-xs">
                  {moment.kind || "Moment"}
                </span>
              </div>
              <div className="px-1 pb-1">
                <p className="text-[12px] font-bold text-[#22070B] dark:text-[#F5F3F2] line-clamp-1">
                  {moment.caption}
                </p>
                <div className="flex items-center justify-between text-[11px] text-[#6B575A] dark:text-[#A8A1A2] pt-1">
                  <span className="flex items-center gap-1">
                    <Heart size={12} className="text-[#690719]" />
                    <span>{moment.likes}</span>
                  </span>
                  <span className="flex items-center gap-1">
                    <MessageCircle size={12} />
                    <span>{moment.comments}</span>
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-2.5">
          {drafts.map((draft) => (
            <div
              key={draft.id}
              className="p-3.5 rounded-[20px] bg-[#FFFFFF] dark:bg-[#120C0E] border border-[#EFE2E2] dark:border-[#261C1F] shadow-xs flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <SafeImage
                  src={draft.media || "/assets/journal/shine.webp"}
                  alt={draft.title}
                  className="w-12 h-12 rounded-[14px] object-cover shrink-0"
                />
                <div className="min-w-0">
                  <p className="text-[14px] font-bold text-[#22070B] dark:text-[#F5F3F2] truncate">
                    {draft.title}
                  </p>
                  <p className="text-[12px] text-[#6B575A] dark:text-[#A8A1A2]">
                    {draft.formatLabel} • {draft.updatedAt}
                  </p>
                </div>
              </div>
              <ChevronRight size={18} className="text-[#6B575A] shrink-0" />
            </div>
          ))}

          {drafts.length === 0 && (
            <div className="py-10 text-center rounded-[20px] bg-[#FFFFFF] dark:bg-[#120C0E] border border-[#EFE2E2] dark:border-[#261C1F] p-4 text-[13px] text-[#6B575A] dark:text-[#A8A1A2]">
              No active drafts.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
