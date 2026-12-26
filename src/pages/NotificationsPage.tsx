import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type TouchEvent,
} from "react";
import { ArrowLeft, Bell, Loader2 } from "lucide-react";
import { NotificationGroupHeading } from "@/components/notifications/NotificationGroupHeading";
import { NotificationListItem } from "@/components/notifications/NotificationListItem";
import { useNavigationStore } from "@/store/useNavigationStore";
import { useUnmaskStore } from "@/store/useUnmaskStore";
import type { UpdateNotification } from "@/types/unmask";

const TRANSITION_MS = 280;
const EDGE_SWIPE_ZONE_PX = 36;
const PULL_THRESHOLD_PX = 54;
const MAX_PULL_PX = 88;
const REFRESH_DURATION_MS = 650;

export function NotificationsPage() {
  const notificationsOpen = useNavigationStore((s) => s.notificationsOpen);
  const closeNotifications = useNavigationStore((s) => s.closeNotifications);

  const updates = useUnmaskStore((s) => s.updates);
  const unreadCount = useUnmaskStore((s) => s.unreadCount);
  const markAllNotificationsRead = useUnmaskStore(
    (s) => s.markAllNotificationsRead,
  );
  const markNotificationRead = useUnmaskStore((s) => s.markNotificationRead);
  const refreshNotifications = useUnmaskStore((s) => s.refreshNotifications);
  const navigateContext = useUnmaskStore((s) => s.navigateContext);
  const setRoute = useUnmaskStore((s) => s.setRoute);

  const [isRendered, setIsRendered] = useState(notificationsOpen);
  const [isVisible, setIsVisible] = useState(false);
  const [dragX, setDragX] = useState(0);
  const [isDraggingEdge, setIsDraggingEdge] = useState(false);
  const [pullDistance, setPullDistance] = useState(0);
  const [isPulling, setIsPulling] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const panelRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const refreshTimerRef = useRef<number | null>(null);
  const closeTimerRef = useRef<number | null>(null);

  const touchStateRef = useRef<{
    active: boolean;
    mode: "edge-x" | "pull-y" | "scroll" | null;
    canEdgeSwipe: boolean;
    canPullRefresh: boolean;
    startX: number;
    startY: number;
    startTime: number;
  }>({
    active: false,
    mode: null,
    canEdgeSwipe: false,
    canPullRefresh: false,
    startX: 0,
    startY: 0,
    startTime: 0,
  });

  useEffect(() => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }

    if (notificationsOpen) {
      setIsRendered(true);
      setDragX(0);
      setIsDraggingEdge(false);
      setPullDistance(0);
      setIsPulling(false);

      let raf1 = 0;
      let raf2 = 0;
      raf1 = window.requestAnimationFrame(() => {
        raf2 = window.requestAnimationFrame(() => {
          setIsVisible(true);
        });
      });

      return () => {
        window.cancelAnimationFrame(raf1);
        window.cancelAnimationFrame(raf2);
      };
    }

    setIsVisible(false);
    setDragX(0);
    setIsDraggingEdge(false);
    setPullDistance(0);
    setIsPulling(false);

    closeTimerRef.current = window.setTimeout(() => {
      setIsRendered(false);
      closeTimerRef.current = null;
    }, TRANSITION_MS);

    return () => {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
    };
  }, [notificationsOpen]);

  useEffect(() => {
    return () => {
      if (refreshTimerRef.current !== null) {
        window.clearTimeout(refreshTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (notificationsOpen) refreshNotifications();
  }, [notificationsOpen, refreshNotifications]);

  const handleClose = useCallback(() => {
    setIsVisible(false);
    setDragX(0);
    setIsDraggingEdge(false);
    window.setTimeout(() => {
      closeNotifications();
    }, 220);
  }, [closeNotifications]);

  const triggerRefresh = useCallback(() => {
    if (isRefreshing) return;
    setIsRefreshing(true);
    setPullDistance(0);
    setIsPulling(false);

    if (refreshTimerRef.current !== null) {
      window.clearTimeout(refreshTimerRef.current);
    }
    refreshTimerRef.current = window.setTimeout(() => {
      refreshNotifications();
      setIsRefreshing(false);
      refreshTimerRef.current = null;
    }, REFRESH_DURATION_MS);
  }, [isRefreshing, refreshNotifications]);

  const handleTouchStart = (e: TouchEvent<HTMLDivElement>) => {
    if (e.touches.length !== 1) return;
    const touch = e.touches[0];
    const panelLeft = panelRef.current?.getBoundingClientRect().left ?? 0;
    const localX = touch.clientX - panelLeft;
    const scrollTop = scrollRef.current?.scrollTop ?? 0;

    touchStateRef.current = {
      active: true,
      mode: null,
      canEdgeSwipe: localX <= EDGE_SWIPE_ZONE_PX,
      canPullRefresh: scrollTop <= 1 && !isRefreshing,
      startX: touch.clientX,
      startY: touch.clientY,
      startTime: performance.now(),
    };
  };

  const handleTouchMove = (e: TouchEvent<HTMLDivElement>) => {
    const state = touchStateRef.current;
    if (!state.active || e.touches.length !== 1) return;

    const touch = e.touches[0];
    const dx = touch.clientX - state.startX;
    const dy = touch.clientY - state.startY;

    if (!state.mode) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;

      if (state.canEdgeSwipe && Math.abs(dx) > Math.abs(dy) && dx > 0) {
        state.mode = "edge-x";
        setIsDraggingEdge(true);
      } else if (
        state.canPullRefresh &&
        Math.abs(dy) > Math.abs(dx) &&
        dy > 0 &&
        (scrollRef.current?.scrollTop ?? 0) <= 1
      ) {
        state.mode = "pull-y";
        setIsPulling(true);
      } else {
        state.mode = "scroll";
        state.active = false;
        return;
      }
    }

    if (state.mode === "edge-x") {
      setDragX(Math.max(0, dx));
    } else if (state.mode === "pull-y") {
      const damped = Math.min(MAX_PULL_PX, Math.max(0, Math.round(dy * 0.45)));
      setPullDistance(damped);
    }
  };

  const handleTouchEnd = () => {
    const state = touchStateRef.current;
    if (!state.active) return;
    state.active = false;

    if (state.mode === "edge-x") {
      setIsDraggingEdge(false);
      const elapsed = Math.max(1, performance.now() - state.startTime);
      const velocity = dragX / elapsed;
      if (dragX > 92 || (dragX > 44 && velocity > 0.35)) {
        handleClose();
      } else {
        setDragX(0);
      }
    } else if (state.mode === "pull-y") {
      setIsPulling(false);
      if (pullDistance >= PULL_THRESHOLD_PX) {
        triggerRefresh();
      } else {
        setPullDistance(0);
      }
    }
  };

  const handleSelectItem = useCallback(
    (item: UpdateNotification) => {
      markNotificationRead(item.id);
      closeNotifications();
      if (item.targetContext) {
        navigateContext(item.targetContext);
      } else if (item.targetRoute) {
        setRoute(item.targetRoute);
      }
    },
    [closeNotifications, markNotificationRead, navigateContext, setRoute],
  );

  const newUpdates = useMemo(
    () => updates.filter((item) => item.unread),
    [updates],
  );
  const earlierUpdates = useMemo(
    () => updates.filter((item) => !item.unread),
    [updates],
  );

  if (!isRendered) return null;

  const panelWidth =
    panelRef.current?.offsetWidth ??
    (typeof window !== "undefined" ? window.innerWidth : 390);
  const dragProgress = panelWidth > 0 ? Math.min(1, dragX / panelWidth) : 0;
  const scrimOpacity = isVisible ? Math.max(0, 0.28 * (1 - dragProgress)) : 0;
  const pullIndicatorHeight = isRefreshing ? 52 : pullDistance;

  return (
    <div
      className="fixed inset-0 lg:left-64 xl:left-72 z-[45] lg:z-30 pointer-events-auto"
      role="region"
      aria-label="Notifications"
    >
      {/* Subtle scrim on mobile while sliding in */}
      <div
        aria-hidden="true"
        onClick={handleClose}
        style={{
          opacity: scrimOpacity,
          transition: isDraggingEdge
            ? "none"
            : `opacity ${TRANSITION_MS}ms cubic-bezier(0.22, 1, 0.36, 1)`,
        }}
        className="lg:hidden absolute inset-0 bg-black"
      />

      {/* Full-Screen Pushed Surface (or Main Column on Desktop) */}
      <div
        ref={panelRef}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchEnd}
        style={{
          transform: isVisible
            ? `translate3d(${dragX}px, 0, 0)`
            : "translate3d(100%, 0, 0)",
          transition: isDraggingEdge
            ? "none"
            : `transform ${TRANSITION_MS}ms cubic-bezier(0.22, 1, 0.36, 1)`,
          willChange: "transform",
        }}
        className="relative h-full w-full flex flex-col bg-[#FFFFFF] dark:bg-[#0A0607] text-[#111111] dark:text-[#F5F3F2] shadow-2xl lg:shadow-none"
      >
        {/* Left-edge swipe touch zone affordance */}
        <div
          aria-hidden="true"
          className="fixed left-0 top-0 bottom-0 w-3 z-40 pointer-events-none"
        />

        {/* Header: Back arrow left, Title center/left, Mark all read right */}
        <header className="shrink-0 h-[56px] px-2 sm:px-6 lg:px-10 bg-[#FFFFFF]/95 dark:bg-[#0A0607]/95 backdrop-blur-md border-b border-[#E8E7E5] dark:border-[#261C1F] flex items-center justify-between gap-2">
          <div className="w-full max-w-[780px] mx-auto flex items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 min-w-0">
              <button
                type="button"
                onClick={handleClose}
                aria-label="Go back"
                className="w-11 h-11 rounded-full flex items-center justify-center text-[#111111] dark:text-[#F5F3F2] hover:bg-[#F9F8F7] dark:hover:bg-[#1B1316] transition-colors cursor-pointer shrink-0"
              >
                <ArrowLeft size={21} />
              </button>
              <h1 className="text-[17px] font-bold tracking-tight text-[#111111] dark:text-[#F5F3F2]">
                Notifications
              </h1>
            </div>

            <button
              type="button"
              onClick={markAllNotificationsRead}
              disabled={unreadCount === 0}
              className={`min-h-[40px] px-2.5 rounded-full text-[13px] font-semibold transition-colors shrink-0 ${
                unreadCount > 0
                  ? "text-[#690719] dark:text-[#D1687A] hover:bg-[#F9F8F7] dark:hover:bg-[#1B1316] cursor-pointer"
                  : "text-[#6B6B6B]/45 dark:text-[#A8A1A2]/40 cursor-default"
              }`}
            >
              Mark all read
            </button>
          </div>
        </header>

        {/* Scrollable Notification Feed with Pull-to-Refresh */}
        <div
          ref={scrollRef}
          className="flex-1 overflow-y-auto overscroll-y-contain"
        >
          <div className="w-full max-w-[780px] mx-auto pb-12">
            {/* Pull-to-Refresh Indicator */}
            <div
              aria-live="polite"
              style={{
                height: `${pullIndicatorHeight}px`,
                transition: isPulling
                  ? "none"
                  : "height 220ms cubic-bezier(0.22, 1, 0.36, 1)",
              }}
              className="overflow-hidden flex items-center justify-center gap-2 text-[12px] font-medium text-[#6B6B6B] dark:text-[#A8A1A2]"
            >
              {pullIndicatorHeight > 12 ? (
                <>
                  <Loader2
                    size={16}
                    className={
                      isRefreshing
                        ? "animate-spin text-[#690719] dark:text-[#D1687A]"
                        : "text-[#6B6B6B] dark:text-[#A8A1A2]"
                    }
                    style={
                      !isRefreshing
                        ? { transform: `rotate(${pullDistance * 4}deg)` }
                        : undefined
                    }
                  />
                  <span>
                    {isRefreshing
                      ? "Checking for updates..."
                      : pullDistance >= PULL_THRESHOLD_PX
                        ? "Release to refresh"
                        : "Pull to refresh"}
                  </span>
                </>
              ) : null}
            </div>

            {updates.length === 0 ? (
              <div className="px-6 py-20 flex flex-col items-center justify-center text-center">
                <div className="w-14 h-14 rounded-full bg-[#F9F8F7] dark:bg-[#120C0E] border border-[#E8E7E5] dark:border-[#261C1F] flex items-center justify-center mb-4">
                  <Bell
                    size={24}
                    className="text-[#690719] dark:text-[#D1687A]"
                  />
                </div>
                <h2 className="text-[17px] font-bold text-[#111111] dark:text-[#F5F3F2] mb-1.5">
                  You&apos;re all caught up
                </h2>
                <p className="text-[14px] text-[#6B6B6B] dark:text-[#A8A1A2] max-w-[300px] leading-relaxed mb-6">
                  Replies to your skincare questions, Circle momentum, and
                  product updates will appear here.
                </p>
                <button
                  type="button"
                  onClick={handleClose}
                  className="min-h-[42px] px-5 rounded-full bg-[#F9F8F7] dark:bg-[#120C0E] border border-[#E8E7E5] dark:border-[#261C1F] text-[13px] font-semibold text-[#111111] dark:text-[#F5F3F2] hover:bg-[#F3F1EF] dark:hover:bg-[#1B1316] transition-colors cursor-pointer"
                >
                  Back to feed
                </button>
              </div>
            ) : (
              <div>
                {newUpdates.length > 0 ? (
                  <section aria-label="New notifications">
                    <NotificationGroupHeading
                      title="New"
                      count={newUpdates.length}
                    />
                    <div className="divide-y divide-[#E8E7E5] dark:divide-[#261C1F] border-b border-[#E8E7E5] dark:border-[#261C1F]">
                      {newUpdates.map((item) => (
                        <NotificationListItem
                          key={item.id}
                          item={item}
                          onSelect={handleSelectItem}
                        />
                      ))}
                    </div>
                  </section>
                ) : null}

                {earlierUpdates.length > 0 ? (
                  <section aria-label="Earlier notifications">
                    <NotificationGroupHeading
                      title="Earlier"
                      count={earlierUpdates.length}
                    />
                    <div className="divide-y divide-[#E8E7E5] dark:divide-[#261C1F] border-b border-[#E8E7E5] dark:border-[#261C1F]">
                      {earlierUpdates.map((item) => (
                        <NotificationListItem
                          key={item.id}
                          item={item}
                          onSelect={handleSelectItem}
                        />
                      ))}
                    </div>
                  </section>
                ) : null}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
