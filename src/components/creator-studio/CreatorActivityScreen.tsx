import { useState, useMemo } from "react";
import {
  ArrowLeft,
  ChevronRight,
  Layers,
  MessageSquare,
  Package,
  Play,
  UserPlus,
  Users,
} from "lucide-react";
import { INITIAL_CREATOR_ACTIVITIES, type CreatorActivityItem } from "@/data/runtimeCreatorStudio";

interface CreatorActivityScreenProps {
  onBack: () => void;
  onNavigateItem?: (item: CreatorActivityItem) => void;
}

type FilterChip = "All" | "Circles" | "Questions" | "Posts" | "Routines";

export function CreatorActivityScreen({
  onBack,
  onNavigateItem,
}: CreatorActivityScreenProps) {
  const [activeFilter, setActiveFilter] = useState<FilterChip>("All");
  const [activities] = useState<CreatorActivityItem[]>(INITIAL_CREATOR_ACTIVITIES);

  const filtered = useMemo(() => {
    if (activeFilter === "All") return activities;
    if (activeFilter === "Circles") return activities.filter((a) => a.type === "circle");
    if (activeFilter === "Questions") return activities.filter((a) => a.type === "question");
    if (activeFilter === "Posts") return activities.filter((a) => a.type === "post");
    if (activeFilter === "Routines") return activities.filter((a) => a.type === "routine");
    return activities;
  }, [activities, activeFilter]);

  const renderIcon = (type: CreatorActivityItem["type"]) => {
    switch (type) {
      case "circle":
        return <Users size={18} className="text-[#690719] dark:text-[#D1687A]" />;
      case "question":
        return <MessageSquare size={18} className="text-[#690719] dark:text-[#D1687A]" />;
      case "post":
        return <Play size={18} className="text-[#690719] dark:text-[#D1687A]" />;
      case "routine":
        return <Layers size={18} className="text-[#690719] dark:text-[#D1687A]" />;
      case "product":
        return <Package size={18} className="text-[#690719] dark:text-[#D1687A]" />;
      case "follower":
        return <UserPlus size={18} className="text-[#690719] dark:text-[#D1687A]" />;
      default:
        return <Users size={18} className="text-[#690719] dark:text-[#D1687A]" />;
    }
  };

  const chips: FilterChip[] = ["All", "Circles", "Questions", "Posts", "Routines"];

  return (
    <div className="space-y-6 pb-28 animate-in fade-in duration-200">
      {/* Top Header */}
      <div className="flex items-center gap-3 pt-1">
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
            Activity
          </h1>
          <p className="text-[13px] text-[#6B575A] dark:text-[#A8A1A2]">
            Updates from your Circles and community.
          </p>
        </div>
      </div>

      {/* Filter Chips */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
        {chips.map((chip) => {
          const active = activeFilter === chip;
          return (
            <button
              key={chip}
              type="button"
              onClick={() => setActiveFilter(chip)}
              className={`px-4 py-1.5 rounded-full text-[13px] font-bold transition-all whitespace-nowrap cursor-pointer ${
                active
                  ? "bg-[#690719] text-white shadow-xs"
                  : "bg-[#FFFFFF] dark:bg-[#120C0E] border border-[#EFE2E2] dark:border-[#261C1F] text-[#6B575A] dark:text-[#A8A1A2] hover:text-[#22070B]"
              }`}
            >
              {chip}
            </button>
          );
        })}
      </div>

      {/* Activities List */}
      <div className="rounded-[24px] bg-[#FFFFFF] dark:bg-[#120C0E] border border-[#EFE2E2] dark:border-[#261C1F] shadow-xs divide-y divide-[#EFE2E2] dark:divide-[#261C1F] overflow-hidden">
        {filtered.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onNavigateItem?.(item)}
            className="w-full p-4 flex items-center justify-between text-left hover:bg-[#FAF4F4] dark:hover:bg-[#1B1316] transition-colors cursor-pointer group"
          >
            <div className="flex items-start gap-3.5 min-w-0">
              <div className="w-10 h-10 rounded-full bg-[#FAF2F2] dark:bg-[#1B1316] flex items-center justify-center shrink-0 mt-0.5">
                {renderIcon(item.type)}
              </div>
              <div className="min-w-0">
                <p className="text-[14px] font-bold text-[#22070B] dark:text-[#F5F3F2] leading-snug">
                  {item.title}
                </p>
                {item.detail && (
                  <p className="text-[13px] text-[#6B575A] dark:text-[#A8A1A2] pt-0.5 truncate">
                    {item.detail}
                  </p>
                )}
                <p className="text-[11px] text-[#6B575A] dark:text-[#A8A1A2] pt-1">
                  {item.timeAgo}
                </p>
              </div>
            </div>

            <ChevronRight
              size={18}
              className="text-[#6B575A] dark:text-[#A8A1A2] group-hover:translate-x-0.5 transition-transform shrink-0 ml-2"
            />
          </button>
        ))}

        {filtered.length === 0 && (
          <div className="py-12 text-center p-6 text-[13px] text-[#6B575A] dark:text-[#A8A1A2]">
            No updates in {activeFilter} right now.
          </div>
        )}
      </div>
    </div>
  );
}
