import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Flag,
  LayoutDashboard,
  Plus,
  Scale,
  Settings,
  Sparkles,
  Store,
  Users,
  Video,
  X,
} from "lucide-react";
import { ADMIN_NAV_ITEMS } from "@/admin/data/runtimeAdminConfig";
import { useAdminStore } from "@/admin/store/useAdminStore";
import type { AdminSectionId } from "@/admin/types";
import { useModerationStore } from "@/store/useModerationStore";

const NAV_ICONS: Record<AdminSectionId, typeof LayoutDashboard> = {
  overview: LayoutDashboard,
  users: Users,
  creators: Sparkles,
  brands: Store,
  content: Video,
  reports: Flag,
  appeals: Scale,
  settings: Settings,
};

interface AdminSidebarProps {
  onExitAdmin: () => void;
}

export function AdminSidebar({ onExitAdmin }: AdminSidebarProps) {
  const activeSection = useAdminStore((s) => s.activeSection);
  const setActiveSection = useAdminStore((s) => s.setActiveSection);
  const mobileMenuOpen = useAdminStore((s) => s.mobileMenuOpen);
  const setMobileMenuOpen = useAdminStore((s) => s.setMobileMenuOpen);
  const appeals = useModerationStore((s) => s.appeals);
  const pendingAppealsCount = appeals.filter((a) => a.status === "Pending").length;

  const [createMenuOpen, setCreateMenuOpen] = useState(false);
  const createAnchorRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!createMenuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (
        createAnchorRef.current &&
        !createAnchorRef.current.contains(e.target as Node)
      ) {
        setCreateMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [createMenuOpen]);

  const handleQuickCreate = (section: AdminSectionId, hint: string) => {
    setCreateMenuOpen(false);
    setActiveSection(section, { queueHint: hint });
  };

  const renderNavContent = (mode: "responsive" | "mobile-drawer") => {
    const isDrawer = mode === "mobile-drawer";

    return (
      <div
        className={`flex h-full flex-col justify-between py-6 ${
          isDrawer ? "px-5" : "px-3 lg:px-5"
        }`}
      >
        <div className="space-y-8">
          {/* Logo Header — matches UnmaskMark in AppShell */}
          <div
            className={`flex items-center ${
              isDrawer
                ? "justify-between px-2"
                : "justify-center lg:justify-between lg:px-2"
            }`}
          >
            <button
              type="button"
              onClick={() => setActiveSection("overview")}
              className="min-h-[44px] py-1 flex items-center gap-2 text-left cursor-pointer whitespace-nowrap select-none"
              aria-label="Unmask Admin Overview"
            >
              <span className="w-7 h-7 rounded-[8px] bg-[#7A0B20] flex items-center justify-center overflow-hidden shrink-0 shadow-xs">
                <img
                  src="/assets/brand/symbol-white.png"
                  alt="Unmask mark"
                  className="w-4.5 h-4.5 object-contain"
                />
              </span>
              <span
                className={`text-[18px] font-bold tracking-[0.02em] leading-none uppercase text-[#F5F3F2] ${
                  isDrawer ? "inline" : "hidden lg:inline"
                }`}
              >
                UNMASK
              </span>
            </button>

            {isDrawer ? (
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="w-11 h-11 rounded-[12px] flex items-center justify-center text-[#A8A1A2] hover:text-[#F5F3F2] hover:bg-[#120C0E] cursor-pointer"
              >
                <X size={20} />
              </button>
            ) : null}
          </div>

          {/* Navigation Links — soft #1B1316 highlight on active item */}
          <nav aria-label="Admin navigation" className="space-y-1">
            {ADMIN_NAV_ITEMS.map((item) => {
              const Icon = NAV_ICONS[item.id];
              const isActive = activeSection === item.id;
              const badgeCount =
                item.id === "appeals" ? pendingAppealsCount : 0;

              return (
                <button
                  key={item.id}
                  type="button"
                  title={item.label}
                  aria-label={
                    badgeCount > 0
                      ? `${item.label} (${badgeCount} pending)`
                      : item.label
                  }
                  aria-current={isActive ? "page" : undefined}
                  onClick={() => setActiveSection(item.id)}
                  className={`relative w-full min-h-[44px] py-2.5 rounded-[12px] flex items-center gap-3 text-[15px] transition-colors cursor-pointer whitespace-nowrap ${
                    isDrawer
                      ? "px-3.5 justify-start"
                      : "px-0 justify-center lg:px-3.5 lg:justify-start"
                  } ${
                    isActive
                      ? "bg-[#1B1316] text-[#F5F3F2] font-semibold"
                      : "text-[#8E8788] hover:text-[#F5F3F2] hover:bg-[#120C0E] font-medium"
                  }`}
                >
                  <Icon
                    size={20}
                    strokeWidth={isActive ? 2.2 : 1.8}
                    className={`shrink-0 ${
                      isActive
                        ? "text-[#F5F3F2] fill-[#F5F3F2]/25"
                        : ""
                    }`}
                  />
                  <span
                    className={
                      isDrawer
                        ? "inline flex-1 text-left"
                        : "hidden lg:inline flex-1 text-left"
                    }
                  >
                    {item.label}
                  </span>
                  {badgeCount > 0 ? (
                    <>
                      <span
                        className={`${
                          isDrawer ? "inline-flex" : "hidden lg:inline-flex"
                        } min-w-[22px] h-5 px-1.5 rounded-full bg-[#271E12] border border-[#59421D] text-[#E9C46A] text-[11px] font-semibold items-center justify-center tabular-nums`}
                      >
                        {badgeCount}
                      </span>
                      {!isDrawer ? (
                        <span className="lg:hidden absolute top-1.5 right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-[#7A0B20] text-[#F5F3F2] text-[10px] font-semibold flex items-center justify-center tabular-nums">
                          {badgeCount}
                        </span>
                      ) : null}
                    </>
                  ) : null}
                </button>
              );
            })}
          </nav>

          {/* Create Button — identical to home feed AppShell */}
          <div ref={isDrawer ? undefined : createAnchorRef} className="relative">
            <button
              type="button"
              title="Create"
              aria-label="Create"
              onClick={() => {
                if (isDrawer) {
                  handleQuickCreate("content", "Create new featured content");
                } else {
                  setCreateMenuOpen((prev) => !prev);
                }
              }}
              className={`w-full min-h-[46px] py-2.5 rounded-[12px] bg-[#7A0B20] hover:bg-[#8F122A] text-[#F5F3F2] text-[14px] font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
                isDrawer ? "px-4" : "px-0 lg:px-4"
              }`}
            >
              <Plus size={18} strokeWidth={2.2} className="shrink-0" />
              <span className={isDrawer ? "inline" : "hidden lg:inline"}>
                Create
              </span>
            </button>

            {!isDrawer && createMenuOpen ? (
              <div className="absolute left-0 right-0 mt-2 min-w-[200px] rounded-[16px] bg-[#120C0E] border border-[#261C1F] shadow-xl p-1.5 space-y-0.5 z-40">
                <button
                  type="button"
                  onClick={() =>
                    handleQuickCreate("content", "Create new featured post")
                  }
                  className="w-full px-3 py-2.5 rounded-[10px] text-[13px] font-medium text-[#F5F3F2] hover:bg-[#1B1316] text-left cursor-pointer"
                >
                  New featured post
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleQuickCreate("creators", "Invite a new creator")
                  }
                  className="w-full px-3 py-2.5 rounded-[10px] text-[13px] font-medium text-[#F5F3F2] hover:bg-[#1B1316] text-left cursor-pointer"
                >
                  Invite creator
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleQuickCreate("brands", "Add a brand partner")
                  }
                  className="w-full px-3 py-2.5 rounded-[10px] text-[13px] font-medium text-[#F5F3F2] hover:bg-[#1B1316] text-left cursor-pointer"
                >
                  Add brand partner
                </button>
              </div>
            ) : null}
          </div>
        </div>

        {/* Footer Return Link */}
        <div className="space-y-2 pt-4 border-t border-[#261C1F]">
          <button
            type="button"
            title="Back to Unmask"
            aria-label="Back to Unmask"
            onClick={() => {
              setMobileMenuOpen(false);
              onExitAdmin();
            }}
            className={`w-full min-h-[44px] py-2 rounded-[12px] flex items-center gap-3 text-[14px] font-medium text-[#A8A1A2] hover:bg-[#120C0E] hover:text-[#F5F3F2] transition-colors cursor-pointer whitespace-nowrap ${
              isDrawer
                ? "px-3 justify-start"
                : "px-0 justify-center lg:px-3 lg:justify-start"
            }`}
          >
            <ArrowLeft size={18} className="shrink-0" />
            <span className={isDrawer ? "inline" : "hidden lg:inline"}>
              Back to Unmask
            </span>
          </button>
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Tablet (icon-rail) & Desktop (full w-64 xl:w-72) Sidebar matching AppShell */}
      <aside className="hidden md:flex md:flex-col md:w-[76px] lg:w-64 xl:w-72 shrink-0 sticky top-0 h-screen border-r border-[#261C1F] bg-[#0A0607] transition-[width] duration-200">
        {renderNavContent("responsive")}
      </aside>

      {/* Mobile Slide-Out Drawer */}
      <div
        className={`md:hidden fixed inset-0 z-50 transition-opacity duration-200 ${
          mobileMenuOpen
            ? "opacity-100 pointer-events-auto"
            : "opacity-0 pointer-events-none"
        }`}
        aria-hidden={!mobileMenuOpen}
      >
        <button
          type="button"
          aria-label="Close navigation backdrop"
          onClick={() => setMobileMenuOpen(false)}
          className="absolute inset-0 bg-black/70 cursor-pointer"
        />
        <aside
          className={`relative z-10 w-64 max-w-[82vw] h-full bg-[#0A0607] border-r border-[#261C1F] transition-transform duration-200 ease-out ${
            mobileMenuOpen ? "translate-x-0" : "-translate-x-full"
          }`}
        >
          {renderNavContent("mobile-drawer")}
        </aside>
      </div>
    </>
  );
}
