import { useEffect, useRef } from "react";
import { ContextViewRenderer } from "@/components/views/ContextViews";
import { DiscoverPage } from "@/pages/DiscoverPage";
import { HomePage } from "@/pages/HomePage";
import { ProfilePage } from "@/pages/ProfilePage";
import { RitualPage } from "@/pages/RitualPage";
import {
  markProgrammaticScroll,
  useNavigationStore,
} from "@/store/useNavigationStore";
import type { MainRoute } from "@/types/unmask";

const TABS: MainRoute[] = ["home", "discover", "ritual", "profile"];

function renderTabPage(tab: MainRoute) {
  switch (tab) {
    case "home":
      return <HomePage />;
    case "discover":
      return <DiscoverPage />;
    case "ritual":
      return <RitualPage />;
    case "profile":
      return <ProfilePage />;
  }
}

/**
 * Keeps all 4 primary tabs mounted so switching between tabs preserves content,
 * loaded media, and scroll positions without reloading feeds. Also preserves
 * open context views (such as the vertical Moment video feed) per tab.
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

  return (
    <>
      {TABS.map((tab) => {
        const isActiveTab = activeTab === tab;
        const stack = tabContextStacks[tab];
        const topContext = stack.length > 0 ? stack[stack.length - 1] : null;

        return (
          <div
            key={tab}
            aria-hidden={!isActiveTab}
            className={isActiveTab ? "block" : "hidden"}
          >
            {/* Keep root tab page mounted even while a context screen (like Moment video feed) is open */}
            <div className={topContext ? "hidden" : "block"}>
              {renderTabPage(tab)}
            </div>

            {topContext ? (
              <div className="unmask-screen-fade-in">
                <ContextViewRenderer view={topContext} />
              </div>
            ) : null}
          </div>
        );
      })}
    </>
  );
}
