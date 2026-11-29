import { Bell, Search, Sparkles } from "lucide-react";
import { useUnmaskStore } from "@/store/useUnmaskStore";

export function AppHeader() {
  const route = useUnmaskStore((s) => s.route);
  const setRoute = useUnmaskStore((s) => s.setRoute);
  const profile = useUnmaskStore((s) => s.profile);
  const updates = useUnmaskStore((s) => s.updates);
  const themeMode = useUnmaskStore((s) => s.themeMode);
  const dark = themeMode === "dark";
  const unreadCount = updates.filter((u) => u.unread).length;

  return (
    <header
      className={`sticky top-0 z-30 flex items-center justify-between px-5 py-3 transition-colors ${
        route === "home"
          ? "bg-[#3D0F15] text-[#FFF8F4]"
          : dark
            ? "bg-[#0B0909]/90 text-[#FFF8F4] border-b border-white/10 glass-panel"
            : "bg-[#FEF4F2]/90 text-[#1C1917] border-b border-[#E8E2DF]/70 glass-panel"
      }`}
    >
      <button
        type="button"
        onClick={() => setRoute("home")}
        className="flex items-center gap-2 cursor-pointer text-left"
      >
        <span className="w-7 h-7 rounded-[10px] bg-[#3D0F15] border border-white/15 flex items-center justify-center shadow-sm">
          <Sparkles size={15} className="text-[#F0D99C]" />
        </span>
        <span
          className={`text-[28px] font-bold tracking-[-0.04em] leading-none ${
            route === "home" || dark ? "text-[#FFF8F4]" : "text-[#3D0F15]"
          }`}
        >
          Unmask<span className="text-[#FF6B9D]">*</span>
        </span>
      </button>

      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={() => setRoute("search")}
          aria-label="Know before you buy search"
          className={`h-10 px-3 rounded-2xl flex items-center gap-1.5 text-xs font-semibold transition cursor-pointer ${
            route === "search"
              ? "bg-[#FF6B9D] text-white"
              : route === "home"
                ? "bg-white/15 text-[#FFF8F4] hover:bg-white/20"
                : dark
                  ? "bg-white/10 text-[#FFF8F4] hover:bg-white/15"
                  : "bg-white text-[#3D0F15] border border-[#E8E2DF] hover:bg-[#F6ECEF]"
          }`}
        >
          <Search size={16} />
          <span className="hidden sm:inline">Search</span>
        </button>

        <button
          type="button"
          onClick={() => setRoute("updates")}
          aria-label="Notifications"
          className={`relative w-10 h-10 rounded-2xl flex items-center justify-center transition cursor-pointer ${
            route === "home"
              ? "bg-white/15 text-[#FFF8F4] hover:bg-white/20"
              : dark
                ? "bg-white/10 text-[#FFF8F4] border border-white/15"
                : "bg-white/80 text-[#1C1917] border border-[#E8E2DF]"
          }`}
        >
          <Bell size={19} />
          {unreadCount > 0 ? (
            <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#FF6B9D] text-[#1A0A14] text-[10px] font-bold flex items-center justify-center">
              {unreadCount}
            </span>
          ) : null}
        </button>

        <button
          type="button"
          onClick={() => setRoute("you")}
          aria-label="Your profile"
          className="w-10 h-10 rounded-full overflow-hidden border-2 border-[#FF6B9D]/60 shrink-0 cursor-pointer"
        >
          <img
            src={profile.avatarUrl}
            alt={profile.displayName}
            className="w-full h-full object-cover"
          />
        </button>
      </div>
    </header>
  );
}
