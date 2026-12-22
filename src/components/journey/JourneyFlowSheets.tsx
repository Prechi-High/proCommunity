import { useEffect, useMemo, useState } from "react";
import {
  ChevronRight,
  Compass,
  Info,
  Layers,
  Map,
  Route,
  Sparkles,
} from "lucide-react";
import { BottomSheet } from "@/components/ui/Primitives";
import { targetTypeFromWeeksChoice, journeyProgressLabel } from "@/lib/journeyDisplay";
import { useUnmaskStore } from "@/store/useUnmaskStore";
import type { Circle } from "@/types/unmask";

const WEEK_OPTIONS = [
  { id: "4", label: "4 weeks" },
  { id: "8", label: "8 weeks" },
  { id: "12", label: "12 weeks" },
  { id: "none", label: "No time frame" },
] as const;

function JourneyLearnSheet({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  return (
    <BottomSheet open={open} onClose={onClose} title="Journey vs Routine" subtitle="How they work together">
      <div className="space-y-3 text-[13px] text-[#444] dark:text-[#C5BFC0] leading-relaxed">
        <p>
          <strong className="text-[#111] dark:text-[#F5F3F2]">Journey</strong> is your goal or season of change — it
          can span multiple routines and does not have to be tied to one product.
        </p>
        <p>
          <strong className="text-[#111] dark:text-[#F5F3F2]">Routine</strong> is the method you follow day to day. You
          can track a Routine without a Journey, or attach it to one when you are ready.
        </p>
        <p>You can end a Journey at any time; history and past Routines stay intact.</p>
      </div>
    </BottomSheet>
  );
}

/** G1 — Start Journey / Track Routine entry */
export function JourneyEntrySheet() {
  const open = useUnmaskStore((s) => s.journeyEntryOpen);
  const setOpen = useUnmaskStore((s) => s.setJourneyEntryOpen);
  const openStart = useUnmaskStore((s) => s.openStartJourneySheet);
  const openTrack = useUnmaskStore((s) => s.openTrackRoutineSheet);
  const [learnOpen, setLearnOpen] = useState(false);

  return (
    <>
      <BottomSheet
        open={open}
        onClose={() => setOpen(false)}
        title="What do you want to do?"
        subtitle="Choose how you want to make progress"
      >
        <div className="space-y-3">
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              openStart();
            }}
            className="w-full min-h-[72px] p-4 rounded-[16px] border border-[#E8E7E5] dark:border-[#261C1F] bg-[#F9F8F7] dark:bg-[#1B1316] text-left flex items-center gap-3 cursor-pointer"
          >
            <span className="w-11 h-11 rounded-[12px] bg-white dark:bg-[#241A1D] flex items-center justify-center text-[#690719] dark:text-[#D1687A]">
              <Map size={20} />
            </span>
            <span className="flex-1">
              <span className="block text-[15px] font-semibold text-[#111] dark:text-[#F5F3F2]">Start a Journey</span>
              <span className="block text-[12px] text-[#6B6B6B] dark:text-[#A8A1A2]">
                Set a goal or time frame. Add a Routine when you are ready.
              </span>
            </span>
            <ChevronRight size={18} className="text-[#6B6B6B]" />
          </button>

          <button
            type="button"
            onClick={() => {
              setOpen(false);
              openTrack();
            }}
            className="w-full min-h-[72px] p-4 rounded-[16px] border border-[#E8E7E5] dark:border-[#261C1F] bg-[#F9F8F7] dark:bg-[#1B1316] text-left flex items-center gap-3 cursor-pointer"
          >
            <span className="w-11 h-11 rounded-[12px] bg-white dark:bg-[#241A1D] flex items-center justify-center text-[#690719] dark:text-[#D1687A]">
              <Route size={20} />
            </span>
            <span className="flex-1">
              <span className="block text-[15px] font-semibold text-[#111] dark:text-[#F5F3F2]">Track a Routine</span>
              <span className="block text-[12px] text-[#6B6B6B] dark:text-[#A8A1A2]">
                Build or continue a routine. Optionally link it to a Journey or Circle.
              </span>
            </span>
            <ChevronRight size={18} className="text-[#6B6B6B]" />
          </button>

          <button
            type="button"
            onClick={() => setLearnOpen(true)}
            className="w-full min-h-[44px] text-[13px] font-semibold text-[#690719] dark:text-[#D1687A] cursor-pointer"
          >
            Learn how Journey and Routine work
          </button>
        </div>
      </BottomSheet>
      <JourneyLearnSheet open={learnOpen} onClose={() => setLearnOpen(false)} />
    </>
  );
}

/** G2 — Start Journey wizard */
export function StartJourneySheet() {
  const open = useUnmaskStore((s) => s.startJourneyOpen);
  const setOpen = useUnmaskStore((s) => s.setStartJourneyOpen);
  const createJourneyOnServer = useUnmaskStore((s) => s.createJourneyOnServer);
  const routines = useUnmaskStore((s) => s.routines);
  const circles = useUnmaskStore((s) => s.circles);
  const profile = useUnmaskStore((s) => s.profile);
  const navigateContext = useUnmaskStore((s) => s.navigateContext);

  const [step, setStep] = useState(0);
  const [title, setTitle] = useState("");
  const [focusText, setFocusText] = useState("");
  const [weeksChoice, setWeeksChoice] = useState<string>("none");
  const [circleMode, setCircleMode] = useState<"none" | "circle">("none");
  const [circleId, setCircleId] = useState("");
  const [routineId, setRoutineId] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const myRoutines = useMemo(
    () => routines.filter((r) => r.creatorId === profile.id && r.status === "active"),
    [routines, profile.id],
  );
  const selectedCircle: Circle | undefined = circles.find((c) => c.id === circleId);

  useEffect(() => {
    if (!open) {
      setStep(0);
      setTitle("");
      setFocusText("");
      setWeeksChoice("none");
      setCircleMode("none");
      setCircleId("");
      setRoutineId("");
      setError("");
      setSaving(false);
    }
  }, [open]);

  const target = targetTypeFromWeeksChoice(weeksChoice);
  const focus = focusText
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const handleCreate = async () => {
    setError("");
    setSaving(true);
    try {
      const id = await createJourneyOnServer({
        title: title.trim(),
        description: focus.length ? focus.join(" · ") : undefined,
        focus,
        targetType: target.targetType,
        targetValue: target.targetValue,
        routineId: routineId || null,
        circleId: circleMode === "circle" && circleId ? circleId : null,
      });
      setOpen(false);
      navigateContext({ type: "journey", id });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not create Journey.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <BottomSheet
      open={open}
      onClose={() => setOpen(false)}
      title="Start a Journey"
      subtitle={
        step === 0
          ? "What are you working toward?"
          : step === 1
            ? "Choose a time frame"
            : step === 2
              ? "Circle (optional)"
              : "Preview"
      }
    >
      <div className="space-y-4 pb-2">
        {step === 0 ? (
          <>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Calm barrier, even tone, less reactivity"
              className="w-full min-h-[48px] px-3 rounded-[12px] border border-[#E8E7E5] dark:border-[#261C1F] bg-[#F9F8F7] dark:bg-[#1B1316] text-[14px]"
            />
            <textarea
              value={focusText}
              onChange={(e) => setFocusText(e.target.value)}
              rows={2}
              placeholder="Focus areas (comma-separated, optional)"
              className="w-full rounded-[12px] p-3 border border-[#E8E7E5] dark:border-[#261C1F] bg-[#F9F8F7] dark:bg-[#1B1316] text-[14px] resize-none"
            />
          </>
        ) : null}

        {step === 1 ? (
          <>
            <Summary className="text-[12px] text-[#690719] dark:text-[#D1687A]">
              You can end your Journey at any time — nothing is deleted.
            </Summary>
            <div className="grid grid-cols-2 gap-2">
              {WEEK_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setWeeksChoice(opt.id)}
                  className={`min-h-[44px] rounded-full text-[13px] font-semibold cursor-pointer ${
                    weeksChoice === opt.id
                      ? "bg-[#690719] text-white"
                      : "bg-[#F6EFEF] dark:bg-[#1B1316] border border-[#EDE4E5] dark:border-[#2C2023]"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </>
        ) : null}

        {step === 2 ? (
          <>
            <div className="flex gap-2">
              {(["none", "circle"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setCircleMode(m)}
                  className={`flex-1 min-h-[40px] rounded-full text-[13px] font-semibold cursor-pointer ${
                    circleMode === m ? "bg-[#690719] text-white" : "bg-[#F6EFEF] dark:bg-[#1B1316]"
                  }`}
                >
                  {m === "none" ? "No Circle" : "Choose a Circle"}
                </button>
              ))}
            </div>
            {circleMode === "circle" ? (
              <div className="space-y-2 max-h-[180px] overflow-y-auto">
                {circles.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setCircleId(c.id)}
                    className={`w-full text-left p-3 rounded-[12px] border cursor-pointer ${
                      circleId === c.id
                        ? "border-[#690719] bg-[#FDF6F7]"
                        : "border-[#E8E7E5] dark:border-[#261C1F]"
                    }`}
                  >
                    <p className="text-[14px] font-semibold">{c.name}</p>
                    <p className="text-[12px] text-[#6B6B6B]">{c.topic}</p>
                    <p className="text-[11px] text-[#8C2B3D] mt-1">
                      Circle programs use open routine/product policy until a program is published.
                    </p>
                  </button>
                ))}
              </div>
            ) : null}
            <label className="block text-[12px] font-semibold text-[#6B6B6B]">Link an existing Routine (optional)</label>
            <select
              value={routineId}
              onChange={(e) => setRoutineId(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-[12px] border border-[#E8E7E5] dark:border-[#261C1F] bg-white dark:bg-[#1B1316] text-[14px]"
            >
              <option value="">None — build later</option>
              {myRoutines.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.title}
                </option>
              ))}
            </select>
          </>
        ) : null}

        {step === 3 ? (
          <div className="rounded-[16px] border border-[#EDE4E5] dark:border-[#261C1F] p-4 space-y-2">
            <p className="text-[16px] font-bold">{title || "Your Journey"}</p>
            <p className="text-[13px] text-[#6B6B6B]">
              Time frame: {target.targetType === "weeks" ? `${target.targetValue} weeks` : "No time frame"}
            </p>
            {focus.length ? (
              <p className="text-[13px]">Focus: {focus.join(", ")}</p>
            ) : null}
            {selectedCircle ? (
              <p className="text-[13px] flex items-center gap-1">
                <Compass size={14} /> Circle: {selectedCircle.name}
              </p>
            ) : null}
            {routineId ? (
              <p className="text-[13px] flex items-center gap-1">
                <Layers size={14} /> Starts with linked Routine
              </p>
            ) : (
              <p className="text-[13px] text-[#690719]">You can add your first Routine after creating.</p>
            )}
          </div>
        ) : null}

        {error ? <p className="text-[13px] text-red-600">{error}</p> : null}

        <div className="flex gap-2 pt-2">
          {step > 0 ? (
            <button
              type="button"
              onClick={() => setStep((s) => s - 1)}
              className="flex-1 min-h-[44px] rounded-full border border-[#690719] text-[#690719] font-semibold cursor-pointer"
            >
              Back
            </button>
          ) : null}
          <button
            type="button"
            disabled={
              saving ||
              (step === 0 && !title.trim()) ||
              (step === 2 && circleMode === "circle" && !circleId)
            }
            onClick={() => {
              if (step < 3) setStep((s) => s + 1);
              else void handleCreate();
            }}
            className="flex-1 min-h-[44px] rounded-full bg-[#690719] text-white font-semibold cursor-pointer disabled:opacity-50"
          >
            {saving ? "Creating…" : step < 3 ? "Continue" : "Create Journey"}
          </button>
        </div>
      </div>
    </BottomSheet>
  );
}

function Summary({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <p className={`flex items-start gap-2 ${className ?? ""}`}>
      <Info size={16} className="shrink-0 mt-0.5" />
      <span>{children}</span>
    </p>
  );
}

/** G3 — Track Routine with optional Journey / Circle */
export function TrackRoutineSheet() {
  const open = useUnmaskStore((s) => s.trackRoutineOpen);
  const setOpen = useUnmaskStore((s) => s.setTrackRoutineOpen);
  const setCreateRoutineModalOpen = useUnmaskStore((s) => s.setCreateRoutineModalOpen);
  const setPendingJourneyAttachId = useUnmaskStore((s) => s.setPendingJourneyAttachId);
  const journeys = useUnmaskStore((s) => s.journeys);
  const routines = useUnmaskStore((s) => s.routines);
  const profile = useUnmaskStore((s) => s.profile);
  const setRoute = useUnmaskStore((s) => s.setRoute);
  const activateRoutine = useUnmaskStore((s) => s.activateRoutine);

  const [journeyId, setJourneyId] = useState("");
  const myJourneys = useMemo(
    () =>
      journeys.filter(
        (j) =>
          j.authorId === profile.id &&
          j.lifecycleStatus !== "ended" &&
          j.status !== "finished",
      ),
    [journeys, profile.id],
  );
  const activeRoutines = useMemo(
    () => routines.filter((r) => r.creatorId === profile.id),
    [routines, profile.id],
  );

  useEffect(() => {
    if (!open) setJourneyId("");
  }, [open]);

  const startCreate = () => {
    setPendingJourneyAttachId(journeyId || null);
    setOpen(false);
    setCreateRoutineModalOpen(true);
  };

  return (
    <BottomSheet open={open} onClose={() => setOpen(false)} title="Track a Routine" subtitle="Method-first — Journey is optional">
      <div className="space-y-4">
        <div>
          <label className="text-[12px] font-semibold text-[#6B6B6B]">Add to Journey (optional)</label>
          <select
            value={journeyId}
            onChange={(e) => setJourneyId(e.target.value)}
            className="mt-1 w-full min-h-[44px] px-3 rounded-[12px] border border-[#E8E7E5] dark:border-[#261C1F] bg-white dark:bg-[#1B1316]"
          >
            <option value="">No Journey</option>
            {myJourneys.map((j) => (
              <option key={j.id} value={j.id}>
                {j.title} · {journeyProgressLabel(j)}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={startCreate}
          className="w-full min-h-[52px] rounded-[14px] bg-[#690719] text-white font-semibold flex items-center justify-center gap-2 cursor-pointer"
        >
          <Sparkles size={18} />
          Create new Routine from Shelf
        </button>

        {activeRoutines.length > 0 ? (
          <div className="space-y-2">
            <p className="text-[12px] font-semibold text-[#6B6B6B]">Continue tracking</p>
            {activeRoutines.slice(0, 5).map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => {
                  activateRoutine(r.id);
                  setOpen(false);
                  setRoute("routine");
                }}
                className="w-full text-left p-3 rounded-[12px] border border-[#E8E7E5] dark:border-[#261C1F] cursor-pointer"
              >
                <p className="text-[14px] font-semibold">{r.title}</p>
                <p className="text-[12px] text-[#6B6B6B]">{r.steps.length} products · Day {r.dayCount}</p>
              </button>
            ))}
          </div>
        ) : null}
      </div>
    </BottomSheet>
  );
}

export function JourneyFlowSheets() {
  return (
    <>
      <JourneyEntrySheet />
      <StartJourneySheet />
      <TrackRoutineSheet />
    </>
  );
}