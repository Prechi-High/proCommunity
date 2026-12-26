import { useEffect, useMemo, useState } from "react";
import { Camera, ImagePlus } from "lucide-react";
import { LiveRoutineShelf, RitualStepCard, SessionFinaleCard } from "@/components/motion";
import { CircleMomentComposer } from "@/components/circles/CircleMomentComposer";
import {
  ErrorNote,
  FlowScreen,
  card,
  field,
  muted,
  primaryButton,
  refreshStoreRoutines,
  secondaryButton,
} from "@/components/routine/routineUi";
import { trackRoutineProduct } from "@/services/routineService";
import {
  listDayPhotos,
  recordActivityCheckin,
  routineErrorMessage,
  uploadDayPhoto,
  type DayPhoto,
  type RoutineMeta,
} from "@/services/routineLifecycleService";
import { useUnmaskStore } from "@/store/useUnmaskStore";
import type { Routine } from "@/types/unmask";

type Props = {
  routine: Routine;
  meta?: RoutineMeta;
  onClose: () => void;
  onOpenCircle?: (circleId: string) => void;
};

type Phase = "intro" | "step" | "finale" | "photo" | "done";

/**
 * The single check-in surface for personal, journey and activity routines. The
 * routine's own metadata decides which community records are updated.
 */
export function RoutineTracker({ routine, meta, onClose, onOpenCircle }: Props) {
  const profile = useUnmaskStore((s) => s.profile);
  const adjustRoutineQuantity = useUnmaskStore((s) => s.adjustRoutineQuantity);
  const refillRoutineProduct = useUnmaskStore((s) => s.refillRoutineProduct);
  const shelf = useUnmaskStore((s) => s.shelf);

  // Snapshot the due list so refreshes after each step do not shift positions.
  const [stepIds] = useState(() =>
    routine.steps.filter((step) => step.dueNow !== false && step.sessionState !== "not_due").map((step) => step.id),
  );
  const steps = useMemo(
    () => stepIds.map((id) => routine.steps.find((step) => step.id === id)).filter((step) => step !== undefined),
    [stepIds, routine.steps],
  );
  const firstOpen = steps.findIndex((step) => !step.completedToday && !step.skippedToday);

  const [phase, setPhase] = useState<Phase>("intro");
  const [index, setIndex] = useState(Math.max(0, firstOpen));
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [usedCount, setUsedCount] = useState(() => steps.filter((step) => step.completedToday).length);
  const [milestones, setMilestones] = useState<string[]>([]);
  const [previous, setPrevious] = useState<DayPhoto | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [sharing, setSharing] = useState(false);

  const period = routine.timeOfDay === "Evening" ? "Night" : routine.timeOfDay === "Morning" ? "Morning" : "Today's";
  const step = steps[index];
  const day = Math.max(1, routine.dayCount);
  const alreadyDone = steps.length > 0 && firstOpen === -1;

  useEffect(() => {
    listDayPhotos(routine.id)
      .then((photos) => setPrevious(photos[photos.length - 1] ?? null))
      .catch(() => setPrevious(null));
  }, [routine.id]);

  useEffect(() => {
    if (!file) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const finishSession = async () => {
    if (meta?.sourceActivityId) {
      try {
        await recordActivityCheckin(meta.sourceActivityId);
      } catch (err) {
        setError(routineErrorMessage(err, "Saved, but the activity check-in did not record."));
      }
    }
    setPhase("finale");
  };

  const mark = async (productRowId: string, action: "used" | "skipped", decrementPercent?: number) => {
    setBusy(true);
    setError(null);
    try {
      const result = await trackRoutineProduct({
        routineId: routine.id,
        routineProductId: productRowId,
        action,
        sessionId: routine.currentSessionId ?? undefined,
        decrementPercent,
      });
      const achieved = (result as { achievedMilestones?: Array<{ title: string }> }).achievedMilestones ?? [];
      if (achieved.length) setMilestones((items) => [...items, ...achieved.map((m) => m.title)]);
      if (action === "used") setUsedCount((count) => count + 1);
      await refreshStoreRoutines().catch(() => undefined);
      if (index + 1 >= steps.length) await finishSession();
      else setIndex(index + 1);
    } catch (err) {
      setAttempt((value) => value + 1);
      setError(routineErrorMessage(err, "Your check-in didn't save. Please retry."));
    } finally {
      setBusy(false);
    }
  };

  const savePhoto = async () => {
    if (!profile.id) return;
    setBusy(true);
    setError(null);
    try {
      if (file) {
        await uploadDayPhoto({
          userId: profile.id,
          routineId: routine.id,
          file,
          note,
          sessionId: routine.currentSessionId,
          routineDay: day,
          context: { circleId: meta?.sourceCircleId, activityId: meta?.sourceActivityId, journeyId: meta?.journeyId },
        });
      }
      setPhase("done");
    } catch (err) {
      setError(routineErrorMessage(err, "Photo upload failed. Retry, or skip for now."));
    } finally {
      setBusy(false);
    }
  };

  if (sharing) {
    return (
      <CircleMomentComposer
        circleId={meta?.sourceCircleId ?? undefined}
        activityId={meta?.sourceActivityId ?? undefined}
        journeyId={meta?.journeyId ?? undefined}
        circleJourneyId={meta?.circleJourneyId ?? undefined}
        routineId={routine.id}
        onClose={() => setSharing(false)}
        onPublished={() => setSharing(false)}
      />
    );
  }

  if (phase === "intro") {
    return (
      <FlowScreen
        title={routine.title}
        onClose={onClose}
        footer={
          <button type="button" disabled={steps.length === 0 || alreadyDone} onClick={() => setPhase("step")} className={primaryButton}>
            {alreadyDone ? "Already completed" : firstOpen > 0 ? "Continue check-in" : "Start check-in"}
          </button>
        }
      >
        <p className="font-editorial pt-2 text-[24px] font-bold">
          {period} Routine · Day {day}
        </p>
        {meta?.journeyTitle || meta?.sourceCircleName ? (
          <p className={`text-[13px] ${muted}`}>
            {[meta.sourceCircleName, meta.journeyTitle].filter(Boolean).join(" / ")}
          </p>
        ) : null}
        {steps.length === 0 ? (
          <p className={`${card} text-[13px] ${muted}`}>No product is due in this session. Come back at your next scheduled time.</p>
        ) : (
          <ol className="space-y-2">
            {steps.map((item, i) => (
              <li key={item.id} className={`${card} flex items-center gap-3 py-3`}>
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#FBE9EE] text-[12px] font-bold text-[#B0194A] dark:bg-[#211216]">{i + 1}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14px] font-semibold">{item.productName}</span>
                  {item.actionTitle && item.actionTitle !== "Other" ? <span className={`block text-[12px] ${muted}`}>{item.actionTitle}</span> : null}
                </span>
                <span className={`text-[11px] font-semibold ${muted}`}>
                  {item.completedToday ? "Used" : item.skippedToday ? "Skipped" : ""}
                </span>
              </li>
            ))}
          </ol>
        )}
      </FlowScreen>
    );
  }

  if (phase === "step" && step) {
    const percentLeft = Math.round(step.remainingPercent ?? 100);
    return (
      <FlowScreen
        title={`Step ${index + 1} of ${steps.length}`}
        onBack={() => (index > 0 ? setIndex(index - 1) : setPhase("intro"))}
        onClose={onClose}
        footer={
          error ? <ErrorNote message={error} /> : null
        }
      >
        <RitualStepCard
          key={`${step.id}-${attempt}`}
          product={{
            id: step.id,
            name: step.productName,
            brand: step.brand,
            category: step.formatLabel === "Other" ? null : step.formatLabel,
            imageUrl: step.image,
            modelUrl: step.model3dUrl ?? null,
            remainingPercent: percentLeft,
            sectionLabel: period,
          }}
          stepIndex={index + 1}
          totalSteps={steps.length}
          busy={busy}
          onComplete={(id, options) => void mark(id, "used", options?.decrementPercent)}
          onSkip={(id) => void mark(id, "skipped")}
          onQuantityConfirm={(_id, percent) => void adjustRoutineQuantity(routine.id, step.id, percent)}
          onRefill={(stepId) => void refillRoutineProduct(stepId)}
        />
        <div className="text-center">
          <p className="font-editorial text-[26px] font-bold leading-tight">{step.actionTitle && step.actionTitle !== "Other" ? step.actionTitle : "Apply"}</p>
          <p className={`text-[14px] ${muted}`}>{step.productName}</p>
          <p className={`mt-1 text-[12px] tabular-nums ${muted}`}>{percentLeft}% left</p>
        </div>
        <LiveRoutineShelf
          items={shelf}
          variant="cabinet"
          filterProductIds={steps.map((item) => item.productId).filter((id): id is string => Boolean(id))}
        />
        {step.completedToday ? (
          <button type="button" disabled={busy} onClick={() => (index + 1 >= steps.length ? void finishSession() : setIndex(index + 1))} className={primaryButton}>
            Next product
          </button>
        ) : null}
      </FlowScreen>
    );
  }

  if (phase === "finale") {
    return (
      <FlowScreen title="Check-in" onClose={onClose}>
        {error ? <ErrorNote message={error} /> : null}
        <SessionFinaleCard
          sectionLabel={period}
          dayCount={day}
          milestones={milestones.map((label) => ({ id: label, label }))}
          onOpenProgressCamera={() => setPhase("photo")}
          onDismiss={() => setPhase("done")}
        />
      </FlowScreen>
    );
  }

  if (phase === "photo") {
    return (
      <FlowScreen
        title="Progress photo"
        onClose={onClose}
        footer={
          <>
            {error ? <ErrorNote message={error} /> : null}
            <button type="button" disabled={busy || !file} onClick={() => void savePhoto()} className={primaryButton}>
              {busy ? "Saving…" : "Save photo"}
            </button>
            <button type="button" disabled={busy} onClick={() => setPhase("done")} className="h-10 w-full text-[13px] font-semibold">
              Skip for now
            </button>
          </>
        }
      >
        <p className={`text-[13px] ${muted}`}>Optional, and private to you unless you choose to share it.</p>
        <div className="grid grid-cols-2 gap-3">
          <figure className="space-y-1 text-center">
            <div className="aspect-[3/4] overflow-hidden rounded-2xl bg-[#F4EAEC] dark:bg-[#1B1316]">
              {previous ? <img src={previous.url} alt="Previous progress" className="h-full w-full object-cover" /> : null}
            </div>
            <figcaption className={`text-[12px] ${muted}`}>{previous ? `Day ${previous.routineDay ?? "-"}` : "No earlier photo"}</figcaption>
          </figure>
          <figure className="space-y-1 text-center">
            <div className="flex aspect-[3/4] items-center justify-center overflow-hidden rounded-2xl border border-dashed border-[#D9B8BF] bg-white dark:border-[#3A2B30] dark:bg-[#120C0E]">
              {preview ? <img src={preview} alt="Today's progress" className="h-full w-full object-cover" /> : <Camera size={24} className={muted} />}
            </div>
            <figcaption className="text-[12px] font-semibold">Today · Day {day}</figcaption>
          </figure>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <label className={`${secondaryButton} cursor-pointer`}>
            <Camera size={15} /> Take photo
            <input type="file" accept="image/*" capture="user" className="sr-only" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          </label>
          <label className={`${secondaryButton} cursor-pointer`}>
            <ImagePlus size={15} /> Choose
            <input type="file" accept="image/*" className="sr-only" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          </label>
        </div>
        <input value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} placeholder="Note about today (optional)" aria-label="Photo note" className={field} />
      </FlowScreen>
    );
  }

  return (
    <FlowScreen title="Check-in" onClose={onClose}>
      <div className="flex flex-col items-center gap-2 pt-8 text-center">
        <p className="font-editorial text-[28px] font-bold">Routine Completed! 🎉</p>
        <p className="text-[15px] font-semibold">
          {period} Routine — Day {day}
        </p>
        <p className={`text-[14px] ${muted}`}>
          {usedCount}/{steps.length} products used
        </p>
        {error ? <ErrorNote message={error} /> : null}
        <div className="mt-4 w-full space-y-2">
          <button type="button" onClick={() => setSharing(true)} className={primaryButton}>
            Share My Check-in
          </button>
          {meta?.sourceCircleId && onOpenCircle ? (
            <button type="button" onClick={() => onOpenCircle(meta.sourceCircleId!)} className={`${secondaryButton} w-full`}>
              View Today&apos;s Discussion
            </button>
          ) : null}
          <button type="button" onClick={onClose} className="h-10 w-full text-[13px] font-semibold">
            Done
          </button>
        </div>
      </div>
    </FlowScreen>
  );
}
