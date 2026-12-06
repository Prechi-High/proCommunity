import {
  Home,
  LayoutGrid,
  PlaySquare,
  Plus,
  Users,
} from "lucide-react";
import { useUnmaskStore } from "@/store/useUnmaskStore";
import type { CreatorStudioScreen } from "@/types/unmask";

interface CreatorStudioBottomNavProps {
  currentScreen: CreatorStudioScreen;
  onNavigate: (screen: CreatorStudioScreen) => void;
  onPlusClick: () => void;
}

export function CreatorStudioBottomNav({
  currentScreen,
  onNavigate,
  onPlusClick,
}: CreatorStudioBottomNavProps) {
  const setAppMode = useUnmaskStore((s) => s.setAppMode);

  return (
    <nav
      aria-label="Creator Studio navigation"
      className="fixed bottom-4 left-4 right-4 max-w-[520px] mx-auto z-40 h-[64px] rounded-full bg-[#FFFFFF]/95 dark:bg-[#140A0D]/95 backdrop-blur-xl border border-[#EFE2E2] dark:border-white/12 shadow-[0_12px_32px_-4px_rgba(10,4,6,0.3),0_2px_8px_rgba(0,0,0,0.15)] grid grid-cols-5 items-center px-2 transition-all duration-200"
    >
      {/* 1. Home (Switch back to Unmask Feed) */}
      <button
        type="button"
        onClick={() => setAppMode("user")}
        className="min-h-[48px] w-full flex flex-col items-center justify-center gap-0.5 cursor-pointer group"
      >
        <span className="w-8 h-8 rounded-full flex items-center justify-center text-[#6B575A] dark:text-white/60 group-hover:text-[#690719] dark:group-hover:text-white transition-colors">
          <Home size={19} strokeWidth={1.8} />
        </span>
        <span className="text-[11px] leading-none font-medium text-[#6B575A] dark:text-white/60 group-hover:text-[#690719] dark:group-hover:text-white transition-colors">
          Home
        </span>
      </button>

      {/* 2. Content */}
      <button
        type="button"
        onClick={() => onNavigate("content")}
        className="min-h-[48px] w-full flex flex-col items-center justify-center gap-0.5 cursor-pointer group"
      >
        <span
          className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${
            currentScreen === "content"
              ? "bg-[#690719]/10 dark:bg-white/18 text-[#690719] dark:text-white font-bold"
              : "text-[#6B575A] dark:text-white/60 group-hover:text-[#690719] dark:group-hover:text-white"
          }`}
        >
          <PlaySquare size={19} strokeWidth={currentScreen === "content" ? 2.2 : 1.8} />
        </span>
        <span
          className={`text-[11px] leading-none transition-colors ${
            currentScreen === "content"
              ? "font-bold text-[#690719] dark:text-white"
              : "font-medium text-[#6B575A] dark:text-white/60"
          }`}
        >
          Content
        </span>
      </button>

      {/* 3. Center (+) Action */}
      <div className="flex items-center justify-center">
        <button
          type="button"
          aria-label="Create new post"
          onClick={onPlusClick}
          className="-mt-5 w-[52px] h-[52px] rounded-full bg-gradient-to-b from-[#C81E35] via-[#B31D38] to-[#7A0B20] text-white flex items-center justify-center shadow-[0_4px_12px_rgba(10,4,6,0.35),0_1px_4px_rgba(122,11,32,0.2)] ring-4 ring-[#FFFFFF] dark:ring-[#140A0D] transition-transform duration-150 ease-out active:scale-95 hover:brightness-110 cursor-pointer"
        >
          <Plus size={24} strokeWidth={2.6} />
        </button>
      </div>

      {/* 4. Circles */}
      <button
        type="button"
        onClick={() => onNavigate("circle-manage")}
        className="min-h-[48px] w-full flex flex-col items-center justify-center gap-0.5 cursor-pointer group"
      >
        <span
          className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${
            currentScreen === "circle-manage" ||
            currentScreen === "circle-members" ||
            currentScreen === "post-to-circle"
              ? "bg-[#690719]/10 dark:bg-white/18 text-[#690719] dark:text-white font-bold"
              : "text-[#6B575A] dark:text-white/60 group-hover:text-[#690719] dark:group-hover:text-white"
          }`}
        >
          <Users
            size={19}
            strokeWidth={
              currentScreen === "circle-manage" ||
              currentScreen === "circle-members" ||
              currentScreen === "post-to-circle"
                ? 2.2
                : 1.8
            }
          />
        </span>
        <span
          className={`text-[11px] leading-none transition-colors ${
            currentScreen === "circle-manage" ||
            currentScreen === "circle-members" ||
            currentScreen === "post-to-circle"
              ? "font-bold text-[#690719] dark:text-white"
              : "font-medium text-[#6B575A] dark:text-white/60"
          }`}
        >
          Circles
        </span>
      </button>

      {/* 5. Studio (Overview) */}
      <button
        type="button"
        onClick={() => onNavigate("overview")}
        className="min-h-[48px] w-full flex flex-col items-center justify-center gap-0.5 cursor-pointer group"
      >
        <span
          className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${
            currentScreen === "overview" ||
            currentScreen === "audience" ||
            currentScreen === "questions" ||
            currentScreen === "activity"
              ? "bg-[#690719]/10 dark:bg-white/18 text-[#690719] dark:text-white font-bold"
              : "text-[#6B575A] dark:text-white/60 group-hover:text-[#690719] dark:group-hover:text-white"
          }`}
        >
          <LayoutGrid
            size={19}
            strokeWidth={
              currentScreen === "overview" ||
              currentScreen === "audience" ||
              currentScreen === "questions" ||
              currentScreen === "activity"
                ? 2.2
                : 1.8
            }
          />
        </span>
        <span
          className={`text-[11px] leading-none transition-colors ${
            currentScreen === "overview" ||
            currentScreen === "audience" ||
            currentScreen === "questions" ||
            currentScreen === "activity"
              ? "font-bold text-[#690719] dark:text-white"
              : "font-medium text-[#6B575A] dark:text-white/60"
          }`}
        >
          Studio
        </span>
      </button>
    </nav>
  );
}
