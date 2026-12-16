import { create } from "zustand";
import type { ContextView, MainRoute } from "@/types/unmask";

export interface NavigationState {
  activeTab: MainRoute;
  tabHistory: MainRoute[];
  tabScrollPositions: Record<MainRoute, number>;
  tabContextStacks: Record<MainRoute, ContextView[]>;
  scrollToTopCounters: Record<MainRoute, number>;

  // Per-tab pushed sub-screens managed inside a tab (e.g. Discover search/product, Routine detail/player, Profile moment)
  tabLocalSubScreens: Record<MainRoute, boolean>;
  tabLocalSubScreenDepths: Record<MainRoute, number>;
  tabLocalBackHandlers: Partial<Record<MainRoute, () => void>>;

  // Full-screen slide-in Creator Profile stack (kept over feed/tab without unmounting it)
  profileStack: string[];

  // Comments bottom sheet state (topmost layer for back navigation)
  commentsVideoId: string | null;

  // Full-screen story viewer open state
  storyViewerOpen: boolean;

  // Full-screen Notifications page open state
  notificationsOpen: boolean;

  // Scroll-driven hide flag (mobile only) & Create flow visibility guard
  isNavHiddenByScroll: boolean;
  isCreateFlowOpen: boolean;

  // Single derived visibility flag for the floating bottom pill navigation
  isNavVisible: boolean;

  // Vertical video feed state & playback persistence
  activeVideoId: string | null;
  feedScope: "foryou" | "circles";
  feedScrollPosition: number;
  videoPositions: Record<string, number>;
  isVideoPlaying: boolean;
  wasVideoPlayingBeforeLeave: boolean;

  // Actions
  selectTab: (tab: MainRoute, options?: { clearTabStack?: boolean }) => void;
  saveTabScroll: (tab: MainRoute, scrollY: number) => void;
  triggerScrollToTop: (tab: MainRoute) => void;

  setTabLocalSubScreen: (
    tab: MainRoute,
    open: boolean,
    options?: { depth?: number; onBack?: () => void },
  ) => void;

  pushTabContext: (view: ContextView) => void;
  popTabContext: () => void;
  clearTabContext: (tab?: MainRoute) => void;

  openProfile: (creatorId: string) => void;
  closeTopProfile: () => void;
  closeAllProfiles: () => void;

  openComments: (videoId: string) => void;
  closeComments: () => void;

  setStoryViewerOpen: (open: boolean) => void;
  openNotifications: () => void;
  closeNotifications: () => void;

  setActiveVideo: (videoId: string | null, scope?: "foryou" | "circles") => void;
  setFeedScrollPosition: (position: number) => void;
  setVideoPosition: (videoId: string, seconds: number) => void;
  setVideoPlaying: (playing: boolean) => void;
  pauseFeedForNavigation: () => void;
  resumeFeedAfterReturn: () => void;

  setNavHiddenByScroll: (hidden: boolean) => void;
  setCreateFlowOpen: (open: boolean) => void;

  // Back priority: comments sheet -> profile -> active tab context -> tab local sub-screen -> previous tab -> exit on Home
  closeTopLayer: () => boolean;
}

const DEFAULT_SCROLLS: Record<MainRoute, number> = {
  home: 0,
  discover: 0,
  routine: 0,
  profile: 0,
};

const DEFAULT_CONTEXT_STACKS: Record<MainRoute, ContextView[]> = {
  home: [],
  discover: [],
  routine: [],
  profile: [],
};

const DEFAULT_COUNTERS: Record<MainRoute, number> = {
  home: 0,
  discover: 0,
  routine: 0,
  profile: 0,
};

const DEFAULT_LOCAL_SUBSCREENS: Record<MainRoute, boolean> = {
  home: false,
  discover: false,
  routine: false,
  profile: false,
};

const DEFAULT_LOCAL_DEPTHS: Record<MainRoute, number> = {
  home: 0,
  discover: 0,
  routine: 0,
  profile: 0,
};

let programmaticScrollUntilMs = 0;

export function markProgrammaticScroll(durationMs = 200): void {
  programmaticScrollUntilMs = Math.max(
    programmaticScrollUntilMs,
    Date.now() + durationMs,
  );
}

export function clearProgrammaticScroll(): void {
  programmaticScrollUntilMs = 0;
}

export function isProgrammaticScrollActive(): boolean {
  return Date.now() < programmaticScrollUntilMs;
}

export function computeBaseNavVisible(
  s: Pick<
    NavigationState,
    | "activeTab"
    | "tabContextStacks"
    | "tabLocalSubScreens"
    | "profileStack"
    | "commentsVideoId"
    | "storyViewerOpen"
    | "notificationsOpen"
  >,
): boolean {
  return (
    s.profileStack.length === 0 &&
    s.commentsVideoId === null &&
    !s.storyViewerOpen &&
    !s.notificationsOpen &&
    s.tabContextStacks[s.activeTab].length === 0 &&
    !s.tabLocalSubScreens[s.activeTab]
  );
}

export function computeIsNavVisible(
  s: Pick<
    NavigationState,
    | "activeTab"
    | "tabContextStacks"
    | "tabLocalSubScreens"
    | "profileStack"
    | "commentsVideoId"
    | "storyViewerOpen"
    | "notificationsOpen"
    | "isNavHiddenByScroll"
    | "isCreateFlowOpen"
  >,
): boolean {
  return (
    computeBaseNavVisible(s) &&
    (!s.isNavHiddenByScroll || s.isCreateFlowOpen)
  );
}

export const useNavigationStore = create<NavigationState>()((set, get) => {
  const setWithNav = (
    updater:
      | Partial<NavigationState>
      | ((state: NavigationState) => Partial<NavigationState> | NavigationState),
  ) => {
    set((prev) => {
      const patch = typeof updater === "function" ? updater(prev) : updater;
      if (patch === prev) return prev;
      const next = { ...prev, ...patch };
      return {
        ...next,
        isNavVisible: computeIsNavVisible(next),
      };
    });
  };

  return {
    activeTab: "home",
    tabHistory: ["home"],
    tabScrollPositions: { ...DEFAULT_SCROLLS },
    tabContextStacks: { ...DEFAULT_CONTEXT_STACKS },
    scrollToTopCounters: { ...DEFAULT_COUNTERS },

    tabLocalSubScreens: { ...DEFAULT_LOCAL_SUBSCREENS },
    tabLocalSubScreenDepths: { ...DEFAULT_LOCAL_DEPTHS },
    tabLocalBackHandlers: {},

    profileStack: [],
    commentsVideoId: null,
    storyViewerOpen: false,
    notificationsOpen: false,
    isNavHiddenByScroll: false,
    isCreateFlowOpen: false,
    isNavVisible: true,

    activeVideoId: null,
    feedScope: "foryou",
    feedScrollPosition: 0,
    videoPositions: {},
    isVideoPlaying: false,
    wasVideoPlayingBeforeLeave: false,

    selectTab: (tab, options) => {
      const state = get();
      const currentScroll =
        typeof window !== "undefined"
          ? window.scrollY
          : state.tabScrollPositions[state.activeTab];

      if (tab === state.activeTab) {
        const hasOpenLayers =
          state.commentsVideoId !== null ||
          state.profileStack.length > 0 ||
          state.notificationsOpen ||
          state.tabContextStacks[tab].length > 0;

        if (hasOpenLayers) {
          setWithNav((s) => ({
            commentsVideoId: null,
            profileStack: [],
            notificationsOpen: false,
            tabContextStacks: {
              ...s.tabContextStacks,
              [tab]:
                options?.clearTabStack === false ? s.tabContextStacks[tab] : [],
            },
            isNavHiddenByScroll: false,
            wasVideoPlayingBeforeLeave: false,
            isVideoPlaying: false,
          }));
        } else {
          setWithNav((s) => ({
            tabScrollPositions: {
              ...s.tabScrollPositions,
              [tab]: 0,
            },
            scrollToTopCounters: {
              ...s.scrollToTopCounters,
              [tab]: s.scrollToTopCounters[tab] + 1,
            },
            isNavHiddenByScroll: false,
          }));
        }
        return;
      }

      const leavingHasFeedVideo =
        state.isVideoPlaying &&
        state.profileStack.length === 0 &&
        !state.notificationsOpen;

      setWithNav((s) => {
        const nextHistory =
          s.tabHistory[s.tabHistory.length - 1] === tab
            ? s.tabHistory
            : [...s.tabHistory, tab];
        const returningToFeedVideo =
          s.tabContextStacks[tab].some((v) => v.type === "moment") &&
          s.wasVideoPlayingBeforeLeave;

        return {
          activeTab: tab,
          tabHistory: nextHistory,
          tabScrollPositions: {
            ...s.tabScrollPositions,
            [s.activeTab]: currentScroll,
          },
          tabContextStacks: options?.clearTabStack
            ? { ...s.tabContextStacks, [tab]: [] }
            : s.tabContextStacks,
          profileStack: [],
          commentsVideoId: null,
          notificationsOpen: false,
          isNavHiddenByScroll: false,
          wasVideoPlayingBeforeLeave: leavingHasFeedVideo
            ? true
            : s.wasVideoPlayingBeforeLeave,
          isVideoPlaying: returningToFeedVideo ? true : false,
        };
      });
    },

    saveTabScroll: (tab, scrollY) =>
      set((s) => {
        if (s.tabScrollPositions[tab] === scrollY) return s;
        return {
          tabScrollPositions: {
            ...s.tabScrollPositions,
            [tab]: scrollY,
          },
        };
      }),

    triggerScrollToTop: (tab) =>
      set((s) => ({
        tabScrollPositions: { ...s.tabScrollPositions, [tab]: 0 },
        scrollToTopCounters: {
          ...s.scrollToTopCounters,
          [tab]: s.scrollToTopCounters[tab] + 1,
        },
      })),

    setTabLocalSubScreen: (tab, open, options) =>
      setWithNav((s) => {
        const depth = open ? Math.max(1, options?.depth ?? 1) : 0;
        const prevOpen = s.tabLocalSubScreens[tab];
        const prevDepth = s.tabLocalSubScreenDepths[tab];
        const nextHandlers = { ...s.tabLocalBackHandlers };

        if (open && options?.onBack) {
          nextHandlers[tab] = options.onBack;
        } else if (!open) {
          delete nextHandlers[tab];
        }

        if (
          prevOpen === open &&
          prevDepth === depth &&
          nextHandlers[tab] === s.tabLocalBackHandlers[tab]
        ) {
          return s;
        }

        return {
          tabLocalSubScreens: {
            ...s.tabLocalSubScreens,
            [tab]: open,
          },
          tabLocalSubScreenDepths: {
            ...s.tabLocalSubScreenDepths,
            [tab]: depth,
          },
          tabLocalBackHandlers: nextHandlers,
          isNavHiddenByScroll: false,
        };
      }),

    pushTabContext: (view) =>
      setWithNav((s) => {
        const currentScroll =
          typeof window !== "undefined"
            ? window.scrollY
            : s.tabScrollPositions[s.activeTab];
        const currentStack = s.tabContextStacks[s.activeTab];
        const top = currentStack[currentStack.length - 1];
        const isDuplicate =
          top &&
          top.type === view.type &&
          ("id" in top ? top.id : undefined) ===
            ("id" in view ? view.id : undefined);
        if (isDuplicate) return s;

        const isPushingMoment = view.type === "moment";
        return {
          tabScrollPositions:
            currentStack.length === 0
              ? { ...s.tabScrollPositions, [s.activeTab]: currentScroll }
              : s.tabScrollPositions,
          tabContextStacks: {
            ...s.tabContextStacks,
            [s.activeTab]: [...currentStack, view],
          },
          profileStack: [],
          commentsVideoId: null,
          isNavHiddenByScroll: false,
          activeVideoId: isPushingMoment ? view.id : s.activeVideoId,
          isVideoPlaying: isPushingMoment ? true : false,
          wasVideoPlayingBeforeLeave:
            !isPushingMoment && s.isVideoPlaying
              ? true
              : s.wasVideoPlayingBeforeLeave,
        };
      }),

    popTabContext: () =>
      setWithNav((s) => {
        const currentStack = s.tabContextStacks[s.activeTab];
        if (currentStack.length === 0) return s;
        const nextStack = currentStack.slice(0, -1);
        const nextTop = nextStack[nextStack.length - 1];
        const returningToMoment = nextTop?.type === "moment";
        return {
          tabContextStacks: {
            ...s.tabContextStacks,
            [s.activeTab]: nextStack,
          },
          commentsVideoId: null,
          isNavHiddenByScroll: false,
          isVideoPlaying: returningToMoment && s.wasVideoPlayingBeforeLeave,
          wasVideoPlayingBeforeLeave: returningToMoment
            ? false
            : s.wasVideoPlayingBeforeLeave,
        };
      }),

    clearTabContext: (tab) =>
      setWithNav((s) => {
        const targetTab = tab ?? s.activeTab;
        return {
          tabContextStacks: {
            ...s.tabContextStacks,
            [targetTab]: [],
          },
          isNavHiddenByScroll: false,
        };
      }),

    openProfile: (creatorId) =>
      setWithNav((s) => {
        if (s.profileStack[s.profileStack.length - 1] === creatorId) return s;
        const shouldRememberPlaying =
          s.profileStack.length === 0
            ? s.isVideoPlaying
            : s.wasVideoPlayingBeforeLeave;
        return {
          profileStack: [...s.profileStack, creatorId],
          commentsVideoId: null,
          isNavHiddenByScroll: false,
          wasVideoPlayingBeforeLeave: shouldRememberPlaying,
          isVideoPlaying: false,
        };
      }),

    closeTopProfile: () =>
      setWithNav((s) => {
        if (s.profileStack.length === 0) return s;
        const nextProfiles = s.profileStack.slice(0, -1);
        const shouldResume =
          nextProfiles.length === 0 && s.wasVideoPlayingBeforeLeave;
        return {
          profileStack: nextProfiles,
          commentsVideoId: null,
          isNavHiddenByScroll: false,
          isVideoPlaying: shouldResume ? true : s.isVideoPlaying,
          wasVideoPlayingBeforeLeave: shouldResume
            ? false
            : s.wasVideoPlayingBeforeLeave,
        };
      }),

    closeAllProfiles: () =>
      setWithNav((s) => {
        const shouldResume =
          s.profileStack.length > 0 && s.wasVideoPlayingBeforeLeave;
        return {
          profileStack: [],
          commentsVideoId: null,
          isNavHiddenByScroll: false,
          isVideoPlaying: shouldResume ? true : s.isVideoPlaying,
          wasVideoPlayingBeforeLeave: shouldResume
            ? false
            : s.wasVideoPlayingBeforeLeave,
        };
      }),

    openComments: (videoId) =>
      setWithNav({ commentsVideoId: videoId, isNavHiddenByScroll: false }),

    closeComments: () =>
      setWithNav({ commentsVideoId: null, isNavHiddenByScroll: false }),

    setStoryViewerOpen: (open) =>
      setWithNav({ storyViewerOpen: open, isNavHiddenByScroll: false }),

    openNotifications: () =>
      setWithNav((s) => {
        if (s.notificationsOpen) return s;
        return {
          notificationsOpen: true,
          commentsVideoId: null,
          isNavHiddenByScroll: false,
          wasVideoPlayingBeforeLeave:
            s.isVideoPlaying || s.wasVideoPlayingBeforeLeave,
          isVideoPlaying: false,
        };
      }),

    closeNotifications: () =>
      setWithNav((s) => {
        if (!s.notificationsOpen) return s;
        const shouldResume =
          s.profileStack.length === 0 && s.wasVideoPlayingBeforeLeave;
        return {
          notificationsOpen: false,
          isNavHiddenByScroll: false,
          isVideoPlaying: shouldResume ? true : s.isVideoPlaying,
          wasVideoPlayingBeforeLeave: shouldResume
            ? false
            : s.wasVideoPlayingBeforeLeave,
        };
      }),

    setActiveVideo: (videoId, scope) =>
      set((s) => ({
        activeVideoId: videoId,
        feedScope: scope ?? s.feedScope,
      })),

    setFeedScrollPosition: (position) =>
      set({ feedScrollPosition: Math.max(0, position) }),

    setVideoPosition: (videoId, seconds) =>
      set((s) => ({
        videoPositions: {
          ...s.videoPositions,
          [videoId]: Math.max(0, seconds),
        },
      })),

    setVideoPlaying: (playing) => set({ isVideoPlaying: playing }),

    pauseFeedForNavigation: () =>
      set((s) => ({
        wasVideoPlayingBeforeLeave:
          s.isVideoPlaying || s.wasVideoPlayingBeforeLeave,
        isVideoPlaying: false,
      })),

    resumeFeedAfterReturn: () =>
      set((s) => ({
        isVideoPlaying: s.wasVideoPlayingBeforeLeave ? true : s.isVideoPlaying,
        wasVideoPlayingBeforeLeave: false,
      })),

    setNavHiddenByScroll: (hidden) =>
      setWithNav((s) => {
        const nextHidden = s.isCreateFlowOpen ? false : hidden;
        if (s.isNavHiddenByScroll === nextHidden) return s;
        return { isNavHiddenByScroll: nextHidden };
      }),

    setCreateFlowOpen: (open) =>
      setWithNav((s) => {
        const nextHidden = open ? false : s.isNavHiddenByScroll;
        if (
          s.isCreateFlowOpen === open &&
          s.isNavHiddenByScroll === nextHidden
        ) {
          return s;
        }
        return {
          isCreateFlowOpen: open,
          isNavHiddenByScroll: nextHidden,
        };
      }),

    closeTopLayer: () => {
      const s = get();

      // 1. Comments sheet closes first
      if (s.commentsVideoId !== null) {
        s.closeComments();
        return true;
      }

      // 2. Profile slide-in closes next
      if (s.profileStack.length > 0) {
        s.closeTopProfile();
        return true;
      }

      // 3. Notifications full-screen page closes next
      if (s.notificationsOpen) {
        s.closeNotifications();
        return true;
      }

      // 4. Any open context screen on the active tab closes next
      if (s.tabContextStacks[s.activeTab].length > 0) {
        s.popTabContext();
        return true;
      }

      // 4. Any open local sub-screen inside the active tab closes next
      if (s.tabLocalSubScreens[s.activeTab]) {
        const handler = s.tabLocalBackHandlers[s.activeTab];
        if (handler) {
          handler();
        } else {
          s.setTabLocalSubScreen(s.activeTab, false);
        }
        return true;
      }

      // 5. Return to previous tab (or Home) if not on Home root
      if (s.tabHistory.length > 1) {
        const nextHistory = s.tabHistory.slice(0, -1);
        const prevTab = nextHistory[nextHistory.length - 1] ?? "home";
        const currentScroll =
          typeof window !== "undefined"
            ? window.scrollY
            : s.tabScrollPositions[s.activeTab];
        const returningToMoment = s.tabContextStacks[prevTab].some(
          (v) => v.type === "moment",
        );

        setWithNav({
          activeTab: prevTab,
          tabHistory: nextHistory,
          tabScrollPositions: {
            ...s.tabScrollPositions,
            [s.activeTab]: currentScroll,
          },
          isNavHiddenByScroll: false,
          isVideoPlaying: returningToMoment && s.wasVideoPlayingBeforeLeave,
          wasVideoPlayingBeforeLeave: returningToMoment
            ? false
            : s.wasVideoPlayingBeforeLeave,
        });
        return true;
      }

      if (s.activeTab !== "home") {
        setWithNav({
          activeTab: "home",
          tabHistory: ["home"],
          isNavHiddenByScroll: false,
        });
        return true;
      }

      // At root Home feed with no overlays: allow browser/Android back to exit
      return false;
    },
  };
});
