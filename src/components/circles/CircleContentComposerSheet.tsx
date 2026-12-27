import { useEffect, useMemo, useRef, useState } from "react";
import { Camera, Image as ImageIcon, Link2, Video, Tag, Layers, X, ChevronRight } from "lucide-react";
import { ContextAttachmentPicker, type Attachments } from "@/components/circles/ContextAttachmentPicker";
import type { CircleComposerContentType } from "@/types/unmask";
import { publishCircleContent } from "@/services/circleService";
import { compressMedia } from "@/lib/mediaCompress";
import { getCircleIdentity, uploadCircleMedia, signedCircleMediaUrl, type CircleIdentity } from "@/services/circleProgramService";
import { supabase } from "@/services/authClient";
import { useUnmaskStore } from "@/store/useUnmaskStore";

type Props = {
  open: boolean;
  onClose: () => void;
  onPublished?: () => void;
};

const TAGS: Array<{ id: string; label: string; type: CircleComposerContentType }> = [
  { id: "question", label: "#Question", type: "question" },
  { id: "update", label: "#Update", type: "experience" },
  { id: "progress", label: "#Progress", type: "experience" },
  { id: "tips", label: "#Tips", type: "experience" },
];

export function CircleContentComposerSheet({ open, onClose, onPublished }: Props) {
  const ctx = useUnmaskStore((s) => s.circleComposerContext);
  const profile = useUnmaskStore((s) => s.profile);
  const journeys = useUnmaskStore((s) => s.journeys);
  const routines = useUnmaskStore((s) => s.routines);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [tag, setTag] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [added, setAdded] = useState<Attachments>({});
  const [mediaName, setMediaName] = useState<string | null>(null);
  const [mediaPreview, setMediaPreview] = useState<string | null>(null);
  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [circle, setCircle] = useState<CircleIdentity | null>(null);
  const [avatar, setAvatar] = useState<string | null>(null);
  const [linkOpen, setLinkOpen] = useState(false);
  const [link, setLink] = useState("");
  const [tagOpen, setTagOpen] = useState(false);
  const [attachOpen, setAttachOpen] = useState(false);
  const photoRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);

  const type = useMemo(() => TAGS.find((item) => item.id === tag)?.type ?? ctx?.contentType ?? "experience", [tag, ctx]);
  const attached: Attachments = {
    journeyId: ctx?.journeyId,
    routineId: ctx?.routineId,
    productId: ctx?.productId,
    ...added,
  };
  const canPost = Boolean(title.trim() || body.trim() || mediaName);
  const selectedTag = TAGS.find((item) => item.id === tag);

  useEffect(() => {
    if (!ctx?.circleId) return;
    void getCircleIdentity(ctx.circleId).then(async (row) => {
      setCircle(row);
      if (row?.avatar_path) setAvatar(await signedCircleMediaUrl(row.avatar_path));
    }).catch(() => setCircle(null));
  }, [ctx?.circleId]);

  if (!open || !ctx) return null;

  const onPick = async (file: File | undefined) => {
    if (!file) return;
    const compressed = await compressMedia(file).catch(() => null);
    const ready = compressed?.file ?? file;
    setMediaName(ready.name);
    setMediaFile(ready);
    setMediaPreview(URL.createObjectURL(ready));
  };

  const clearMedia = () => {
    setMediaName(null);
    setMediaFile(null);
    if (mediaPreview) URL.revokeObjectURL(mediaPreview);
    setMediaPreview(null);
  };

  const handlePublish = async () => {
    const text = [title.trim(), body.trim(), link.trim() ? `Link: ${link.trim()}` : ""].filter(Boolean).join("\n\n");
    if (!text && !mediaName) return;
    setBusy(true);
    setErr(null);
    try {
      const contentId = await publishCircleContent({
        circleId: ctx.circleId,
        type,
        body: text || mediaName || "",
        activityId: ctx.activityId,
        journeyId: attached.journeyId,
        routineId: attached.routineId,
        productId: attached.productId,
      });
      if (mediaFile) {
        const kind = mediaFile.type.startsWith("video/") ? "video" : "image";
        const path = await uploadCircleMedia(ctx.circleId, mediaFile, kind);
        await supabase.from("circle_content_media").insert({
          content_id: contentId,
          storage_path: path,
          media_type: kind,
          sort_order: 0,
        });
      }
      setTitle("");
      setBody("");
      setTag(null);
      setAdded({});
      clearMedia();
      setLink("");
      onPublished?.();
      onClose();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Publish failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/60">
      <div role="dialog" aria-modal className="flex h-[100dvh] w-full max-w-[480px] flex-col overflow-hidden bg-[#2A0A1A] text-white">
        <div className="flex items-center gap-2 px-3 py-3">
          <button type="button" aria-label="Close" onClick={onClose} className="flex h-10 w-10 items-center justify-center"><X size={22} /></button>
          <h2 className="flex-1 text-center text-[18px] font-bold">Create Post</h2>
          <button type="button" onClick={() => void handlePublish()} disabled={busy || !canPost} className={`h-9 rounded-full px-5 text-[14px] font-bold ${canPost ? "bg-[#FF4FA0] text-white" : "bg-white/15 text-white/50"}`}>
            {busy ? "…" : "Post"}
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-4 pb-8">
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 items-center justify-center overflow-hidden rounded-full border-2 border-[#FF4FA0] bg-[#690719] text-[16px] font-bold">
              {avatar ? <img src={avatar} alt="" className="h-full w-full object-cover" /> : (circle?.name || "C").charAt(0)}
            </span>
            <div>
              <p className="text-[12px] text-white/60">Posting in</p>
              <p className="text-[15px] font-bold">{circle?.name ?? "Circle"}</p>
              <p className="text-[12px] text-white/60">{circle ? `${circle.member_count} members · ${circle.visibility === "public" ? "Public" : "Private"}` : "Public"}</p>
            </div>
          </div>

          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Title (optional)" className="h-12 w-full rounded-2xl border border-white/15 bg-transparent px-4 text-[15px] outline-none placeholder:text-white/40" />

          <div className="relative">
            <textarea value={body} onChange={(e) => setBody(e.target.value.slice(0, 2000))} placeholder="What's on your mind?" rows={5} className="w-full resize-none rounded-2xl border border-white/15 bg-transparent px-4 py-3 text-[15px] leading-snug outline-none placeholder:text-white/40" />
            <span className="absolute bottom-2 right-3 text-[12px] text-white/40">{body.length}/2,000</span>
          </div>

          {mediaPreview ? (
            <div className="relative overflow-hidden rounded-2xl">
              {mediaFile?.type.startsWith("video/") ? <video src={mediaPreview} className="max-h-[220px] w-full object-cover" muted playsInline /> : <img src={mediaPreview} alt="" className="max-h-[220px] w-full object-cover" />}
              <button type="button" aria-label="Remove media" onClick={clearMedia} className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-black/60"><X size={14} /></button>
              <span className="absolute bottom-2 right-2 rounded-full bg-black/60 px-2 py-0.5 text-[11px]">1/1</span>
            </div>
          ) : null}

          <div className="grid grid-cols-4 gap-2">
            <button type="button" onClick={() => photoRef.current?.click()} className="flex flex-col items-center gap-1 rounded-2xl border border-white/10 bg-white/5 py-3 text-[12px]"><ImageIcon size={18} /> Photo</button>
            <button type="button" onClick={() => videoRef.current?.click()} className="flex flex-col items-center gap-1 rounded-2xl border border-white/10 bg-white/5 py-3 text-[12px]"><Video size={18} /> Video</button>
            <button type="button" onClick={() => cameraRef.current?.click()} className="flex flex-col items-center gap-1 rounded-2xl border border-white/10 bg-white/5 py-3 text-[12px]"><Camera size={18} /> Camera</button>
            <button type="button" onClick={() => setLinkOpen((v) => !v)} className="flex flex-col items-center gap-1 rounded-2xl border border-white/10 bg-white/5 py-3 text-[12px]"><Link2 size={18} /> Link</button>
          </div>
          {linkOpen ? (
            <input value={link} onChange={(e) => setLink(e.target.value)} placeholder="Paste a link" className="h-11 w-full rounded-2xl border border-white/15 bg-transparent px-4 text-[14px] outline-none" />
          ) : null}

          <button type="button" onClick={() => setTagOpen((v) => !v)} className="flex w-full items-center gap-2 border-t border-white/10 py-3 text-left">
            <Tag size={18} className="text-white/70" />
            <span className="font-semibold">Add tag</span>
            {selectedTag ? <span className="rounded-full bg-[#FF4FA0] px-2 py-0.5 text-[12px] font-semibold">{selectedTag.label} <button type="button" onClick={(e) => { e.stopPropagation(); setTag(null); }}>✕</button></span> : null}
            <span className="ml-auto flex items-center text-[13px] text-white/55">Choose a tag <ChevronRight size={16} /></span>
          </button>
          {tagOpen ? (
            <div className="flex flex-wrap gap-2">
              {TAGS.map((item) => (
                <button key={item.id} type="button" onClick={() => { setTag(item.id); setTagOpen(false); }} className={`rounded-full px-3 py-1.5 text-[13px] font-semibold ${tag === item.id ? "bg-[#FF4FA0] text-white" : "bg-white/10 text-white"}`}>{item.label}</button>
              ))}
            </div>
          ) : null}

          <button type="button" onClick={() => setAttachOpen((v) => !v)} className="flex w-full items-center gap-2 border-t border-white/10 py-3 text-left">
            <Layers size={18} className="text-white/70" />
            <span className="font-semibold">Attach to</span>
            <span className="ml-auto flex items-center text-[13px] text-white/55">Journey, Routine, or Product (optional) <ChevronRight size={16} /></span>
          </button>
          {attached.journeyId || attached.routineId || attached.productId ? (
            <div className="space-y-2">
              {attached.journeyId ? (
                <div className="flex items-center gap-2 rounded-2xl border border-white/10 bg-white/5 p-2">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/10 text-[13px] font-bold">J</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px] font-bold">
                      {journeys.find((j) => j.id === attached.journeyId)?.title ?? "Journey"}
                    </span>
                    <span className="block text-[12px] text-white/60">Journey attached</span>
                  </span>
                  {added.journeyId ? (
                    <button type="button" aria-label="Remove Journey" onClick={() => setAdded((prev) => ({ ...prev, journeyId: undefined }))} className="flex h-7 w-7 items-center justify-center rounded-full bg-white/10"><X size={14} /></button>
                  ) : null}
                </div>
              ) : null}
              {attached.routineId ? (
                <div className="flex items-center gap-2 rounded-2xl border border-white/10 bg-white/5 p-2">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/10"><Layers size={18} /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px] font-bold">
                      {routines.find((r) => r.id === attached.routineId)?.title ?? "Routine"}
                    </span>
                    <span className="block text-[12px] text-white/60">Routine attached</span>
                  </span>
                  {added.routineId ? (
                    <button type="button" aria-label="Remove Routine" onClick={() => setAdded((prev) => ({ ...prev, routineId: undefined }))} className="flex h-7 w-7 items-center justify-center rounded-full bg-white/10"><X size={14} /></button>
                  ) : null}
                </div>
              ) : null}
              {attached.productId && !attached.shelfItemId ? (
                <div className="flex items-center gap-2 rounded-2xl border border-white/10 bg-white/5 p-2">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/10 text-[13px] font-bold">P</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px] font-bold">Product</span>
                    <span className="block text-[12px] text-white/60">Product attached</span>
                  </span>
                  {added.productId ? (
                    <button type="button" aria-label="Remove Product" onClick={() => setAdded((prev) => ({ ...prev, productId: undefined }))} className="flex h-7 w-7 items-center justify-center rounded-full bg-white/10"><X size={14} /></button>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : null}
          {attachOpen ? <ContextAttachmentPicker value={added} onChange={setAdded} /> : null}

          {err ? <p className="text-[13px] font-semibold text-[#FF8AAB]">{err}</p> : null}
        </div>

        <input ref={photoRef} type="file" accept="image/*" className="hidden" onChange={(e) => void onPick(e.target.files?.[0])} />
        <input ref={videoRef} type="file" accept="video/*" className="hidden" onChange={(e) => void onPick(e.target.files?.[0])} />
        <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => void onPick(e.target.files?.[0])} />
      </div>
    </div>
  );
}
