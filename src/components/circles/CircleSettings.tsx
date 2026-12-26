import { useState, type ChangeEvent } from "react";
import { CircleBackgroundMedia } from "@/components/circles/CircleBackgroundMedia";
import { Chip, ErrorNote, card, field, muted, primaryButton, secondaryButton } from "@/components/routine/routineUi";
import { updateCircleIdentity, uploadCircleMedia, type CircleIdentity } from "@/services/circleProgramService";
import { routineErrorMessage } from "@/services/routineLifecycleService";

type Props = { circle: CircleIdentity; isOwner: boolean; onSaved: () => Promise<void> | void };

export function CircleSettings({ circle, isOwner, onSaved }: Props) {
  const [name, setName] = useState(circle.name);
  const [description, setDescription] = useState(circle.description ?? "");
  const [category, setCategory] = useState(circle.category ?? circle.topic ?? "");
  const [visibility, setVisibility] = useState(circle.visibility);
  const [guidelines, setGuidelines] = useState(circle.guidelines ?? "");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [previewVersion, setPreviewVersion] = useState(0);

  const run = async (action: () => Promise<void>, done: string) => {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await action();
      await onSaved();
      setPreviewVersion((value) => value + 1);
      setMessage(done);
    } catch (err) {
      setError(routineErrorMessage(err, "Could not save your changes."));
    } finally {
      setBusy(false);
    }
  };

  const upload = (kind: "video" | "image") => (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    void run(async () => {
      const path = await uploadCircleMedia(circle.id, file, kind);
      await updateCircleIdentity(
        kind === "video" ? { circleId: circle.id, backgroundVideoPath: path } : { circleId: circle.id, backgroundImagePath: path },
      );
    }, kind === "video" ? "Background video updated." : "Fallback image updated.");
  };

  return (
    <div className="space-y-4">
      {error ? <ErrorNote message={error} /> : null}
      {message ? <p role="status" className="text-[13px] font-semibold text-[#B0194A]">{message}</p> : null}

      <section className={`${card} space-y-3`}>
        <h3 className="text-[15px] font-bold">Background</h3>
        <CircleBackgroundMedia key={previewVersion} circleId={circle.id} mode="circle-home" className="h-44 rounded-2xl" />
        <div className="grid grid-cols-2 gap-2">
          <label className={`${secondaryButton} cursor-pointer`}>
            Upload video
            <input type="file" accept="video/mp4,video/webm,video/quicktime" className="sr-only" disabled={busy} onChange={upload("video")} />
          </label>
          <label className={`${secondaryButton} cursor-pointer`}>
            Upload image
            <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="sr-only" disabled={busy} onChange={upload("image")} />
          </label>
        </div>
        <div className="flex flex-wrap gap-2">
          {circle.background_video_path ? (
            <Chip selected={false} onClick={() => void run(() => updateCircleIdentity({ circleId: circle.id, backgroundVideoPath: "" }), "Video removed.")}>
              Remove video
            </Chip>
          ) : null}
          {circle.background_video_path || circle.background_image_path ? (
            <Chip
              selected={false}
              onClick={() =>
                void run(
                  () => updateCircleIdentity({ circleId: circle.id, backgroundVideoPath: "", backgroundImagePath: "" }),
                  "Back to the default background.",
                )
              }
            >
              Return to default
            </Chip>
          ) : null}
        </div>
        <p className={`text-[12px] ${muted}`}>Files up to 50 MB. Visitors see the image when video cannot play or motion is reduced.</p>
      </section>

      <section className={`${card} space-y-3`}>
        <h3 className="text-[15px] font-bold">Details</h3>
        <label className="block space-y-1.5 text-[13px] font-semibold">
          Name
          <input value={name} disabled={!isOwner} maxLength={60} onChange={(e) => setName(e.target.value)} className={field} />
        </label>
        <label className="block space-y-1.5 text-[13px] font-semibold">
          Description
          <textarea value={description} rows={3} maxLength={600} onChange={(e) => setDescription(e.target.value)} className={`${field} py-2`} />
        </label>
        <label className="block space-y-1.5 text-[13px] font-semibold">
          Category
          <input value={category} maxLength={60} onChange={(e) => setCategory(e.target.value)} className={field} />
        </label>
        <label className="block space-y-1.5 text-[13px] font-semibold">
          Rules
          <textarea value={guidelines} rows={4} maxLength={2000} onChange={(e) => setGuidelines(e.target.value)} className={`${field} py-2`} />
        </label>
        <div className="space-y-1.5">
          <p className="text-[13px] font-semibold">Visibility</p>
          <div className="flex gap-2">
            {(["public", "private"] as const).map((item) => (
              <Chip key={item} selected={visibility === item} onClick={() => isOwner && setVisibility(item)}>
                {item === "public" ? "Public" : "Private"}
              </Chip>
            ))}
          </div>
          {!isOwner ? <p className={`text-[12px] ${muted}`}>Only the owner can change the name or visibility.</p> : null}
        </div>
        <button
          type="button"
          disabled={busy || name.trim().length < 2}
          onClick={() =>
            void run(
              () => updateCircleIdentity({ circleId: circle.id, name, description, category, visibility, guidelines }),
              "Saved.",
            )
          }
          className={primaryButton}
        >
          {busy ? "Saving…" : "Save changes"}
        </button>
      </section>
    </div>
  );
}
