import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Bell,
  Check,
  ChevronDown,
  Menu,
  Search,
  SearchX,
  Settings,
  X,
} from "lucide-react";
import {
  ADMIN_PROFILE,
  ADMIN_TIME_FILTERS,
  SEARCHABLE_ADMIN_ENTRIES,
} from "@/admin/data/runtimeAdminConfig";
import { useAdminStore } from "@/admin/store/useAdminStore";

interface AdminTopBarProps {
  onExitAdmin: () => void;
}

export function AdminTopBar({ onExitAdmin }: AdminTopBarProps) {
  const timeFilter = useAdminStore((s) => s.timeFilter);
  const setTimeFilter = useAdminStore((s) => s.setTimeFilter);
  const searchQuery = useAdminStore((s) => s.searchQuery);
  const setSearchQuery = useAdminStore((s) => s.setSearchQuery);
  const setMobileMenuOpen = useAdminStore((s) => s.setMobileMenuOpen);
  const setActiveSection = useAdminStore((s) => s.setActiveSection);
  const notifications = useAdminStore((s) => s.notifications);
  const markAllAdminNotificationsRead = useAdminStore(
    (s) => s.markAllAdminNotificationsRead,
  );
  const markAdminNotificationRead = useAdminStore(
    (s) => s.markAdminNotificationRead,
  );

  const [searchFocused, setSearchFocused] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const searchRef = useRef<HTMLDivElement | null>(null);
  const notifRef = useRef<HTMLDivElement | null>(null);
  const profileRef = useRef<HTMLDivElement | null>(null);

  const unreadCount = notifications.filter((n) => n.unread).length;

  const searchMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return SEARCHABLE_ADMIN_ENTRIES.filter(
      (entry) =>
        entry.title.toLowerCase().includes(q) ||
        entry.subtitle.toLowerCase().includes(q) ||
        entry.category.toLowerCase().includes(q),
    );
  }, [searchQuery]);

  useEffect(() => {
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (searchRef.current && !searchRef.current.contains(target)) {
        setSearchFocused(false);
      }
      if (notifRef.current && !notifRef.current.contains(target)) {
        setNotifOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(target)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, []);

  const showSearchDropdown = searchFocused && searchQuery.trim().length > 0;

  return (
    <header className="sticky top-0 z-30 bg-[#0A0607]/95 backdrop-blur-md border-b border-[#261C1F]">
      <div className="px-4 sm:px-6 lg:px-10 py-3 flex flex-wrap items-center justify-between gap-3">
        {/* Left: Mobile drawer trigger + Time filter pills */}
        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open navigation menu"
            className="md:hidden w-11 h-11 rounded-[12px] border border-[#261C1F] bg-[#120C0E] flex items-center justify-center text-[#F5F3F2] hover:bg-[#1B1316] cursor-pointer"
          >
            <Menu size={20} />
          </button>

          <div
            role="group"
            aria-label="Timeframe filter"
            className="inline-flex items-center gap-1 p-1 rounded-full bg-[#120C0E] border border-[#261C1F]"
          >
            {ADMIN_TIME_FILTERS.map((filter) => {
              const active = timeFilter === filter.id;
              return (
                <button
                  key={filter.id}
                  type="button"
                  onClick={() => setTimeFilter(filter.id)}
                  className={`min-h-[34px] px-3.5 rounded-full text-[12.5px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? "bg-[#7A0B20] text-[#F5F3F2]"
                      : "text-[#A8A1A2] hover:text-[#F5F3F2]"
                  }`}
                >
                  {filter.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Search + Notifications + Admin Profile Menu */}
        <div className="flex items-center gap-3 flex-wrap sm:flex-nowrap justify-end ml-auto">
          {/* Search Field */}
          <div
            ref={searchRef}
            className="relative min-w-[240px] sm:min-w-[260px] w-full sm:w-64 md:w-72 lg:w-80 shrink-0"
          >
            <Search
              size={16}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#A8A1A2] pointer-events-none"
            />
            <input
              type="search"
              value={searchQuery}
              onFocus={() => setSearchFocused(true)}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setSearchFocused(true);
              }}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  setSearchFocused(false);
                }
              }}
              placeholder="Search users, creators, posts, brands"
              aria-label="Search users, creators, posts, and brands"
              className="w-full h-11 pl-10 pr-9 rounded-full bg-[#120C0E] border border-[#261C1F] text-[13px] text-[#F5F3F2] placeholder:text-[#A8A1A2] focus:outline-none focus:border-[#7A0B20] focus:bg-[#1B1316] transition-colors"
            />
            {searchQuery.length > 0 ? (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearchQuery("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full flex items-center justify-center text-[#A8A1A2] hover:bg-[#1B1316] cursor-pointer"
              >
                <X size={14} />
              </button>
            ) : null}

            {/* Live Search Popover */}
            {showSearchDropdown ? (
              <div className="absolute left-0 right-0 mt-2 bg-[#120C0E] rounded-[16px] border border-[#261C1F] shadow-xl overflow-hidden z-40">
                {searchMatches.length > 0 ? (
                  <div className="py-1.5 max-h-72 overflow-y-auto divide-y divide-[#261C1F]">
                    {searchMatches.map((entry) => (
                      <button
                        key={entry.id}
                        type="button"
                        onClick={() => {
                          setActiveSection(entry.targetSection);
                          setSearchFocused(false);
                        }}
                        className="w-full px-4 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-[#1B1316] transition-colors cursor-pointer"
                      >
                        <div className="min-w-0">
                          <p className="text-[13px] font-semibold text-[#F5F3F2] truncate">
                            {entry.title}
                          </p>
                          <p className="text-[12px] text-[#A8A1A2] truncate">
                            {entry.subtitle}
                          </p>
                        </div>
                        <span className="shrink-0 px-2.5 py-0.5 rounded-full bg-[#1B1316] border border-[#261C1F] text-[11px] font-medium text-[#D1687A]">
                          {entry.category}
                        </span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="px-4 py-6 flex flex-col items-center text-center">
                    <div className="w-9 h-9 rounded-full bg-[#1B1316] border border-[#261C1F] flex items-center justify-center text-[#A8A1A2] mb-2">
                      <SearchX size={18} />
                    </div>
                    <p className="text-[13px] font-semibold text-[#F5F3F2]">
                      No results for "{searchQuery}"
                    </p>
                    <p className="text-[12px] text-[#A8A1A2] mt-0.5">
                      Try searching by creator name, brand, or post topic.
                    </p>
                  </div>
                )}
              </div>
            ) : null}
          </div>

          <div className="flex items-center gap-3.5 shrink-0">
            {/* Notification Bell — matches AppShell Bell */}
            <div ref={notifRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((prev) => !prev);
                  setProfileOpen(false);
                }}
                aria-label={
                  unreadCount > 0
                    ? `Notifications (${unreadCount} unread)`
                    : "Notifications"
                }
                className="relative w-11 h-11 rounded-full flex items-center justify-center text-[#F5F3F2] hover:bg-[#1B1316] border border-[#261C1F] bg-[#120C0E] transition-colors cursor-pointer"
              >
                <Bell size={19} strokeWidth={1.9} />
                {unreadCount > 0 ? (
                  <span
                    aria-hidden="true"
                    className="absolute top-1 right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-[#B22E46] text-white text-[10px] font-bold leading-none flex items-center justify-center ring-2 ring-[#0A0607] tabular-nums"
                  >
                    {unreadCount}
                  </span>
                ) : null}
              </button>

              {notifOpen ? (
                <div className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] bg-[#120C0E] rounded-[16px] border border-[#261C1F] shadow-xl overflow-hidden z-40">
                  <div className="px-4 py-3 border-b border-[#261C1F] flex items-center justify-between gap-2">
                    <span className="text-[13px] font-semibold text-[#F5F3F2]">
                      Admin updates
                    </span>
                    {unreadCount > 0 ? (
                      <button
                        type="button"
                        onClick={markAllAdminNotificationsRead}
                        className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#D1687A] hover:underline cursor-pointer"
                      >
                        <Check size={13} />
                        Mark all read
                      </button>
                    ) : null}
                  </div>
                  <div className="divide-y divide-[#261C1F] max-h-80 overflow-y-auto">
                    {notifications.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          markAdminNotificationRead(item.id);
                          setNotifOpen(false);
                        }}
                        className={`w-full px-4 py-3 text-left hover:bg-[#1B1316] transition-colors cursor-pointer flex items-start gap-2.5 ${
                          item.unread ? "bg-[#1B1316]/60" : "bg-[#120C0E]"
                        }`}
                      >
                        <span
                          className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${
                            item.unread ? "bg-[#D1687A]" : "bg-transparent"
                          }`}
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-[13px] font-semibold text-[#F5F3F2]">
                            {item.title}
                          </p>
                          <p className="text-[12px] text-[#A8A1A2] mt-0.5 leading-snug">
                            {item.detail}
                          </p>
                          <p className="text-[11px] text-[#8E8788] mt-1">
                            {item.timestamp}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>

            {/* Admin Profile Menu */}
            <div ref={profileRef} className="relative">
            <button
              type="button"
              onClick={() => {
                setProfileOpen((prev) => !prev);
                setNotifOpen(false);
              }}
              aria-label="Open admin profile menu"
              className="h-11 pl-1.5 pr-3 rounded-full border border-[#261C1F] bg-[#120C0E] hover:bg-[#1B1316] flex items-center gap-2 transition-colors cursor-pointer"
            >
              <span className="w-8 h-8 rounded-full bg-[#7A0B20] text-[#F5F3F2] text-[12px] font-semibold flex items-center justify-center shrink-0">
                {ADMIN_PROFILE.initials}
              </span>
              <span className="hidden sm:flex flex-col items-start text-left">
                <span className="text-[12.5px] font-semibold text-[#F5F3F2] leading-tight">
                  {ADMIN_PROFILE.name}
                </span>
                <span className="text-[11px] text-[#A8A1A2] leading-tight">
                  {ADMIN_PROFILE.role}
                </span>
              </span>
              <ChevronDown size={15} className="text-[#A8A1A2] shrink-0" />
            </button>

            {profileOpen ? (
              <div className="absolute right-0 mt-2 w-60 bg-[#120C0E] rounded-[16px] border border-[#261C1F] shadow-xl overflow-hidden z-40">
                <div className="px-4 py-3 border-b border-[#261C1F]">
                  <p className="text-[13px] font-semibold text-[#F5F3F2]">
                    {ADMIN_PROFILE.name}
                  </p>
                  <p className="text-[12px] text-[#A8A1A2] truncate">
                    {ADMIN_PROFILE.email}
                  </p>
                </div>
                <div className="p-1.5 space-y-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveSection("settings");
                      setProfileOpen(false);
                    }}
                    className="w-full px-3 py-2.5 rounded-[12px] text-[13px] font-medium text-[#F5F3F2] hover:bg-[#1B1316] flex items-center gap-2.5 cursor-pointer"
                  >
                    <Settings size={15} />
                    Workspace settings
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      onExitAdmin();
                    }}
                    className="w-full px-3 py-2.5 rounded-[12px] text-[13px] font-medium text-[#F5F3F2] hover:bg-[#1B1316] flex items-center gap-2.5 cursor-pointer"
                  >
                    <ArrowLeft size={15} />
                    Return to Unmask app
                  </button>
                </div>
              </div>
            ) : null}
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
