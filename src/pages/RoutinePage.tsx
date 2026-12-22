import { useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  CalendarCheck,
  Check,
  ChevronRight,
  Clock,
  Droplet,
  Lock,
  Moon,
  MoreHorizontal,
  Pencil,
  Play,
  Plus,
  ShoppingBag,
  Sparkles,
  Sun,
  TrendingUp,
  Unlock,
  X,
} from "lucide-react";
import { LiveRoutineShelf, RitualStepCard, SessionFinaleCard, useUnmaskReducedMotion } from "@/components/motion";
import { m } from "motion/react";
import {
  EmptyState,
  SafeImage,
  VerifiedShelfIndicator,
} from "@/components/ui/Primitives";
import { HOME_VISUALS } from "@/data/runtimeData";
import { useNavigationStore } from "@/store/useNavigationStore";
import { useUnmaskStore } from "@/store/useUnmaskStore";
import type { Routine } from "@/types/unmask";
import { isNearFinish } from "@/services/depletion";
import { addRoutineProgressPhoto } from "@/services/routineService";
import {
  defaultRoutineDetailPeriod,
  dueStepsForPeriod,
  plannedEndPlusDays,
  routineDayProgressPercent,
  routineTimelinePastDays,
  type RoutinePeriod,
} from "@/services/routineSchedule";

type RoutineViewMode = "hub" | "detail" | "player" | "complete" | "shelf" | "insights";
type RoutineStatusFilter = "active" | "planned" | "past";
type RoutineDetailTab = "overview" | "journey" | "details";

export function RoutinePage() {
  const reducedMotion = useUnmaskReducedMotion();
  const profile = useUnmaskStore((s) => s.profile);
  const routines = useUnmaskStore((s) => s.routines);
  const shelf = useUnmaskStore((s) => s.shelf);
  const journeys = useUnmaskStore((s) => s.journeys);

  const toggleRoutineStep = useUnmaskStore((s) => s.toggleRoutineStep);
  const completeRoutineStep = useUnmaskStore((s) => s.completeRoutineStep);
  const skipRoutineStep = useUnmaskStore((s) => s.skipRoutineStep);
  const adjustRoutineQuantity = useUnmaskStore((s) => s.adjustRoutineQuantity);
  const refillRoutineProduct = useUnmaskStore((s) => s.refillRoutineProduct);
  const pauseRoutine = useUnmaskStore((s) => s.pauseRoutine);
  const resumeRoutine = useUnmaskStore((s) => s.resumeRoutine);
  const extendRoutine = useUnmaskStore((s) => s.extendRoutine);
  const endRoutine = useUnmaskStore((s) => s.endRoutine);
  const lastTrackResult = useUnmaskStore((s) => s.lastTrackResult);
  const activateRoutine = useUnmaskStore((s) => s.activateRoutine);
  const toggleShelfVerification = useUnmaskStore((s) => s.toggleShelfVerification);
  const toggleJourneyVisibility = useUnmaskStore((s) => s.toggleJourneyVisibility);
  const openAddShelfModal = useUnmaskStore((s) => s.openAddShelfModal);
  const setCreateRoutineModalOpen = useUnmaskStore((s) => s.setCreateRoutineModalOpen);
  const setJourneyEntryOpen = useUnmaskStore((s) => s.setJourneyEntryOpen);
  const routineNavTick = useUnmaskStore((s) => s.routineNavTick);
  const navigateContext = useUnmaskStore((s) => s.navigateContext);
  const addJourney = useUnmaskStore((s) => s.addJourney);
  const addJourneyMilestone = useUnmaskStore((s) => s.addJourneyMilestone);

  const myRoutines = useMemo(
    () => routines.filter((r) => r.creatorId === profile.id),
    [routines, profile.id],
  );
  const activeRoutines = useMemo(
    () => myRoutines.filter((r) => r.status === "active"),
    [myRoutines],
  );
  const plannedRoutines = useMemo(
    () => myRoutines.filter((r) => r.status === "planned"),
    [myRoutines],
  );
  const pastRoutines = useMemo(
    () => myRoutines.filter((r) => r.status === "past"),
    [myRoutines],
  );
  const myJourneys = useMemo(
    () => journeys.filter((j) => j.authorId === profile.id),
    [journeys, profile.id],
  );

  const [viewMode, setViewMode] = useState<RoutineViewMode>("hub");
  const [statusFilter, setStatusFilter] = useState<RoutineStatusFilter>("active");
  const [selectedRoutineId, setSelectedRoutineId] = useState<string>(
    () => activeRoutines[0]?.id ?? myRoutines[0]?.id ?? "",
  );
  const [detailTab, setDetailTab] = useState<RoutineDetailTab>("overview");
  const [detailTimeToggle, setDetailTimeToggle] = useState<"Morning" | "Evening">("Morning");
  const [detailMenuOpen, setDetailMenuOpen] = useState(false);

  const [playerStepIndex, setPlayerStepIndex] = useState(0);
  const [playerTrackBusy, setPlayerTrackBusy] = useState(false);
  const [playerPeriod, setPlayerPeriod] = useState<RoutinePeriod>("Morning");
  const [showHowToTip, setShowHowToTip] = useState(false);
  const progressCameraInputRef = useRef<HTMLInputElement | null>(null);

  const [logPhotos, setLogPhotos] = useState<string[]>([]);
  const [logNote, setLogNote] = useState("");
  const [savedMilestoneId, setSavedMilestoneId] = useState<string | null>(null);

  const selectedRoutine: Routine | undefined =
    myRoutines.find((r) => r.id === selectedRoutineId) ??
    activeRoutines[0] ??
    myRoutines[0];

  const setTabLocalSubScreen = useNavigationStore((s) => s.setTabLocalSubScreen);

  useEffect(() => {
    if (routineNavTick > 0) setViewMode("hub");
  }, [routineNavTick]);

  useEffect(() => {
    const isPushed = viewMode !== "hub";
    const depth =
      viewMode === "player" || viewMode === "complete"
        ? 2
        : viewMode !== "hub"
          ? 1
          : 0;

    setTabLocalSubScreen("routine", isPushed, {
      depth,
      onBack: () => {
        if (viewMode === "player" || viewMode === "complete") {
          setViewMode("detail");
        } else if (viewMode !== "hub") {
          setViewMode("hub");
        }
      },
    });
  }, [viewMode, setTabLocalSubScreen]);

  const filteredHubRoutines = useMemo(() => {
    if (statusFilter === "active") return activeRoutines;
    if (statusFilter === "planned") return plannedRoutines;
    return pastRoutines;
  }, [statusFilter, activeRoutines, plannedRoutines, pastRoutines]);

  const computeRoutineProgressPct = (routine: Routine) =>
    routineDayProgressPercent(routine.dayCount, routine.totalDays ?? 30, routine.status);

  const openRoutineDetail = (routine: Routine) => {
    setSelectedRoutineId(routine.id);
    setDetailTab("overview");
    setDetailTimeToggle(defaultRoutineDetailPeriod());
    setDetailMenuOpen(false);
    setViewMode("detail");
  };

  const startStepPlayer = (routine: Routine, explicitStepId?: string) => {
    if (routine.status === "planned") {
      activateRoutine(routine.id);
    }
    const clicked = explicitStepId
      ? routine.steps.find((step) => step.id === explicitStepId)
      : undefined;
    let period: RoutinePeriod = detailTimeToggle;
    if (clicked?.sectionType === "night") period = "Evening";
    else if (clicked?.sectionType === "morning" || clicked?.sectionType === "afternoon") {
      period = "Morning";
    }
    const due = dueStepsForPeriod(routine.steps, period);
    const explicitIdx = explicitStepId ? due.findIndex((step) => step.id === explicitStepId) : -1;
    const firstOpen = due.findIndex((step) => !step.completedToday && !step.skippedToday);
    const startIdx = explicitIdx >= 0 ? explicitIdx : firstOpen >= 0 ? firstOpen : 0;
    setSelectedRoutineId(routine.id);
    setDetailTimeToggle(period);
    setPlayerPeriod(period);
    setPlayerStepIndex(due.length ? Math.min(Math.max(0, startIdx), due.length - 1) : 0);
    setShowHowToTip(false);
    setSavedMilestoneId(null);
    setViewMode("player");
  };

  const handleLogPhotoUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setLogPhotos((prev) => [...prev.slice(0, 3), reader.result as string]);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const linkedJourney = useMemo(() => {
    if (!selectedRoutine) return myJourneys[0];
    return (
      journeys.find((j) => j.id === selectedRoutine.journeyId) ??
      journeys.find((j) => j.routineId === selectedRoutine.id) ??
      myJourneys[0]
    );
  }, [selectedRoutine, journeys, myJourneys]);

  const handleSaveToJourney = () => {
    void (async () => {
    if (!selectedRoutine) return;
    const uploaded = logPhotos[logPhotos.length - 1];
    if (uploaded && uploaded.startsWith("data:")) {
      void fetch(uploaded).then(r=>r.blob()).then(blob=>{
        const file=new File([blob],"progress.jpg",{type:blob.type||"image/jpeg"});
        if(profile.id) return addRoutineProgressPhoto(profile.id,selectedRoutine.id,file,undefined,logNote.trim()||undefined);
        return undefined;
      }).catch(console.error);
    }
    const label = `Day ${Math.max(1, selectedRoutine.dayCount)}`;
    const noteToSave = logNote.trim();
    const photo = logPhotos[logPhotos.length - 1] ?? HOME_VISUALS.progressThumb;

    if (linkedJourney) {
      await addJourneyMilestone(
        linkedJourney.id,
        label,
        noteToSave,
        "Consistent",
        photo,
      );
      setSavedMilestoneId(linkedJourney.id);
      return;
    }

    const firstStep = selectedRoutine.steps[0];
    if (firstStep) {
      const newId = await addJourney({
        title: `${selectedRoutine.title} Log`,
        productId: firstStep.productId,
        frequency: `${selectedRoutine.timeOfDay} routine`,
        visibility: "private",
        note: noteToSave,
        routineId: selectedRoutine.id,
      });
      if (newId) {
        await addJourneyMilestone(newId, label, noteToSave, "Logged", photo);
        setSavedMilestoneId(newId);
      }
    }
    })();
  };

  // ============================================================================
  // VIEW 5: INTEGRATED SHELF VIEW
  // ============================================================================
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
  // ============================================================================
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

  // ============================================================================
  // STAGE 3: TODAY'S ROUTINE STEP-BY-STEP PLAYER
  // ============================================================================
  if (viewMode === "player" && selectedRoutine) {
    const dueSteps = dueStepsForPeriod(selectedRoutine.steps, playerPeriod);
    const totalSteps = dueSteps.length;
    const safeIdx = Math.min(Math.max(0, playerStepIndex), Math.max(0, totalSteps - 1));
    const currentStep = dueSteps[safeIdx];

    if (!currentStep) {
      return (
        <div className="max-w-[520px] mx-auto rounded-[28px] bg-white dark:bg-[#120C0E] border border-[#EFE2E2] dark:border-[#261C1F] p-8 text-center space-y-3">
          <Check size={28} className="mx-auto text-[#690719] dark:text-[#D1687A]" />
          <h2 className="font-editorial text-[22px] font-bold text-[#22070B] dark:text-[#F5F3F2]">Nothing is due right now</h2>
          <p className="text-[13px] text-[#6B575A] dark:text-[#A8A1A2]">Your next routine products will appear here when their schedule says they are due.</p>
          <button type="button" onClick={() => setViewMode("detail")} className="min-h-[42px] px-4 rounded-full bg-[#690719] text-white font-semibold">Back to routine</button>
        </div>
      );
    }

    const advancePlayerAfterStep = () => {
      setShowHowToTip(false);
      if (safeIdx < totalSteps - 1) {
        setPlayerStepIndex(safeIdx + 1);
      } else {
        setViewMode("complete");
      }
    };

    const handleStepUsed = (
      stepId: string,
      opts?: { decrementPercent: number },
    ) => {
      setPlayerTrackBusy(true);
      void completeRoutineStep(
        selectedRoutine.id,
        stepId,
        opts?.decrementPercent,
      )
        .catch((err) => console.error(err))
        .finally(() => setPlayerTrackBusy(false));
      advancePlayerAfterStep();
    };

    const handleSkipStep = (stepId: string) => {
      setPlayerTrackBusy(true);
      void skipRoutineStep(selectedRoutine.id, stepId)
        .catch((err) => console.error(err))
        .finally(() => setPlayerTrackBusy(false));
      advancePlayerAfterStep();
    };

    const routineProductIds = selectedRoutine.steps.map((s) => s.productId);

    return (
      <div className="max-w-[520px] mx-auto rounded-[28px] bg-gradient-to-b from-[#FAF5F5] via-[#FDFBFA] to-[#FFFFFF] dark:from-[#120C0E] dark:to-[#0A0607] border border-[#EFE2E2] dark:border-[#261C1F] p-5 sm:p-6 space-y-5 shadow-sm">
        {/* Top Controls */}
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setViewMode("detail")}
            aria-label="Close routine player"
            className="w-10 h-10 rounded-full hover:bg-[#690719]/10 dark:hover:bg-[#1B1316] flex items-center justify-center text-[#22070B] dark:text-[#F5F3F2] cursor-pointer"
          >
            <X size={20} />
          </button>

          <div className="text-center">
            <h1 className="font-editorial text-[20px] font-bold text-[#22070B] dark:text-[#F5F3F2] leading-tight">
              {selectedRoutine.title}
            </h1>
            <p className="text-[12px] text-[#6B575A] dark:text-[#A8A1A2] tabular-nums">
              Day {Math.max(1, selectedRoutine.dayCount)} · {selectedRoutine.timeOfDay} Routine
            </p>
          </div>

          <button
            type="button"
            onClick={() =>
              navigateContext({ type: "product", id: currentStep.productId })
            }
            aria-label="Inspect product details"
            className="w-10 h-10 rounded-full hover:bg-[#690719]/10 dark:hover:bg-[#1B1316] flex items-center justify-center text-[#22070B] dark:text-[#F5F3F2] cursor-pointer"
          >
            <MoreHorizontal size={20} />
          </button>
        </div>

        {/* Segmented Step Bar */}
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5">
            {dueSteps.map((s, idx) => {
              const filled = idx <= safeIdx || s.completedToday;
              return (
                <button
                  key={s.id}
                  type="button"
                  aria-label={`Jump to step ${idx + 1}: ${s.productName}`}
                  onClick={() => {
                    setPlayerStepIndex(idx);
                    setShowHowToTip(false);
                  }}
                  className={`h-1.5 flex-1 rounded-full transition-colors cursor-pointer ${
                    filled
                      ? "bg-[#690719] dark:bg-[#7A0B20]"
                      : "bg-[#EADADD] dark:bg-[#261C1F]"
                  }`}
                />
              );
            })}
          </div>
          <p className="text-right text-[12px] font-medium text-[#6B575A] dark:text-[#A8A1A2] tabular-nums">
            Step {safeIdx + 1} of {totalSteps}
          </p>
        </div>

        {shelf.length > 0 ? (
          <div className="space-y-1.5">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[#6B575A] dark:text-[#A8A1A2]">
              Routine cabinet
            </p>
            <LiveRoutineShelf
              items={shelf}
              variant="cabinet"
              filterProductIds={routineProductIds}
              onProductClick={(productId) =>
                navigateContext({ type: "product", id: productId })
              }
            />
          </div>
        ) : null}

        {/* Tactile 3D Vessel + Hold-to-Apply Ritual Card */}
        {isNearFinish(currentStep.estimatedFinishAt) ? (
          <p className="rounded-[12px] border border-[#E8C9A8] bg-[#FFF6ED] px-3 py-2 text-[12px] font-medium text-[#6B4A2E] text-center">
            Running low — est. empty{" "}
            {currentStep.estimatedFinishAt
              ? new Date(currentStep.estimatedFinishAt).toLocaleDateString(undefined, {
                  month: "short",
                  day: "numeric",
                })
              : "soon"}
            . Consider a refill before it disappears from your routine.
          </p>
        ) : null}

        <RitualStepCard
          product={{
            id: currentStep.id,
            name: currentStep.productName,
            brand: currentStep.brand,
            category: currentStep.formatLabel,
            imageUrl: currentStep.image,
            modelUrl: currentStep.model3dUrl ?? null,
            remainingPercent: currentStep.remainingPercent ?? 100,
            sectionLabel: playerPeriod,
          }}
          stepIndex={safeIdx + 1}
          totalSteps={totalSteps}
          busy={playerTrackBusy}
          onComplete={(stepId, opts) => handleStepUsed(stepId, opts)}
          onSkip={(stepId) => handleSkipStep(stepId)}
          onQuantityConfirm={(_id, nextPct) =>
            void adjustRoutineQuantity(selectedRoutine.id, currentStep.id, nextPct)
          }
          onRefill={(stepId) => void refillRoutineProduct(stepId)}
        />

        {/* Action Headline + Product Name + Chips */}
        <div className="text-center space-y-3">
          <div className="space-y-1">
            <h2 className="font-editorial text-[34px] font-bold text-[#22070B] dark:text-[#F5F3F2] leading-none">
              {currentStep.actionTitle ?? `Step ${currentStep.order}`}
            </h2>
            <p className="text-[15px] font-medium text-[#3E2E31] dark:text-[#A8A1A2] max-w-[300px] mx-auto leading-snug">
              {currentStep.productName}
            </p>
          </div>

          <div className="flex items-center justify-center gap-2.5 flex-wrap">
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#F8EFEF] dark:bg-[#1B1316] border border-[#EFE2E2] dark:border-[#261C1F] text-[12px] font-medium text-[#4A383B] dark:text-[#F5F3F2]">
              <Droplet size={13} className="text-[#690719] dark:text-[#D1687A]" />
              <span>{currentStep.formatLabel ?? "Skincare"}</span>
            </span>
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#F8EFEF] dark:bg-[#1B1316] border border-[#EFE2E2] dark:border-[#261C1F] text-[12px] font-medium text-[#4A383B] dark:text-[#F5F3F2]">
              <Clock size={13} className="text-[#690719] dark:text-[#D1687A]" />
              <span>{currentStep.durationCue ?? "30–60 seconds"}</span>
            </span>
          </div>
        </div>

        {/* How to apply Card */}
        <div className="rounded-[18px] bg-[#F8EFEF] dark:bg-[#1B1316] border border-[#EFE2E2] dark:border-[#261C1F] p-3.5 space-y-2.5">
          <div className="flex items-center gap-3.5">
            <button
              type="button"
              onClick={() => setShowHowToTip((v) => !v)}
              aria-label="Toggle application guide tip"
              className="w-16 h-16 rounded-[12px] overflow-hidden relative shrink-0 cursor-pointer group"
            >
              <SafeImage
                src={selectedRoutine.coverImage ?? HOME_VISUALS.avatarMaya}
                alt="Application technique"
                className="w-full h-full object-cover"
              />
              <span className="absolute inset-0 bg-black/25 flex items-center justify-center">
                <span className="w-7 h-7 rounded-full bg-white/90 text-[#690719] flex items-center justify-center shadow-xs group-hover:scale-105 transition-transform">
                  <Play size={12} className="fill-current ml-0.5" />
                </span>
              </span>
            </button>

            <div className="min-w-0 flex-1 space-y-0.5">
              <p className="text-[14px] font-bold text-[#22070B] dark:text-[#F5F3F2]">
                How to apply
              </p>
              <p className="text-[13px] text-[#5B484B] dark:text-[#A8A1A2] leading-snug">
                {currentStep.instruction}
              </p>
            </div>
          </div>

          {showHowToTip ? (
            <div className="pt-2 border-t border-[#EADADD] dark:border-[#261C1F] text-[12px] text-[#5B484B] dark:text-[#A8A1A2] flex items-center justify-between gap-2">
              <span>
                Wait ~45 seconds before moving to the next layer to prevent pilling.
              </span>
              <button
                type="button"
                onClick={() =>
                  navigateContext({ type: "product", id: currentStep.productId })
                }
                className="font-semibold text-[#690719] dark:text-[#D1687A] shrink-0 cursor-pointer"
              >
                Product guide →
              </button>
            </div>
          ) : null}
        </div>

        {safeIdx === totalSteps - 1 ? (
          <p className="text-center text-[12px] text-[#6B575A] dark:text-[#A8A1A2] pt-1">
            Last step — hold or tap Apply above to finish your session.
          </p>
        ) : null}
      </div>
    );
  }

  // ============================================================================
  // STAGE 4: LOG & JOURNEY UPDATE (COMPLETION SCREEN)
  // ============================================================================
  if (viewMode === "complete" && selectedRoutine) {
    const totalDays = selectedRoutine.totalDays ?? 30;
    const targetJourneyId = savedMilestoneId ?? linkedJourney?.id;
    const day1Photo =
      linkedJourney?.milestones[0]?.photo ?? HOME_VISUALS.progressThumb;
    const latestPhoto =
      logPhotos[logPhotos.length - 1] ?? HOME_VISUALS.avatarMaya;

    return (
      <div className="max-w-[520px] mx-auto rounded-[28px] overflow-hidden bg-gradient-to-b from-[#5E0515] via-[#7A182B] to-[#F7ECEC] dark:from-[#180E11] dark:via-[#120C0E] dark:to-[#0A0607] border border-[#EFE2E2] dark:border-[#261C1F] shadow-sm">
        {/* Peak-End Blooming Completion Ring + Milestone Badges + 1-Tap Progress Camera */}
        <div className="p-3">
          <input
            ref={progressCameraInputRef}
            type="file"
            accept="image/*"
            capture="user"
            onChange={handleLogPhotoUpload}
            className="hidden"
          />
          <SessionFinaleCard
            sectionLabel={playerPeriod}
            dayCount={Math.max(1, selectedRoutine.dayCount)}
            rollingCompletedDays={Math.min(14, Math.max(1, selectedRoutine.dayCount || 1))}
            rollingWindowDays={14}
            milestones={(lastTrackResult?.achievedMilestones ?? []).map((a) => ({
              id: a.id,
              label: a.title,
            }))}
            onOpenProgressCamera={() => progressCameraInputRef.current?.click()}
            onDismiss={() => setViewMode("hub")}
          />
        </div>

        {/* Log Sheet */}
        <div className="mx-3 mb-3 rounded-[24px] bg-[#FFFFFF] dark:bg-[#120C0E] dark:border dark:border-[#261C1F] p-5 space-y-5">
          {/* Newly Earned Milestones */}
          {lastTrackResult?.achievedMilestones && lastTrackResult.achievedMilestones.length > 0 ? (
            <div className="rounded-[16px] bg-[#FAF2F2] dark:bg-[#1B1316] border border-[#E9CACE] dark:border-[#3A2228] p-3.5 flex items-center gap-3">
              <Sparkles size={18} className="text-[#690719] dark:text-[#D1687A] shrink-0" />
              <div className="min-w-0">
                <p className="text-[13px] font-bold text-[#22070B] dark:text-[#F5F3F2]">Milestone Unlocked!</p>
                <p className="text-[12px] text-[#6B575A] dark:text-[#A8A1A2]">
                  {lastTrackResult.achievedMilestones.map((a) => a.title).join(" · ")}
                </p>
              </div>
            </div>
          ) : null}

          {/* Immediate Progress Camera Prompt */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2 text-[#22070B] dark:text-[#F5F3F2]">
              <div className="flex items-center gap-2">
                <CalendarCheck
                  size={16}
                  className="text-[#690719] dark:text-[#D1687A]"
                />
                <h2 className="text-[15px] font-bold">Document today&apos;s progress</h2>
              </div>
              <label className="px-3 py-1.5 rounded-full bg-[#690719] text-white text-[11px] font-semibold cursor-pointer hover:opacity-95">
                Open Camera
                <input
                  type="file"
                  accept="image/*"
                  capture="user"
                  onChange={handleLogPhotoUpload}
                  className="hidden"
                />
              </label>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              {logPhotos.slice(0, 2).map((src, idx) => (
                <div
                  key={`${src.slice(0, 24)}-${idx}`}
                  className="aspect-square rounded-[14px] overflow-hidden bg-[#FAF4F4] dark:bg-[#1B1316] relative group"
                >
                  <SafeImage
                    src={src}
                    alt={`Today log ${idx + 1}`}
                    className="w-full h-full object-cover"
                  />
                  {logPhotos.length > 1 ? (
                    <button
                      type="button"
                      aria-label="Remove log photo"
                      onClick={() =>
                        setLogPhotos((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/55 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                    >
                      <X size={12} />
                    </button>
                  ) : null}
                </div>
              ))}

              <label className="aspect-square rounded-[14px] bg-[#FAF2F2] dark:bg-[#1B1316] border border-dashed border-[#DFC7CA] dark:border-[#2C2023] flex flex-col items-center justify-center gap-1 text-[#690719] dark:text-[#A8A1A2] cursor-pointer hover:bg-[#F5E7E7] dark:hover:bg-[#241A1D] transition-colors">
                <Plus size={22} />
                <span className="text-[11px] font-semibold">Add photo</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleLogPhotoUpload}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          {/* Quick Note */}
          <div className="space-y-2">
            <label
              htmlFor="routine-complete-note"
              className="flex items-center gap-2 text-[13px] font-medium text-[#6B575A] dark:text-[#A8A1A2]"
            >
              <Pencil size={14} className="text-[#690719] dark:text-[#D1687A]" />
              <span>Add a quick note (optional)</span>
            </label>
            <textarea
              id="routine-complete-note"
              rows={2}
              value={logNote}
              onChange={(e) => setLogNote(e.target.value)}
              placeholder="How did your skin feel during this routine?"
              className="w-full rounded-[14px] bg-[#FAF6F6] dark:bg-[#1B1316] border border-[#EFE2E2] dark:border-[#261C1F] px-3.5 py-2.5 text-[13px] text-[#22070B] dark:text-[#F5F3F2] resize-none focus:outline-none focus:border-[#690719] dark:focus:border-[#7A0B20]"
            />
          </div>

          {/* Journey Progress Comparison */}
          <div className="space-y-2.5">
            <div className="flex items-center gap-2 text-[#22070B] dark:text-[#F5F3F2]">
              <TrendingUp
                size={16}
                className="text-[#690719] dark:text-[#D1687A]"
              />
              <h2 className="text-[15px] font-bold">Journey Progress</h2>
            </div>

            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2.5">
              <div className="space-y-1.5 text-center">
                <div className="aspect-[4/3.4] rounded-[14px] overflow-hidden bg-[#FAF4F4] dark:bg-[#1B1316]">
                  <SafeImage
                    src={day1Photo}
                    alt="Day 1 baseline"
                    className="w-full h-full object-cover"
                  />
                </div>
                <p className="text-[12px] font-medium text-[#6B575A] dark:text-[#A8A1A2]">
                  Day 1
                </p>
              </div>

              <ArrowRight
                size={18}
                className="text-[#690719] dark:text-[#D1687A] -mt-5"
              />

              <div className="space-y-1.5 text-center">
                <div className="aspect-[4/3.4] rounded-[14px] overflow-hidden bg-[#FAF4F4] dark:bg-[#1B1316]">
                  <SafeImage
                    src={latestPhoto}
                    alt={`Day ${selectedRoutine.dayCount} progress`}
                    className="w-full h-full object-cover"
                  />
                </div>
                <p className="text-[12px] font-semibold text-[#22070B] dark:text-[#F5F3F2] tabular-nums">
                  Day {Math.max(1, selectedRoutine.dayCount)}
                </p>
              </div>
            </div>
          </div>

          {/* CTA Buttons */}
          <div className="space-y-2.5 pt-1">
            <button
              type="button"
              onClick={handleSaveToJourney}
              className="w-full min-h-[48px] rounded-full bg-[#690719] dark:bg-[#7A0B20] dark:hover:bg-[#8F122A] text-white dark:text-[#F5F3F2] text-[15px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer shadow-sm hover:opacity-95 transition-all"
            >
              {savedMilestoneId ? (
                <>
                  <Check size={17} />
                  <span>Added to Journey</span>
                </>
              ) : (
                <span>Add to Journey</span>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                if (targetJourneyId) {
                  navigateContext({ type: "journey", id: targetJourneyId });
                } else {
                  setViewMode("detail");
                  setDetailTab("journey");
                }
              }}
              className="w-full min-h-[46px] rounded-full bg-[#F6ECEC] dark:bg-[#1B1316] dark:border dark:border-[#2C2023] text-[#4A383B] dark:text-[#F5F3F2] text-[14px] font-semibold cursor-pointer hover:bg-[#EFE2E2] dark:hover:bg-[#241A1D] transition-colors"
            >
              View Full Journey
            </button>

            <button
              type="button"
              onClick={() => setViewMode("hub")}
              className="w-full py-1.5 text-[12px] font-medium text-[#6B575A] dark:text-[#A8A1A2] hover:text-[#690719] dark:hover:text-[#F5F3F2] cursor-pointer"
            >
              Back to Routine Hub
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ============================================================================
  // STAGE 2: ROUTINE DETAIL & PROGRESS
  // ============================================================================
  if (viewMode === "detail" && selectedRoutine) {
    const totalDays = selectedRoutine.totalDays ?? 30;
    const progressPct = computeRoutineProgressPct(selectedRoutine);
    const periodSteps = dueStepsForPeriod(selectedRoutine.steps, detailTimeToggle);
    const completedCount = periodSteps.filter((s) => s.completedToday).length;

    const ringRadius = 25;
    const ringCircumference = 2 * Math.PI * ringRadius;
    const ringOffset = ringCircumference * (1 - progressPct / 100);

    const currentDay = Math.max(1, selectedRoutine.dayCount || 1);
    const pastNodes = routineTimelinePastDays(currentDay);
    const upcomingNodes = [currentDay + 1, currentDay + 2, currentDay + 3];

    const journeyThumbs = [
      {
        label: "Week 1",
        photo: linkedJourney?.milestones[0]?.photo ?? HOME_VISUALS.progressThumb,
      },
      {
        label: "Week 2",
        photo:
          linkedJourney?.milestones[1]?.photo ?? HOME_VISUALS.avatarMaya,
      },
      {
        label: "Week 3",
        photo:
          linkedJourney?.milestones[2]?.photo ?? HOME_VISUALS.challengePortrait,
      },
    ];

    return (
      <div className="max-w-[780px] mx-auto rounded-[28px] overflow-hidden bg-[#FFFFFF] dark:bg-[#0A0607] border border-[#EFE2E2] dark:border-[#261C1F] shadow-sm">
        {selectedRoutine.needsCompletionChoice ? (
          <div className="px-5 py-3.5 bg-[#FFF5F5] dark:bg-[#211216] border-b border-[#E9CACE] dark:border-[#3A2228] flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[13px] font-bold text-[#22070B] dark:text-[#F5F3F2]">Planned routine period reached</p>
              <p className="text-[12px] text-[#6B575A] dark:text-[#A8A1A2]">Keep going from Day {currentDay} with an extension, or wrap up cleanly.</p>
            </div>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => void extendRoutine(selectedRoutine.id, plannedEndPlusDays(selectedRoutine.plannedEndAt, 14))} className="px-3.5 py-1.5 rounded-full bg-[#690719] text-white text-[12px] font-semibold cursor-pointer">Extend +14 Days</button>
              <button type="button" onClick={() => void endRoutine(selectedRoutine.id)} className="px-3.5 py-1.5 rounded-full bg-white dark:bg-[#1B1316] border border-[#E8E7E5] dark:border-[#2C2023] text-[12px] font-semibold cursor-pointer">End Routine</button>
            </div>
          </div>
        ) : null}
        {/* Curved Hero */}
        <div className="relative bg-gradient-to-br from-[#580212] via-[#71091D] to-[#4A0311] dark:from-[#160E10] dark:via-[#120C0E] dark:to-[#0C0708] text-white dark:text-[#F5F3F2] min-h-[215px] sm:min-h-[245px] overflow-hidden">
          {/* Right-blended Portrait */}
          <div className="absolute inset-y-0 right-0 w-[64%] sm:w-[56%] pointer-events-none">
            <SafeImage
              src={selectedRoutine.coverImage ?? HOME_VISUALS.avatarMaya}
              alt={selectedRoutine.title}
              className="w-full h-full object-cover object-center"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#5D0415] via-[#5D0415]/55 dark:from-[#120C0E] dark:via-[#120C0E]/55 to-transparent" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#580212]/70 dark:from-[#0C0708]/80 via-transparent to-transparent" />
          </div>

          {/* Top Nav Bar */}
          <div className="relative z-20 flex items-center justify-between px-4 pt-4">
            <button
              type="button"
              onClick={() => setViewMode("hub")}
              aria-label="Back to Routine Hub"
              className="w-10 h-10 rounded-full bg-black/25 hover:bg-black/40 flex items-center justify-center text-white cursor-pointer"
            >
              <ArrowLeft size={19} />
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setDetailMenuOpen((v) => !v)}
                aria-label="Routine options"
                className="w-10 h-10 rounded-full bg-black/25 hover:bg-black/40 flex items-center justify-center text-white cursor-pointer"
              >
                <MoreHorizontal size={19} />
              </button>

              {detailMenuOpen ? (
                <div className="absolute right-0 mt-2 w-52 rounded-[16px] bg-white dark:bg-[#120C0E] text-[#22070B] dark:text-[#F5F3F2] shadow-lg border border-[#EFE2E2] dark:border-[#261C1F] py-1.5 z-30">
                  <button
                    type="button"
                    onClick={() => {
                      setDetailMenuOpen(false);
                      if (selectedRoutine.lifecycleStatus === "paused") {
                        void resumeRoutine(selectedRoutine.id);
                      } else {
                        void pauseRoutine(selectedRoutine.id);
                      }
                    }}
                    className="w-full px-3.5 py-2 text-left text-[13px] font-medium hover:bg-[#FAF2F2] dark:hover:bg-[#1B1316] cursor-pointer"
                  >
                    {selectedRoutine.lifecycleStatus === "paused" ? "Resume Routine" : "Pause Routine"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDetailMenuOpen(false);
                      void extendRoutine(selectedRoutine.id, plannedEndPlusDays(selectedRoutine.plannedEndAt, 14));
                    }}
                    className="w-full px-3.5 py-2 text-left text-[13px] font-medium hover:bg-[#FAF2F2] dark:hover:bg-[#1B1316] cursor-pointer"
                  >
                    Extend +14 Days
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDetailMenuOpen(false);
                      void endRoutine(selectedRoutine.id);
                    }}
                    className="w-full px-3.5 py-2 text-left text-[13px] font-medium text-[#9A2438] hover:bg-[#FAF2F2] dark:hover:bg-[#1B1316] cursor-pointer"
                  >
                    End Routine
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDetailMenuOpen(false);
                      setCreateRoutineModalOpen(true);
                    }}
                    className="w-full px-3.5 py-2 text-left text-[13px] font-medium hover:bg-[#FAF2F2] dark:hover:bg-[#1B1316] cursor-pointer"
                  >
                    Create New Routine
                  </button>
                  {selectedRoutine.status !== "active" ? (
                    <button
                      type="button"
                      onClick={() => {
                        activateRoutine(selectedRoutine.id);
                        setDetailMenuOpen(false);
                      }}
                      className="w-full px-3.5 py-2 text-left text-[13px] font-medium hover:bg-[#FAF2F2] dark:hover:bg-[#1B1316] cursor-pointer"
                    >
                      Set as Active Routine
                    </button>
                  ) : null}
                  {linkedJourney ? (
                    <button
                      type="button"
                      onClick={() => {
                        setDetailMenuOpen(false);
                        navigateContext({
                          type: "journey",
                          id: linkedJourney.id,
                        });
                      }}
                      className="w-full px-3.5 py-2 text-left text-[13px] font-medium hover:bg-[#FAF2F2] dark:hover:bg-[#1B1316] cursor-pointer"
                    >
                      Open Linked Journey
                    </button>
                  ) : null}
                </div>
              ) : null}
            </div>
          </div>

          {/* Hero Title & Subtitle */}
          <div className="relative z-10 px-5 sm:px-6 pt-5 pb-11 max-w-[66%] space-y-2">
            <h1 className="font-editorial text-[34px] sm:text-[40px] font-bold leading-[1.02] text-white dark:text-[#F5F3F2]">
              {selectedRoutine.title}
            </h1>
            <p className="text-[13px] sm:text-[14px] text-white/85 dark:text-[#A8A1A2]">
              {selectedRoutine.subtitle}
            </p>
          </div>
        </div>

        {/* Raised Sheet Content */}
        <div className="-mt-6 relative z-20 rounded-t-[26px] bg-[#FFFFFF] dark:bg-[#0A0607] px-4 sm:px-6 pt-5 pb-6 space-y-5">
          {/* Overview / Journey / Details Tab Bar */}
          <div className="grid grid-cols-3 p-1 rounded-full bg-[#F8F1F1] dark:bg-[#120C0E] border border-[#EFE2E2] dark:border-[#261C1F]">
            {(
              [
                ["overview", "Overview"],
                ["journey", "Journey"],
                ["details", "Details"],
              ] as const
            ).map(([tabKey, label]) => {
              const active = detailTab === tabKey;
              return (
                <button
                  key={tabKey}
                  type="button"
                  onClick={() => setDetailTab(tabKey)}
                  className={`min-h-[38px] rounded-full text-[13px] font-semibold transition-colors cursor-pointer ${
                    active
                      ? "bg-[#690719] dark:bg-[#7A0B20] text-white dark:text-[#F5F3F2] shadow-xs"
                      : "text-[#6B575A] dark:text-[#A8A1A2] hover:text-[#22070B] dark:hover:text-[#F5F3F2]"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          {detailTab === "overview" ? (
            <div className="space-y-4">
              {/* Day Counter + Circular Ring + Streak Line */}
              <section className="rounded-[20px] bg-[#FAF4F4] dark:bg-[#120C0E] border border-[#EFE2E2] dark:border-[#261C1F] p-4 space-y-4">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-baseline gap-1.5">
                    <span className="font-editorial text-[28px] font-bold text-[#22070B] dark:text-[#F5F3F2] tabular-nums">
                      Day {selectedRoutine.dayCount}
                    </span>
                    <span className="text-[19px] text-[#6B575A] dark:text-[#A8A1A2] tabular-nums">
                      of {totalDays}
                    </span>
                  </div>

                  {/* SVG Progress Ring */}
                  <div className="relative w-16 h-16 shrink-0 flex items-center justify-center">
                    <svg className="w-16 h-16 -rotate-90" viewBox="0 0 64 64">
                      <circle
                        cx="32"
                        cy="32"
                        r={ringRadius}
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="6"
                        className="text-[#E9D7D9] dark:text-[#261C1F]"
                      />
                      <circle
                        cx="32"
                        cy="32"
                        r={ringRadius}
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="6"
                        strokeLinecap="round"
                        strokeDasharray={ringCircumference}
                        strokeDashoffset={ringOffset}
                        className="text-[#690719] dark:text-[#7A0B20] transition-all duration-300"
                      />
                    </svg>
                    <span className="absolute text-[14px] font-bold text-[#22070B] dark:text-[#F5F3F2] tabular-nums">
                      {progressPct}%
                    </span>
                  </div>
                </div>

                {/* Streak Day Timeline */}
                <div className="relative flex items-center justify-between gap-1 pt-1">
                  <div className="absolute left-3 right-3 top-1/2 -translate-y-1/2 h-[2px] bg-[#E8D5D8] dark:bg-[#261C1F]" />
                  {pastNodes.map((day) => (
                    <span
                      key={`past-${day}`}
                      className="relative z-10 w-6 h-6 rounded-full bg-[#690719] dark:bg-[#7A0B20] text-white dark:text-[#F5F3F2] flex items-center justify-center"
                    >
                      <Check size={12} strokeWidth={2.6} />
                    </span>
                  ))}
                  <span className="relative z-10 w-8 h-8 rounded-full bg-[#690719] dark:bg-[#7A0B20] text-white dark:text-[#F5F3F2] text-[12px] font-bold flex items-center justify-center shadow-xs tabular-nums">
                    {currentDay}
                  </span>
                  {upcomingNodes.map((day) => (
                    <span
                      key={`up-${day}`}
                      className="relative z-10 w-6 h-6 rounded-full bg-[#FFFFFF] dark:bg-[#1B1316] border border-[#E5D3D5] dark:border-[#261C1F] text-[11px] font-medium text-[#6B575A] dark:text-[#A8A1A2] flex items-center justify-center tabular-nums"
                    >
                      {day}
                    </span>
                  ))}
                  <span className="relative z-10 text-[12px] font-bold text-[#6B575A] dark:text-[#A8A1A2] px-1">
                    ···
                  </span>
                </div>
              </section>

              {/* Today's Routine Interactive Card */}
              <section className="rounded-[20px] bg-[#FAF4F4] dark:bg-[#120C0E] border border-[#EFE2E2] dark:border-[#261C1F] p-4 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <CalendarCheck
                      size={17}
                      className="text-[#690719] dark:text-[#D1687A]"
                    />
                    <h2 className="text-[16px] font-bold text-[#22070B] dark:text-[#F5F3F2]">
                      Todays Routine
                    </h2>
                  </div>
                  <span className="text-[13px] font-medium text-[#6B575A] dark:text-[#A8A1A2] tabular-nums">
                    {completedCount} of {periodSteps.length} steps
                  </span>
                </div>

                {/* Morning / Evening Toggle */}
                <div className="grid grid-cols-2 p-1 rounded-full bg-[#FFFFFF] dark:bg-[#1B1316] border border-[#EFE2E2] dark:border-[#261C1F]">
                  {(["Morning", "Evening"] as const).map((period) => {
                    const active = detailTimeToggle === period;
                    return (
                      <button
                        key={period}
                        type="button"
                        onClick={() => setDetailTimeToggle(period)}
                        className={`min-h-[38px] rounded-full text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                          active
                            ? "bg-[#690719] dark:bg-[#7A0B20] text-white dark:text-[#F5F3F2]"
                            : "text-[#6B575A] dark:text-[#A8A1A2]"
                        }`}
                      >
                        {period === "Morning" ? (
                          <Sun size={14} />
                        ) : (
                          <Moon size={14} />
                        )}
                        <span>{period}</span>
                      </button>
                    );
                  })}
                </div>

                {/* 5-Step Product Strip with Interactive Checkboxes */}
                {periodSteps.length === 0 ? (
                  <p className="text-[13px] text-[#6B575A] dark:text-[#A8A1A2]">
                    Nothing is due this {detailTimeToggle === "Morning" ? "morning" : "evening"}. Switch periods if your other steps are scheduled later.
                  </p>
                ) : (
                <div className="grid grid-cols-5 gap-2 sm:gap-3">
                  {periodSteps.map((step) => (
                    <div key={step.id} className="space-y-2 text-center">
                      <button
                        type="button"
                        onClick={() => startStepPlayer(selectedRoutine, step.id)}
                        title={step.productName}
                        className="w-full aspect-[4/4.6] rounded-[14px] bg-[#FFFFFF] dark:bg-[#1B1316] border border-[#EFE2E2] dark:border-[#261C1F] p-1.5 flex items-center justify-center overflow-hidden hover:border-[#690719] dark:hover:border-[#7A0B20] transition-colors cursor-pointer"
                      >
                        <SafeImage
                          src={step.image}
                          alt={step.productName}
                          className="w-full h-full object-cover rounded-[10px]"
                        />
                      </button>

                      <button
                        type="button"
                        aria-label={`Toggle ${step.productName} completed`}
                        onClick={() =>
                          toggleRoutineStep(selectedRoutine.id, step.id)
                        }
                        className={`w-6 h-6 rounded-full mx-auto flex items-center justify-center transition-colors cursor-pointer ${
                          step.completedToday
                            ? "bg-[#690719] dark:bg-[#7A0B20] text-white dark:text-[#F5F3F2]"
                            : "bg-[#FFFFFF] dark:bg-[#1B1316] border border-[#D4BFC2] dark:border-[#2C2023]"
                        }`}
                      >
                        {step.completedToday ? (
                          <Check size={13} strokeWidth={2.6} />
                        ) : null}
                      </button>
                    </div>
                  ))}
                </div>
                )}

                {/* Continue Morning Routine CTA */}
                <button
                  type="button"
                  onClick={() => startStepPlayer(selectedRoutine)}
                  disabled={periodSteps.length === 0}
                  className="w-full min-h-[48px] rounded-full bg-[#690719] dark:bg-[#7A0B20] dark:hover:bg-[#8F122A] text-white dark:text-[#F5F3F2] text-[14px] sm:text-[15px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer shadow-sm hover:opacity-95 transition-all disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  <span>
                    {selectedRoutine.status === "planned"
                      ? `Start ${detailTimeToggle} Routine`
                      : `Continue ${detailTimeToggle} Routine`}
                  </span>
                  <ArrowRight size={17} />
                </button>
              </section>

              {/* Your Journey Preview Card */}
              <section className="rounded-[20px] bg-[#FAF4F4] dark:bg-[#120C0E] border border-[#EFE2E2] dark:border-[#261C1F] p-4 space-y-3">
                <button
                  type="button"
                  onClick={() => setDetailTab("journey")}
                  className="w-full flex items-center justify-between text-left cursor-pointer"
                >
                  <div className="flex items-center gap-2">
                    <Sparkles
                      size={16}
                      className="text-[#690719] dark:text-[#D1687A]"
                    />
                    <h2 className="text-[16px] font-bold text-[#22070B] dark:text-[#F5F3F2]">
                      Your Journey
                    </h2>
                  </div>
                  <ChevronRight
                    size={18}
                    className="text-[#6B575A] dark:text-[#A8A1A2]"
                  />
                </button>

                <div className="grid grid-cols-3 gap-2.5">
                  {journeyThumbs.map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => {
                        if (linkedJourney) {
                          navigateContext({
                            type: "journey",
                            id: linkedJourney.id,
                          });
                        } else {
                          setDetailTab("journey");
                        }
                      }}
                      className="aspect-[4/3.6] rounded-[14px] overflow-hidden relative cursor-pointer group"
                    >
                      <SafeImage
                        src={item.photo}
                        alt={item.label}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                      <span className="absolute left-2 bottom-2 px-2.5 py-0.5 rounded-full bg-[#FFF8F6]/90 dark:bg-[#120C0E]/90 text-[#22070B] dark:text-[#F5F3F2] text-[11px] font-semibold shadow-xs">
                        {item.label}
                      </span>
                    </button>
                  ))}
                </div>
              </section>
            </div>
          ) : null}

          {detailTab === "journey" ? (
            <div className="space-y-4">
              {linkedJourney ? (
                <div className="rounded-[20px] bg-[#FAF4F4] dark:bg-[#120C0E] border border-[#EFE2E2] dark:border-[#261C1F] p-4 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <p className="text-[12px] font-semibold text-[#690719] dark:text-[#D1687A]">
                        {linkedJourney.usageDuration} · {linkedJourney.frequency}
                      </p>
                      <h2 className="font-editorial text-[22px] font-bold text-[#22070B] dark:text-[#F5F3F2]">
                        {linkedJourney.title}
                      </h2>
                      <p className="text-[13px] text-[#6B575A] dark:text-[#A8A1A2]">
                        {linkedJourney.note}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => void toggleJourneyVisibility(linkedJourney.id)}
                      className="min-h-[36px] px-3.5 py-1.5 rounded-full bg-white dark:bg-[#1B1316] border border-[#EFE2E2] dark:border-[#2C2023] text-[12px] font-semibold text-[#22070B] dark:text-[#F5F3F2] inline-flex items-center gap-1.5 self-start cursor-pointer"
                    >
                      {linkedJourney.visibility === "public" ? (
                        <>
                          <Unlock size={13} />
                          <span>Public</span>
                        </>
                      ) : (
                        <>
                          <Lock size={13} />
                          <span>Private</span>
                        </>
                      )}
                    </button>
                  </div>

                  <div className="space-y-2.5">
                    {linkedJourney.milestones.map((m) => (
                      <div
                        key={m.id}
                        className="rounded-[14px] bg-white dark:bg-[#1B1316] border border-[#EFE2E2] dark:border-[#261C1F] p-3 flex items-center gap-3"
                      >
                        {m.photo ? (
                          <SafeImage
                            src={m.photo}
                            alt={m.label}
                            className="w-12 h-12 rounded-[10px] object-cover shrink-0"
                          />
                        ) : null}
                        <div className="min-w-0 flex-1">
                          <p className="text-[13px] font-bold text-[#22070B] dark:text-[#F5F3F2]">
                            {m.label} · {m.status}
                          </p>
                          <p className="text-[12px] text-[#6B575A] dark:text-[#A8A1A2]">
                            {m.note}
                          </p>
                        </div>
                        <span className="text-[11px] text-[#6B575A] dark:text-[#A8A1A2] shrink-0">
                          {m.date}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-wrap gap-2.5">
                    <button
                      type="button"
                      onClick={() => setViewMode("complete")}
                      className="min-h-[44px] px-5 rounded-full bg-[#690719] dark:bg-[#7A0B20] dark:hover:bg-[#8F122A] text-white dark:text-[#F5F3F2] text-[13px] font-semibold cursor-pointer transition-colors"
                    >
                      Log Today&apos;s Progress
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        navigateContext({
                          type: "journey",
                          id: linkedJourney.id,
                        })
                      }
                      className="min-h-[44px] px-5 rounded-full bg-[#FFFFFF] dark:bg-[#1B1316] border border-[#EFE2E2] dark:border-[#2C2023] text-[13px] font-semibold text-[#22070B] dark:text-[#F5F3F2] dark:hover:bg-[#241A1D] cursor-pointer transition-colors"
                    >
                      Open Full Journey
                    </button>
                  </div>
                </div>
              ) : (
                <EmptyState
                  title="No journey linked yet"
                  reason="Complete today's sequence to start logging visual progress for this routine."
                  actionLabel="Log Today's Routine"
                  onAction={() => setViewMode("complete")}
                />
              )}
            </div>
          ) : null}

          {detailTab === "details" ? (
            <div className="space-y-4">
              <div className="rounded-[20px] bg-[#FAF4F4] dark:bg-[#120C0E] border border-[#EFE2E2] dark:border-[#261C1F] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-[14px] font-bold text-[#22070B] dark:text-[#F5F3F2]">
                    Full Sequence ({selectedRoutine.steps.length} steps)
                  </p>
                  <span className="text-[12px] text-[#6B575A] dark:text-[#A8A1A2] tabular-nums">
                    {selectedRoutine.participantsCount} practicing
                  </span>
                </div>

                <div className="divide-y divide-[#EFE2E2] dark:divide-[#261C1F]">
                  {selectedRoutine.steps.map((step) => (
                    <div
                      key={step.id}
                      className="py-3 first:pt-1 last:pb-1 flex items-center gap-3"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          toggleRoutineStep(selectedRoutine.id, step.id)
                        }
                        className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 cursor-pointer ${
                          step.completedToday
                            ? "bg-[#690719] dark:bg-[#7A0B20] text-white dark:text-[#F5F3F2]"
                            : "bg-white dark:bg-[#1B1316] border border-[#D4BFC2] dark:border-[#2C2023] text-[12px] font-semibold text-[#6B575A] dark:text-[#A8A1A2]"
                        }`}
                      >
                        {step.completedToday ? (
                          <Check size={14} />
                        ) : (
                          step.order
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => startStepPlayer(selectedRoutine, step.id)}
                        className="flex-1 min-w-0 text-left cursor-pointer"
                      >
                        <p className="text-[14px] font-semibold text-[#22070B] dark:text-[#F5F3F2] truncate">
                          {step.actionTitle ? `${step.actionTitle} · ` : ""}
                          {step.productName}
                        </p>
                        <p className="text-[12px] text-[#6B575A] dark:text-[#A8A1A2] truncate">
                          {step.instruction}
                        </p>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          navigateContext({
                            type: "product",
                            id: step.productId,
                          })
                        }
                        className="text-[12px] font-semibold text-[#690719] dark:text-[#D1687A] shrink-0 cursor-pointer"
                      >
                        Product
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    );
  }

  // ============================================================================
  // STAGE 1: ROUTINE HUB (OVERVIEW)
  // ============================================================================
  return (
    <div className="max-w-[760px] mx-auto space-y-6">
      {/* Page Title */}
      <header className="space-y-1">
        <h1 className="font-editorial text-[34px] sm:text-[38px] font-bold tracking-tight text-[#22070B] dark:text-[#F5F3F2] leading-none">
          Routine
        </h1>
        <p className="text-[14px] text-[#6B575A] dark:text-[#A8A1A2]">
          Your products, routines and progress.
        </p>
      </header>

      <section className="rounded-[20px] border border-[#EFE2E2] dark:border-[#261C1F] bg-[#FDF8F9] dark:bg-[#120C0E] p-4 space-y-3">
        <div>
          <p className="text-[15px] font-semibold text-[#22070B] dark:text-[#F5F3F2]">
            Journey or Routine?
          </p>
          <p className="text-[12px] text-[#6B575A] dark:text-[#A8A1A2] mt-0.5">
            Start a goal-led Journey, or track a Routine on its own — you can link them anytime.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setJourneyEntryOpen(true)}
          className="w-full min-h-[44px] rounded-full bg-[#690719] dark:bg-[#7A0B20] text-white text-[13px] font-semibold cursor-pointer"
        >
          Start Journey or Track Routine
        </button>
      </section>

      {shelf.length > 0 ? (
        <LiveRoutineShelf
          items={shelf}
          variant="compact"
          onProductClick={(productId) => navigateContext({ type: "product", id: productId })}
        />
      ) : null}

      {/* Your Shelf Card */}
      <m.button
        type="button"
        onClick={() => setViewMode("shelf")}
        whileHover={reducedMotion ? undefined : { scale: 1.01 }}
        whileTap={reducedMotion ? undefined : { scale: 0.99 }}
        transition={{ type: "spring", stiffness: 320, damping: 26 }}
        className="w-full rounded-[22px] bg-gradient-to-r from-[#560212] via-[#71091D] to-[#4A0311] dark:from-[#180F12] dark:via-[#120C0E] dark:to-[#0D0809] dark:border dark:border-[#261C1F] text-white dark:text-[#F5F3F2] px-4 py-3.5 flex items-center justify-between gap-3 shadow-sm hover:brightness-105 transition-all cursor-pointer text-left"
      >
        <div className="flex items-center gap-3.5 min-w-0">
          <span className="w-11 h-11 rounded-[14px] bg-white/12 dark:bg-[#1B1316] flex items-center justify-center shrink-0">
            <ShoppingBag size={20} />
          </span>
          <div className="min-w-0">
            <p className="font-editorial text-[20px] font-bold leading-tight">
              Your Shelf
            </p>
            <p className="text-[13px] text-white/80 dark:text-[#A8A1A2] tabular-nums">
              {shelf.length} products
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="flex items-center -space-x-2">
            {shelf.slice(0, 3).map((item) => (
              <div
                key={item.id}
                className="w-11 h-14 rounded-[10px] bg-white p-0.5 shadow-sm overflow-hidden border border-white/60 dark:border-[#2C2023]"
              >
                <SafeImage
                  src={item.image}
                  alt={item.productName}
                  className="w-full h-full object-cover rounded-[8px]"
                />
              </div>
            ))}
          </div>
          <ChevronRight size={18} className="text-white/85 dark:text-[#A8A1A2] ml-1" />
        </div>
      </m.button>

      {/* Your Routines Section */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-editorial text-[24px] font-bold text-[#22070B] dark:text-[#F5F3F2]">
            Your Routines
          </h2>
          <button
            type="button"
            onClick={() => setCreateRoutineModalOpen(true)}
            className="min-h-[38px] px-3.5 py-1.5 rounded-full bg-[#FAF2F2] dark:bg-[#1B1316] border border-[#EFE2E2] dark:border-[#2C2023] text-[13px] font-semibold text-[#22070B] dark:text-[#F5F3F2] inline-flex items-center gap-1.5 hover:border-[#690719] dark:hover:border-[#3A2B30] cursor-pointer"
          >
            <Plus size={15} className="text-[#690719] dark:text-[#D1687A]" />
            <span>New Routine</span>
          </button>
        </div>

        {/* Active / Planned / Past Filter Pills */}
        <div className="flex items-center gap-2 flex-wrap">
          {(
            [
              ["active", `Active (${activeRoutines.length})`],
              ["planned", `Planned (${plannedRoutines.length})`],
              ["past", `Past (${pastRoutines.length})`],
            ] as const
          ).map(([tabId, label]) => {
            const isSelected = statusFilter === tabId;
            return (
              <button
                key={tabId}
                type="button"
                onClick={() => setStatusFilter(tabId)}
                className={`min-h-[38px] px-4 py-1.5 rounded-full text-[13px] font-semibold transition-colors cursor-pointer tabular-nums ${
                  isSelected
                    ? "bg-[#690719] dark:bg-[#7A0B20] text-white dark:text-[#F5F3F2] shadow-xs"
                    : "bg-[#F6EFEF] dark:bg-[#120C0E] dark:border dark:border-[#261C1F] text-[#6B575A] dark:text-[#A8A1A2] hover:text-[#22070B] dark:hover:text-[#F5F3F2]"
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        {/* Routine Cards List */}
        {filteredHubRoutines.length === 0 ? (
          <EmptyState
            title={`No ${statusFilter} routines yet`}
            reason="Select 2 to 5 products from your Shelf to create a calm daily sequence."
            actionLabel="New Routine"
            onAction={() => setCreateRoutineModalOpen(true)}
          />
        ) : (
          <div className="space-y-3">
            {filteredHubRoutines.map((routine) => {
              const totalDays = routine.totalDays ?? 30;
              const pct = computeRoutineProgressPct(routine);
              const cover =
                routine.coverImage ??
                routine.steps[0]?.image ??
                HOME_VISUALS.avatarMaya;

              return (
                <div
                  key={routine.id}
                  onClick={() => openRoutineDetail(routine)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      openRoutineDetail(routine);
                    }
                  }}
                  className="rounded-[22px] bg-gradient-to-r from-[#FAF2F2] via-[#FCF8F8] to-[#F3E7E7] dark:from-[#120C0E] dark:via-[#120C0E] dark:to-[#181013] border border-[#EFE2E2] dark:border-[#261C1F] p-3 flex items-center gap-3.5 hover:border-[#690719]/50 dark:hover:border-[#3A2B30] transition-colors cursor-pointer shadow-xs"
                >
                  <div className="w-[104px] h-[92px] sm:w-[118px] sm:h-[98px] rounded-[16px] overflow-hidden shrink-0 bg-white dark:bg-[#1B1316]">
                    <SafeImage
                      src={cover}
                      alt={routine.title}
                      className="w-full h-full object-cover"
                    />
                  </div>

                  <div className="flex-1 min-w-0 space-y-2">
                    <div>
                      <h3 className="font-editorial text-[20px] sm:text-[22px] font-bold text-[#22070B] dark:text-[#F5F3F2] leading-tight truncate">
                        {routine.title}
                      </h3>
                      <p className="text-[13px] text-[#6B575A] dark:text-[#A8A1A2] tabular-nums">
                        {routine.status === "planned"
                          ? `Planned · ${totalDays} days`
                          : routine.status === "past"
                            ? `Completed · ${routine.dayCount} days`
                            : `Day ${routine.dayCount} of ${totalDays}`}
                      </p>
                    </div>

                    <div className="flex items-center gap-2.5">
                      <div className="flex-1 h-1.5 rounded-full bg-[#E5D4D6] dark:bg-[#1B1316] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#690719] dark:bg-[#7A0B20] transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="text-[12px] font-semibold text-[#22070B] dark:text-[#F5F3F2] tabular-nums shrink-0">
                        {pct}%
                      </span>
                    </div>
                  </div>

                  {routine.status === "planned" ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        activateRoutine(routine.id);
                        setStatusFilter("active");
                      }}
                      className="min-h-[34px] px-3 rounded-full bg-[#690719] dark:bg-[#7A0B20] dark:hover:bg-[#8F122A] text-white dark:text-[#F5F3F2] text-[12px] font-semibold shrink-0 cursor-pointer"
                    >
                      Start
                    </button>
                  ) : (
                    <span className="w-9 h-9 rounded-full bg-[#690719] dark:bg-[#7A0B20] text-white dark:text-[#F5F3F2] flex items-center justify-center shrink-0">
                      <ChevronRight size={18} />
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Routine Insights Footer Card */}
      <button
        type="button"
        onClick={() => setViewMode("insights")}
        className="w-full rounded-[22px] bg-[#FAF2F2] dark:bg-[#120C0E] border border-[#EFE2E2] dark:border-[#261C1F] px-4 py-4 flex items-center justify-between gap-3 hover:border-[#690719]/50 dark:hover:border-[#3A2B30] transition-colors cursor-pointer text-left"
      >
        <div className="flex items-center gap-3.5 min-w-0">
          <span className="w-10 h-10 rounded-[12px] bg-[#F3E2E4] dark:bg-[#1B1316] text-[#690719] dark:text-[#D1687A] flex items-center justify-center shrink-0">
            <BarChart3 size={20} />
          </span>
          <div className="min-w-0">
            <p className="font-editorial text-[19px] font-bold text-[#22070B] dark:text-[#F5F3F2] leading-tight">
              Routine Insights
            </p>
            <p className="text-[12px] sm:text-[13px] text-[#6B575A] dark:text-[#A8A1A2]">
              See how your routines are working for you.
            </p>
          </div>
        </div>

        <span className="w-10 h-10 rounded-full bg-[#F3E2E4] dark:bg-[#1B1316] text-[#690719] dark:text-[#D1687A] flex items-center justify-center shrink-0">
          <TrendingUp size={18} />
        </span>
      </button>
    </div>
  );
}
