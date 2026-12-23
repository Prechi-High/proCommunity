import { useState } from "react";
import { ArrowLeft, Check } from "lucide-react";
import { validateActivityReferences, type CircleActivityType } from "@/lib/circleCompat";
import * as circleService from "@/services/circleService";

const TYPES: { id: CircleActivityType; label: string; hint: string }[] = [
  { id: "journey", label: "Journey", hint: "Shared goal — links canonical Journey" },
  { id: "routine", label: "Routine", hint: "Repeatable regimen together" },
  { id: "product", label: "Product", hint: "Product test or focus" },
  { id: "event", label: "Event", hint: "Live or time-boxed moment" },
];

const MODES = [
  { id: "open", label: "Open" },
  { id: "recommended", label: "Recommended" },
  { id: "required", label: "Required" },
];

type Props = {
  circleId: string;
  onBack: () => void;
  onCreated: (activityId: string) => void;
  defaultJourneyId?: string;
  defaultRoutineId?: string;
  defaultProductId?: string;
  defaultCircleJourneyId?: string;
};

export function CreateCircleActivityWizard({
  circleId,
  onBack,
  onCreated,
  defaultJourneyId,
  defaultRoutineId,
  defaultProductId,
  defaultCircleJourneyId,
}: Props) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [type, setType] = useState<CircleActivityType>("journey");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [participationMode, setParticipationMode] = useState("open");
  const [journeyId, setJourneyId] = useState(defaultJourneyId ?? "");
  const [routineId, setRoutineId] = useState(defaultRoutineId ?? "");
  const [productId, setProductId] = useState(defaultProductId ?? "");
  const [circleJourneyId, setCircleJourneyId] = useState(defaultCircleJourneyId ?? "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const validation = validateActivityReferences({
    type,
    journeyId: journeyId || null,
    routineId: routineId || null,
    productId: productId || null,
    circleJourneyId: circleJourneyId || null,
  });

  const handleCreate = async () => {
    if (!title.trim() || !validation.ok) return;
    setBusy(true);
    setErr(null);
    try {
      const id = await circleService.createCircleActivity({
        circleId,
        type,
        title: title.trim(),
        description: description.trim() || undefined,
        status: "active",
        participationMode,
        journeyId: journeyId || undefined,
        routineId: routineId || undefined,
        productId: productId || undefined,
        circleJourneyId: circleJourneyId || undefined,
      });
      onCreated(id);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not create activity");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5 pb-28 animate-in fade-in">
      <header className="flex items-center gap-3">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back"
          className="w-10 h-10 rounded-full border border-[#EFE2E2] dark:border-[#261C1F] flex items-center justify-center"
        >
          <ArrowLeft size={18} />
        </button>
        <h1 className="text-[18px] font-bold">Create Activity</h1>
      </header>

      {step === 1 ? (
        <div className="space-y-3">
          <p className="text-[13px] text-[#6B575A]">What is your Circle doing together?</p>
          <div className="grid grid-cols-2 gap-2">
            {TYPES.map((t) => {
              const active = type === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setType(t.id)}
                  className={`p-3 rounded-[18px] border text-left transition-colors ${
                    active
                      ? "border-[#690719] bg-[#FFF5F7] dark:bg-[#2A1018]"
                      : "border-[#EFE2E2] dark:border-[#261C1F]"
                  }`}
                >
                  <p className="font-semibold text-[14px]">{t.label}</p>
                  <p className="text-[11px] text-[#6B575A] mt-1">{t.hint}</p>
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => setStep(2)}
            className="w-full h-11 rounded-full bg-[#2A060D] dark:bg-[#F5F3F2] text-white dark:text-[#2A060D] font-semibold"
          >
            Continue
          </button>
        </div>
      ) : null}

      {step === 2 ? (
        <div className="space-y-4">
          <label className="block space-y-1">
            <span className="text-[13px] font-semibold">Title</span>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full h-11 px-3 rounded-xl border border-[#EFE2E2] dark:border-[#261C1F] bg-transparent"
              placeholder="e.g. 12-week barrier journey"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-[13px] font-semibold">Description</span>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              className="w-full px-3 py-2 rounded-xl border border-[#EFE2E2] dark:border-[#261C1F] bg-transparent"
            />
          </label>
          <div className="space-y-2">
            <span className="text-[13px] font-semibold">Participation</span>
            <div className="flex gap-2">
              {MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setParticipationMode(m.id)}
                  className={`flex-1 py-2 rounded-full text-[12px] font-semibold border ${
                    participationMode === m.id
                      ? "bg-[#690719] text-white border-[#690719]"
                      : "border-[#EFE2E2] dark:border-[#261C1F]"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>
          {type === "journey" && !defaultJourneyId ? (
            <label className="block space-y-1">
              <span className="text-[13px] font-semibold">Link journey</span>
              <p className="text-[11px] text-[#6B575A]">
                Paste the journey ID from your Journey library (advanced).
              </p>
              <input
                value={journeyId}
                onChange={(e) => setJourneyId(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-[#EFE2E2] dark:border-[#261C1F] bg-transparent text-[13px]"
                placeholder="Linked journey"
              />
              {!defaultCircleJourneyId ? (
                <input
                  value={circleJourneyId}
                  onChange={(e) => setCircleJourneyId(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-[#EFE2E2] dark:border-[#261C1F] bg-transparent text-[13px] mt-2"
                  placeholder="Circle journey program (optional)"
                />
              ) : null}
            </label>
          ) : null}
          {type === "routine" && !defaultRoutineId ? (
            <label className="block space-y-1">
              <span className="text-[13px] font-semibold">Link routine</span>
              <p className="text-[11px] text-[#6B575A]">
                Use a routine you created in Routine — members start this regimen together.
              </p>
              <input
                value={routineId}
                onChange={(e) => setRoutineId(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-[#EFE2E2] dark:border-[#261C1F] bg-transparent text-[13px]"
                placeholder="Routine from your library"
              />
            </label>
          ) : null}
          {type === "product" && !defaultProductId ? (
            <label className="block space-y-1">
              <span className="text-[13px] font-semibold">Link product test</span>
              <p className="text-[11px] text-[#6B575A]">Shelf or catalog product this activity tracks.</p>
              <input
                value={productId}
                onChange={(e) => setProductId(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-[#EFE2E2] dark:border-[#261C1F] bg-transparent text-[13px]"
                placeholder="Product reference"
              />
            </label>
          ) : null}
          {!validation.ok ? (
            <p className="text-[12px] text-[#8B2942]">{validation.reason}</p>
          ) : null}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="flex-1 h-11 rounded-full border border-[#EFE2E2] dark:border-[#261C1F] font-semibold"
            >
              Back
            </button>
            <button
              type="button"
              disabled={!title.trim() || !validation.ok}
              onClick={() => setStep(3)}
              className="flex-1 h-11 rounded-full bg-[#2A060D] dark:bg-[#F5F3F2] text-white dark:text-[#2A060D] font-semibold disabled:opacity-50"
            >
              Review
            </button>
          </div>
        </div>
      ) : null}

      {step === 3 ? (
        <div className="space-y-4">
          <div className="rounded-[20px] border border-[#EFE2E2] dark:border-[#261C1F] p-4 space-y-2">
            <p className="text-[12px] uppercase tracking-wide text-[#6B575A]">{type}</p>
            <p className="text-[17px] font-bold">{title}</p>
            {description ? <p className="text-[13px] text-[#6B575A]">{description}</p> : null}
            <p className="text-[12px]">Participation: {participationMode}</p>
          </div>
          {err ? <p className="text-[13px] text-[#8B2942]">{err}</p> : null}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="flex-1 h-11 rounded-full border font-semibold"
            >
              Back
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleCreate()}
              className="flex-1 h-11 rounded-full bg-gradient-to-r from-[#800A20] to-[#500412] text-white font-semibold flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <Check size={16} />
              {busy ? "Launching…" : "Launch Activity"}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}