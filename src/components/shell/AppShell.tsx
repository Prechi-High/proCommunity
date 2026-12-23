import { useEffect, useRef, type ReactNode } from "react";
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
  clearProgrammaticScroll,
  computeBaseNavVisible,
  isProgrammaticScrollActive,
  useNavigationStore,
} from "@/store/useNavigationStore";
import { useUnmaskStore } from "@/store/useUnmaskStore";
import type { MainRoute } from "@/types/unmask";
import { CreateFlowSheets } from "@/components/sheets/CreateFlowSheets";
import { GlobalSheets } from "@/components/sheets/GlobalSheets";

const MOBILE_MEDIA_QUERY = "(max-width: 767px)";
const SCROLL_STOP_DELAY_MS = 300;
const MIN_SCROLL_DELTA_PX = 2;

export function AppShell({ children }: { children: ReactNode }) {
  const activeTab = useNavigationStore((s) => s.activeTab);
  const tabContextStacks = useNavigationStore((s) => s.tabContextStacks);
  const isBaseNavVisible = useNavigationStore((s) => computeBaseNavVisible(s));
  const isNavVisible = useNavigationStore((s) => s.isNavVisible);
  const notificationsOpen = useNavigationStore((s) => s.notificationsOpen);
  const openNotifications = useNavigationStore((s) => s.openNotifications);
  const selectTab = useNavigationStore((s) => s.selectTab);
  const setNavHiddenByScroll = useNavigationStore((s) => s.setNavHiddenByScroll);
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

  const stopTimerRef = useRef<number | null>(null);
  const lastWindowYRef = useRef(
    typeof window !== "undefined" ? window.scrollY : 0,
  );
  const accumulatedDeltaRef = useRef(0);

  useEffect(() => {
    setCreateFlowOpen(isCreateFlowOpen);
  }, [isCreateFlowOpen, setCreateFlowOpen]);

  useEffect(() => {
    if (stopTimerRef.current !== null) {
      window.clearTimeout(stopTimerRef.current);
      stopTimerRef.current = null;
    }
    lastWindowYRef.current = typeof window !== "undefined" ? window.scrollY : 0;
    accumulatedDeltaRef.current = 0;
  }, [activeTab, isCreateFlowOpen]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const mediaQuery = window.matchMedia(MOBILE_MEDIA_QUERY);
    const containerScrollMap = new WeakMap<HTMLElement, number>();
    lastWindowYRef.current = window.scrollY;
    accumulatedDeltaRef.current = 0;

    const clearStopTimer = () => {
      if (stopTimerRef.current !== null) {
        window.clearTimeout(stopTimerRef.current);
        stopTimerRef.current = null;
      }
    };

    const scheduleReveal = () => {
      clearStopTimer();
      stopTimerRef.current = window.setTimeout(() => {
        stopTimerRef.current = null;
        accumulatedDeltaRef.current = 0;
        setNavHiddenByScroll(false);
      }, SCROLL_STOP_DELAY_MS);
    };

    const handleMediaChange = () => {
      if (!mediaQuery.matches) {
        clearStopTimer();
        accumulatedDeltaRef.current = 0;
        setNavHiddenByScroll(false);
      }
    };

    const handleUserGesture = () => {
      clearProgrammaticScroll();
    };

    const handleScroll = (event: Event) => {
      if (!mediaQuery.matches) return;

      const navState = useNavigationStore.getState();
      if (navState.isCreateFlowOpen || !computeBaseNavVisible(navState)) {
        lastWindowYRef.current = window.scrollY;
        accumulatedDeltaRef.current = 0;
        return;
      }

      const target = event.target;
      const isDocumentScroll =
        target === document ||
        target === document.documentElement ||
        target === document.body;

      if (isDocumentScroll) {
        const nextY = window.scrollY;
        if (isProgrammaticScrollActive()) {
          lastWindowYRef.current = nextY;
          accumulatedDeltaRef.current = 0;
          return;
        }

        const delta = nextY - lastWindowYRef.current;
        lastWindowYRef.current = nextY;
        if (delta === 0) return;

        accumulatedDeltaRef.current += Math.abs(delta);
        if (
          !navState.isNavHiddenByScroll &&
          accumulatedDeltaRef.current < MIN_SCROLL_DELTA_PX
        ) {
          return;
        }

        if (!navState.isNavHiddenByScroll) {
          setNavHiddenByScroll(true);
        }
        scheduleReveal();
        return;
      }

      if (target instanceof HTMLElement) {
        if (
          target.closest('[role="dialog"]') ||
          !target.closest("main") ||
          target.scrollHeight <= target.clientHeight
        ) {
          return;
        }

        const prevTop = containerScrollMap.get(target) ?? target.scrollTop;
        const nextTop = target.scrollTop;
        containerScrollMap.set(target, nextTop);

        const delta = Math.abs(nextTop - prevTop);
        if (delta === 0) return;
        if (!navState.isNavHiddenByScroll && delta < MIN_SCROLL_DELTA_PX) {
          return;
        }

        if (!navState.isNavHiddenByScroll) {
          setNavHiddenByScroll(true);
        }
        scheduleReveal();
      }
    };

    document.addEventListener("scroll", handleScroll, {
      capture: true,
      passive: true,
    });
    window.addEventListener("touchstart", handleUserGesture, { passive: true });
    window.addEventListener("wheel", handleUserGesture, { passive: true });
    mediaQuery.addEventListener("change", handleMediaChange);

    return () => {
      document.removeEventListener("scroll", handleScroll, true);
      window.removeEventListener("touchstart", handleUserGesture);
      window.removeEventListener("wheel", handleUserGesture);
      mediaQuery.removeEventListener("change", handleMediaChange);
      clearStopTimer();
    };
  }, [setNavHiddenByScroll]);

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

  return (
    <div className="min-h-screen bg-[#FFFFFF] dark:bg-[#0A0607] text-[#111111] dark:text-[#F5F3F2] flex flex-col lg:flex-row">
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
        {/* Quiet Mobile/Tablet Header (<= 52px high) */}
        <header className="lg:hidden sticky top-0 z-30 h-[52px] px-4 flex items-center justify-between gap-4 bg-[#FFFFFF]/95 dark:bg-[#0A0607]/95 backdrop-blur-md border-b border-[#E8E7E5]/80 dark:border-[#261C1F]">
          <button
            type="button"
            aria-label="Go to Unmask Home"
            onClick={() => selectTab("home")}
            className="min-h-[44px] min-w-[44px] flex items-center cursor-pointer"
          >
            <UnmaskMark />
          </button>

          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label="Open messages"
              onClick={() => setMessagesOpen(true)}
              className="w-11 h-11 rounded-full flex items-center justify-center text-[#111111] dark:text-[#F5F3F2] hover:bg-[#F9F8F7] dark:hover:bg-[#1B1316] cursor-pointer"
            >
              <MessageSquare size={20} strokeWidth={1.9} />
            </button>

            <button
              type="button"
              aria-label={
                unreadCount > 0
                  ? `Notifications (${unreadCount} unread)`
                  : "Notifications"
              }
              onClick={openNotifications}
              className="relative w-11 h-11 rounded-full flex items-center justify-center text-[#111111] dark:text-[#F5F3F2] hover:bg-[#F9F8F7] dark:hover:bg-[#1B1316] cursor-pointer"
            >
              <Bell size={20} strokeWidth={1.9} />
              {unreadCount > 0 ? (
                <span
                  aria-hidden="true"
                  className="absolute top-1.5 right-1.5 min-w-[17px] h-[17px] px-1 rounded-full bg-[#B31D38] dark:bg-[#B22E46] text-white text-[10px] font-bold leading-none flex items-center justify-center ring-2 ring-[#FFFFFF] dark:ring-[#0A0607] tabular-nums"
                >
                  {unreadCount > 99 ? "99+" : unreadCount}
                </span>
              ) : null}
            </button>

            {activeRoute === "discover" ? (
              <button
                type="button"
                aria-label="Open profile"
                onClick={() => {
                  if (!isAuthenticated) {
                    setAuthModalOpen(true, "gateway", null);
                    return;
                  }
                  selectTab("profile");
                }}
                className="w-11 h-11 rounded-full flex items-center justify-center cursor-pointer"
              >
                <SafeImage
                  src={profile.avatarUrl}
                  alt={profile.displayName}
                  className="w-8 h-8 rounded-full object-cover border border-[#690719]/40 dark:border-[#322528]"
                />
              </button>
            ) : null}
          </div>
        </header>

        {/* Scrollable Content */}
        <main
          className={`flex-1 w-full max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-10 pt-4 ${
            activeTab === "profile" || activeTab === "home"
              ? "pb-4"
              : "pb-[112px]"
          } lg:pb-12`}
        >
          {children}
        </main>
      </div>

      <CreateFlowSheets />
      <GlobalSheets />

      {/* Mobile Floating Pill Bottom Navigation (Home, Discover, Create, Routine, Profile) */}
      <nav
        aria-label="Mobile navigation"
        aria-hidden={!isNavVisible}
        className={`lg:hidden fixed bottom-4 left-4 right-4 max-w-[520px] mx-auto z-40 h-[62px] rounded-full bg-[#140A0D]/88 dark:bg-[#140A0D]/92 backdrop-blur-xl border border-white/12 shadow-[0_12px_32px_-4px_rgba(10,4,6,0.48),0_2px_8px_rgba(0,0,0,0.22)] grid grid-cols-5 items-center px-2 transition-[transform,opacity] duration-200 ease-out will-change-transform ${
          isNavVisible
            ? "translate-y-0 opacity-100 pointer-events-auto"
            : `translate-y-[calc(100%+28px)] opacity-0 pointer-events-none ${
                isBaseNavVisible
                  ? "md:translate-y-0 md:opacity-100 md:pointer-events-auto"
                  : ""
              }`
        }`}
      >
        {/* 1. Home */}
        {(() => {
          const active = activeTab === "home";
          return (
            <button
              type="button"
              tabIndex={isNavVisible ? 0 : -1}
              aria-current={active ? "page" : undefined}
              onClick={() => selectTab("home")}
              className="min-h-[48px] min-w-[44px] w-full flex flex-col items-center justify-center gap-0.5 cursor-pointer group"
            >
              <span
                className={`w-8 h-8 rounded-full flex items-center justify-center transition-[background-color,opacity,color] duration-150 ease-out ${
                  active
                    ? "bg-white/18 text-white opacity-100"
                    : "bg-transparent text-white/60 opacity-85 group-hover:text-white/85"
                }`}
              >
                <Home
                  key={active ? "home-active" : "home-idle"}
                  size={19}
                  strokeWidth={active ? 2.1 : 1.8}
                  fill={active ? "currentColor" : "none"}
                  className={active ? "unmask-tab-icon-fade" : ""}
                />
              </span>
              <span
                className={`text-[11px] leading-none whitespace-nowrap transition-colors duration-150 ease-out ${
                  active
                    ? "font-semibold text-white"
                    : "font-medium text-white/60 group-hover:text-white/85"
                }`}
              >
                Home
              </span>
            </button>
          );
        })()}

        {/* 2. Discover */}
        {(() => {
          const active = activeTab === "discover";
          return (
            <button
              type="button"
              tabIndex={isNavVisible ? 0 : -1}
              aria-current={active ? "page" : undefined}
              onClick={() => selectTab("discover")}
              className="min-h-[48px] min-w-[44px] w-full flex flex-col items-center justify-center gap-0.5 cursor-pointer group"
            >
              <span
                className={`w-8 h-8 rounded-full flex items-center justify-center transition-[background-color,opacity,color] duration-150 ease-out ${
                  active
                    ? "bg-white/18 text-white opacity-100"
                    : "bg-transparent text-white/60 opacity-85 group-hover:text-white/85"
                }`}
              >
                <Compass
                  key={active ? "discover-active" : "discover-idle"}
                  size={19}
                  strokeWidth={active ? 2.1 : 1.8}
                  fill={active ? "currentColor" : "none"}
                  className={
                    active
                      ? "unmask-tab-icon-fade [&_polygon]:fill-[#221619] [&_polygon]:stroke-[#221619]"
                      : ""
                  }
                />
              </span>
              <span
                className={`text-[11px] leading-none whitespace-nowrap transition-colors duration-150 ease-out ${
                  active
                    ? "font-semibold text-white"
                    : "font-medium text-white/60 group-hover:text-white/85"
                }`}
              >
                Discover
              </span>
            </button>
          );
        })()}

        {/* 3. Create (+) — Center Raised Brand-Red Circle */}
        <div className="flex items-center justify-center">
          <button
            type="button"
            tabIndex={isNavVisible ? 0 : -1}
            aria-label="Create"
            onClick={() => setCreateSheetOpen(true)}
            className="-mt-5 w-[52px] h-[52px] rounded-full bg-gradient-to-b from-[#C81E35] via-[#B31D38] to-[#7A0B20] text-white flex items-center justify-center shadow-[0_4px_10px_rgba(10,4,6,0.35),0_1px_4px_rgba(122,11,32,0.18)] ring-4 ring-[#140A0D]/90 transition-transform duration-150 ease-out active:scale-95 hover:brightness-110 cursor-pointer"
          >
            <Plus size={24} strokeWidth={2.5} />
          </button>
        </div>

        {/* 4. Routine */}
        {(() => {
          const active = activeTab === "routine";
          return (
            <button
              type="button"
              tabIndex={isNavVisible ? 0 : -1}
              aria-current={active ? "page" : undefined}
              onClick={() => selectTab("routine")}
              className="min-h-[48px] min-w-[44px] w-full flex flex-col items-center justify-center gap-0.5 cursor-pointer group"
            >
              <span
                className={`w-8 h-8 rounded-full flex items-center justify-center transition-[background-color,opacity,color] duration-150 ease-out ${
                  active
                    ? "bg-white/18 text-white opacity-100"
                    : "bg-transparent text-white/60 opacity-85 group-hover:text-white/85"
                }`}
              >
                <Layers
                  key={active ? "routine-active" : "routine-idle"}
                  size={19}
                  strokeWidth={active ? 2.1 : 1.8}
                  fill={active ? "currentColor" : "none"}
                  className={active ? "unmask-tab-icon-fade" : ""}
                />
              </span>
              <span
                className={`text-[11px] leading-none whitespace-nowrap transition-colors duration-150 ease-out ${
                  active
                    ? "font-semibold text-white"
                    : "font-medium text-white/60 group-hover:text-white/85"
                }`}
              >
                Routine
              </span>
            </button>
          );
        })()}

        {/* 5. Profile */}
        {(() => {
          const active = activeTab === "profile";
          return (
            <button
              type="button"
              tabIndex={isNavVisible ? 0 : -1}
              aria-current={active ? "page" : undefined}
              onClick={() => selectTab("profile")}
              className="min-h-[48px] min-w-[44px] w-full flex flex-col items-center justify-center gap-0.5 cursor-pointer group"
            >
              <span
                className={`w-8 h-8 rounded-full flex items-center justify-center transition-[background-color,opacity,color] duration-150 ease-out ${
                  active
                    ? "bg-white/18 text-white opacity-100"
                    : "bg-transparent text-white/60 opacity-85 group-hover:text-white/85"
                }`}
              >
                <User
                  key={active ? "profile-active" : "profile-idle"}
                  size={19}
                  strokeWidth={active ? 2.1 : 1.8}
                  fill={active ? "currentColor" : "none"}
                  className={active ? "unmask-tab-icon-fade" : ""}
                />
              </span>
              <span
                className={`text-[11px] leading-none whitespace-nowrap transition-colors duration-150 ease-out ${
                  active
                    ? "font-semibold text-white"
                    : "font-medium text-white/60 group-hover:text-white/85"
                }`}
              >
                Profile
              </span>
            </button>
          );
        })()}
      </nav>
    </div>
  );
}
