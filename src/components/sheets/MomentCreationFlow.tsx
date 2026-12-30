import { useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import { ArrowLeft, ArrowRight, CalendarDays, Check, CirclePlay, Droplets, Globe2, Image as ImageIcon, Layers, Leaf, Lightbulb, Lock, MessageCircle, Music2, Package, Sparkles, Sun, Moon, Type, Users, Video, X, BarChart3 } from "lucide-react";
import { CirclePostAttachments } from "@/components/circles/CircleFeedPost";
import { SafeImage } from "@/components/ui/Primitives";
import { useUnmaskStore } from "@/store/useUnmaskStore";
import { publishMoment } from "@/services/momentService";
import { loadMomentById } from "@/services/communityDataService";
import { directoryPicker, galleryDirectory, recentDirectoryMedia, type GalleryDirectory } from "@/lib/momentGallery";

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
const TEXT_EXAMPLES = [
  "Just chilling and loving how my skin feels today.",
  "Get ready with me for my morning routine.",
  "A little progress update on my skin this week.",
];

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

function formatTime(seconds: number) {
  const safe = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0;
  return `${Math.floor(safe / 60)}:${String(safe % 60).padStart(2, "0")}`;
}

function MomentBackdrop({ file, url, soundUrl, timeline }: { file?: File; url?: string; soundUrl?: string; timeline: boolean }) {
  const video = useRef<HTMLVideoElement>(null);
  const audio = useRef<HTMLAudioElement>(null);
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(0);
  useEffect(() => {
    const element = video.current;
    const soundtrack = audio.current;
    setPosition(0);
    setDuration(0);
    if (!element && !soundtrack) return;
    const play = () => {
      if (element) {
        element.muted = Boolean(soundtrack);
        void element.play().catch(() => {
          element.muted = true;
          void element.play().catch(() => {});
        });
      }
      if (soundtrack) void soundtrack.play().catch(() => {});
    };
    const sync = () => {
      if (document.visibilityState === "visible") play();
      else { element?.pause(); soundtrack?.pause(); }
    };
    const unlock = () => {
      if (document.visibilityState !== "visible") return;
      if (element && !soundtrack) element.muted = false;
      play();
    };
    sync();
    document.addEventListener("visibilitychange", sync);
    document.addEventListener("pointerdown", unlock, { once: true });
    return () => {
      document.removeEventListener("visibilitychange", sync);
      document.removeEventListener("pointerdown", unlock);
      element?.pause(); soundtrack?.pause();
    };
  }, [url, soundUrl]);
  const isVideo = Boolean(file?.type.startsWith("video/") && url);
  return <div className="absolute inset-0">
    {isVideo ? <video key={url} ref={video} src={url} loop playsInline preload="auto"
      onLoadedMetadata={(event) => setDuration(event.currentTarget.duration)}
      onTimeUpdate={(event) => setPosition(event.currentTarget.currentTime)}
      className="pointer-events-none h-full w-full object-cover" /> :
      file && url ? <Media file={file} url={url} /> : null}
    {soundUrl && <audio ref={audio} src={soundUrl} loop preload="auto" />}
    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#260A16]/85 via-transparent to-[#260A16]/40" />
    {isVideo && timeline && duration > 0 && <div className="absolute inset-x-5 bottom-3 z-10 flex items-center gap-3 text-xs text-white">
      <input aria-label="Video position" type="range" min={0} max={duration} step={0.1} value={Math.min(position, duration)}
        onChange={(event) => { if (video.current) video.current.currentTime = Number(event.target.value); }}
        className="h-1 min-w-0 flex-1 cursor-pointer accent-[#FF79A6]" />
      <span className="shrink-0 tabular-nums">{formatTime(position)} / {formatTime(duration)}</span>
    </div>}
  </div>;
}

export function MomentCreationFlow({ onClose, initialCircleId, initialContext }: { onClose: () => void; initialCircleId?: string; initialContext?: { routineId?: string; journeyId?: string; circleJourneyId?: string; files?: File[]; mediaLabels?: string[]; caption?: string; styles?: string[] } }) {
  const routines = useUnmaskStore((s) => s.routines);
  const journeys = useUnmaskStore((s) => s.journeys);
  const circles = useUnmaskStore((s) => s.circles);
  const shelf = useUnmaskStore((s) => s.shelf);
  const viewerId = useUnmaskStore((s) => s.currentUser?.id);
  const [screen, setScreen] = useState<Screen>(initialContext ? "edit" : "media");
  const [permission, setPermission] = useState(false);
  const [directory, setDirectory] = useState<GalleryDirectory | undefined>();
  const [galleryLoading, setGalleryLoading] = useState(false);
  const [galleryError, setGalleryError] = useState("");
  const [recent, setRecent] = useState<File[]>([]);
  const [files, setFiles] = useState<File[]>(initialContext?.files ?? []);
  const [mediaLabels, setMediaLabels] = useState<(string | undefined)[]>(initialContext?.mediaLabels ?? []);
  const [index, setIndex] = useState(0);
  const [caption, setCaption] = useState(initialContext?.caption ?? "");
  const [textOpen, setTextOpen] = useState(false);
  const [textDraft, setTextDraft] = useState("");
  const [sound, setSound] = useState<File | null>(null);
  const [styles, setStyles] = useState<string[]>(initialContext?.styles ?? []);
  const [journeyId, setJourneyId] = useState(initialContext?.journeyId ?? "");
  const [routineId, setRoutineId] = useState(initialContext?.routineId ?? "");
  const [shelfItemId, setShelfItemId] = useState("");
  const [visibility, setVisibility] = useState<Visibility>(initialCircleId ? "circle" : "public");
  const [circleId, setCircleId] = useState(initialCircleId ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const gallery = useRef<HTMLInputElement>(null);
  const photos = useRef<HTMLInputElement>(null);
  const video = useRef<HTMLInputElement>(null);
  const audio = useRef<HTMLInputElement>(null);
  const textInput = useRef<HTMLTextAreaElement>(null);
  const urls = useFileUrls(files);
  const recentUrls = useFileUrls(recent);
  const soundFiles = useMemo(() => sound ? [sound] : [], [sound]);
  const soundUrls = useFileUrls(soundFiles);
  const cacheKey = viewerId || "local";
  useEffect(() => {
    let active = true;
    void recentFiles(cacheKey).then((items) => { if (active) setRecent(items); }).catch(() => {});
    if (!initialContext) setPermission(true);
    void galleryDirectory(cacheKey).then(async (handle) => {
      if (!active || !handle) return;
      const access = await handle.queryPermission?.({ mode: "read" });
      if (!active) return;
      setDirectory(handle);
      if (access === "granted") {
        setPermission(false);
        setGalleryLoading(true);
        try { const items = await recentDirectoryMedia(handle); if (active) setRecent(items); }
        finally { if (active) setGalleryLoading(false); }
      }
    }).catch(() => {});
    return () => { active = false; };
  }, [cacheKey]);

  const allowGallery = async () => {
    const picker = directoryPicker();
    if (!picker) {
      // Web browsers without directory access can authorize only files selected in the native picker.
      setPermission(false);
      sessionStorage.setItem("moment-gallery-prompted", "allowed");
      gallery.current?.click();
      return;
    }
    setGalleryError("");
    try {
      let handle = directory;
      if (!handle || (await handle.requestPermission?.({ mode: "read" })) !== "granted") {
        handle = await picker({ mode: "read", id: "unmask-moment-gallery" });
      }
      setDirectory(handle);
      void galleryDirectory(cacheKey, handle).catch(() => {});
      setPermission(false);
      setGalleryLoading(true);
      try { setRecent(await recentDirectoryMedia(handle)); }
      finally { setGalleryLoading(false); }
    } catch (cause) {
      if (!(cause instanceof DOMException && cause.name === "AbortError")) {
        setGalleryError("Could not access that folder. Try again or use the device picker.");
      }
    }
  };

  const add = (picked: File[]) => {
    const visual = picked.filter((file) => /^(image|video)\//.test(file.type));
    if (!visual.length) return;
    if (visual.some((file) => file.size > 50 * 1024 * 1024)) {
      setError("Each file must be smaller than 50 MB.");
      return;
    }
    setError("");
    const videos = visual.filter((file) => file.type.startsWith("video/"));
    if (videos.length && visual.length > 1) {
      setError("Choose one video or multiple photos for a moment.");
      return;
    }
    setMediaLabels((labels) => videos.length ? [] : [...(files.some((file) => file.type.startsWith("video/")) ? [] : labels), ...visual.map(() => undefined)].slice(0, 10));
    setFiles((current) => videos.length ? [videos[0]] :
      [...(current.some((file) => file.type.startsWith("video/")) ? [] : current), ...visual].slice(0, 10));
    if (!directory && sessionStorage.getItem("moment-gallery-prompted") === "allowed") {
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
  const openText = () => { setTextDraft(caption); setTextOpen(true); };
  const order: Screen[] = ["media", "edit", "styles", "context", "preview", "share"];
  const back = () => {
    if (textOpen) { setTextOpen(false); return; }
    const previous = initialContext && screen === "preview" ? "styles" : order[order.indexOf(screen) - 1];
    if (previous) setScreen(previous); else onClose();
  };
  const share = async () => {
    if (busy) return;
    setBusy(true); setError("");
    try {
      const result = await publishMoment({ body: caption, visibility, circleId: visibility === "circle" ? circleId : undefined,
        journeyId: journeyId || undefined, routineId: routineId || undefined, circleJourneyId: initialContext?.circleJourneyId, shelfItemId: shelfItemId || undefined,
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
    {immersive && <MomentBackdrop file={currentFile} url={urls[index]} soundUrl={soundUrls[0]} timeline={screen === "edit"} />}
    <header className="relative z-10 flex min-h-16 shrink-0 items-center justify-between px-4">
      <button type="button" aria-label="Back" onClick={back} className="flex h-11 w-11 items-center justify-center rounded-full"><ArrowLeft size={21} /></button>
      <h2 className="text-center text-lg font-bold">{title}</h2>
      {screen === "edit" ? <button type="button" disabled={!canContinue} onClick={() => setScreen("styles")} className="flex min-h-10 items-center gap-1 rounded-full bg-[#E71960] px-4 font-bold disabled:opacity-40">Next <ArrowRight size={16} /></button> :
        <button type="button" aria-label="Close" onClick={onClose} className="flex h-11 w-11 items-center justify-center rounded-full"><X size={21} /></button>}
    </header>
    <input ref={gallery} type="file" hidden accept="image/*,video/*" multiple onChange={(e) => picked(e)} />
    <input ref={photos} type="file" hidden accept="image/*" multiple onChange={(e) => picked(e)} />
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
        <button type="button" onClick={openText} className={secondary}><span className="flex flex-col items-center gap-2 py-3"><Type size={24} />Text</span></button>
      </div>
      <section className="space-y-3">
        <div className="flex items-center justify-between"><h3 className="font-bold">Recent media</h3><button type="button" onClick={requestGallery} className="text-sm font-semibold text-[#FFAAC5]">Open gallery</button></div>
        {galleryLoading ? <p role="status" className="text-sm text-white/70">Loading recent media…</p> : recent.length ? <div className="flex gap-2 overflow-x-auto pb-2">{recent.map((file, i) => <button key={i} type="button" aria-label={`Select ${file.name}`} onClick={() => add([file])} className="h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-[#64233B]"><Media file={file} url={recentUrls[i]} /></button>)}</div> :
          <p className="rounded-2xl bg-white/5 p-4 text-sm text-white/70">{directory ? "No supported photos or videos found in the authorized folder." : "Recent media will appear here after access is granted or files are selected."}</p>}
      </section>
    </div>}
    {screen === "edit" && <div className="pointer-events-none relative flex min-h-0 flex-1 flex-col justify-end gap-4 p-5 pb-12">
      <div className="pointer-events-auto absolute right-4 top-1/3 flex flex-col gap-3">
        <button type="button" onClick={openText} className="flex h-14 w-14 flex-col items-center justify-center gap-0.5 rounded-2xl border border-white/50 bg-[#360919]/75 text-xs font-semibold"><Type size={20} /> Text</button>
        <button type="button" onClick={() => audio.current?.click()} className="flex h-14 w-14 flex-col items-center justify-center gap-0.5 rounded-2xl border border-white/50 bg-[#360919]/75 text-xs font-semibold"><Music2 size={20} /> Sound</button>
        {sound && <button type="button" onClick={() => setSound(null)} className="rounded-xl bg-[#360919]/75 p-2 text-xs">Remove sound</button>}
      </div>
      {caption && <p className="whitespace-pre-wrap text-xl font-bold drop-shadow">{caption}</p>}
      {files.length > 0 && !currentFile?.type.startsWith("video/") && <div className="pointer-events-auto flex gap-2 overflow-x-auto">{files.map((file, i) => <div key={i} className={`relative h-16 w-16 shrink-0 overflow-hidden rounded-xl border-2 ${index === i ? "border-[#FF79A6]" : "border-transparent"}`}>
        <button type="button" aria-label={`Preview ${file.name}`} onClick={() => setIndex(i)} className="h-full w-full"><Media file={file} url={urls[i]} /></button>
        {mediaLabels[i] && <span className="pointer-events-none absolute bottom-0 left-0 bg-black/70 px-1 text-[9px] text-white">{mediaLabels[i]}</span>}
        <button type="button" aria-label={`Remove ${file.name}`} onClick={() => { setFiles((items) => items.filter((_, n) => n !== i)); setMediaLabels((items) => items.filter((_, n) => n !== i)); setIndex(0); }} className="absolute right-0 top-0 rounded-bl bg-black/70 p-1"><X size={12} /></button>
      </div>)}<button type="button" onClick={() => photos.current?.click()} className={`${secondary} shrink-0`}>Add photos</button></div>}
      {!files.length && !caption && <button type="button" onClick={openText} className={`${primary} pointer-events-auto`}>Add moment text</button>}
    </div>}
    {screen === "styles" && <div className="relative flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-5">
      <div className="flex gap-1.5">{[1, 2, 3].map((n) => <span key={n} className={`h-1.5 flex-1 rounded-full ${n === 1 ? "bg-[#FF79A6]" : "bg-white/25"}`} />)}</div>
      <h3 className="text-2xl font-bold">What are you sharing?</h3><p className="text-sm text-white/75">Choose one or more styles that describe your moment.</p>
      <div className="grid grid-cols-3 gap-2.5">{STYLES.map(({ label, icon: Icon }) => <button key={label} type="button" aria-pressed={styles.includes(label)}
        onClick={() => setStyles((items) => items.includes(label) ? items.filter((item) => item !== label) : [...items, label])}
        className={`relative flex min-h-24 flex-col items-center justify-center gap-2 rounded-2xl border p-2 text-sm font-semibold ${styles.includes(label) ? "border-[#FF79A6] bg-[#B31551]" : "border-[#A75873] bg-[#64233B]"}`}>
        <Icon size={23} className="text-[#FFAAC5]" />{label}{styles.includes(label) && <Check size={15} className="absolute right-2 top-2" />}
      </button>)}</div><button type="button" onClick={() => setScreen(initialContext ? "preview" : "context")} className={`${primary} mt-auto`}>Next <ArrowRight size={17} /></button>
    </div>}
    {screen === "context" && <div className="relative flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-5">
      <div className="flex gap-1.5">{[1, 2, 3].map((n) => <span key={n} className={`h-1.5 flex-1 rounded-full ${n <= 2 ? "bg-[#FF79A6]" : "bg-white/25"}`} />)}</div>
      <h3 className="text-2xl font-bold">Add to Your Moment</h3><p className="text-sm text-white/75">Connect this moment to your journey, routine or shelf.</p>
      <label className="space-y-2"><span className="text-sm font-semibold">Journey</span><select value={journeyId} onChange={(e) => setJourneyId(e.target.value)} className={field}><option value="">No journey</option>{journeys.map((j) => <option key={j.id} value={j.id}>{j.title}</option>)}</select></label>
      <label className="space-y-2"><span className="text-sm font-semibold">Routine</span><select value={routineId} onChange={(e) => setRoutineId(e.target.value)} className={field}><option value="">No routine</option>{routines.map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}</select></label>
      <label className="space-y-2"><span className="flex items-center gap-2 text-sm font-semibold"><Layers size={17} /> Attach Your Shelf</span><select value={shelfItemId} onChange={(e) => setShelfItemId(e.target.value)} className={field}><option value="">No shelf product</option>{shelf.map((p) => <option key={p.id} value={p.id}>{p.brand} · {p.productName}</option>)}</select></label>
      <button type="button" onClick={() => setScreen("preview")} className={`${primary} mt-auto`}>Preview <CirclePlay size={18} /></button>
    </div>}
    {screen === "preview" && <div className="relative flex min-h-0 flex-1 flex-col justify-end gap-3 overflow-y-auto bg-gradient-to-t from-[#260A16]/95 via-[#260A16]/25 to-transparent px-4 pb-5 pt-12 sm:px-5">
      {files.length > 1 && <div className="flex gap-2 overflow-x-auto">{files.map((file, i) => <button key={i} type="button" onClick={() => setIndex(i)} aria-label={`Preview media ${i + 1}`} aria-pressed={index === i} className={`h-14 w-14 shrink-0 overflow-hidden rounded-lg border-2 ${index === i ? "border-[#FF79A6]" : "border-white/30"}`}><Media file={file} url={urls[i]} /></button>)}</div>}
      <div>
        <h3 className="whitespace-pre-wrap break-words text-xl font-bold">{caption || "Your Moment"}</h3>
        {styles.length > 0 && <div className="mt-3 flex flex-wrap gap-2">{styles.map((label) => {
          const Icon = STYLES.find((style) => style.label === label)?.icon || Sparkles;
          return <span key={label} className="inline-flex items-center gap-1.5 rounded-full border border-[#FFAAC5]/35 bg-[#65213A]/85 px-3 py-1 text-xs font-semibold"><Icon size={14} className="text-[#FFD08A]" />{label}</span>;
        })}</div>}
        <CirclePostAttachments preview
          journey={selectedJourney ? {
            id: selectedJourney.id, title: selectedJourney.title,
            subtitle: selectedJourney.targetValue ? `${selectedJourney.targetValue} ${selectedJourney.targetType === "weeks" ? "weeks" : "days"}` : "Journey",
            coverPath: null, coverUrl: selectedJourney.heroImage || null, circleJourneyId: null,
          } : null}
          routine={selectedRoutine ? {
            id: selectedRoutine.id, title: selectedRoutine.title,
            subtitle: selectedRoutine.totalDays ? `Routine � ${selectedRoutine.totalDays} days` : "Routine",
            coverUrl: selectedRoutine.coverImage || null,
          } : null} />
        {selectedShelf && <div className="mt-2 flex items-center gap-3 rounded-[16px] bg-[#FDDCE5] px-3 py-2.5 text-[#2A0A1A]">
          <Package size={22} className="shrink-0" /><span className="min-w-0"><b className="block text-sm">{selectedShelf.productName}</b><span className="text-xs opacity-70">Product</span></span>
        </div>}
      </div>
      <button type="button" onClick={() => setScreen("share")} className={primary}>Next <ArrowRight size={17} /></button>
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
        <p className="text-sm leading-relaxed">{directoryPicker() ? "Allow access to a media folder to see its recent photos and videos here. Your browser will ask you to authorize the folder." : "Your browser allows access through the device picker. Allow access to open it and make selected photos and videos available here."}</p>
        <button type="button" onClick={() => void allowGallery()} className={primary}>Allow media access</button>
        {galleryError && <p role="alert" className="text-sm text-red-700">{galleryError}</p>}
        {galleryError && <button type="button" onClick={requestGallery} className="w-full text-sm font-semibold">Use device picker</button>}
        <button type="button" onClick={skipPermission} className="min-h-10 w-full font-semibold">Not now</button>
      </section>
    </div>}
    {textOpen && <div className="absolute inset-0 z-30 bg-[#260A16]/65 text-white backdrop-blur-[2px]">
      <form role="dialog" aria-modal="true" aria-label="Moment text" onSubmit={(e) => {
        e.preventDefault(); if (!textDraft.trim()) return;
        setCaption(textDraft.trim()); setTextOpen(false); setScreen("edit");
      }} className="flex h-full min-h-0 flex-col">
        <header className="flex min-h-16 shrink-0 items-center justify-between gap-3 px-5">
          <button type="button" onClick={() => setTextOpen(false)} className="min-h-11 px-1 text-sm font-semibold text-white/85">Cancel</button>
          <h3 className="text-base font-bold">Moment text</h3>
          <button type="submit" disabled={!textDraft.trim()} className="min-h-10 rounded-full bg-[#E71960] px-4 text-sm font-bold disabled:opacity-45">Done</button>
        </header>
        <div className="flex min-h-0 flex-1 flex-col justify-center overflow-y-auto px-6 py-4">
          <label htmlFor="moment-text-input" className="mb-2 text-center text-xs font-bold uppercase tracking-[0.2em] text-[#FFB5CE]">Add moment text</label>
          <textarea id="moment-text-input" ref={textInput} autoFocus value={textDraft} maxLength={2000}
            onChange={(e) => setTextDraft(e.target.value)} placeholder="What would you like to share?"
            className="min-h-24 w-full resize-none border-0 bg-transparent px-2 py-3 text-center text-2xl font-bold leading-snug text-white outline-none placeholder:text-white/60" />
          <p className="text-center text-sm text-white/75">Add a caption to your photo, video, or text moment.</p>
        </div>
        <section className="shrink-0 space-y-3 border-t border-white/20 bg-[#260A16]/45 px-5 pb-5 pt-4">
          <p className="text-xs font-semibold uppercase tracking-widest text-white/70">Try an example</p>
          <div className="flex gap-2 overflow-x-auto pb-1">{TEXT_EXAMPLES.map((example) => <button key={example} type="button"
            onClick={() => { setTextDraft(example); textInput.current?.focus(); }}
            className="w-56 shrink-0 rounded-2xl border border-white/25 bg-white/10 px-3 py-2 text-left text-sm leading-snug hover:bg-white/20">{example}</button>)}</div>
          <p className="text-right text-xs tabular-nums text-white/60">{textDraft.length} / 2,000</p>
        </section>
      </form>
    </div>}
    {error && screen !== "share" && <p role="alert" className="relative bg-[#6A1836] px-4 py-2 text-sm">{error}</p>}
  </section>;
}
