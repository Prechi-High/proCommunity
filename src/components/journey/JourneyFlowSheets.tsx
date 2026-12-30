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
import { listMyCircles } from "@/services/circleCatalogService";
import { joinCircleJourneyProgram, listCircleJourneys, signedCircleMediaUrl, type CircleJourneyProgram } from "@/services/circleProgramService";
import { navigateToJourney } from "@/lib/circleJourneyNavigation";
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
  const createJourney = useUnmaskStore((s) => s.createJourneyOnServer);
  const navigateContext = useUnmaskStore((s) => s.navigateContext);
  const refresh = useUnmaskStore((s) => s.refreshJourneysFromServer);
  const [step, setStep] = useState<"source" | "circles" | "details" | "duration" | "review">("source");
  const [title, setTitle] = useState("");
  const [goal, setGoal] = useState("");
  const [description, setDescription] = useState("");
  const [duration, setDuration] = useState("30");
  const [ongoing, setOngoing] = useState(false);
  const [selected, setSelected] = useState<CircleJourneyProgram | null>(null);
  const [programs, setPrograms] = useState<Array<CircleJourneyProgram & { circleName: string; image: string | null }> | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    if (!open) {
      setStep("source"); setTitle(""); setGoal(""); setDescription("");
      setDuration("30"); setOngoing(false); setSelected(null); setPrograms(null); setError(""); setSaving(false);
    }
  }, [open]);

  useEffect(() => {
    if (!open || step !== "circles") return;
    let active = true;
    setPrograms(null); setError("");
    void (async () => {
      try {
        const circles = await listMyCircles();
        const groups = await Promise.all(circles.map(async (circle) => {
          const journeys = await listCircleJourneys(circle.id);
          return Promise.all(journeys.filter((j) => j.status === "active").map(async (j) => ({
            ...j, circleName: circle.name, image: await signedCircleMediaUrl(j.cover_path || circle.imagePath),
          })));
        }));
        if (active) setPrograms(groups.flat());
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : "Could not load Circle journeys.");
      }
    })();
    return () => { active = false; };
  }, [open, step, retry]);

  const finish = async () => {
    setSaving(true); setError("");
    try {
      if (step === "circles" && selected) {
        if (selected.routine_policy === "required") {
          // The Circle journey screen handles choosing its required routine.
          setOpen(false);
          const { useCircleViewStore } = await import("@/store/useCircleViewStore");
          const views = useCircleViewStore.getState();
          views.reset(); views.open(selected.circle_id, { kind: "journey", id: selected.id });
          navigateContext({ type: "circle", id: selected.circle_id });
          return;
        }
        const id = await joinCircleJourneyProgram(selected.id);
        await refresh().catch(() => undefined);
        setOpen(false);
        await navigateToJourney(id, navigateContext);
      } else {
        const days = Number(duration);
        const end = new Date();
        end.setDate(end.getDate() + days);
        const id = await createJourney({
          title: title.trim(), description: [goal.trim(), description.trim()].filter(Boolean).join("\n"),
          targetType: ongoing ? "none" : "date", targetEndAt: ongoing ? null : end.toISOString(),
        });
        setOpen(false); navigateContext({ type: "journey", id });
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not start your Journey.");
    } finally { setSaving(false); }
  };
  const validDuration = ongoing || (Number.isInteger(Number(duration)) && Number(duration) >= 1 && Number(duration) <= 365);
  const back = () => {
    setError("");
    setStep(step === "circles" || step === "details" ? "source" : step === "duration" ? "details" : "duration");
  };
  return <BottomSheet open={open} onClose={() => setOpen(false)} title="Start a Journey"
    subtitle={step === "source" ? "Choose how to begin" : step === "circles" ? "Journeys from your Circles" : "Create your personal Journey"}>
    <div className="space-y-4 pb-3">
      {step === "source" && <>
        <button type="button" onClick={() => setStep("circles")} className="flex w-full items-center gap-3 rounded-2xl border border-[#E6CBD3] bg-[#FCEAF0] p-4 text-left">
          <Compass size={24} className="text-[#80113E]" /><span className="flex-1"><b className="block">Choose from a Circle</b><span className="text-sm text-[#725D61]">Explore journeys in Circles you belong to.</span></span><ChevronRight size={18} />
        </button>
        <button type="button" onClick={() => setStep("details")} className="flex w-full items-center gap-3 rounded-2xl border border-[#E6CBD3] p-4 text-left">
          <Sparkles size={24} className="text-[#80113E]" /><span className="flex-1"><b className="block">Create a custom Journey</b><span className="text-sm text-[#725D61]">Set your own goal and duration.</span></span><ChevronRight size={18} />
        </button>
      </>}
      {step === "circles" && <>
        {!programs && !error && <p role="status">Loading Circle journeys…</p>}
        {programs?.length === 0 && <p>No active journeys in your Circles yet.</p>}
        {programs?.map((j) => <button key={j.id} type="button" aria-pressed={selected?.id === j.id} onClick={() => setSelected(j)}
          className={`flex w-full items-center gap-3 rounded-2xl border p-3 text-left ${selected?.id === j.id ? "border-[#B0194A] bg-[#FCEAF0]" : "border-[#E6CBD3]"}`}>
          {j.image ? <img src={j.image} alt="" className="h-16 w-16 shrink-0 rounded-xl object-cover" /> : <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-[#FCEAF0] text-[#80113E]"><Map size={24} /></span>}
          <span className="min-w-0 flex-1"><b className="block">{j.title}</b><span className="block text-xs">{j.circleName}{j.target_value ? ` · ${j.target_value} ${j.target_type === "weeks" ? "weeks" : "days"}` : ""}</span></span>
        </button>)}
        {selected && <button type="button" disabled={saving} onClick={() => void finish()} className="h-12 w-full rounded-full bg-[#690719] font-semibold text-white">{selected.routine_policy === "required" ? "Choose required routine" : "Join Journey"}</button>}
        {error && <button type="button" onClick={() => setRetry((n) => n + 1)} className="font-semibold">Retry loading</button>}
      </>}
      {step === "details" && <>
        <label className="block space-y-1"><span className="text-sm font-semibold">Journey name</span><input value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} placeholder="Name your Journey" className="min-h-12 w-full rounded-xl border border-[#E6CBD3] px-3" /></label>
        <label className="block space-y-1"><span className="text-sm font-semibold">Goal</span><input value={goal} maxLength={160} onChange={(e) => setGoal(e.target.value)} placeholder="What do you want to achieve?" className="min-h-12 w-full rounded-xl border border-[#E6CBD3] px-3" /></label>
        <label className="block space-y-1"><span className="text-sm font-semibold">Description (optional)</span><textarea value={description} maxLength={600} onChange={(e) => setDescription(e.target.value)} className="w-full rounded-xl border border-[#E6CBD3] p-3" /></label>
        <button type="button" disabled={!title.trim() || !goal.trim()} onClick={() => setStep("duration")} className="h-12 w-full rounded-full bg-[#690719] font-semibold text-white disabled:opacity-40">Continue</button>
      </>}
      {step === "duration" && <>
        <p className="font-semibold">Duration</p>
        <div className="flex flex-wrap gap-2">{[7, 14, 21, 28, 30, 60, 90].map((n) => <button key={n} type="button" aria-pressed={!ongoing && duration === String(n)} onClick={() => { setOngoing(false); setDuration(String(n)); }} className={`rounded-full px-4 py-2 ${!ongoing && duration === String(n) ? "bg-[#690719] text-white" : "bg-[#FCEAF0]"}`}>{n} days</button>)}</div>
        <label className="block text-sm">Custom days<input type="number" min={1} max={365} disabled={ongoing} value={duration} onChange={(e) => setDuration(e.target.value)} className="ml-3 w-24 rounded-xl border p-2" /></label>
        <label className="flex items-center gap-2"><input type="checkbox" checked={ongoing} onChange={(e) => setOngoing(e.target.checked)} /> Ongoing</label>
        <button type="button" disabled={!validDuration} onClick={() => setStep("review")} className="h-12 w-full rounded-full bg-[#690719] font-semibold text-white disabled:opacity-40">Continue</button>
      </>}
      {step === "review" && <>
        <div className="space-y-2 rounded-2xl bg-[#FCEAF0] p-4 text-[#361023]"><h3 className="text-xl font-bold">{title}</h3><p>{goal}</p>{description && <p>{description}</p>}<p className="text-sm">{ongoing ? "Ongoing" : `${duration} days`}</p></div>
        <button type="button" disabled={saving} onClick={() => void finish()} className="h-12 w-full rounded-full bg-[#690719] font-semibold text-white">{saving ? "Creating…" : "Create Journey"}</button>
      </>}
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      {step !== "source" && <button type="button" onClick={back} className="min-h-10 w-full font-semibold">Back</button>}
    </div>
  </BottomSheet>;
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