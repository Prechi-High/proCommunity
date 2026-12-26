import { useEffect, useMemo, useState } from "react";
import { Camera, ImagePlus } from "lucide-react";
import { AnimatePresence, m } from "motion/react";
import { CircleMomentComposer } from "@/components/circles/CircleMomentComposer";
import { ErrorNote, refreshStoreRoutines } from "@/components/routine/routineUi";
import { decreasePercentPerUse } from "@/services/depletion";
import { trackRoutineProduct } from "@/services/routineService";
import {
  awardCheckinPoints,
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

type Phase = "step" | "photo" | "done";

/**
 * Shared check-in for personal, journey, and Circle routines.
 * Due products come from each product's time and frequency, so a night-only
 * product is absent from the morning check-in.
 */
export function RoutineTracker({ routine, meta, onClose, onOpenCircle }: Props) {
  const profile = useUnmaskStore((s) => s.profile);
  const adjustRoutineQuantity = useUnmaskStore((s) => s.adjustRoutineQuantity);

  const [stepIds] = useState(() =>
    routine.steps.filter((step) => step.dueNow !== false && step.sessionState !== "not_due").map((step) => step.id),
  );
  const steps = useMemo(
    () => stepIds.map((id) => routine.steps.find((step) => step.id === id)).filter((step) => step !== undefined),
    [stepIds, routine.steps],
  );
  const firstOpen = steps.findIndex((step) => !step.completedToday && !step.skippedToday);

  const [phase, setPhase] = useState<Phase>(steps.length === 0 || firstOpen === -1 ? "done" : "step");
  const [index, setIndex] = useState(Math.max(0, firstOpen));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [usedCount, setUsedCount] = useState(() => steps.filter((step) => step.completedToday).length);
  const [points, setPoints] = useState<number | null>(null);
  const [previous, setPrevious] = useState<DayPhoto | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [sharing, setSharing] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draftPercent, setDraftPercent] = useState(100);
  const [sessionId, setSessionId] = useState<string | null>(routine.currentSessionId ?? null);

  const period = routine.timeOfDay === "Evening" ? "Night" : routine.timeOfDay === "Morning" ? "Morning" : "Today's";
  const step = steps[index];
  const day = Math.max(1, routine.dayCount);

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

  useEffect(() => {
    if (!step) return;
    setDraftPercent(Math.round(step.remainingPercent ?? 100));
    setEditing(false);
  }, [step?.id]);

  const finishSession = async (nextSessionId: string | null) => {
    if (meta?.sourceActivityId) {
      try {
        await recordActivityCheckin(meta.sourceActivityId);
      } catch (err) {
        setError(routineErrorMessage(err, "Saved, but the activity check-in did not record."));
      }
    }
    if (nextSessionId) {
      try {
        setPoints(await awardCheckinPoints(nextSessionId));
      } catch {
        setPoints(null);
      }
    }
    setPhase("photo");
  };

  const mark = async (action: "used" | "skipped", remainingAfter?: number) => {
    if (!step) return;
    setBusy(true);
    setError(null);
    try {
      const before = Math.round(step.remainingPercent ?? 100);
      const drop = decreasePercentPerUse({
        kindLabel: step.formatLabel,
        sizeValue: step.sizeValue,
        sizeUnit: step.sizeUnit,
        productName: step.productName,
      });
      const result = await trackRoutineProduct({
        routineId: routine.id,
        routineProductId: step.id,
        action,
        sessionId: sessionId ?? undefined,
        percent: action === "used" ? remainingAfter : undefined,
        decrementPercent: action === "used" && remainingAfter == null ? drop : undefined,
      });
      const nextSession = result.sessionId ?? sessionId;
      if (result.sessionId) setSessionId(result.sessionId);
      if (action === "used") setUsedCount((count) => count + 1);
      await refreshStoreRoutines().catch(() => undefined);
      if (index + 1 >= steps.length) await finishSession(nextSession);
      else setIndex(index + 1);
      void before;
    } catch (err) {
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
          sessionId: sessionId ?? undefined,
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

  const shell = "fixed inset-0 z-[80] mx-auto flex max-w-[480px] flex-col bg-gradient-to-b from-[#1C080E] via-[#2C0B14] to-[#4E1524] text-white";

  if (phase === "step" && step) {
    const left = Math.round((step.remainingPercent ?? 100) * 10) / 10;
    const drop = decreasePercentPerUse({
      kindLabel: step.formatLabel,
      sizeValue: step.sizeValue,
      sizeUnit: step.sizeUnit,
      productName: step.productName,
    });
    const afterUse = Math.max(0, Math.round((left - drop) * 10) / 10);
    return (
      <div className={shell}>
        <div className="flex items-center justify-between px-4 pt-4">
          <button type="button" onClick={onClose} className="text-[22px]" aria-label="Close check-in">
            ‹
          </button>
          <p className="text-[15px] font-bold">Check-In · {period} Routine</p>
          <span className="w-6" />
        </div>
        <div className="mt-4 flex justify-center gap-2">
          {steps.map((item, i) => (
            <span key={item.id} className={`h-2 w-2 rounded-full ${i === index ? "bg-[#FF4FA0]" : i < index ? "bg-[#FFC7DC]" : "bg-white/25"}`} />
          ))}
        </div>
        <p className="mt-3 text-center text-[13px] text-white/70">
          Step {index + 1} of {steps.length}
        </p>
        <AnimatePresence mode="wait">
          <m.div
            key={step.id}
            initial={{ opacity: 0, x: 48, scale: 0.96 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: -48, scale: 0.96 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="flex flex-1 flex-col items-center px-6 pt-6"
          >
            <div className="relative flex h-52 w-40 items-end justify-center overflow-hidden rounded-[28px] border border-[#FF4FA0]/50 bg-white/5 shadow-[0_0_28px_rgba(255,79,160,0.28)]">
              <m.div
                className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#FF4FA0]/80 to-[#FFC7DC]/40"
                initial={false}
                animate={{ height: `${left}%` }}
                transition={{ duration: 0.6 }}
              />
              {step.image ? <img src={step.image} alt="" className="relative z-10 mb-4 h-28 w-28 object-contain" /> : null}
            </div>
            <p className="mt-4 text-[28px] font-bold tabular-nums">{left}%</p>
            <p className="text-[12px] text-white/70">left</p>
            <p className="mt-4 text-[13px] text-[#FFC7DC]">Use your {step.actionTitle && step.actionTitle !== "Other" ? step.actionTitle : "product"}</p>
            <p className="mt-1 text-center text-[20px] font-bold">{step.productName}</p>
            <p className="mt-1 text-[12px] text-white/65">
              One use lowers this by about {drop}%
              {step.sizeValue && step.sizeUnit ? ` · ${step.sizeValue} ${step.sizeUnit}` : ""}
            </p>
            {editing ? (
              <label className="mt-4 w-full text-[13px]">
                Remaining level
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={draftPercent}
                  onChange={(event) => setDraftPercent(Number(event.target.value))}
                  className="mt-2 w-full"
                />
                <span className="mt-1 block text-center tabular-nums">{draftPercent}%</span>
              </label>
            ) : (
              <button type="button" onClick={() => { setDraftPercent(left); setEditing(true); }} className="mt-3 text-[13px] font-semibold text-[#FFC7DC]">
                Adjust level
              </button>
            )}
          </m.div>
        </AnimatePresence>
        {error ? <div className="px-4"><ErrorNote message={error} /></div> : null}
        <div className="space-y-2 px-4 pb-8">
          {editing ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => void adjustRoutineQuantity(routine.id, step.id, draftPercent).then(() => refreshStoreRoutines()).then(() => setEditing(false))}
              className="h-12 w-full rounded-full bg-[#FFC7DC] text-[14px] font-semibold text-[#2A0A1A]"
            >
              Confirm {draftPercent}%
            </button>
          ) : null}
          <button
            type="button"
            disabled={busy || step.completedToday}
            onClick={() => void mark("used", afterUse)}
            className="h-12 w-full rounded-full bg-[#E22C69] text-[14px] font-semibold text-white disabled:opacity-40"
          >
            I&apos;ve Used This
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void mark("skipped")}
            className="h-12 w-full rounded-full border border-white/20 text-[14px] font-semibold"
          >
            {index + 1 >= steps.length ? "Skip and finish" : "Next Product"}
          </button>
        </div>
      </div>
    );
  }

  if (phase === "photo") {
    return (
      <div className={shell}>
        <div className="px-4 pt-5">
          <h1 className="text-[24px] font-bold">Add Progress Photo</h1>
          <p className="mt-1 text-[13px] text-white/70">Track your results and see your skin change over time. Optional, and private unless you share it.</p>
        </div>
        <div className="mt-5 grid grid-cols-2 gap-3 px-4">
          <figure>
            <div className="aspect-[3/4] overflow-hidden rounded-[20px] bg-white/10">
              {previous ? <img src={previous.url} alt="" className="h-full w-full object-cover" /> : null}
            </div>
            <figcaption className="mt-1 text-center text-[12px] text-white/70">{previous ? `Previous · Day ${previous.routineDay ?? "-"}` : "No earlier photo"}</figcaption>
          </figure>
          <figure>
            <div className="flex aspect-[3/4] items-center justify-center overflow-hidden rounded-[20px] border border-dashed border-[#FFC7DC]/50 bg-white/5">
              {preview ? <img src={preview} alt="" className="h-full w-full object-cover" /> : <Camera size={24} />}
            </div>
            <figcaption className="mt-1 text-center text-[12px] font-semibold">Today · Day {day}</figcaption>
          </figure>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2 px-4">
          <label className="flex h-11 cursor-pointer items-center justify-center gap-2 rounded-full bg-white/10 text-[13px] font-semibold">
            <Camera size={15} /> Take a Photo
            <input type="file" accept="image/*" capture="user" className="sr-only" onChange={(event) => setFile(event.target.files?.[0] ?? null)} />
          </label>
          <label className="flex h-11 cursor-pointer items-center justify-center gap-2 rounded-full bg-white/10 text-[13px] font-semibold">
            <ImagePlus size={15} /> Choose from Gallery
            <input type="file" accept="image/*" className="sr-only" onChange={(event) => setFile(event.target.files?.[0] ?? null)} />
          </label>
        </div>
        {error ? <div className="px-4 pt-3"><ErrorNote message={error} /></div> : null}
        <div className="mt-auto space-y-2 px-4 pb-8">
          <button type="button" disabled={busy} onClick={() => setPhase("done")} className="h-12 w-full rounded-full border border-white/20 text-[14px] font-semibold">
            Skip for Now
          </button>
          <button type="button" disabled={busy || !file} onClick={() => void savePhoto()} className="h-12 w-full rounded-full bg-[#E22C69] text-[14px] font-semibold disabled:opacity-40">
            Save & Continue
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={`${shell} items-center px-6 pt-16 text-center`}>
      <p className="text-[28px] font-bold">Routine Completed!</p>
      <p className="mt-2 text-[15px] text-white/80">
        You&apos;ve checked in your {period} Routine for Day {day}.
      </p>
      <div className="mt-6 grid w-full grid-cols-3 gap-2">
        <div className="rounded-[18px] bg-white/10 px-2 py-3">
          <p className="text-[18px] font-bold">Day {day}</p>
        </div>
        <div className="rounded-[18px] bg-white/10 px-2 py-3">
          <p className="text-[18px] font-bold">{usedCount}/{steps.length || usedCount}</p>
          <p className="text-[11px] text-white/70">products</p>
        </div>
        <div className="rounded-[18px] bg-white/10 px-2 py-3">
          <p className="text-[18px] font-bold">{points ?? "—"}</p>
          <p className="text-[11px] text-white/70">points</p>
        </div>
      </div>
      {error ? <div className="mt-4 w-full"><ErrorNote message={error} /></div> : null}
      <div className="mt-8 w-full space-y-2">
        {meta?.sourceCircleId && onOpenCircle ? (
          <button type="button" onClick={() => onOpenCircle(meta.sourceCircleId!)} className="h-12 w-full rounded-full bg-[#E22C69] text-[14px] font-semibold">
            View Today&apos;s Discussion
          </button>
        ) : null}
        <button type="button" onClick={() => setSharing(true)} className="h-12 w-full rounded-full border border-white/20 text-[14px] font-semibold">
          Share My Check-in
        </button>
        <button type="button" onClick={onClose} className="h-11 w-full text-[13px] font-semibold text-white/80">
          Done
        </button>
      </div>
    </div>
  );
}
