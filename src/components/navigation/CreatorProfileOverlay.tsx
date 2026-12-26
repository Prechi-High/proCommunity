import { useCallback, useEffect, useRef, useState, type TouchEvent } from "react";
import { ArrowLeft, BadgeCheck } from "lucide-react";
import { CreatorProfileExperience } from "@/pages/ProfilePage";
import { loadPublicProfileCard } from "@/services/momentEngagementService";
import { useNavigationStore } from "@/store/useNavigationStore";
import { useUnmaskStore } from "@/store/useUnmaskStore";
import type { CreatorProfile } from "@/types/unmask";

const TRANSITION_MS = 280;

export function CreatorProfileOverlay() {
  const profileStack = useNavigationStore((s) => s.profileStack);
  const closeTopProfile = useNavigationStore((s) => s.closeTopProfile);
  const creators = useUnmaskStore((s) => s.creators);
  const profile = useUnmaskStore((s) => s.profile);

  const activeCreatorId =
    profileStack.length > 0 ? profileStack[profileStack.length - 1] : null;

  // Keep rendered briefly while animating out to the right
  const [renderedCreatorId, setRenderedCreatorId] = useState<string | null>(
    activeCreatorId,
  );
  const [isVisible, setIsVisible] = useState(false);
  const [dragX, setDragX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [loadedCreator, setLoadedCreator] = useState<CreatorProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);

  const edgeTouchRef = useRef<{
    active: boolean;
    lockedAxis: "x" | "y" | null;
    startX: number;
    startY: number;
    startTime: number;
  }>({
    active: false,
    lockedAxis: null,
    startX: 0,
    startY: 0,
    startTime: 0,
  });

  useEffect(() => {
    if (activeCreatorId) {
      setRenderedCreatorId(activeCreatorId);
      setDragX(0);
      setIsDragging(false);
      const raf = window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => {
          setIsVisible(true);
        });
      });
      return () => window.cancelAnimationFrame(raf);
    } else {
      setIsVisible(false);
      setDragX(0);
      setIsDragging(false);
      const timer = window.setTimeout(() => {
        setRenderedCreatorId(null);
      }, TRANSITION_MS);
      return () => window.clearTimeout(timer);
    }
  }, [activeCreatorId]);

  const handleClose = useCallback(() => {
    setIsVisible(false);
    setDragX(0);
    setIsDragging(false);
    window.setTimeout(() => {
      closeTopProfile();
    }, 220);
  }, [closeTopProfile]);

  // Left-edge iOS swipe-back gesture
  const handleTouchStart = (e: TouchEvent<HTMLDivElement>) => {
    if (e.touches.length !== 1) return;
    const touch = e.touches[0];
    if (touch.clientX > 36) return;
    edgeTouchRef.current = {
      active: true,
      lockedAxis: null,
      startX: touch.clientX,
      startY: touch.clientY,
      startTime: performance.now(),
    };
  };

  const handleTouchMove = (e: TouchEvent<HTMLDivElement>) => {
    const state = edgeTouchRef.current;
    if (!state.active || e.touches.length !== 1) return;
    const touch = e.touches[0];
    const dx = touch.clientX - state.startX;
    const dy = touch.clientY - state.startY;

    if (!state.lockedAxis) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      if (Math.abs(dx) > Math.abs(dy) && dx > 0) {
        state.lockedAxis = "x";
        setIsDragging(true);
      } else {
        state.lockedAxis = "y";
        state.active = false;
        return;
      }
    }

    if (state.lockedAxis === "x") {
      setDragX(Math.max(0, dx));
    }
  };

  const handleTouchEnd = () => {
    const state = edgeTouchRef.current;
    if (!state.active) return;
    state.active = false;
    setIsDragging(false);

    if (state.lockedAxis === "x") {
      const elapsed = Math.max(1, performance.now() - state.startTime);
      const velocity = dragX / elapsed; // px per ms
      if (dragX > 96 || (dragX > 44 && velocity > 0.35)) {
        handleClose();
      } else {
        setDragX(0);
      }
    }
  };

  useEffect(() => {
    if (!renderedCreatorId || renderedCreatorId === profile.id) {
      setLoadedCreator(null);
      setProfileLoading(false);
      return;
    }
    if (creators.some((item) => item.id === renderedCreatorId)) {
      setLoadedCreator(null);
      setProfileLoading(false);
      return;
    }
    let cancelled = false;
    setProfileLoading(true);
    void loadPublicProfileCard(renderedCreatorId).then((card) => {
      if (cancelled) return;
      setProfileLoading(false);
      if (!card) return;
      setLoadedCreator({
        id: card.id,
        name: card.name,
        handle: card.handle,
        avatar: card.avatar,
        headline: card.headline,
        skinContext: "",
        location: "",
        circleIds: [],
        insights: {
          peopleReached: 0,
          engagedPeople: 0,
          routineParticipants: 0,
          journeyInteractions: 0,
          commonSkinContext: "",
        },
      });
    }).catch(() => {
      if (!cancelled) setProfileLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [creators, profile.id, renderedCreatorId]);

  if (!renderedCreatorId) return null;

  const isSelf = renderedCreatorId === profile.id;
  const creator = creators.find((c) => c.id === renderedCreatorId) ?? (loadedCreator?.id === renderedCreatorId ? loadedCreator : undefined);
  const headerName = isSelf
    ? profile.displayName
    : (creator?.name ?? "Creator Profile");
  const headerHandle = isSelf ? profile.handle : creator?.handle;

  const dragProgress =
    typeof window !== "undefined" && window.innerWidth > 0
      ? Math.min(1, dragX / window.innerWidth)
      : 0;
  const backdropOpacity = isVisible ? Math.max(0, 0.35 * (1 - dragProgress)) : 0;

  return (
    <div
      className="fixed inset-0 z-[45] pointer-events-auto"
      role="dialog"
      aria-modal="true"
      aria-label={`${headerName} profile`}
    >
      {/* Dimmed backdrop behind slide-in panel */}
      <div
        aria-hidden="true"
        onClick={handleClose}
        style={{
          opacity: backdropOpacity,
          transition: isDragging
            ? "none"
            : `opacity ${TRANSITION_MS}ms cubic-bezier(0.22, 1, 0.36, 1)`,
        }}
        className="absolute inset-0 bg-black"
      />

      {/* Full-screen Slide-in Panel from the Right */}
      <div
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchEnd}
        style={{
          transform: isVisible
            ? `translate3d(${dragX}px, 0, 0)`
            : "translate3d(100%, 0, 0)",
          transition: isDragging
            ? "none"
            : `transform ${TRANSITION_MS}ms cubic-bezier(0.22, 1, 0.36, 1)`,
          willChange: "transform",
        }}
        className="relative h-full w-full bg-[#FFFFFF] dark:bg-[#0A0607] text-[#111111] dark:text-[#F5F3F2] overflow-y-auto overscroll-y-contain shadow-2xl"
      >
        {/* Subtle Left-Edge Swipe Indicator Strip (iOS edge-back affordance) */}
        <div
          aria-hidden="true"
          className="fixed left-0 top-0 bottom-0 w-3 z-40 pointer-events-none"
        />

        {/* Clear Sticky Header with Top-Left Back Arrow & Creator Name */}
        <header className="sticky top-0 z-30 h-[56px] px-3 sm:px-6 flex items-center gap-2.5 bg-[#FFFFFF]/95 dark:bg-[#0A0607]/95 backdrop-blur-md border-b border-[#E8E7E5] dark:border-[#261C1F]">
          <button
            type="button"
            onClick={handleClose}
            aria-label="Back"
            className="w-11 h-11 rounded-full flex items-center justify-center text-[#111111] dark:text-[#F5F3F2] hover:bg-[#F9F8F7] dark:hover:bg-[#1B1316] transition-colors cursor-pointer shrink-0"
          >
            <ArrowLeft size={21} />
          </button>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <h1 className="text-[16px] font-bold tracking-tight text-[#111111] dark:text-[#F5F3F2] truncate">
                {headerName}
              </h1>
              <BadgeCheck
                size={15}
                className="text-white fill-[#690719] dark:fill-[#7A0B20] dark:text-[#F5F3F2] shrink-0"
              />
            </div>
            {headerHandle ? (
              <p className="text-[11.5px] text-[#6B6B6B] dark:text-[#A8A1A2] truncate leading-tight">
                @{headerHandle}
              </p>
            ) : null}
          </div>
        </header>

        <div className="w-full max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-10 pt-5 pb-16">
          {isSelf ? (
            <CreatorProfileExperience mode="self" onBack={handleClose} />
          ) : creator ? (
            <CreatorProfileExperience
              mode="creator"
              creator={creator}
              onBack={handleClose}
            />
          ) : profileLoading ? (
            <p className="py-16 text-center text-[14px] text-[#6B6B6B]">Loading profile…</p>
          ) : (
            <div className="py-16 text-center space-y-2">
              <p className="text-[16px] font-semibold">Creator not found</p>
              <button
                type="button"
                onClick={handleClose}
                className="min-h-[44px] px-5 rounded-full bg-[#690719] text-white text-[13px] font-semibold cursor-pointer"
              >
                Go Back
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
