import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowLeft, ChevronRight, Plus } from "lucide-react";
import { LiveRoutineShelf } from "@/components/motion";
import { CreateRoutineFlow } from "@/components/routine/CreateRoutineFlow";
import { RoutineDetail, type DetailTab } from "@/components/routine/RoutineDetail";
import { RoutineHome } from "@/components/routine/RoutineHome";
import { RoutineTracker } from "@/components/routine/RoutineTracker";
import { FlowScreen, Skeleton, refreshStoreRoutines } from "@/components/routine/routineUi";
import { EmptyState, SafeImage, VerifiedShelfIndicator } from "@/components/ui/Primitives";
import { replacePath } from "@/navigation/useDeepLinks";
import { listRoutineMeta, routineErrorMessage, type RoutineMeta } from "@/services/routineLifecycleService";
import { routineDayProgressPercent } from "@/services/routineSchedule";
import { useNavigationStore } from "@/store/useNavigationStore";
import { useRoutineViewStore } from "@/store/useRoutineViewStore";
import { useUnmaskStore } from "@/store/useUnmaskStore";

type RoutineViewMode = "hub" | "detail" | "shelf" | "insights";

export function RoutinePage() {
  const profile = useUnmaskStore((s) => s.profile);
  const routines = useUnmaskStore((s) => s.routines);
  const shelf = useUnmaskStore((s) => s.shelf);
  const journeys = useUnmaskStore((s) => s.journeys);
  const toggleShelfVerification = useUnmaskStore((s) => s.toggleShelfVerification);
  const openAddShelfModal = useUnmaskStore((s) => s.openAddShelfModal);
  const setCreateRoutineModalOpen = useUnmaskStore((s) => s.setCreateRoutineModalOpen);
  const setJourneyEntryOpen = useUnmaskStore((s) => s.setJourneyEntryOpen);
  const routineNavTick = useUnmaskStore((s) => s.routineNavTick);
  const navigateContext = useUnmaskStore((s) => s.navigateContext);
  const addJourney = useUnmaskStore((s) => s.addJourney);
  const activeTab = useNavigationStore((s) => s.activeTab);
  const hasContext = useNavigationStore((s) => s.tabContextStacks.routine.length > 0);
  const setTabLocalSubScreen = useNavigationStore((s) => s.setTabLocalSubScreen);
  const target = useRoutineViewStore((s) => s.target);
  const clearTarget = useRoutineViewStore((s) => s.clearTarget);

  const myRoutines = useMemo(() => routines.filter((r) => r.creatorId === profile.id), [routines, profile.id]);
  const myJourneys = useMemo(() => journeys.filter((j) => j.authorId === profile.id), [journeys, profile.id]);
  const activeRoutines = useMemo(() => myRoutines.filter((r) => r.status === "active"), [myRoutines]);

  const [viewMode, setViewMode] = useState<RoutineViewMode>("hub");
  const [selectedRoutineId, setSelectedRoutineId] = useState<string | null>(null);
  const [detailTab, setDetailTab] = useState<DetailTab>("overview");
  const [trackingId, setTrackingId] = useState<string | null>(null);
  const [openingCheckIn, setOpeningCheckIn] = useState(false);
  const [meta, setMeta] = useState<Map<string, RoutineMeta>>(new Map());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const selectedRoutine = myRoutines.find((r) => r.id === selectedRoutineId);
  const trackingRoutine = myRoutines.find((r) => r.id === trackingId);

  const loadMeta = useCallback(async () => {
    if (!profile.id) {
      setLoading(false);
      return;
    }
    setError(null);
    try {
      setMeta(await listRoutineMeta(profile.id));
    } catch (err) {
      setError(routineErrorMessage(err, "Could not load your routines."));
    } finally {
      setLoading(false);
    }
  }, [profile.id]);

  useEffect(() => {
    void loadMeta();
  }, [loadMeta, routines]);

  useEffect(() => {
    if (routineNavTick > 0) setViewMode("hub");
  }, [routineNavTick]);

  useEffect(() => {
    if (!target || !myRoutines.some((r) => r.id === target.routineId)) return;
    setSelectedRoutineId(target.routineId);
    setDetailTab(target.tab ?? "overview");
    setViewMode("detail");
    if (target.checkIn) setTrackingId(target.routineId);
    clearTarget();
  }, [target, myRoutines, clearTarget]);

  useEffect(() => {
    setTabLocalSubScreen("routine", viewMode !== "hub", {
      depth: viewMode === "hub" ? 0 : 1,
      onBack: () => setViewMode("hub"),
    });
  }, [viewMode, setTabLocalSubScreen]);

  useEffect(() => {
    if (activeTab !== "routine" || hasContext || target) return;
    const base = viewMode === "detail" && selectedRoutineId ? `/my-routine/routine/${selectedRoutineId}` : "/my-routine";
    if (trackingId) replacePath(`/my-routine/routine/${trackingId}/check-in`);
    else if (viewMode === "detail" && detailTab === "progress") replacePath(`${base}/progress`);
    else replacePath(base);
  }, [activeTab, hasContext, target, viewMode, selectedRoutineId, detailTab, trackingId]);

  const computeRoutineProgressPct = (routine: (typeof myRoutines)[number]) =>
    routineDayProgressPercent(routine.dayCount, routine.totalDays ?? 30, routine.status);

  const openRoutine = (routineId: string) => {
    setSelectedRoutineId(routineId);
    setDetailTab("overview");
    setViewMode("detail");
    window.scrollTo({ top: 0 });
  };

  const startCheckIn = async (routineId: string) => {
    setError(null);
    setOpeningCheckIn(true);
    try {
      await refreshStoreRoutines();
      setTrackingId(routineId);
    } catch (err) {
      setError(routineErrorMessage(err, "Could not open today's routine."));
    } finally {
      setOpeningCheckIn(false);
    }
  };

  const openCircle = (circleId: string) => {
    setTrackingId(null);
    navigateContext({ type: "circle", id: circleId });
  };

  const tracker = openingCheckIn ? (
    <FlowScreen title="Today's routine" onClose={() => setOpeningCheckIn(false)}>
      <Skeleton />
      <Skeleton />
    </FlowScreen>
  ) : trackingRoutine ? (
    <RoutineTracker
      routine={trackingRoutine}
      meta={meta.get(trackingRoutine.id)}
      onClose={() => setTrackingId(null)}
      onOpenCircle={openCircle}
    />
  ) : null;

  if (viewMode === "shelf") {
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setViewMode("hub")}
              aria-label="Back to Routine Hub"
              className="w-11 h-11 rounded-full bg-[#F9F2F2] dark:bg-[#1B1316] border border-[#EFE2E2] dark:border-[#261C1F] flex items-center justify-center text-[#22070B] dark:text-[#F5F3F2] cursor-pointer"
            >
              <ArrowLeft size={18} />
            </button>
            <div>
              <h1 className="font-editorial text-[28px] font-bold text-[#22070B] dark:text-[#F5F3F2] leading-tight">
                Your Shelf
              </h1>
              <p className="text-[13px] text-[#6B575A] dark:text-[#A8A1A2] tabular-nums">
                {shelf.length} products owned and tracked
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => openAddShelfModal()}
            className="min-h-[44px] px-4 py-2 rounded-full bg-[#690719] dark:bg-[#7A0B20] dark:hover:bg-[#8F122A] text-white dark:text-[#F5F3F2] text-[13px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            <Plus size={16} />
            <span>Add product to Shelf</span>
          </button>
        </div>

        <div className="rounded-[20px] bg-[#FAF2F2] dark:bg-[#120C0E] border border-[#EFE2E2] dark:border-[#261C1F] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-[15px] font-semibold text-[#22070B] dark:text-[#F5F3F2]">
              Show Your Shelf
            </p>
            <p className="text-[13px] text-[#6B575A] dark:text-[#A8A1A2]">
              All the products you own and use. When you create a routine, you choose the products you are currently using from your Shelf.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setCreateRoutineModalOpen(true)}
            className="min-h-[40px] px-4 py-2 rounded-full border border-[#690719] dark:border-[#2C2023] dark:bg-[#1B1316] dark:hover:bg-[#241A1D] text-[#690719] dark:text-[#F5F3F2] text-[13px] font-semibold whitespace-nowrap cursor-pointer transition-colors"
          >
            Build Routine from Shelf
          </button>
        </div>

        {shelf.length === 0 ? (
          <EmptyState
            title="Your Shelf is waiting"
            reason="Add products you own so you can track usage context, build routines, or start a Journey."
            actionLabel="Add first product"
            onAction={() => openAddShelfModal()}
          />
        ) : (
          <>
          <LiveRoutineShelf
            items={shelf}
            onProductClick={(productId) => navigateContext({ type: "product", id: productId })}
          />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 lg:hidden">
            {shelf.map((item) => (
              <article
                key={item.id}
                className="rounded-[20px] bg-[#FFFFFF] dark:bg-[#120C0E] border border-[#EFE2E2] dark:border-[#261C1F] p-4 space-y-3"
              >
                <div className="flex items-start gap-3.5">
                  <button
                    type="button"
                    onClick={() =>
                      navigateContext({ type: "product", id: item.productId })
                    }
                    className="w-16 h-16 rounded-[12px] overflow-hidden shrink-0 bg-[#FAF6F6] dark:bg-[#1B1316] cursor-pointer"
                  >
                    <SafeImage
                      src={item.image}
                      alt={item.productName}
                      className="w-full h-full object-cover"
                    />
                  </button>

                  <div className="flex-1 min-w-0 space-y-1">
                    <p className="text-[12px] text-[#6B575A] dark:text-[#A8A1A2]">
                      {item.brand} · {item.ownershipState} · Added {item.addedAt}
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        navigateContext({ type: "product", id: item.productId })
                      }
                      className="text-[16px] font-semibold text-[#22070B] dark:text-[#F5F3F2] text-left hover:text-[#690719] dark:hover:text-[#D1687A] cursor-pointer"
                    >
                      {item.productName}
                    </button>
                    <p className="text-[12px] text-[#6B575A] dark:text-[#A8A1A2]">
                      Context: {item.usageContext}
                    </p>
                  </div>
                </div>

                <p className="text-[13px] text-[#22070B]/85 dark:text-[#F5F3F2]/85">
                  {item.note}
                </p>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#EFE2E2] dark:border-[#261C1F]">
                  <button
                    type="button"
                    onClick={() => toggleShelfVerification(item.id)}
                    className="min-h-[36px] text-[12px] font-medium cursor-pointer"
                  >
                    {item.verifiedShelf ? (
                      <VerifiedShelfIndicator />
                    ) : (
                      <span className="text-[#6B575A] dark:text-[#A8A1A2] hover:text-[#690719] dark:hover:text-[#F5F3F2]">
                        + Mark Shelf Verified
                      </span>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      void addJourney({
                        productId: item.productId,
                        frequency: "Daily",
                        visibility: "private",
                        note: item.note,
                      }).then((jid) => {
                        if (jid) navigateContext({ type: "journey", id: jid });
                      });
                    }}
                    className="min-h-[36px] px-3.5 py-1.5 rounded-full bg-[#F9F2F2] dark:bg-[#1B1316] dark:border dark:border-[#2C2023] text-[12px] font-semibold text-[#690719] dark:text-[#F5F3F2] cursor-pointer dark:hover:bg-[#241A1D]"
                  >
                    Start Journey
                  </button>
                </div>
              </article>
            ))}
          </div>
          </>
        )}
      </div>
    );
  }

  // ============================================================================
  // VIEW 6: INTEGRATED ROUTINE INSIGHTS VIEW
  if (viewMode === "insights") {
    const totalStepsToday = activeRoutines.reduce(
      (sum, r) => sum + r.steps.length,
      0,
    );
    const doneStepsToday = activeRoutines.reduce(
      (sum, r) => sum + r.steps.filter((s) => s.completedToday).length,
      0,
    );
    const avgCompletion =
      activeRoutines.length > 0
        ? Math.round(
            activeRoutines.reduce(
              (sum, r) => sum + computeRoutineProgressPct(r),
              0,
            ) / activeRoutines.length,
          )
        : 0;

    return (
      <div className="space-y-6">
        <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setViewMode("hub")}
              aria-label="Back to Routine Hub"
              className="w-11 h-11 rounded-full bg-[#F9F2F2] dark:bg-[#1B1316] border border-[#EFE2E2] dark:border-[#261C1F] flex items-center justify-center text-[#22070B] dark:text-[#F5F3F2] cursor-pointer"
            >
              <ArrowLeft size={18} />
            </button>
            <div>
              <h1 className="font-editorial text-[28px] font-bold text-[#22070B] dark:text-[#F5F3F2] leading-tight">
                Routine Insights
              </h1>
              <p className="text-[13px] text-[#6B575A] dark:text-[#A8A1A2]">
                How your consistency and products are working over time.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-[20px] bg-[#FAF2F2] dark:bg-[#120C0E] border border-[#EFE2E2] dark:border-[#261C1F] p-4 space-y-1">
              <p className="text-[12px] font-medium text-[#6B575A] dark:text-[#A8A1A2]">
                Active Progress
              </p>
              <p className="font-editorial text-[32px] font-bold text-[#690719] dark:text-[#D1687A] tabular-nums">
                {avgCompletion}%
              </p>
              <p className="text-[12px] text-[#6B575A] dark:text-[#A8A1A2] tabular-nums">
                Across {activeRoutines.length} active routines
              </p>
            </div>

            <div className="rounded-[20px] bg-[#FAF2F2] dark:bg-[#120C0E] border border-[#EFE2E2] dark:border-[#261C1F] p-4 space-y-1">
              <p className="text-[12px] font-medium text-[#6B575A] dark:text-[#A8A1A2]">
                Today&apos;s Adherence
              </p>
              <p className="font-editorial text-[32px] font-bold text-[#22070B] dark:text-[#F5F3F2] tabular-nums">
                {doneStepsToday}/{totalStepsToday}
              </p>
              <p className="text-[12px] text-[#6B575A] dark:text-[#A8A1A2]">
                Steps logged today
              </p>
            </div>

            <div className="rounded-[20px] bg-[#FAF2F2] dark:bg-[#120C0E] border border-[#EFE2E2] dark:border-[#261C1F] p-4 space-y-1">
              <p className="text-[12px] font-medium text-[#6B575A] dark:text-[#A8A1A2]">
                Shelf Verification
              </p>
              <p className="font-editorial text-[32px] font-bold text-[#22070B] dark:text-[#F5F3F2] tabular-nums">
                {shelf.filter((i) => i.verifiedShelf).length}/{shelf.length}
              </p>
              <p className="text-[12px] text-[#6B575A] dark:text-[#A8A1A2]">
                Owned products verified
              </p>
            </div>
          </div>

          <section className="space-y-3">
            <h2 className="font-editorial text-[20px] font-bold text-[#22070B] dark:text-[#F5F3F2]">
              Linked Journeys ({myJourneys.length})
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {myJourneys.map((j) => (
                <button
                  key={j.id}
                  type="button"
                  onClick={() => navigateContext({ type: "journey", id: j.id })}
                  className="rounded-[20px] bg-[#FFFFFF] dark:bg-[#120C0E] border border-[#EFE2E2] dark:border-[#261C1F] p-4 flex items-center gap-3.5 text-left hover:border-[#690719]/50 dark:hover:border-[#3A2B30] cursor-pointer"
                >
                  <SafeImage
                    src={j.image}
                    alt={j.title}
                    className="w-16 h-16 rounded-[14px] object-cover shrink-0"
                  />
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <p className="text-[12px] font-semibold text-[#690719] dark:text-[#D1687A] tabular-nums">
                      {j.usageDuration} · {j.milestones.length} checkpoints
                    </p>
                    <p className="text-[15px] font-semibold text-[#22070B] dark:text-[#F5F3F2] truncate">
                      {j.title}
                    </p>
                    <p className="text-[12px] text-[#6B575A] dark:text-[#A8A1A2] truncate">
                      {j.productName}
                    </p>
                  </div>
                  <ChevronRight size={18} className="text-[#6B575A] dark:text-[#A8A1A2] shrink-0" />
                </button>
              ))}
            </div>
          </section>
      </div>
    );
  }

  if (viewMode === "detail" && selectedRoutine) {
    return (
      <>
        <RoutineDetail
          key={selectedRoutine.id}
          routine={selectedRoutine}
          meta={meta.get(selectedRoutine.id)}
          others={myRoutines.map((routine) => ({ routine, meta: meta.get(routine.id) }))}
          tab={detailTab}
          onTab={setDetailTab}
          onBack={() => setViewMode("hub")}
          onCheckIn={() => void startCheckIn(selectedRoutine.id)}
          onOpenRoutine={openRoutine}
          onOpenJourney={(id) => navigateContext({ type: "journey", id })}
          onOpenCircle={openCircle}
          onChanged={loadMeta}
        />
        {tracker}
      </>
    );
  }

  return (
    <>
      <RoutineHome
        routines={myRoutines.map((routine) => ({ routine, meta: meta.get(routine.id) }))}
        loading={loading}
        error={error}
        onRetry={() => void refreshStoreRoutines().then(loadMeta).catch((err) => setError(routineErrorMessage(err, "Could not load your routines.")))}
        onOpen={openRoutine}
        onCheckIn={(id) => void startCheckIn(id)}
        onCreate={() => setCreateRoutineModalOpen(true)}
        onCreateJourney={() => setJourneyEntryOpen(true)}
        onOpenShelf={() => setViewMode("shelf")}
        onOpenInsights={() => setViewMode("insights")}
        onOpenCircle={openCircle}
        onOpenJourney={(id) => navigateContext({ type: "journey", id })}
      />
      {tracker}
    </>
  );
}

/** Hosts the creation flow for every entry point (Routine tab, Circles, journeys, deep links). */
export function CreateRoutineHost() {
  const open = useUnmaskStore((s) => s.createRoutineModalOpen);
  const setOpen = useUnmaskStore((s) => s.setCreateRoutineModalOpen);
  const pendingJourneyId = useUnmaskStore((s) => s.pendingJourneyAttachId);
  const setPendingJourneyId = useUnmaskStore((s) => s.setPendingJourneyAttachId);
  const entry = useRoutineViewStore((s) => s.createEntry);
  const setEntry = useRoutineViewStore((s) => s.setCreateEntry);
  const openRoutine = useRoutineViewStore((s) => s.openRoutine);
  const selectTab = useNavigationStore((s) => s.selectTab);

  if (!open) return null;

  const close = () => {
    setOpen(false);
    setEntry(null);
    setPendingJourneyId(null);
  };
  const show = (routineId: string, checkIn: boolean) => {
    close();
    selectTab("routine", { clearTabStack: true });
    openRoutine({ routineId, checkIn });
  };

  return (
    <CreateRoutineFlow
      entry={entry ?? (pendingJourneyId ? { journeyId: pendingJourneyId } : undefined)}
      onClose={close}
      onView={(id) => show(id, false)}
      onTrack={(id) => show(id, true)}
    />
  );
}
