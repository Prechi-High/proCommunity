import { useEffect, useState, type ChangeEvent } from "react";
import { Bell, Eye, Image, Pencil, ScrollText, Users } from "lucide-react";
import { CircleBackgroundMedia } from "@/components/circles/CircleBackgroundMedia";
import { Chip, ErrorNote, card, field, muted, primaryButton, secondaryButton } from "@/components/routine/routineUi";
import {
  getCircleContentSettings,
  saveCircleContentSettings,
  updateCircleIdentity,
  updateCircleAvatar,
  updateCircleCover,
  uploadCircleMedia,
  type CircleIdentity,
  type ContentSettings,
} from "@/services/circleProgramService";
import { routineErrorMessage } from "@/services/routineLifecycleService";

type Props = { circle: CircleIdentity; onSaved: () => Promise<void> | void; onManageRoles?: () => void };

export function CircleSettings({ circle, onSaved, onManageRoles }: Props) {
  const [section, setSection] = useState<"menu" | "details" | "cover" | "rules" | "visibility" | "notifications">("menu");
  const [name, setName] = useState(circle.name);
  const [description, setDescription] = useState(circle.description ?? "");
  const [category, setCategory] = useState(circle.category ?? circle.topic ?? "");
  const [visibility, setVisibility] = useState(circle.visibility);
  const [guidelines, setGuidelines] = useState(circle.guidelines ?? "");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [previewVersion, setPreviewVersion] = useState(0);
  const [content, setContent] = useState<ContentSettings | null>(null);

  useEffect(() => {
    getCircleContentSettings(circle.id)
      .then(setContent)
      .catch(() => setContent(null));
  }, [circle.id]);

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

  if (section === "menu") {
    return (
      <div className="overflow-hidden rounded-[20px] bg-white">
        {(
          [
            ["details", "Edit Circle Details", "Name, description, category"],
            ["roles", "Manage Roles", "Add co-creators and moderators"],
            ["cover", "Circle Cover Media", "Change your Circle's video or image"],
            ["rules", "Community Rules", "Set guidelines for members"],
            ["visibility", "Visibility", "Public or Private"],
            ["notifications", "Notifications", "Control Circle alerts"],
          ] as Array<["details" | "roles" | "cover" | "rules" | "visibility" | "notifications", string, string]>
        ).map(([key, label, copy]) => (
          <button
            key={key}
            type="button"
            onClick={() => (key === "roles" ? onManageRoles?.() : setSection(key))}
            className="flex w-full items-center gap-3 border-b border-[#F0E2E5] bg-white px-4 py-3 text-left last:border-b-0"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#FBE9EE] text-[#E22C69]">
              {key === "details" ? <Pencil size={16} /> : key === "roles" ? <Users size={16} /> : key === "cover" ? <Image size={16} /> : key === "rules" ? <ScrollText size={16} /> : key === "visibility" ? <Eye size={16} /> : <Bell size={16} />}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[14px] font-semibold">{label}</span>
              <span className="block text-[12px] text-[#6B575A]">{copy}</span>
            </span>
            <span aria-hidden>›</span>
          </button>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <button type="button" onClick={() => setSection("menu")} className="text-[13px] font-semibold text-[#B0194A]">
        Back to settings
      </button>
      {error ? <ErrorNote message={error} /> : null}
      {message ? <p role="status" className="text-[13px] font-semibold text-[#B0194A]">{message}</p> : null}

      {section === "cover" ? (
      <section className={`${card} space-y-3`}>
        <h3 className="text-[15px] font-bold">Circle profile and background</h3>
        {(["profile", "background"] as const).map((kind) => <label key={kind} className={`${secondaryButton} cursor-pointer`}>
          {kind === "profile" ? "Change profile picture" : "Change Circle background"}
          <input type="file" accept="image/*" className="sr-only" disabled={busy} onChange={(event) => {
            const file = event.target.files?.[0]; event.target.value = "";
            if (!file) return;
            void run(async () => {
              const path = await uploadCircleMedia(circle.id, file, "image");
              if (kind === "profile") await updateCircleAvatar(circle.id, path);
              else await updateCircleCover(circle.id, path);
            }, "Circle image updated.");
          }} />
        </label>)}
        <h3 className="text-[15px] font-bold">Entrance media</h3>
        <p className={`text-[12px] ${muted}`}>Preview, exactly as people will see it.</p>
        <div className="relative">
          <CircleBackgroundMedia key={previewVersion} circleId={circle.id} mode="circle-home" className="h-52 rounded-2xl" />
          <div className="pointer-events-none absolute bottom-3 left-3 right-24 text-white">
            <p className="font-editorial truncate text-[20px] font-bold">{name || "Circle name"}</p>
            <p className="line-clamp-2 text-[12px] text-white/80">{description}</p>
            <p className="text-[11px] text-white/70">
              {[category, `${circle.member_count} member${circle.member_count === 1 ? "" : "s"}`, visibility === "public" ? "Public" : "Private"]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </div>
        </div>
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
      ) : null}

      {section === "details" || section === "rules" || section === "visibility" ? (
      <section className={`${card} space-y-3`}>
        <h3 className="text-[15px] font-bold">Details</h3>
        <label className="block space-y-1.5 text-[13px] font-semibold">
          Name
          <input value={name} maxLength={60} onChange={(e) => setName(e.target.value)} className={field} />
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
              <Chip key={item} selected={visibility === item} onClick={() => setVisibility(item)}>
                {item === "public" ? "Public" : "Private"}
              </Chip>
            ))}
          </div>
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
      ) : null}

      {section === "notifications" && content ? (
        <section className={`${card} space-y-3`}>
          <h3 className="text-[15px] font-bold">What members can post</h3>
          <div className="flex flex-wrap gap-2">
            {(["moments", "questions", "experiences", "activities"] as const).map((item) => (
              <Chip
                key={item}
                selected={content[item]}
                onClick={() => {
                  if (busy) return;
                  const next = { ...content, [item]: !content[item] };
                  void run(async () => {
                    await saveCircleContentSettings(circle.id, next);
                    setContent(next);
                  }, `${item[0].toUpperCase() + item.slice(1)} turned ${next[item] ? "on" : "off"}.`);
                }}
              >
                {item[0].toUpperCase() + item.slice(1)} {content[item] ? "on" : "off"}
              </Chip>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
