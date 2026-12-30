import { useEffect, useMemo, useState } from "react";
import { Calendar, Camera, Check, ChevronRight, ImagePlus, Zap } from "lucide-react";
import { AnimatePresence, m } from "motion/react";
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
import { isRoutineStepDue } from "@/services/routineSchedule";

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
  const openMomentComposer = useUnmaskStore((s) => s.openMomentComposer);
  const adjustRoutineQuantity = useUnmaskStore((s) => s.adjustRoutineQuantity);

  const [stepIds] = useState(() =>
    routine.steps.filter((step) => isRoutineStepDue(step) && step.sessionState !== "missed").map((step) => step.id),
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
  const [preparingMoment, setPreparingMoment] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draftPercent, setDraftPercent] = useState(100);
  const [sessionId, setSessionId] = useState<string | null>(routine.currentSessionId ?? null);

  const period = routine.timeOfDay === "Evening" ? "Night" : routine.timeOfDay === "Morning" ? "Morning" : "Today's";
  const step = steps[index];
  const day = Math.max(1, routine.dayCount);

  useEffect(() => {
    listDayPhotos(routine.id)
      .then((photos) => setPrevious(photos.find((photo) => photo.routineDay != null && photo.routineDay < day && Boolean(photo.url)) ?? null))
      .catch(() => setPrevious(null));
  }, [routine.id, day]);

  useEffect(() => {
    if (phase !== "done" || !sessionId || points != null) return;
    awardCheckinPoints(sessionId)
      .then(setPoints)
      .catch(() => setPoints(null));
  }, [phase, sessionId, points]);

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
    if (!isRoutineStepDue(step) || step.sessionState === "missed") {
      setError("This scheduled time has passed. Check in during the next scheduled session.");
      return;
    }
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

  const shareProgress = async () => {
    if (preparingMoment) return;
    setPreparingMoment(true);
    setError(null);
    try {
      const media: File[] = [];
      if (file && previous?.url) {
        const response = await fetch(previous.url);
        if (!response.ok) throw new Error("Could not load your earlier progress photo. Please retry.");
        const blob = await response.blob();
        if (!blob.type.startsWith("image/")) throw new Error("The earlier progress photo could not be loaded.");
        const extension = blob.type === "image/png" ? "png" : blob.type === "image/webp" ? "webp" : blob.type === "image/gif" ? "gif" : "jpg";
        media.push(new File([blob], `progress-day-${previous.routineDay ?? "previous"}.${extension}`, { type: blob.type }));
      }
      if (file) media.push(file);
      const periodStyle = routine.timeOfDay === "Morning" ? "Morning Routine" : routine.timeOfDay === "Evening" ? "Evening Routine" : null;
      const caption = previous?.routineDay != null && file
        ? `My progress from Day ${previous.routineDay} to Day ${day} of ${routine.title}.`
        : `Day ${day} progress on ${routine.title}.`;
      onClose();
      openMomentComposer("Progress", meta?.sourceCircleId ?? undefined, {
        routineId: routine.id, journeyId: meta?.journeyId ?? undefined,
        circleJourneyId: meta?.circleJourneyId ?? undefined,
        files: media, mediaLabels: file && previous?.url ? [`Day ${previous.routineDay}`, `Day ${day}`] : file ? [`Day ${day}`] : [], caption, styles: [...(periodStyle ? [periodStyle] : []), "Progress"],
      });
    } catch (cause) {
      setError(routineErrorMessage(cause, "Could not prepare your progress photos. Please retry."));
    } finally {
      setPreparingMoment(false);
    }
  };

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
        <div className="mt-5 flex items-center justify-center px-10">
          {steps.map((item, i) => (
            <span key={item.id} className="flex flex-1 items-center last:flex-none">
              <span className={`h-3.5 w-3.5 shrink-0 rounded-full ${i === index ? "bg-[#FF4FA0] shadow-[0_0_12px_rgba(255,79,160,0.9)]" : i < index ? "bg-[#FFC7DC]" : "border border-white/40 bg-transparent"}`} />
              {i < steps.length - 1 ? <span className={`mx-1 h-px flex-1 ${i < index ? "bg-[#FFC7DC]" : "bg-white/25"}`} /> : null}
            </span>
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
            className="flex flex-1 flex-col items-center px-6 pt-8"
          >
            <div className="relative flex h-56 w-56 items-center justify-center">
              <div className="absolute inset-0 rounded-full border-[5px] border-[#FF8FBF] shadow-[0_0_36px_rgba(255,120,170,0.75)]" />
              <div className="relative z-10 flex h-[188px] w-[188px] items-center justify-center overflow-hidden rounded-full bg-[#2A0A1A]">
                {step.image ? <img src={step.image} alt="" className="h-full w-full object-cover" /> : null}
              </div>
              <div className="absolute -right-2 top-8 z-20 flex h-[74px] w-[74px] flex-col items-center justify-center rounded-full bg-[#1C080E] shadow-[0_0_16px_rgba(255,79,160,0.45)]">
                <svg viewBox="0 0 74 74" className="absolute inset-0 -rotate-90" aria-hidden>
                  <circle cx="37" cy="37" r="32" fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="4" />
                  <circle
                    cx="37"
                    cy="37"
                    r="32"
                    fill="none"
                    stroke="#FF4FA0"
                    strokeWidth="4"
                    strokeLinecap="round"
                    strokeDasharray={`${(Math.max(0, Math.min(100, left)) / 100) * 201} 201`}
                  />
                </svg>
                <p className="relative text-[18px] font-bold tabular-nums">{left}%</p>
                <p className="relative text-[10px] text-white/70">left</p>
              </div>
            </div>
            <p className="mt-6 text-[22px] font-bold">Use your {step.actionTitle && step.actionTitle !== "Other" ? step.actionTitle : "product"}</p>
            <p className="mt-1 text-center text-[15px] text-white/80">{step.productName}</p>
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
              <button type="button" onClick={() => { setDraftPercent(left); setEditing(true); }} className="mt-3 text-[12px] font-semibold text-white/55">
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
            className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#E22C69] text-[14px] font-semibold text-white disabled:opacity-40"
          >
            <Check size={16} />
            I&apos;ve Used This
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void mark("skipped")}
            className="inline-flex h-12 w-full items-center justify-center gap-1 rounded-full bg-[#FFC7DC] text-[14px] font-semibold text-[#2A0A1A]"
          >
            {index + 1 >= steps.length ? "Skip and finish" : "Next Product"}
            {index + 1 >= steps.length ? null : <ChevronRight size={16} />}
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
        <div className="mt-5 flex items-center gap-2 px-4">
          <figure className="min-w-0 flex-1">
            <div className="relative h-[210px] overflow-hidden rounded-[22px] bg-white/10">
              {previous ? <img src={previous.url} alt="" className="h-full w-full object-cover" /> : null}
              <span className="absolute bottom-2 left-2 rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-[#2A0A1A]">
                {previous ? `Previous (Day ${previous.routineDay ?? "-"})` : "No earlier photo"}
              </span>
            </div>
          </figure>
          <span className="text-[22px] text-white" aria-hidden>→</span>
          <figure className="min-w-0 flex-1">
            <label className="relative flex h-[210px] cursor-pointer items-center justify-center overflow-hidden rounded-[22px] bg-white/5">
              {preview ? <img src={preview} alt="" className="h-full w-full object-cover" /> : <span className="flex h-12 w-12 items-center justify-center rounded-full bg-black/45"><Camera size={22} /></span>}
              <span className="absolute bottom-2 left-2 rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-[#2A0A1A]">Today (Day {day})</span>
              <input type="file" accept="image/*" capture="user" className="sr-only" onChange={(event) => setFile(event.target.files?.[0] ?? null)} />
            </label>
          </figure>
        </div>
        <div className="mx-4 mt-4 overflow-hidden rounded-[18px] bg-[#FFF7F8] text-[#22070B]">
          <label className="flex h-12 cursor-pointer items-center gap-3 px-4 text-[14px] font-semibold">
            <Camera size={16} className="text-[#E22C69]" /> Take a Photo
            <input type="file" accept="image/*" capture="user" className="sr-only" onChange={(event) => setFile(event.target.files?.[0] ?? null)} />
          </label>
          <label className="flex h-12 cursor-pointer items-center gap-3 border-t border-[#F0E2E5] px-4 text-[14px] font-semibold">
            <ImagePlus size={16} className="text-[#E22C69]" /> Choose from Gallery
            <input type="file" accept="image/*" className="sr-only" onChange={(event) => setFile(event.target.files?.[0] ?? null)} />
          </label>
        </div>
        {error ? <div className="px-4 pt-3"><ErrorNote message={error} /></div> : null}
        <div className="mt-auto flex items-center gap-3 px-4 pb-8">
          <button type="button" disabled={busy} onClick={() => { setFile(null); setPhase("done"); }} className="h-12 shrink-0 px-2 text-[14px] font-semibold text-white/85">
            Skip for Now
          </button>
          <button type="button" disabled={busy || !file} onClick={() => void savePhoto()} className="h-12 flex-1 rounded-full bg-[#E22C69] text-[14px] font-semibold disabled:opacity-40">
            Save & Continue →
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={`${shell} items-center overflow-hidden px-6 pt-16 text-center`}>
      <button type="button" aria-label="Close check-in" onClick={onClose} className="absolute left-4 top-4 text-[22px]">
        ‹
      </button>
      <div className="pointer-events-none absolute inset-0" aria-hidden>
        {Array.from({ length: 18 }, (_, index) => (
          <span
            key={index}
            className="absolute top-0 h-2 w-2 rounded-sm"
            style={{
              left: `${6 + ((index * 17) % 88)}%`,
              background: index % 2 ? "#FFC7DC" : "#FF4FA0",
              animation: `circle-confetti 1.8s ease-in ${index * 0.05}s both`,
            }}
          />
        ))}
        <style>{`@keyframes circle-confetti { from { transform: translateY(-12px) rotate(0deg); opacity: 1; } to { transform: translateY(720px) rotate(220deg); opacity: 0.15; } }`}</style>
      </div>
      <span className="flex h-20 w-20 items-center justify-center rounded-full border-4 border-white bg-[#E22C69] shadow-[0_0_28px_rgba(255,79,160,0.7)]">
        <Check size={36} />
      </span>
      <p className="mt-4 text-[28px] font-bold">Routine Completed! 🎉</p>
      <p className="mt-2 text-[15px] text-white/80">
        You&apos;ve checked in your {period} Routine for Day {day}.
      </p>
      <div className="mt-6 grid w-full grid-cols-3 gap-2">
        <div className="rounded-[18px] bg-white/10 px-2 py-3">
          <Calendar size={16} className="mx-auto text-[#FFC7DC]" />
          <p className="mt-1 text-[18px] font-bold">Day {day}</p>
        </div>
        <div className="rounded-[18px] bg-white/10 px-2 py-3">
          <Check size={16} className="mx-auto text-[#FFC7DC]" />
          <p className="mt-1 text-[18px] font-bold">{usedCount}/{steps.length || usedCount}</p>
          <p className="text-[11px] text-white/70">products</p>
        </div>
        <div className="rounded-[18px] bg-white/10 px-2 py-3">
          <Zap size={16} className="mx-auto text-[#FFC7DC]" />
          <p className="mt-1 text-[18px] font-bold">{points == null ? "—" : `+${points}`}</p>
          <p className="text-[11px] text-white/70">points</p>
        </div>
      </div>
      {error ? <div className="mt-4 w-full"><ErrorNote message={error} /></div> : null}
      <div className="mt-8 w-full space-y-2">
        <button type="button" disabled={preparingMoment} onClick={() => void shareProgress()} className="h-12 w-full rounded-full bg-[#E22C69] text-[14px] font-semibold">
          {preparingMoment ? "Preparing your Moment..." : meta?.sourceCircleId ? "Share this Moment with Circle" : "Share this Moment"}
        </button>
        {meta?.sourceCircleId && onOpenCircle ? (
          <button type="button" onClick={() => onOpenCircle(meta.sourceCircleId!)} className="h-12 w-full text-[14px] font-semibold text-white">
            View Today&apos;s Discussion →
          </button>
        ) : null}
        <button type="button" onClick={onClose} className="sr-only">
          Done
        </button>
      </div>
    </div>
  );
}
