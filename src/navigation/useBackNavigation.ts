import { useEffect, useRef } from "react";
import { useNavigationStore } from "@/store/useNavigationStore";
import { useUnmaskStore } from "@/store/useUnmaskStore";

function computeLayerDepth(): number {
  const unmask = useUnmaskStore.getState();
  if (unmask.appMode === "creator") {
    return 1 + Math.max(0, unmask.creatorScreenHistory.length - 1);
  }

  const s = useNavigationStore.getState();
  let depth = 0;
  if (s.tabHistory.length > 1) {
    depth += s.tabHistory.length - 1;
  } else if (s.activeTab !== "home") {
    depth += 1;
  }
  depth += s.tabLocalSubScreenDepths[s.activeTab] ?? 0;
  depth += s.tabContextStacks[s.activeTab].length;
  depth += s.profileStack.length;
  if (s.notificationsOpen) {
    depth += 1;
  }
  if (s.commentsVideoId !== null) {
    depth += 1;
  }
  if (unmask.momentComposerOpen) {
    depth += 1;
  }
  return depth;
}

/**
 * Coordinates Android hardware back button & browser back gesture with the app's layer stack:
 * Priority: comments sheet -> profile slide-in -> tab context view -> tab local sub-screen -> previous tab -> exit on Home.
 */
export function useBackNavigation() {
  const activeTab = useNavigationStore((s) => s.activeTab);
  const tabHistory = useNavigationStore((s) => s.tabHistory);
  const tabLocalSubScreenDepths = useNavigationStore(
    (s) => s.tabLocalSubScreenDepths,
  );
  const tabContextStacks = useNavigationStore((s) => s.tabContextStacks);
  const profileStack = useNavigationStore((s) => s.profileStack);
  const notificationsOpen = useNavigationStore((s) => s.notificationsOpen);
  const commentsVideoId = useNavigationStore((s) => s.commentsVideoId);
  const momentComposerOpen = useUnmaskStore((s) => s.momentComposerOpen);
  const appMode = useUnmaskStore((s) => s.appMode);
  const creatorScreenHistory = useUnmaskStore((s) => s.creatorScreenHistory);

  const browserDepthRef = useRef(0);
  const ignoreNextPopCountRef = useRef(0);

  // Sync window.history entries whenever navigation depth changes via UI actions
  useEffect(() => {
    const targetDepth = computeLayerDepth();
    const currentDepth = browserDepthRef.current;

    if (targetDepth > currentDepth) {
      const diff = targetDepth - currentDepth;
      for (let i = 0; i < diff; i += 1) {
        browserDepthRef.current += 1;
        window.history.pushState(
          { unmaskLayerDepth: browserDepthRef.current },
          "",
        );
      }
    } else if (targetDepth < currentDepth) {
      const diff = currentDepth - targetDepth;
      browserDepthRef.current = targetDepth;
      ignoreNextPopCountRef.current += diff;
      window.history.go(-diff);
    }
  }, [
    activeTab,
    tabHistory,
    tabLocalSubScreenDepths,
    tabContextStacks,
    profileStack,
    notificationsOpen,
    commentsVideoId,
    momentComposerOpen,
    appMode,
    creatorScreenHistory,
  ]);

  // Listen to browser / Android Back button popstate
  useEffect(() => {
    const onPopState = () => {
      if (ignoreNextPopCountRef.current > 0) {
        ignoreNextPopCountRef.current -= 1;
        return;
      }

      const unmask = useUnmaskStore.getState();
      if (unmask.momentComposerOpen) {
        const backEvent = new CustomEvent("unmask:moment-composer-back", {
          cancelable: true,
        });
        const allowed = window.dispatchEvent(backEvent);
        if (!allowed) return;
      }

      browserDepthRef.current = Math.max(0, browserDepthRef.current - 1);
      if (unmask.appMode === "creator") {
        if (unmask.creatorScreenHistory.length > 1) {
          unmask.popCreatorScreen();
        } else {
          unmask.setAppMode("user");
        }
        return;
      }

      useNavigationStore.getState().closeTopLayer();
    };

    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  // Pause active video when browser tab goes hidden, resume when visible
  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.hidden) {
        useNavigationStore.getState().pauseFeedForNavigation();
      } else {
        const s = useNavigationStore.getState();
        const hasMomentActive =
          s.tabContextStacks[s.activeTab].some((v) => v.type === "moment") &&
          s.profileStack.length === 0;
        if (hasMomentActive) {
          s.resumeFeedAfterReturn();
        }
      }
    };

    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => document.removeEventListener("visibilitychange", onVisibilityChange);
  }, []);
}
