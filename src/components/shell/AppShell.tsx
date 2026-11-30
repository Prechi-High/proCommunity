import type { ReactNode } from "react";
import {
  Bell,
  Compass,
  Home,
  Layers,
  Plus,
  Search,
  Settings,
  User,
} from "lucide-react";
import { SafeImage, UnmaskMark } from "@/components/ui/Primitives";
import { useUnmaskStore } from "@/store/useUnmaskStore";
import type { MainRoute } from "@/types/unmask";

export function AppShell({ children }: { children: ReactNode }) {
  const route = useUnmaskStore((s) => s.route);
  const contextStack = useUnmaskStore((s) => s.contextStack);
  const setRoute = useUnmaskStore((s) => s.setRoute);
  const navigateContext = useUnmaskStore((s) => s.navigateContext);
  const setCreateSheetOpen = useUnmaskStore((s) => s.setCreateSheetOpen);
  const setNotificationsOpen = useUnmaskStore((s) => s.setNotificationsOpen);
  const profile = useUnmaskStore((s) => s.profile);
  const unreadCount = useUnmaskStore(
    (s) => s.updates.filter((u) => u.unread).length,
  );

  const navItems: {
    id: MainRoute;
    label: string;
    Icon: typeof Home;
  }[] = [
    { id: "home", label: "Home", Icon: Home },
    { id: "discover", label: "Discover", Icon: Compass },
    { id: "ritual", label: "Ritual", Icon: Layers },
    { id: "profile", label: "Profile", Icon: User },
  ];

  const activeRoute = contextStack.length === 0 ? route : null;

  return (
    <div className="min-h-screen bg-[#FFFFFF] dark:bg-[#40010B] text-[#111111] dark:text-[#F7F5F4] flex flex-col lg:flex-row">
      {/* Desktop Persistent Left Rail */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 xl:w-72 shrink-0 sticky top-0 h-screen border-r border-[#E8E7E5] dark:border-[#65101B] bg-[#FFFFFF] dark:bg-[#40010B] px-5 py-6 justify-between">
        <div className="space-y-8">
          <button
            type="button"
            onClick={() => setRoute("home")}
            className="px-2 py-1 text-left cursor-pointer"
          >
            <UnmaskMark />
          </button>

          <nav aria-label="Primary navigation" className="space-y-1">
            {navItems.map(({ id, label, Icon }) => {
              const active = activeRoute === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setRoute(id)}
                  className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-[12px] flex items-center gap-3 text-[15px] transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? "bg-[#F9F8F7] dark:bg-[#51010F] text-[#690719] dark:text-[#F7F5F4] font-semibold"
                      : "text-[#6B6B6B] dark:text-[#AAA4A5] hover:text-[#111111] dark:hover:text-[#F7F5F4] hover:bg-[#F9F8F7]/60 dark:hover:bg-[#51010F]/60 font-medium"
                  }`}
                >
                  <Icon
                    size={20}
                    strokeWidth={active ? 2.3 : 1.8}
                    className={active ? "text-[#690719] dark:text-[#E78796]" : ""}
                  />
                  <span>{label}</span>
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={() => setCreateSheetOpen(true)}
            className="w-full min-h-[46px] px-4 py-2.5 rounded-[12px] bg-[#690719] hover:bg-[#801126] dark:bg-[#C65767] dark:hover:bg-[#E78796] text-white dark:text-[#40010B] text-[14px] font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus size={18} strokeWidth={2.2} />
            <span>Create</span>
          </button>
        </div>

        <div className="space-y-2 pt-4 border-t border-[#E8E7E5] dark:border-[#65101B]">
          <button
            type="button"
            onClick={() => setNotificationsOpen(true)}
            className="w-full min-h-[44px] px-3 py-2 rounded-[12px] flex items-center justify-between text-[14px] font-medium text-[#6B6B6B] dark:text-[#AAA4A5] hover:bg-[#F9F8F7] dark:hover:bg-[#51010F] hover:text-[#111111] dark:hover:text-[#F7F5F4] cursor-pointer"
          >
            <span className="inline-flex items-center gap-3">
              <Bell size={18} />
              <span>Notifications</span>
            </span>
            {unreadCount > 0 ? (
              <span className="text-[12px] font-semibold text-[#690719] dark:text-[#E78796] tabular-nums">
                {unreadCount}
              </span>
            ) : null}
          </button>

          <button
            type="button"
            onClick={() => navigateContext({ type: "settings" })}
            className="w-full min-h-[44px] px-3 py-2 rounded-[12px] flex items-center gap-3 text-[14px] font-medium text-[#6B6B6B] dark:text-[#AAA4A5] hover:bg-[#F9F8F7] dark:hover:bg-[#51010F] hover:text-[#111111] dark:hover:text-[#F7F5F4] cursor-pointer"
          >
            <Settings size={18} />
            <span>Settings</span>
          </button>

          <button
            type="button"
            onClick={() => setRoute("profile")}
            className="w-full min-h-[52px] px-3 py-2 rounded-[12px] flex items-center gap-3 text-left hover:bg-[#F9F8F7] dark:hover:bg-[#51010F] cursor-pointer"
          >
            <SafeImage
              src={profile.avatarUrl}
              alt={profile.displayName}
              className="w-8 h-8 rounded-full object-cover shrink-0 border border-[#E8E7E5] dark:border-[#65101B]"
            />
            <div className="min-w-0">
              <p className="text-[13px] font-semibold text-[#111111] dark:text-[#F7F5F4] truncate">
                {profile.displayName}
              </p>
              <p className="text-[12px] text-[#6B6B6B] dark:text-[#AAA4A5] truncate">
                @{profile.handle}
              </p>
            </div>
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Quiet Mobile/Tablet Header (<= 52px high) */}
        <header className="lg:hidden sticky top-0 z-30 h-[52px] px-4 flex items-center justify-between gap-4 bg-[#FFFFFF]/95 dark:bg-[#40010B]/95 backdrop-blur-md border-b border-[#E8E7E5]/80 dark:border-[#65101B]">
          <button
            type="button"
            onClick={() => setRoute("home")}
            className="min-h-[44px] flex items-center cursor-pointer"
          >
            <UnmaskMark />
          </button>

          <div className="flex items-center gap-1">
            {activeRoute !== "discover" ? (
              <button
                type="button"
                aria-label="Search Unmask"
                onClick={() => setRoute("discover")}
                className="w-11 h-11 rounded-full flex items-center justify-center text-[#111111] dark:text-[#F7F5F4] hover:bg-[#F9F8F7] dark:hover:bg-[#51010F] cursor-pointer"
              >
                <Search size={20} strokeWidth={1.9} />
              </button>
            ) : null}

            <button
              type="button"
              aria-label="Notifications"
              onClick={() => setNotificationsOpen(true)}
              className="relative w-11 h-11 rounded-full flex items-center justify-center text-[#111111] dark:text-[#F7F5F4] hover:bg-[#F9F8F7] dark:hover:bg-[#51010F] cursor-pointer"
            >
              <Bell size={20} strokeWidth={1.9} />
              {unreadCount > 0 ? (
                <span className="absolute top-2.5 right-2.5 w-2 h-2 rounded-full bg-[#C81E3A] dark:bg-[#E78796] ring-2 ring-[#FFFFFF] dark:ring-[#40010B]" />
              ) : null}
            </button>

            {activeRoute === "discover" ? (
              <button
                type="button"
                aria-label="Open profile"
                onClick={() => setRoute("profile")}
                className="w-11 h-11 rounded-full flex items-center justify-center cursor-pointer"
              >
                <SafeImage
                  src={profile.avatarUrl}
                  alt={profile.displayName}
                  className="w-8 h-8 rounded-full object-cover border border-[#690719]/40 dark:border-[#E78796]/50"
                />
              </button>
            ) : null}
          </div>
        </header>

        {/* Scrollable Content */}
        <main className="flex-1 w-full max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-10 pt-4 pb-24 lg:pb-12">
          {children}
        </main>
      </div>

      {/* Mobile Primary Bottom Navigation (5 exact destinations, 64px height) */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-[#FFFFFF]/95 dark:bg-[#40010B]/95 backdrop-blur-md border-t border-[#E8E7E5] dark:border-[#65101B] grid grid-cols-5 items-center px-2"
      >
        {/* 1. Home */}
        <button
          type="button"
          onClick={() => setRoute("home")}
          className="min-h-[48px] flex flex-col items-center justify-center gap-1 cursor-pointer"
        >
          <Home
            size={21}
            strokeWidth={activeRoute === "home" ? 2.4 : 1.8}
            className={
              activeRoute === "home"
                ? "text-[#690719] dark:text-[#E78796]"
                : "text-[#6B6B6B] dark:text-[#AAA4A5]"
            }
          />
          <span
            className={`text-[10px] leading-none whitespace-nowrap ${
              activeRoute === "home"
                ? "font-semibold text-[#690719] dark:text-[#E78796]"
                : "font-medium text-[#6B6B6B] dark:text-[#AAA4A5]"
            }`}
          >
            Home
          </span>
        </button>

        {/* 2. Discover */}
        <button
          type="button"
          onClick={() => setRoute("discover")}
          className="min-h-[48px] flex flex-col items-center justify-center gap-1 cursor-pointer"
        >
          <Search
            size={21}
            strokeWidth={activeRoute === "discover" ? 2.4 : 1.8}
            className={
              activeRoute === "discover"
                ? "text-[#690719] dark:text-[#E78796]"
                : "text-[#6B6B6B] dark:text-[#AAA4A5]"
            }
          />
          <span
            className={`text-[10px] leading-none whitespace-nowrap ${
              activeRoute === "discover"
                ? "font-semibold text-[#690719] dark:text-[#E78796]"
                : "font-medium text-[#6B6B6B] dark:text-[#AAA4A5]"
            }`}
          >
            Discover
          </span>
        </button>

        {/* 3. Create (+) */}
        <button
          type="button"
          aria-label="Create"
          onClick={() => setCreateSheetOpen(true)}
          className="min-h-[48px] flex flex-col items-center justify-center gap-0.5 cursor-pointer"
        >
          <span className="w-10 h-10 -mt-3 rounded-full bg-gradient-to-b from-[#7E0C22] to-[#560414] dark:from-[#E78796] dark:to-[#C65767] text-white dark:text-[#40010B] flex items-center justify-center shadow-md transition-transform active:scale-95 ring-4 ring-[#FFFFFF] dark:ring-[#40010B]">
            <Plus size={20} strokeWidth={2.4} />
          </span>
          <span className="text-[10px] leading-none font-medium text-[#6B6B6B] dark:text-[#AAA4A5] whitespace-nowrap">
            Create
          </span>
        </button>

        {/* 4. Ritual */}
        <button
          type="button"
          onClick={() => setRoute("ritual")}
          className="min-h-[48px] flex flex-col items-center justify-center gap-1 cursor-pointer"
        >
          <Layers
            size={21}
            strokeWidth={activeRoute === "ritual" ? 2.4 : 1.8}
            className={
              activeRoute === "ritual"
                ? "text-[#690719] dark:text-[#E78796]"
                : "text-[#6B6B6B] dark:text-[#AAA4A5]"
            }
          />
          <span
            className={`text-[10px] leading-none whitespace-nowrap ${
              activeRoute === "ritual"
                ? "font-semibold text-[#690719] dark:text-[#E78796]"
                : "font-medium text-[#6B6B6B] dark:text-[#AAA4A5]"
            }`}
          >
            Ritual
          </span>
        </button>

        {/* 5. Profile */}
        <button
          type="button"
          onClick={() => setRoute("profile")}
          className="min-h-[48px] flex flex-col items-center justify-center gap-1 cursor-pointer"
        >
          <User
            size={21}
            strokeWidth={activeRoute === "profile" ? 2.4 : 1.8}
            className={
              activeRoute === "profile"
                ? "text-[#690719] dark:text-[#E78796]"
                : "text-[#6B6B6B] dark:text-[#AAA4A5]"
            }
          />
          <span
            className={`text-[10px] leading-none whitespace-nowrap ${
              activeRoute === "profile"
                ? "font-semibold text-[#690719] dark:text-[#E78796]"
                : "font-medium text-[#6B6B6B] dark:text-[#AAA4A5]"
            }`}
          >
            Profile
          </span>
        </button>
      </nav>
    </div>
  );
}
