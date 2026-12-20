import { Suspense, lazy, useEffect, useRef } from "react";
import { ContextViewRenderer } from "@/components/views/ContextViews";
import { HomePage } from "@/pages/HomePage";

const DiscoverPage = lazy(() => import("@/pages/DiscoverPage").then((m) => ({ default: m.DiscoverPage })));
const ProfilePage = lazy(() => import("@/pages/ProfilePage").then((m) => ({ default: m.ProfilePage })));
const RoutinePage = lazy(() => import("@/pages/RoutinePage").then((m) => ({ default: m.RoutinePage })));
import {
  markProgrammaticScroll,
  useNavigationStore,
} from "@/store/useNavigationStore";
import type { MainRoute } from "@/types/unmask";

const TABS: MainRoute[] = ["home", "discover", "routine", "profile"];

function renderTabPage(tab: MainRoute) {
  switch (tab) {
    case "home":
      return <HomePage />;
    case "discover":
      return <DiscoverPage />;
    case "routine":
      return <RoutinePage />;
    case "profile":
      return <ProfilePage />;
  }
}

/**
 * Renders only the active primary tab. This prevents an empty/partially hydrated
 * secondary screen from crashing the entire application before it is visited.
 */
export function KeepAliveTabs() {
  const activeTab = useNavigationStore((s) => s.activeTab);
  const tabContextStacks = useNavigationStore((s) => s.tabContextStacks);
  const scrollToTopCounters = useNavigationStore((s) => s.scrollToTopCounters);
  const saveTabScroll = useNavigationStore((s) => s.saveTabScroll);

  const prevTabRef = useRef<MainRoute>(activeTab);
  const prevTopContextCountRef = useRef<number>(
    tabContextStacks[activeTab].length,
  );
  const prevScrollCountersRef = useRef(scrollToTopCounters);

  // Track window scroll continuously for the active root tab (when no context view covers it)
  useEffect(() => {
    const onScroll = () => {
      const state = useNavigationStore.getState();
      if (
        state.tabContextStacks[state.activeTab].length === 0 &&
        state.profileStack.length === 0
      ) {
        saveTabScroll(state.activeTab, window.scrollY);
      }
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [saveTabScroll]);

  // Restore saved scroll position when switching tabs or popping back from a context view
  useEffect(() => {
    const currentStackLen = tabContextStacks[activeTab].length;
    const switchedTab = prevTabRef.current !== activeTab;
    const poppedBackToRoot =
      prevTopContextCountRef.current > 0 && currentStackLen === 0;

    if (switchedTab || poppedBackToRoot) {
      const targetY =
        currentStackLen === 0
          ? useNavigationStore.getState().tabScrollPositions[activeTab]
          : 0;
      markProgrammaticScroll(240);
      window.requestAnimationFrame(() => {
        markProgrammaticScroll(140);
        window.scrollTo({ top: targetY, behavior: "auto" });
      });
    }

    prevTabRef.current = activeTab;
    prevTopContextCountRef.current = currentStackLen;
  }, [activeTab, tabContextStacks]);

  // Smooth scroll to top when user taps the already-active tab
  useEffect(() => {
    const prevCount = prevScrollCountersRef.current[activeTab];
    const nextCount = scrollToTopCounters[activeTab];
    if (nextCount > prevCount) {
      markProgrammaticScroll(600);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
    prevScrollCountersRef.current = scrollToTopCounters;
  }, [activeTab, scrollToTopCounters]);

  const stack = tabContextStacks[activeTab];
  const topContext = stack.length > 0 ? stack[stack.length - 1] : null;

  return (
    <>
      <div aria-hidden={false} className="block">
        <div className={topContext ? "hidden" : "block"}>
          <Suspense fallback={<div className="min-h-[60vh] animate-pulse rounded-3xl bg-black/[0.03] dark:bg-white/[0.04]" />}>{renderTabPage(activeTab)}</Suspense>
        </div>

        {topContext ? (
          <div className="unmask-screen-fade-in">
            <ContextViewRenderer view={topContext} />
          </div>
        ) : null}
      </div>
    </>
  );
}
