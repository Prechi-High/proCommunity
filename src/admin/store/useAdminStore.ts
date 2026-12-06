import { create } from "zustand";
import { ADMIN_NAV_ITEMS, ADMIN_NOTIFICATIONS } from "@/admin/data/runtimeAdminConfig";
import type {
  AdminChartRange,
  AdminNotificationItem,
  AdminSectionId,
  AdminTimeFilter,
  ChartSeriesKey,
} from "@/admin/types";

export function parseAdminSectionFromPath(pathname: string): AdminSectionId {
  const normalized = pathname.replace(/\/+$/, "");
  const matched = ADMIN_NAV_ITEMS.find((item) => item.path === normalized);
  if (matched) return matched.id;
  if (normalized.startsWith("/admin/")) {
    const slug = normalized.slice("/admin/".length).split("/")[0];
    const bySlug = ADMIN_NAV_ITEMS.find((item) => item.id === slug);
    if (bySlug) return bySlug.id;
  }
  return "overview";
}

export function getPathForAdminSection(section: AdminSectionId): string {
  const found = ADMIN_NAV_ITEMS.find((item) => item.id === section);
  return found?.path ?? "/admin";
}

interface AdminStoreState {
  activeSection: AdminSectionId;
  timeFilter: AdminTimeFilter;
  chartRange: AdminChartRange;
  searchQuery: string;
  mobileMenuOpen: boolean;
  sidebarCollapsed: boolean;
  visibleSeries: Record<ChartSeriesKey, boolean>;
  notifications: AdminNotificationItem[];
  queueHint: string | null;
  activePlaceholderFilterBySection: Partial<Record<AdminSectionId, string>>;

  setActiveSection: (
    section: AdminSectionId,
    options?: { queueHint?: string | null; filterChip?: string; syncUrl?: boolean },
  ) => void;
  setTimeFilter: (filter: AdminTimeFilter) => void;
  setChartRange: (range: AdminChartRange) => void;
  setSearchQuery: (query: string) => void;
  setMobileMenuOpen: (open: boolean) => void;
  toggleSidebarCollapsed: () => void;
  toggleChartSeries: (series: ChartSeriesKey) => void;
  markAllAdminNotificationsRead: () => void;
  markAdminNotificationRead: (id: string) => void;
  setPlaceholderFilter: (section: AdminSectionId, chip: string) => void;
}

export const useAdminStore = create<AdminStoreState>((set, get) => ({
  activeSection:
    typeof window !== "undefined"
      ? parseAdminSectionFromPath(window.location.pathname)
      : "overview",
  timeFilter: "week",
  chartRange: "30D",
  searchQuery: "",
  mobileMenuOpen: false,
  sidebarCollapsed: false,
  visibleSeries: {
    signups: true,
    posts: true,
    engagement: true,
  },
  notifications: ADMIN_NOTIFICATIONS,
  queueHint: null,
  activePlaceholderFilterBySection: {},

  setActiveSection: (section, options) => {
    const syncUrl = options?.syncUrl ?? true;
    if (syncUrl && typeof window !== "undefined") {
      const nextPath = getPathForAdminSection(section);
      if (window.location.pathname !== nextPath) {
        window.history.pushState({ adminSection: section }, "", nextPath);
      }
    }

    set((state) => ({
      activeSection: section,
      mobileMenuOpen: false,
      queueHint: options?.queueHint !== undefined ? options.queueHint : null,
      activePlaceholderFilterBySection: options?.filterChip
        ? {
            ...state.activePlaceholderFilterBySection,
            [section]: options.filterChip,
          }
        : state.activePlaceholderFilterBySection,
    }));
  },

  setTimeFilter: (timeFilter) => set({ timeFilter }),

  setChartRange: (chartRange) => set({ chartRange }),

  setSearchQuery: (searchQuery) => set({ searchQuery }),

  setMobileMenuOpen: (mobileMenuOpen) => set({ mobileMenuOpen }),

  toggleSidebarCollapsed: () =>
    set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),

  toggleChartSeries: (series) =>
    set((state) => {
      const currentlyOn = state.visibleSeries[series];
      const activeCount = Object.values(state.visibleSeries).filter(Boolean).length;
      if (currentlyOn && activeCount <= 1) {
        return state;
      }
      return {
        visibleSeries: {
          ...state.visibleSeries,
          [series]: !currentlyOn,
        },
      };
    }),

  markAllAdminNotificationsRead: () =>
    set((state) => ({
      notifications: state.notifications.map((item) => ({
        ...item,
        unread: false,
      })),
    })),

  markAdminNotificationRead: (id) => {
    const item = get().notifications.find((n) => n.id === id);
    set((state) => ({
      notifications: state.notifications.map((n) =>
        n.id === id ? { ...n, unread: false } : n,
      ),
    }));
    if (item) {
      get().setActiveSection(item.targetSection);
    }
  },

  setPlaceholderFilter: (section, chip) =>
    set((state) => ({
      activePlaceholderFilterBySection: {
        ...state.activePlaceholderFilterBySection,
        [section]: chip,
      },
    })),
}));
