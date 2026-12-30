import { useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import { ArrowLeft, ArrowRight, CalendarDays, Check, CirclePlay, Droplets, Globe2, Image as ImageIcon, Layers, Leaf, Lightbulb, Lock, MessageCircle, Music2, Package, Sparkles, Sun, Moon, Type, Users, Video, X, BarChart3 } from "lucide-react";
import { SafeImage } from "@/components/ui/Primitives";
import { useUnmaskStore } from "@/store/useUnmaskStore";
import { publishMoment } from "@/services/momentService";
import { loadMomentById } from "@/services/communityDataService";

const STYLES = [
  { label: "Morning Routine", icon: Sun }, { label: "GRWM", icon: Sparkles },
  { label: "Evening Routine", icon: Moon }, { label: "Progress", icon: BarChart3 },
  { label: "Experience", icon: Leaf }, { label: "Product", icon: Droplets },
  { label: "Tips", icon: Lightbulb }, { label: "Day Update", icon: CalendarDays },
  { label: "Just Sharing", icon: MessageCircle },
];
type Screen = "media" | "edit" | "styles" | "context" | "preview" | "share";
type Visibility = "public" | "followers" | "circle" | "private";
type Recent = { key: string; files: File[] };
const primary = "flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[#E71960] px-5 font-bold text-white disabled:opacity-45";
const secondary = "flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-[#D85A83]/45 bg-[#64233B] px-3 font-semibold text-white";
const field = "min-h-12 w-full rounded-xl border border-[#A75873] bg-[#401329] px-3 text-white outline-none focus:border-[#FF79A6]";

function recentStore(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("unmask-moment-media", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("recent", { keyPath: "key" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
async function recentFiles(key: string, files?: File[]): Promise<File[]> {
  const db = await recentStore();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("recent", files ? "readwrite" : "readonly");
    const store = tx.objectStore("recent");
    const request = store.get(key);
    let result: File[] = [];
    request.onsuccess = () => {
      const previous = (request.result as Recent | undefined)?.files ?? [];
      result = files ? [...files, ...previous].filter((file, index, all) =>
        all.findIndex((other) => other.name === file.name && other.size === file.size && other.lastModified === file.lastModified) === index
      ).slice(0, 12) : previous;
      if (files) store.put({ key, files: result });
    };
    tx.oncomplete = () => { db.close(); resolve(result); };
    tx.onerror = () => { db.close(); reject(tx.error); };
    tx.onabort = () => { db.close(); reject(tx.error); };
  });
}

function useFileUrls(files: File[]) {
  const urls = useMemo(() => files.map((file) => URL.createObjectURL(file)), [files]);
  useEffect(() => () => urls.forEach((url) => URL.revokeObjectURL(url)), [urls]);
  return urls;
}
function Media({ file, url, controls = false }: { file: File; url: string; controls?: boolean }) {
  return file.type.startsWith("video/") ?
    <video src={url} muted playsInline controls={controls} preload="metadata" className="h-full w-full object-cover" /> :
    <SafeImage src={url} alt={file.name} className="h-full w-full object-cover" />;
}

function MomentBackdrop({ file, url }: { file: File; url: string }) {
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const element = video.current;
    if (!element) return;
    const sync = () => {
      if (document.visibilityState === "visible") void element.play().catch(() => {});
      else element.pause();
    };
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => { document.removeEventListener("visibilitychange", sync); element.pause(); };
  }, [url]);
  return <div className="pointer-events-none absolute inset-0">
    {file.type.startsWith("video/") ? <video ref={video} src={url} muted loop playsInline className="h-full w-full object-cover" /> :
      <Media file={file} url={url} />}
    <div className="absolute inset-0 bg-gradient-to-t from-[#260A16] via-[#260A16]/20 to-[#260A16]/55" />
  </div>;
}

export function MomentCreationFlow({ onClose, initialCircleId }: { onClose: () => void; initialCircleId?: string }) {
  const routines = useUnmaskStore((s) => s.routines);
  const journeys = useUnmaskStore((s) => s.journeys);
  const circles = useUnmaskStore((s) => s.circles);
  const shelf = useUnmaskStore((s) => s.shelf);
  const viewerId = useUnmaskStore((s) => s.currentUser?.id);
  const [screen, setScreen] = useState<Screen>("media");
  const [permission, setPermission] = useState(false);
  const [recent, setRecent] = useState<File[]>([]);
  const [files, setFiles] = useState<File[]>([]);
  const [index, setIndex] = useState(0);
  const [caption, setCaption] = useState("");
  const [textOpen, setTextOpen] = useState(false);
  const [sound, setSound] = useState<File | null>(null);
  const [styles, setStyles] = useState<string[]>([]);
  const [journeyId, setJourneyId] = useState("");
  const [routineId, setRoutineId] = useState("");
  const [shelfItemId, setShelfItemId] = useState("");
  const [visibility, setVisibility] = useState<Visibility>(initialCircleId ? "circle" : "public");
  const [circleId, setCircleId] = useState(initialCircleId ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const gallery = useRef<HTMLInputElement>(null);
  const video = useRef<HTMLInputElement>(null);
  const audio = useRef<HTMLInputElement>(null);
  const urls = useFileUrls(files);
  const recentUrls = useFileUrls(recent);
  const soundFiles = useMemo(() => sound ? [sound] : [], [sound]);
  const soundUrls = useFileUrls(soundFiles);
  const cacheKey = viewerId || "local";
  useEffect(() => {
    let active = true;
    void recentFiles(cacheKey).then((items) => { if (active) setRecent(items); }).catch(() => {});
    const asked = sessionStorage.getItem("moment-gallery-prompted");
    if (!asked) setPermission(true);
    return () => { active = false; };
  }, [cacheKey]);

  const add = (picked: File[]) => {
    const visual = picked.filter((file) => /^(image|video)\//.test(file.type));
    if (!visual.length) return;
    if (visual.some((file) => file.size > 50 * 1024 * 1024)) {
      setError("Each file must be smaller than 50 MB.");
      return;
    }
    setError("");
    setFiles((current) => [...current, ...visual].slice(0, 10));
    if (sessionStorage.getItem("moment-gallery-prompted") === "allowed") {
      void recentFiles(cacheKey, visual).then(setRecent).catch(() => {});
    }
    setScreen("edit");
    setIndex(0);
  };
  const picked = (event: ChangeEvent<HTMLInputElement>, onlyVideo = false) => {
    const selected = Array.from(event.target.files ?? []);
    event.target.value = "";
    add(onlyVideo ? selected.filter((file) => file.type.startsWith("video/")) : selected);
  };
  const requestGallery = () => {
    setPermission(false);
    sessionStorage.setItem("moment-gallery-prompted", "allowed");
    gallery.current?.click();
  };
  const skipPermission = () => {
    setPermission(false);
    sessionStorage.setItem("moment-gallery-prompted", "skipped");
  };
  const order: Screen[] = ["media", "edit", "styles", "context", "preview", "share"];
  const back = () => {
    if (textOpen) { setTextOpen(false); return; }
    const previous = order[order.indexOf(screen) - 1];
    if (previous) setScreen(previous); else onClose();
  };
  const share = async () => {
    if (busy) return;
    setBusy(true); setError("");
    try {
      const result = await publishMoment({ body: caption, visibility, circleId: visibility === "circle" ? circleId : undefined,
        journeyId: journeyId || undefined, routineId: routineId || undefined, shelfItemId: shelfItemId || undefined,
        productId: shelf.find((item) => item.id === shelfItemId)?.productId || undefined,
        styles, files: sound ? [...files, sound] : files });
      const persisted = await loadMomentById(result.id, viewerId).catch(() => null);
      if (persisted) useUnmaskStore.setState((s) => ({ moments: [persisted, ...s.moments.filter((m) => m.id !== persisted.id)] }));
      onClose();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not share your moment. Please try again."); }
    finally { setBusy(false); }
  };
  const currentFile = files[index];
  const title = { media: "Create Moment", edit: "Edit Moment", styles: "What are you sharing?", context: "Add to Your Moment", preview: "Preview Your Moment", share: "Share Moment" }[screen];
  const canContinue = Boolean(files.length || caption.trim());
  const selectedJourney = journeys.find((item) => item.id === journeyId);
  const selectedRoutine = routines.find((item) => item.id === routineId);
  const selectedShelf = shelf.find((item) => item.id === shelfItemId);
  const immersive = screen === "edit" || screen === "preview";
  return <section className="relative flex h-full min-h-0 flex-col overflow-hidden bg-gradient-to-b from-[#360919] via-[#531329] to-[#260A16] text-white">
    {immersive && currentFile && <MomentBackdrop file={currentFile} url={urls[index]} />}
    <header className="relative z-10 flex min-h-16 shrink-0 items-center justify-between px-4">
      <button type="button" aria-label="Back" onClick={back} className="flex h-11 w-11 items-center justify-center rounded-full"><ArrowLeft size={21} /></button>
      <h2 className="text-center text-lg font-bold">{title}</h2>
      {screen === "edit" ? <button type="button" disabled={!canContinue} onClick={() => setScreen("styles")} className="flex min-h-10 items-center gap-1 rounded-full bg-[#E71960] px-4 font-bold disabled:opacity-40">Next <ArrowRight size={16} /></button> :
        <button type="button" aria-label="Close" onClick={onClose} className="flex h-11 w-11 items-center justify-center rounded-full"><X size={21} /></button>}
    </header>
    <input ref={gallery} type="file" hidden accept="image/*,video/*" multiple onChange={(e) => picked(e)} />
    <input ref={video} type="file" hidden accept="video/*" onChange={(e) => picked(e, true)} />
    <input ref={audio} type="file" hidden accept="audio/*" onChange={(e) => {
      const file = e.target.files?.[0]; if (file && file.size <= 50 * 1024 * 1024) setSound(file);
      else if (file) setError("Sound must be smaller than 50 MB."); e.target.value = "";
    }} />
    {screen === "media" && <div className="relative flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-5 pb-6 pt-3">
      <button type="button" onClick={requestGallery} className="flex min-h-56 flex-col items-center justify-center gap-3 rounded-3xl border border-dashed border-[#E981A2]/70 bg-white/5 p-5 text-center">
        <ImageIcon size={38} className="text-[#FFAAC5]" /><span className="text-2xl font-bold">Add your content</span>
        <span className="max-w-xs text-sm text-white/75">Choose a video, photos, a carousel, or write a text moment.</span>
      </button>
      <div className="grid grid-cols-3 gap-3">
        <button type="button" onClick={() => video.current?.click()} className={secondary}><span className="flex flex-col items-center gap-2 py-3"><Video size={24} />Video</span></button>
        <button type="button" onClick={requestGallery} className={secondary}><span className="flex flex-col items-center gap-2 py-3"><ImageIcon size={24} />Gallery</span></button>
        <button type="button" onClick={() => { setTextOpen(true); }} className={secondary}><span className="flex flex-col items-center gap-2 py-3"><Type size={24} />Text</span></button>
      </div>
      <section className="space-y-3">
        <div className="flex items-center justify-between"><h3 className="font-bold">Recent media</h3><button type="button" onClick={requestGallery} className="text-sm font-semibold text-[#FFAAC5]">Open gallery</button></div>
        {recent.length ? <div className="grid grid-cols-4 gap-2">{recent.map((file, i) => <button key={i} type="button" aria-label={`Select ${file.name}`} onClick={() => add([file])} className="aspect-square overflow-hidden rounded-xl bg-[#64233B]"><Media file={file} url={recentUrls[i]} /></button>)}</div> :
          <p className="rounded-2xl bg-white/5 p-4 text-sm text-white/70">Choose media from your device gallery to see recently selected items here.</p>}
      </section>
    </div>}
    {screen === "edit" && <div className="relative flex min-h-0 flex-1 flex-col justify-end gap-4 overflow-y-auto p-5">
      <div className="mt-auto flex justify-end gap-2 sm:flex-col sm:items-end">
        <button type="button" onClick={() => setTextOpen(true)} className={secondary}><Type size={18} /> Text</button>
        <button type="button" onClick={() => audio.current?.click()} className={secondary}><Music2 size={18} /> Sound</button>
      </div>
      {caption && <p className="whitespace-pre-wrap text-xl font-bold">{caption}</p>}
      {sound && <button type="button" onClick={() => setSound(null)} className="text-left text-sm text-[#FFAAC5]">Remove sound · {sound.name}</button>}
      {sound && <audio controls src={soundUrls[0]} className="w-full" />}
      {files.length > 0 && <div className="flex gap-2 overflow-x-auto">{files.map((file, i) => <div key={i} className={`relative h-16 w-16 shrink-0 overflow-hidden rounded-xl border-2 ${index === i ? "border-[#FF79A6]" : "border-transparent"}`}>
        <button type="button" aria-label={`Preview ${file.name}`} onClick={() => setIndex(i)} className="h-full w-full"><Media file={file} url={urls[i]} /></button>
        <button type="button" aria-label={`Remove ${file.name}`} onClick={() => { setFiles((items) => items.filter((_, n) => n !== i)); setIndex(0); }} className="absolute right-0 top-0 rounded-bl bg-black/70 p-1"><X size={12} /></button>
      </div>)}<button type="button" onClick={requestGallery} className={secondary}>Add</button></div>}
      {currentFile?.type.startsWith("video/") && <video key={urls[index]} src={urls[index]} controls playsInline className="max-h-32 w-full rounded-xl bg-black" />}
      {!files.length && !caption && <button type="button" onClick={() => setTextOpen(true)} className={primary}>Write text</button>}
    </div>}
    {screen === "styles" && <div className="relative flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-5">
      <div className="flex gap-1.5">{[1, 2, 3].map((n) => <span key={n} className={`h-1.5 flex-1 rounded-full ${n === 1 ? "bg-[#FF79A6]" : "bg-white/25"}`} />)}</div>
      <h3 className="text-2xl font-bold">What are you sharing?</h3><p className="text-sm text-white/75">Choose one or more styles that describe your moment.</p>
      <div className="grid grid-cols-3 gap-2.5">{STYLES.map(({ label, icon: Icon }) => <button key={label} type="button" aria-pressed={styles.includes(label)}
        onClick={() => setStyles((items) => items.includes(label) ? items.filter((item) => item !== label) : [...items, label])}
        className={`relative flex min-h-24 flex-col items-center justify-center gap-2 rounded-2xl border p-2 text-sm font-semibold ${styles.includes(label) ? "border-[#FF79A6] bg-[#B31551]" : "border-[#A75873] bg-[#64233B]"}`}>
        <Icon size={23} className="text-[#FFAAC5]" />{label}{styles.includes(label) && <Check size={15} className="absolute right-2 top-2" />}
      </button>)}</div><button type="button" onClick={() => setScreen("context")} className={`${primary} mt-auto`}>Next <ArrowRight size={17} /></button>
    </div>}
    {screen === "context" && <div className="relative flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-5">
      <div className="flex gap-1.5">{[1, 2, 3].map((n) => <span key={n} className={`h-1.5 flex-1 rounded-full ${n <= 2 ? "bg-[#FF79A6]" : "bg-white/25"}`} />)}</div>
      <h3 className="text-2xl font-bold">Add to Your Moment</h3><p className="text-sm text-white/75">Connect this moment to your journey, routine or shelf.</p>
      <label className="space-y-2"><span className="text-sm font-semibold">Journey</span><select value={journeyId} onChange={(e) => setJourneyId(e.target.value)} className={field}><option value="">No journey</option>{journeys.map((j) => <option key={j.id} value={j.id}>{j.title}</option>)}</select></label>
      <label className="space-y-2"><span className="text-sm font-semibold">Routine</span><select value={routineId} onChange={(e) => setRoutineId(e.target.value)} className={field}><option value="">No routine</option>{routines.map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}</select></label>
      <label className="space-y-2"><span className="flex items-center gap-2 text-sm font-semibold"><Layers size={17} /> Attach Your Shelf</span><select value={shelfItemId} onChange={(e) => setShelfItemId(e.target.value)} className={field}><option value="">No shelf product</option>{shelf.map((p) => <option key={p.id} value={p.id}>{p.brand} · {p.productName}</option>)}</select></label>
      <button type="button" onClick={() => setScreen("preview")} className={`${primary} mt-auto`}>Preview <CirclePlay size={18} /></button>
    </div>}
    {screen === "preview" && <div className="relative flex min-h-0 flex-1 flex-col justify-end gap-4 overflow-y-auto p-5">
      {files.length > 1 && <div className="mt-auto flex gap-2 overflow-x-auto">{files.map((file, i) => <button key={i} type="button" onClick={() => setIndex(i)} className={`h-14 w-14 shrink-0 overflow-hidden rounded-lg border-2 ${index === i ? "border-[#FF79A6]" : "border-white/30"}`}><Media file={file} url={urls[i]} /></button>)}</div>}
      <div className="space-y-3 rounded-2xl bg-[#260A16]/65 p-4"><h3 className="whitespace-pre-wrap text-xl font-bold">{caption || "Your Moment"}</h3>
        <div className="flex flex-wrap gap-2">{styles.map((s) => <span key={s} className="rounded-full bg-[#7D2345] px-3 py-1 text-xs">#{s.replaceAll(" ", "")}</span>)}</div>
        {[selectedJourney?.title, selectedRoutine?.title, selectedShelf?.productName].filter(Boolean).map((label, i) => <p key={i} className="rounded-xl bg-white/15 px-3 py-2 text-sm">{label}</p>)}
      </div><button type="button" onClick={() => setScreen("share")} className={primary}>Next <ArrowRight size={17} /></button>
    </div>}
    {screen === "share" && <div className="relative flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-5">
      <h3 className="text-xl font-bold">Who can see this?</h3>
      {([
        ["public", "Public", "Everyone on Unmask", Globe2], ["followers", "Followers", "Only your followers", Users],
        ["circle", "Circle", "Share with a specific Circle", Users], ["private", "Only me", "Keep it private", Lock],
      ] as const).map(([value, label, detail, Icon]) => <button key={value} type="button" aria-pressed={visibility === value} onClick={() => setVisibility(value)}
        className={`flex min-h-16 items-center gap-3 rounded-2xl border p-3 text-left ${visibility === value ? "border-[#FF79A6] bg-[#A81748]" : "border-[#A75873] bg-[#64233B]"}`}>
        <Icon size={21} /><span className="flex-1"><b className="block">{label}</b><span className="text-sm text-white/75">{detail}</span></span>{visibility === value && <Check size={20} />}
      </button>)}
      {visibility === "circle" && <select aria-label="Choose a Circle" value={circleId} onChange={(e) => setCircleId(e.target.value)} className={field}><option value="">Choose a Circle</option>{circles.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>}
      {error && <p role="alert" className="text-sm text-[#FFB6CA]">{error}</p>}
      <button type="button" disabled={busy || !canContinue || (visibility === "circle" && !circleId)} onClick={() => void share()} className={`${primary} mt-auto`}>{busy ? "Sharing…" : "Share Moment"}</button>
    </div>}
    {permission && screen === "media" && <div className="absolute inset-0 z-20 flex items-end justify-center bg-black/65 p-4 sm:items-center">
      <section role="dialog" aria-modal="true" aria-label="Gallery access" className="w-full max-w-sm space-y-4 rounded-3xl bg-[#FFF4F7] p-5 text-[#360919] shadow-xl">
        <ImageIcon size={28} className="text-[#B31551]" /><h3 className="text-xl font-bold">Access your gallery</h3>
        <p className="text-sm leading-relaxed">Choose photos and videos using your device’s media picker. Your selected items can appear in Recent media on this device.</p>
        <button type="button" onClick={requestGallery} className={primary}>Choose media</button>
        <button type="button" onClick={skipPermission} className="min-h-10 w-full font-semibold">Not now</button>
      </section>
    </div>}
    {textOpen && <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/65 p-4">
      <form role="dialog" aria-modal="true" aria-label="Moment text" onSubmit={(e) => { e.preventDefault(); setTextOpen(false); setScreen("edit"); }} className="w-full max-w-sm space-y-4 rounded-3xl bg-[#FFF4F7] p-5 text-[#360919]">
        <h3 className="text-xl font-bold">Add text</h3><textarea autoFocus value={caption} maxLength={2000} onChange={(e) => setCaption(e.target.value)} placeholder="Write your moment…" className="min-h-32 w-full rounded-xl border border-[#E4BBC9] p-3" />
        <button type="submit" disabled={!caption.trim()} className={primary}>Done</button>
        <button type="button" onClick={() => setTextOpen(false)} className="min-h-10 w-full">Cancel</button>
      </form>
    </div>}
    {error && screen !== "share" && <p role="alert" className="relative bg-[#6A1836] px-4 py-2 text-sm">{error}</p>}
  </section>;
}
