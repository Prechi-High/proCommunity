import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { getCircleIdentity } from "@/services/circleProgramService";
import { publishMoment, type MomentVisibility } from "@/services/momentService";
import { useUnmaskStore } from "@/store/useUnmaskStore";

type Props = {
  circleId?: string;
  activityId?: string;
  journeyId?: string;
  circleJourneyId?: string;
  routineId?: string;
  productId?: string;
  onClose: () => void;
  onPublished: () => void;
};

export function CircleMomentComposer({
  circleId,
  activityId,
  journeyId,
  circleJourneyId,
  routineId,
  productId,
  onClose,
  onPublished,
}: Props) {
  const shelf = useUnmaskStore((s) => s.shelf);
  const profileId = useUnmaskStore((s) => s.profile.id);
  const routines = useUnmaskStore((s) => s.routines).filter((routine) => routine.creatorId === profileId);
  const journeys = useUnmaskStore((s) => s.journeys).filter((journey) => journey.authorId === profileId);
  const [body, setBody] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [visibility, setVisibility] = useState<MomentVisibility>(circleId ? "circle" : "private");
  const [attachRoutine, setAttachRoutine] = useState(routineId ?? "");
  const [attachJourney, setAttachJourney] = useState(journeyId ?? "");
  const [attachProduct, setAttachProduct] = useState(productId ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [publicCircle, setPublicCircle] = useState(false);

  useEffect(() => {
    if (!circleId) return;
    getCircleIdentity(circleId)
      .then((circle) => setPublicCircle(circle.visibility === "public"))
      .catch(() => setPublicCircle(false));
  }, [circleId]);

  const publish = async () => {
    setBusy(true);
    setError(null);
    try {
      await publishMoment({
        body,
        visibility,
        circleId,
        activityId,
        journeyId: attachJourney || null,
        circleJourneyId,
        routineId: attachRoutine || null,
        productId: attachProduct || null,
        files,
      });
      onPublished();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not publish.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/50 sm:items-center">
      <div className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-[28px] bg-white p-5 dark:bg-[#120C0E] sm:rounded-[28px]">
        <div className="flex items-center justify-between">
          <h2 className="text-[17px] font-bold">Create Moment</h2>
          <button type="button" aria-label="Close" onClick={onClose} className="flex h-10 w-10 items-center justify-center">
            <X size={18} />
          </button>
        </div>
        <p className="mt-1 text-[12px] text-[#6B575A]">
          {circleId
            ? `This Moment belongs to the Circle${activityId ? " and the current activity" : ""}.`
            : "Share your check-in. Your routine history and photos stay private."}
        </p>
        <label className="mt-4 flex h-12 cursor-pointer items-center justify-center rounded-2xl border border-dashed border-[#E8D8DA] text-[13px] font-semibold">
          Add photo or video
          <input
            type="file"
            accept="image/*,video/mp4,video/quicktime,video/webm"
            multiple
            className="hidden"
            onChange={(event) => setFiles(Array.from(event.target.files ?? []))}
          />
        </label>
        {files.length ? <p className="mt-1 text-[12px] text-[#6B575A]">{files.length} file{files.length === 1 ? "" : "s"} selected</p> : null}
        <textarea
          value={body}
          onChange={(event) => setBody(event.target.value)}
          rows={4}
          placeholder="What is happening?"
          className="mt-3 w-full rounded-2xl border border-[#EFE2E2] bg-transparent px-3 py-2 text-[14px] dark:border-[#261C1F]"
        />
        <div className="mt-3 space-y-2">
          <p className="text-[12px] font-semibold">Add context</p>
          <select value={attachJourney} onChange={(e) => setAttachJourney(e.target.value)} className="h-11 w-full rounded-xl border border-[#EFE2E2] bg-transparent px-3 text-[13px]">
            <option value="">Journey</option>
            {journeys.map((journey) => (
              <option key={journey.id} value={journey.id}>{journey.title}</option>
            ))}
          </select>
          <select value={attachRoutine} onChange={(e) => setAttachRoutine(e.target.value)} className="h-11 w-full rounded-xl border border-[#EFE2E2] bg-transparent px-3 text-[13px]">
            <option value="">Routine</option>
            {routines.map((routine) => (
              <option key={routine.id} value={routine.id}>{routine.title}</option>
            ))}
          </select>
          <select value={attachProduct} onChange={(e) => setAttachProduct(e.target.value)} className="h-11 w-full rounded-xl border border-[#EFE2E2] bg-transparent px-3 text-[13px]">
            <option value="">Product from shelf</option>
            {shelf.map((item) => (
              <option key={item.id} value={item.productId}>{item.brand} {item.productName}</option>
            ))}
          </select>
        </div>
        <fieldset className="mt-3 space-y-1">
          <legend className="text-[12px] font-semibold">Who can see this</legend>
          {(circleId
            ? ([
                ["circle", "Circle members"],
                ...(publicCircle ? ([["public", "Public"]] as const) : []),
                ["private", "Only me"],
              ] as const)
            : ([
                ["public", "Public"],
                ["private", "Only me"],
              ] as const)
          ).map(([value, label]) => (
            <label key={value} className="flex items-center gap-2 text-[13px]">
              <input type="radio" checked={visibility === value} onChange={() => setVisibility(value)} />
              {label}
            </label>
          ))}
        </fieldset>
        {error ? <p className="mt-2 text-[12px] text-[#8B2942]">{error}</p> : null}
        <button
          type="button"
          disabled={busy}
          onClick={() => void publish()}
          className="mt-4 h-12 w-full rounded-full bg-[#690719] text-[14px] font-semibold text-white"
        >
          {busy ? "Publishing…" : "Share Moment"}
        </button>
      </div>
    </div>
  );
}
