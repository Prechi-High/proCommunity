import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { ContextAttachmentPicker, type Attachments } from "@/components/circles/ContextAttachmentPicker";
import { getCircleIdentity } from "@/services/circleProgramService";
import { getCircleActivities } from "@/services/circleService";
import { listDayPhotos, type DayPhoto } from "@/services/routineLifecycleService";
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
  const [body, setBody] = useState("");
  const [kind, setKind] = useState<"photo" | "video" | "text">("photo");
  const [files, setFiles] = useState<File[]>([]);
  const [sound, setSound] = useState<File | null>(null);
  const [visibility, setVisibility] = useState<MomentVisibility>(circleId ? "circle" : "private");
  const [attached, setAttached] = useState<Attachments>({ journeyId, routineId, productId, activityId });
  const [activities, setActivities] = useState<Array<{ id: string; label: string }>>([]);
  const [progressPhotos, setProgressPhotos] = useState<DayPhoto[] | null>(null);
  const [previews, setPreviews] = useState<Array<{ url: string; video: boolean }>>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [publicCircle, setPublicCircle] = useState(false);

  useEffect(() => {
    if (!circleId) return;
    getCircleIdentity(circleId)
      .then((circle) => setPublicCircle(circle.visibility === "public"))
      .catch(() => setPublicCircle(false));
  }, [circleId]);

  useEffect(() => {
    if (!circleId) return;
    getCircleActivities(circleId)
      .then((rows) =>
        setActivities(rows.filter((row) => row.status === "active" || row.status === "scheduled").map((row) => ({ id: row.id, label: row.title }))),
      )
      .catch(() => setActivities([]));
  }, [circleId]);

  useEffect(() => {
    const next = files.map((file) => ({ url: URL.createObjectURL(file), video: file.type.startsWith("video") }));
    setPreviews(next);
    return () => next.forEach((item) => URL.revokeObjectURL(item.url));
  }, [files]);

  // A progress photo stays private; choosing one here copies it into this Moment.
  const showProgress = async () => {
    if (!attached.routineId) return;
    setError(null);
    try {
      setProgressPhotos(await listDayPhotos(attached.routineId));
    } catch {
      setError("Could not load your progress photos.");
    }
  };

  const addProgressPhoto = async (photo: DayPhoto) => {
    setProgressPhotos(null);
    try {
      const blob = await (await fetch(photo.url)).blob();
      const extension = blob.type.split("/")[1] || "jpg";
      setFiles((current) => [...current, new File([blob], `progress-day-${photo.routineDay ?? 0}.${extension}`, { type: blob.type })]);
    } catch {
      setError("Could not attach that photo.");
    }
  };

  const publish = async () => {
    setBusy(true);
    setError(null);
    try {
      await publishMoment({
        body,
        visibility,
        circleId,
        activityId: attached.activityId ?? null,
        journeyId: attached.journeyId ?? null,
        circleJourneyId,
        routineId: attached.routineId ?? null,
        productId: attached.productId ?? null,
        shelfItemId: attached.shelfItemId ?? null,
        files: sound ? [...files, sound] : files,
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
    <div className={`fixed inset-0 z-[80] flex justify-center ${circleId ? "bg-[#1C080E]" : "items-end bg-black/50 sm:items-center"}`}>
      <div role="dialog" aria-modal="true" aria-label="Create Moment" className={`w-full max-w-md overflow-y-auto bg-white p-5 dark:bg-[#120C0E] ${circleId ? "h-full" : "max-h-[92vh] rounded-t-[28px] sm:rounded-[28px]"}`}>
        <div className={`-mx-5 -mt-5 mb-3 flex items-center px-3 py-3 ${circleId ? "bg-[#1C080E] text-white" : ""}`}>
          <button type="button" aria-label="Close" onClick={onClose} className="flex h-10 w-10 items-center justify-center text-[22px]">
            ‹
          </button>
          <h2 className="flex-1 text-center text-[17px] font-bold">Create Moment</h2>
          <span className="w-10" />
        </div>
        {circleId ? (
          <p className="mt-3 flex items-center justify-between rounded-[16px] bg-[#FFF7F8] px-3 py-3 text-[14px] font-semibold text-[#22070B]">
            For This Circle
            <span aria-hidden>›</span>
          </p>
        ) : (
          <p className="mt-1 text-[12px] text-[#6B575A]">Share your check-in. Your routine history and photos stay private.</p>
        )}
        <div className="mt-4 grid grid-cols-3 gap-2">
          {(["photo", "video", "text"] as const).map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setKind(item)}
              className={`h-10 rounded-full text-[13px] font-semibold capitalize ${kind === item ? "bg-[#FFC7DC] text-[#2A0A1A]" : "bg-[#F7EFF1] text-[#6B575A]"}`}
            >
              {item}
            </button>
          ))}
        </div>
        {kind === "text" ? null : (
        <label className="mt-4 flex h-44 cursor-pointer items-center justify-center rounded-[22px] border border-dashed border-[#E8D8DA] bg-[#FBE9EE] text-[13px] font-semibold">
          {kind === "video" ? "Add video" : "Add photo"}
          <input
            type="file"
            accept={kind === "video" ? "video/mp4,video/quicktime,video/webm" : "image/*"}
            multiple
            className="hidden"
            onChange={(event) => {
              const chosen = Array.from(event.target.files ?? []);
              setFiles((current) => [...current, ...chosen]);
              event.target.value = "";
            }}
          />
        </label>
        )}
        <label className="mt-2 flex h-11 cursor-pointer items-center justify-center rounded-2xl border border-dashed border-[#E8D8DA] text-[13px] font-semibold">
          {sound ? `Sound: ${sound.name}` : "Add sound"}
          <input
            type="file"
            accept="audio/mpeg,audio/mp4,audio/wav,audio/webm,audio/ogg,audio/*"
            className="hidden"
            onChange={(event) => {
              setSound(event.target.files?.[0] ?? null);
              event.target.value = "";
            }}
          />
        </label>
        {previews.length ? (
          <div className="mt-2 flex gap-2 overflow-x-auto" aria-label="Media preview">
            {previews.map((item, index) => (
              <div key={item.url} className="relative h-28 w-24 shrink-0 overflow-hidden rounded-2xl bg-[#F4EAEC] dark:bg-[#1B1316]">
                {item.video ? <video src={item.url} muted playsInline className="h-full w-full object-cover" /> : <img src={item.url} alt="" className="h-full w-full object-cover" />}
                <button
                  type="button"
                  aria-label={`Remove media ${index + 1}`}
                  onClick={() => setFiles((current) => current.filter((_, i) => i !== index))}
                  className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-black/60 text-white"
                >
                  <X size={12} />
                </button>
              </div>
            ))}
          </div>
        ) : null}
        <textarea
          value={body}
          onChange={(event) => setBody(event.target.value)}
          rows={4}
          placeholder="What is happening?"
          className="mt-3 w-full rounded-2xl border border-[#EFE2E2] bg-transparent px-3 py-2 text-[14px] dark:border-[#261C1F]"
        />
        <div className="mt-3 space-y-2">
          <ContextAttachmentPicker
            value={attached}
            onChange={(next) => {
              setAttached(next);
              setProgressPhotos(null);
            }}
            kinds={circleId ? ["journey", "routine", "product", "shelf", "activity"] : ["journey", "routine", "product", "shelf"]}
            activities={activities}
            locked={activityId ? ["activity"] : []}
          />
          {attached.routineId ? (
            <button type="button" onClick={() => void showProgress()} className="h-9 rounded-full border border-[#EFE2E2] px-3 text-[12px] font-semibold dark:border-[#261C1F]">
              + Progress photo
            </button>
          ) : (
            <p className="text-[12px] text-[#6B575A]">Attach a routine to share one of its progress photos.</p>
          )}
          {progressPhotos ? (
            progressPhotos.length ? (
              <div className="flex gap-2 overflow-x-auto">
                {progressPhotos.slice(-12).map((photo) => (
                  <button key={photo.url} type="button" onClick={() => void addProgressPhoto(photo)} className="shrink-0 text-center text-[11px]">
                    <img src={photo.url} alt="" className="h-20 w-16 rounded-xl object-cover" />
                    Day {photo.routineDay ?? "-"}
                  </button>
                ))}
              </div>
            ) : (
              <p className="text-[12px] text-[#6B575A]">This routine has no progress photos yet.</p>
            )
          ) : null}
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
          className="mt-4 h-12 w-full rounded-full bg-[#E22C69] text-[14px] font-semibold text-white"
        >
          {busy ? "Publishing…" : "Share Moment →"}
        </button>
      </div>
    </div>
  );
}
