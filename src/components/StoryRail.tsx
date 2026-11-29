import { Plus } from "lucide-react";
import { STORY_RAIL_META } from "@/data/mockData";
import { useUnmaskStore } from "@/store/useUnmaskStore";

export function StoryRail() {
  const moments = useUnmaskStore((s) => s.moments);
  const profile = useUnmaskStore((s) => s.profile);
  const openMomentComposer = useUnmaskStore((s) => s.openMomentComposer);
  const openStoryViewer = useUnmaskStore((s) => s.openStoryViewer);
  const themeMode = useUnmaskStore((s) => s.themeMode);
  const dark = themeMode === "dark";

  const yourMoments = moments.filter((m) => m.isYours);
  const communityStories = moments.slice(0, 8);

  return (
    <div className="flex items-start gap-3 overflow-x-auto no-scrollbar px-4 pt-3 pb-2">
      {/* Your Unmask Story */}
      <div className="w-[78px] shrink-0 flex flex-col items-center gap-1.5 relative">
        <button
          type="button"
          onClick={() => {
            if (yourMoments.length > 0) {
              openStoryViewer(yourMoments, 0);
            } else {
              openMomentComposer("My Morning ☀️");
            }
          }}
          className="relative w-[70px] h-[70px] rounded-full p-[3px] cursor-pointer transition-transform hover:scale-[1.03] active:scale-95"
          style={{
            background: "linear-gradient(135deg, #FF6B9D, #C94B8A)",
            boxShadow: "0 0 22px rgba(255,107,157,0.42)",
          }}
        >
          {yourMoments[0]?.media ? (
            <img
              src={yourMoments[0].media}
              alt={profile.displayName}
              className="w-full h-full rounded-full object-cover border-2 border-[#1A0A14]"
            />
          ) : (
            <div className="w-full h-full rounded-full bg-[#1A0A14] flex items-center justify-center text-[#FFF8F4]">
              <Plus size={26} strokeWidth={2.5} />
            </div>
          )}
        </button>
        {yourMoments.length > 0 ? (
          <button
            type="button"
            aria-label="Add another story"
            onClick={() => openMomentComposer("My Morning ☀️")}
            className="absolute right-1 top-12 w-6 h-6 rounded-full bg-[#FF6B9D] text-[#1A0A14] border-2 border-[#1A0A14] flex items-center justify-center cursor-pointer"
          >
            <Plus size={13} strokeWidth={3} />
          </button>
        ) : null}
        <span
          className={`text-[11px] font-semibold text-center leading-tight line-clamp-2 ${
            dark ? "text-[#FFF8F4]" : "text-[#2D1B1B]"
          }`}
        >
          Your Unmask
        </span>
      </div>

      {/* Community Story Rings */}
      {communityStories.map((story, idx) => {
        const meta = STORY_RAIL_META[story.id] ?? {
          label: story.momentBeat || "Story",
          ring: ["#C9A227", "#8E4052"] as const,
          glow: "rgba(201,162,39,0.3)",
        };
        return (
          <button
            key={story.id}
            type="button"
            onClick={() => openStoryViewer(communityStories, idx)}
            className="w-[78px] shrink-0 flex flex-col items-center gap-1.5 cursor-pointer group"
          >
            <span
              className="w-[70px] h-[70px] rounded-full p-[3px] transition-transform group-hover:scale-[1.03] group-active:scale-95"
              style={{
                background: `linear-gradient(135deg, ${meta.ring[0]}, ${meta.ring[1]})`,
                boxShadow: `0 0 18px ${meta.glow}`,
              }}
            >
              <img
                src={story.face}
                alt={story.name}
                className="w-full h-full rounded-full object-cover border-2 border-white"
              />
            </span>
            <span
              className={`text-[11px] font-medium text-center leading-tight line-clamp-1 ${
                dark ? "text-[#FFF8F4]/80" : "text-[#5C534F]"
              }`}
            >
              {story.name}
            </span>
            <span
              className="text-[9.5px] font-semibold px-2 py-0.5 rounded-full truncate max-w-full"
              style={{
                backgroundColor: dark ? "rgba(255,255,255,0.12)" : "rgba(61,15,21,0.06)",
                color: dark ? "#F0CF69" : "#70323E",
              }}
            >
              {meta.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}
