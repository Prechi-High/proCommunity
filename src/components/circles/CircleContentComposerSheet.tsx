import { useMemo, useRef, useState } from "react";
import { Camera, Image as ImageIcon, Link2, Video, Layers, Package, X, ChevronRight, Info } from "lucide-react";
import { ContextAttachmentPicker, type Attachments } from "@/components/circles/ContextAttachmentPicker";
import type { CircleComposerContentType } from "@/types/unmask";
import { publishCircleContent } from "@/services/circleService";
import { compressMedia } from "@/lib/mediaCompress";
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
  { id: "experience", label: "#Experience", type: "experience" },
];

export function CircleContentComposerSheet({ open, onClose, onPublished }: Props) {
  const ctx = useUnmaskStore((s) => s.circleComposerContext);
  const profile = useUnmaskStore((s) => s.profile);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [tag, setTag] = useState(TAGS[0].id);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [added, setAdded] = useState<Attachments>({});
  const [mediaName, setMediaName] = useState<string | null>(null);
  const [linkOpen, setLinkOpen] = useState(false);
  const [link, setLink] = useState("");
  const photoRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLInputElement>(null);
  const imageRef = useRef<HTMLInputElement>(null);

  const type = useMemo(() => TAGS.find((item) => item.id === tag)?.type ?? ctx?.contentType ?? "experience", [tag, ctx]);
  const attached: Attachments = {
    journeyId: ctx?.journeyId,
    routineId: ctx?.routineId,
    productId: ctx?.productId,
    ...added,
  };

  if (!open || !ctx) return null;

  const handlePublish = async () => {
    const text = [title.trim(), body.trim(), link.trim() ? `Link: ${link.trim()}` : "", mediaName ? `Media: ${mediaName}` : ""]
      .filter(Boolean)
      .join("\n\n");
    if (!text) return;
    setBusy(true);
    setErr(null);
    try {
      await publishCircleContent({
        circleId: ctx.circleId,
        type,
        body: text,
        activityId: ctx.activityId,
        journeyId: attached.journeyId,
        routineId: attached.routineId,
        productId: attached.productId,
      });
      setTitle("");
      setBody("");
      setTag(TAGS[0].id);
      setAdded({});
      setMediaName(null);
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
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/50">
      <div role="dialog" aria-modal className="flex max-h-[94dvh] w-full max-w-[480px] flex-col overflow-hidden rounded-t-[28px] bg-[#FFF4F6] text-[#2A0A1A]">
        <div className="flex items-center gap-2 px-4 py-3">
          <button type="button" aria-label="Back" onClick={onClose} className="flex h-9 w-9 items-center justify-center text-[22px]">‹</button>
          <h2 className="flex-1 text-center text-[18px] font-bold">Create Post</h2>
          <button type="button" onClick={() => void handlePublish()} disabled={busy || (!title.trim() && !body.trim())} className="h-9 rounded-full bg-[#E22C69] px-4 text-[14px] font-bold text-white disabled:opacity-50">
            {busy ? "Posting…" : "Post"}
          </button>
        </div>
        <div className="flex-1 space-y-4 overflow-y-auto px-4 pb-6">
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 items-center justify-center overflow-hidden rounded-full bg-[#F3C6D4] text-[16px] font-bold">
              {profile.avatarUrl ? <img src={profile.avatarUrl} alt="" className="h-full w-full object-cover" /> : (profile.displayName || "U").charAt(0)}
            </span>
            <div>
              <p className="text-[12px] text-[#6B575A]">Posting in</p>
              <p className="text-[15px] font-bold">The Glow Circle</p>
              <p className="text-[12px] text-[#6B575A]">Public</p>
            </div>
          </div>
          <label className="block space-y-1.5">
            <span className="text-[14px] font-bold">Title</span>
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="What's on your mind?" className="h-12 w-full rounded-2xl border border-[#E8C9D2] bg-white px-4 text-[14px] outline-none" />
          </label>
          <label className="block space-y-1.5">
            <span className="text-[14px] font-bold">Body</span>
            <textarea value={body} onChange={(e) => setBody(e.target.value.slice(0, 2000))} placeholder="Share more with the Circle..." rows={4} className="w-full rounded-2xl border border-[#E8C9D2] bg-white px-4 py-3 text-[14px] outline-none" />
            <span className="block text-right text-[12px] text-[#8A6A70]">{body.length}/2,000</span>
          </label>
          <div className="grid grid-cols-4 gap-2">
            {[
              ["Photo", Camera, () => photoRef.current?.click()],
              ["Video", Video, () => videoRef.current?.click()],
              ["Image", ImageIcon, () => imageRef.current?.click()],
              ["Link", Link2, () => setLinkOpen((v) => !v)],
            ].map(([label, Icon, action]) => (
              <button key={label as string} type="button" onClick={action as () => void} className="flex flex-col items-center gap-1 rounded-2xl bg-[#F8DDE6] py-3 text-[12px] font-semibold text-[#7A2A45]">
                <Icon size={18} />
                {label as string}
              </button>
            ))}
          </div>
          <input ref={photoRef} type="file" accept="image/*" capture="environment" className="sr-only" onChange={async (e) => { const f = e.target.files?.[0]; if (!f) return; const c = await compressMedia(f).catch(() => null); setMediaName((c?.file ?? f).name); }} />
          <input ref={videoRef} type="file" accept="video/*" className="sr-only" onChange={async (e) => { const f = e.target.files?.[0]; if (!f) return; const c = await compressMedia(f).catch(() => null); setMediaName((c?.file ?? f).name); }} />
          <input ref={imageRef} type="file" accept="image/*" className="sr-only" onChange={async (e) => { const f = e.target.files?.[0]; if (!f) return; const c = await compressMedia(f).catch(() => null); setMediaName((c?.file ?? f).name); }} />
          {mediaName ? <p className="text-[12px] font-semibold text-[#B0194A]">Attached: {mediaName}</p> : null}
          {linkOpen ? <input value={link} onChange={(e) => setLink(e.target.value)} placeholder="Paste a link" className="h-11 w-full rounded-2xl border border-[#E8C9D2] bg-white px-4 text-[14px] outline-none" /> : null}
          <div className="grid grid-cols-2 gap-2">
            <ContextAttachmentPicker value={attached} onChange={setAdded} />
          </div>
          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[14px] font-bold">Add a tag</span>
              <span className="text-[12px] text-[#8A6A70]">Choose a tag ›</span>
            </div>
            <div className="flex gap-2 overflow-x-auto pb-1">
              {TAGS.map((item) => (
                <button key={item.id} type="button" onClick={() => setTag(item.id)} className={`shrink-0 rounded-full px-3 py-1.5 text-[13px] font-semibold ${tag === item.id ? "bg-[#E22C69] text-white" : "bg-[#F8DDE6] text-[#7A2A45]"}`}>
                  {item.label}{tag === item.id ? " ✕" : ""}
                </button>
              ))}
            </div>
          </div>
          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[14px] font-bold">Attach to</span>
              <span className="inline-flex items-center gap-1 text-[12px] text-[#8A6A70]">Optional <Info size={12} /></span>
            </div>
            {attached.journeyId || attached.routineId || attached.productId ? (
              <div className="flex items-center gap-2 rounded-2xl bg-[#F8DDE6] p-3">
                <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-white text-[#E22C69]"><Layers size={18} /></span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[14px] font-bold">Attached</span>
                  <span className="block text-[12px] text-[#6B575A]">{attached.journeyId ? "Journey" : attached.routineId ? "Routine" : "Product"}</span>
                </span>
                <button type="button" aria-label="Remove attachment" onClick={() => setAdded({})} className="text-[#7A2A45]"><X size={16} /></button>
                <ChevronRight size={16} />
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <button type="button" className="flex h-11 items-center justify-center gap-2 rounded-full bg-[#F8DDE6] text-[14px] font-semibold text-[#7A2A45]"><Layers size={16} /> Routine</button>
                <button type="button" className="flex h-11 items-center justify-center gap-2 rounded-full bg-[#F8DDE6] text-[14px] font-semibold text-[#7A2A45]"><Package size={16} /> Product</button>
              </div>
            )}
          </div>
          {err ? <p className="text-[13px] font-semibold text-[#B0194A]">{err}</p> : null}
          <button type="button" onClick={() => void handlePublish()} disabled={busy || (!title.trim() && !body.trim())} className="flex h-12 w-full items-center justify-center rounded-full bg-[#E22C69] text-[16px] font-bold text-white disabled:opacity-50">
            {busy ? "Posting…" : "Post"}
          </button>
        </div>
      </div>
    </div>
  );
}
