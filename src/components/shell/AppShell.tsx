import { useEffect, useState, type ReactNode } from "react";
import {
  Bell,
  Compass,
  Home,
  Layers,
  MessageSquare,
  Plus,
  Search,
  Settings,
  User,
} from "lucide-react";
import { SafeImage, UnmaskMark } from "@/components/ui/Primitives";
import {
  computeBaseNavVisible,
  useNavigationStore,
} from "@/store/useNavigationStore";
import { useUnmaskStore } from "@/store/useUnmaskStore";
import type { MainRoute } from "@/types/unmask";
import { CreateFlowSheets } from "@/components/sheets/CreateFlowSheets";
import { GlobalSheets } from "@/components/sheets/GlobalSheets";

export function AppShell({ children }: { children: ReactNode }) {
  const activeTab = useNavigationStore((s) => s.activeTab);
  const tabContextStacks = useNavigationStore((s) => s.tabContextStacks);
  const isBaseNavVisible = useNavigationStore((s) => computeBaseNavVisible(s));
  const isNavVisible = useNavigationStore((s) => s.isNavVisible);
  const notificationsOpen = useNavigationStore((s) => s.notificationsOpen);
  const openNotifications = useNavigationStore((s) => s.openNotifications);
  const selectTab = useNavigationStore((s) => s.selectTab);
  const setCreateFlowOpen = useNavigationStore((s) => s.setCreateFlowOpen);
  const navigateContext = useUnmaskStore((s) => s.navigateContext);
  const createSheetOpen = useUnmaskStore((s) => s.createSheetOpen);
  const momentComposerOpen = useUnmaskStore((s) => s.momentComposerOpen);
  const askModalOpen = useUnmaskStore((s) => s.askModalOpen);
  const addShelfModalOpen = useUnmaskStore((s) => s.addShelfModalOpen);
  const createRoutineModalOpen = useUnmaskStore((s) => s.createRoutineModalOpen);
  const journeyEntryOpen = useUnmaskStore((s) => s.journeyEntryOpen);
  const startJourneyOpen = useUnmaskStore((s) => s.startJourneyOpen);
  const trackRoutineOpen = useUnmaskStore((s) => s.trackRoutineOpen);
  const setCreateSheetOpen = useUnmaskStore((s) => s.setCreateSheetOpen);
  const setMessagesOpen = useUnmaskStore((s) => s.setMessagesOpen);
  const profile = useUnmaskStore((s) => s.profile);
  const isAuthenticated = useUnmaskStore((s) => s.isAuthenticated);
  const setAuthModalOpen = useUnmaskStore((s) => s.setAuthModalOpen);
  const unreadCount = useUnmaskStore((s) => s.unreadCount);
  const profileInitials = (profile.displayName || "Unmask")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

  const isCreateFlowOpen =
    createSheetOpen ||
    momentComposerOpen ||
    askModalOpen ||
    addShelfModalOpen ||
    createRoutineModalOpen ||
    journeyEntryOpen ||
    startJourneyOpen ||
    trackRoutineOpen;

  useEffect(() => {
    setCreateFlowOpen(isCreateFlowOpen);
  }, [isCreateFlowOpen, setCreateFlowOpen]);

  const navItems: {
    id: MainRoute;
    label: string;
    Icon: typeof Home;
  }[] = [
    { id: "home", label: "Home", Icon: Home },
    { id: "discover", label: "Discover", Icon: Compass },
    { id: "routine", label: "Routine", Icon: Layers },
    { id: "profile", label: "Profile", Icon: User },
  ];

  const activeTabContext = tabContextStacks[activeTab];
  const activeRoute = activeTabContext.length === 0 ? activeTab : null;
  const topContextType = activeTabContext[activeTabContext.length - 1]?.type;
  const hideMobileHeader =
    topContextType === "circle" ||
    topContextType === "post" ||
    topContextType === "question" ||
    activeRoute === "profile";

  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <div className="min-h-screen bg-[#FAF7F7] dark:bg-[#121212] text-[#141213] dark:text-[#F5F3F2] flex flex-col lg:flex-row">
      {/* Desktop Persistent Left Rail */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 xl:w-72 shrink-0 sticky top-0 h-screen border-r border-[#E8E7E5] dark:border-[#261C1F] bg-[#FFFFFF] dark:bg-[#0A0607] px-5 py-6 justify-between">
        <div className="space-y-8">
          <button
            type="button"
            aria-label="Go to Unmask Home"
            onClick={() => selectTab("home")}
            className="min-h-[44px] px-2 py-1 flex items-center text-left cursor-pointer"
          >
            <UnmaskMark />
          </button>

          <nav aria-label="Primary navigation" className="space-y-1">
            {navItems.map(({ id, label, Icon }) => {
              const active = activeTab === id && !notificationsOpen;
              return (
                <button
                  key={id}
                  type="button"
                  aria-current={active ? "page" : undefined}
                  onClick={() => selectTab(id)}
                  className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-[12px] flex items-center gap-3 text-[15px] transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? "bg-[#F9F8F7] dark:bg-[#1B1316] text-[#690719] dark:text-[#F5F3F2] font-semibold"
                      : "text-[#6B6B6B] dark:text-[#8E8788] hover:text-[#111111] dark:hover:text-[#F5F3F2] hover:bg-[#F9F8F7]/60 dark:hover:bg-[#120C0E] font-medium"
                  }`}
                >
                  <Icon
                    size={20}
                    strokeWidth={active ? 2.2 : 1.8}
                    className={
                      active
                        ? "text-[#690719] dark:text-[#F5F3F2] fill-[#690719]/20 dark:fill-[#F5F3F2]/25"
                        : ""
                    }
                  />
                  <span>{label}</span>
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={() => setCreateSheetOpen(true)}
            className="w-full min-h-[46px] px-4 py-2.5 rounded-[12px] bg-[#690719] hover:bg-[#801126] dark:bg-[#7A0B20] dark:hover:bg-[#8F122A] text-white dark:text-[#F5F3F2] text-[14px] font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus size={18} strokeWidth={2.2} />
            <span>Create</span>
          </button>
        </div>

        <div className="space-y-2 pt-4 border-t border-[#E8E7E5] dark:border-[#261C1F]">
          <button
            type="button"
            aria-current={notificationsOpen ? "page" : undefined}
            onClick={openNotifications}
            className={`w-full min-h-[44px] px-3 py-2 rounded-[12px] flex items-center justify-between text-[14px] cursor-pointer transition-colors ${
              notificationsOpen
                ? "bg-[#F9F8F7] dark:bg-[#1B1316] text-[#690719] dark:text-[#F5F3F2] font-semibold"
                : "font-normal text-[#7A7475] dark:text-[#928B8C] hover:bg-[#F9F8F7] dark:hover:bg-[#120C0E] hover:text-[#111111] dark:hover:text-[#F5F3F2]"
            }`}
          >
            <span className="inline-flex items-center gap-3">
              <Bell size={17} strokeWidth={notificationsOpen ? 2 : 1.7} />
              <span>Notifications</span>
            </span>
            {unreadCount > 0 ? (
              <span className="text-[12px] font-semibold text-[#690719] dark:text-[#D1687A] tabular-nums">
                {unreadCount}
              </span>
            ) : null}
          </button>

          <button
            type="button"
            onClick={() => navigateContext({ type: "settings" })}
            className="w-full min-h-[40px] px-3 py-1.5 rounded-[10px] flex items-center gap-3 text-[13px] font-normal text-[#7A7475] dark:text-[#928B8C] hover:bg-[#F9F8F7] dark:hover:bg-[#120C0E] hover:text-[#111111] dark:hover:text-[#F5F3F2] cursor-pointer"
          >
            <Settings size={17} strokeWidth={1.7} />
            <span>Settings</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (!isAuthenticated) {
                setAuthModalOpen(true, "gateway", null);
                return;
              }
              selectTab("profile");
            }}
            className="w-full min-h-[52px] px-3 py-2 rounded-[12px] flex items-center gap-3 text-left hover:bg-[#F9F8F7] dark:hover:bg-[#120C0E] cursor-pointer"
          >
            {profile.avatarUrl ? (
              <SafeImage
                src={profile.avatarUrl}
                alt={profile.displayName || "Unmask"}
                className="w-8 h-8 rounded-full object-cover shrink-0 border border-[#E8E7E5] dark:border-[#261C1F]"
              />
            ) : (
              <span
                aria-hidden="true"
                className="w-8 h-8 rounded-full shrink-0 flex items-center justify-center bg-[#690719] text-white text-[11px] font-semibold border border-[#E8E7E5] dark:border-[#261C1F]"
              >
                {profileInitials || "U"}
              </span>
            )}
            <div className="min-w-0">
              <p className="text-[13px] font-semibold text-[#111111] dark:text-[#F5F3F2] truncate">
                {isAuthenticated ? profile.displayName : "Guest"}
              </p>
              <p className="text-[12px] text-[#6B6B6B] dark:text-[#A8A1A2] truncate">
                {isAuthenticated ? `@${profile.handle}` : "Log in to participate"}
              </p>
            </div>
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Single Quiet Mobile/Tablet Top App Bar */}
        <header
          className={`${hideMobileHeader ? "hidden" : "lg:hidden"} sticky top-0 z-30 h-[56px] px-4 flex items-center justify-between gap-4 bg-[#FAF7F7]/92 dark:bg-[#121212]/92 backdrop-blur-md transition-colors duration-150 ${
            scrolled
              ? "border-b border-black/[0.08] dark:border-white/[0.08]"
              : "border-b border-transparent"
          }`}
        >
          <button
            type="button"
            aria-label="Go to Unmask Home"
            onClick={() => selectTab("home")}
            className="min-h-[44px] flex items-center cursor-pointer"
          >
            <UnmaskMark />
          </button>

          <div className="flex items-center gap-0.5 -mr-1">
            <button
              type="button"
              aria-label="Messages"
              onClick={() => setMessagesOpen(true)}
              className="w-11 h-11 rounded-full flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B1E2B]"
            >
              <span className="w-9 h-9 rounded-full bg-white dark:bg-[#1C1C1C] border border-black/[0.08] dark:border-white/[0.08] shadow-[0_1px_4px_rgba(0,0,0,0.04)] dark:shadow-none flex items-center justify-center text-[#141213] dark:text-[#F5F3F2]">
                <MessageSquare size={17} strokeWidth={1.85} />
              </span>
            </button>

            <button
              type="button"
              aria-label={
                unreadCount > 0
                  ? `Notifications (${unreadCount} unread)`
                  : "Notifications"
              }
              onClick={openNotifications}
              className="w-11 h-11 rounded-full flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B1E2B]"
            >
              <span className="relative w-9 h-9 rounded-full bg-white dark:bg-[#1C1C1C] border border-black/[0.08] dark:border-white/[0.08] shadow-[0_1px_4px_rgba(0,0,0,0.04)] dark:shadow-none flex items-center justify-center text-[#141213] dark:text-[#F5F3F2]">
                <Bell size={17} strokeWidth={1.85} />
                {unreadCount > 0 ? (
                  <span
                    aria-hidden="true"
                    className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#8B1E2B] ring-[1.5px] ring-white dark:ring-[#1C1C1C]"
                  />
                ) : null}
              </span>
            </button>
          </div>
        </header>

        {/* Scrollable Content */}
        <main
          className={`flex-1 w-full mx-auto ${
            topContextType === "circle"
              ? "max-w-none px-0 pt-0 pb-0"
              : `max-w-[1160px] px-4 sm:px-6 lg:px-10 ${
                  hideMobileHeader ? "pt-2 lg:pt-5" : "pt-2 lg:pt-5"
                } ${
                  activeTab === "profile" || activeTab === "home" ? "pb-4" : "pb-[112px]"
                } lg:pb-12`
          }`}
        >
          {children}
        </main>
      </div>

      <CreateFlowSheets />
      <GlobalSheets />

      {/* Mobile pill navigation: Home, Discover, Create, Routine, Profile */}
      <nav
        aria-label="Mobile navigation"
        aria-hidden={!isNavVisible}
        className={`lg:hidden fixed bottom-4 left-5 right-5 max-w-[420px] mx-auto z-40 h-[58px] rounded-full bg-[#1C1C1E]/78 dark:bg-[#161618]/82 backdrop-blur-2xl border border-white/10 shadow-[0_10px_28px_rgba(0,0,0,0.28)] grid grid-cols-5 items-center px-1.5 transition-[transform,opacity] duration-200 ease-out ${

          isNavVisible
            ? "translate-y-0 opacity-100 pointer-events-auto"
            : `translate-y-[calc(100%+28px)] opacity-0 pointer-events-none ${
                isBaseNavVisible
                  ? "md:translate-y-0 md:opacity-100 md:pointer-events-auto"
                  : ""
              }`
        }`}
      >
        {(
          [
            { id: "home", label: "Home", Icon: Home },
            { id: "discover", label: "Discover", Icon: Compass },
          ] as const
        ).map(({ id, label, Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              tabIndex={isNavVisible ? 0 : -1}
              aria-label={label}
              aria-current={active ? "page" : undefined}
              onClick={() => selectTab(id)}
              className="min-h-[48px] min-w-[44px] w-full flex items-center justify-center cursor-pointer"
            >
              <span
                className={`w-11 h-11 rounded-full flex items-center justify-center transition-colors duration-150 ${
                  active ? "bg-white/16 text-white" : "bg-transparent text-white/88"
                }`}
              >
                <Icon
                  size={24}
                  strokeWidth={active ? 2.15 : 1.7}
                  fill={active && id === "home" ? "currentColor" : "none"}
                />
              </span>
            </button>
          );
        })}

        <button
          type="button"
          tabIndex={isNavVisible ? 0 : -1}
          aria-label="Create"
          onClick={() => setCreateSheetOpen(true)}
          className="min-h-[48px] min-w-[44px] w-full flex items-center justify-center cursor-pointer"
        >
          <span className="w-11 h-11 rounded-full flex items-center justify-center text-white/92">
            <Plus size={26} strokeWidth={1.8} />
          </span>
        </button>

        {(
          [
            { id: "routine", label: "Routine", Icon: Layers },
            { id: "profile", label: "Profile", Icon: User },
          ] as const
        ).map(({ id, label, Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              tabIndex={isNavVisible ? 0 : -1}
              aria-label={label}
              aria-current={active ? "page" : undefined}
              onClick={() => selectTab(id)}
              className="min-h-[48px] min-w-[44px] w-full flex items-center justify-center cursor-pointer"
            >
              <span
                className={`w-11 h-11 rounded-full flex items-center justify-center transition-colors duration-150 ${
                  active ? "bg-white/16 text-white" : "bg-transparent text-white/88"
                }`}
              >
                <Icon
                  size={24}
                  strokeWidth={active ? 2.15 : 1.7}
                  fill={active ? "currentColor" : "none"}
                />
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
