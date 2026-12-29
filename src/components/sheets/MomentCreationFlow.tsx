import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Camera, Check, Globe2, Image as ImageIcon, Lock, Music2, Users, X } from "lucide-react";
import { SafeImage } from "@/components/ui/Primitives";
import { CATALOG_PRODUCTS } from "@/data/runtimeData";
import { useUnmaskStore } from "@/store/useUnmaskStore";
import { publishMoment as publishMomentRecord } from "@/services/momentService";
import { loadMomentById } from "@/services/communityDataService";
import { CirclePostMediaGrid } from "@/components/circles/CirclePostMediaGrid";

const STYLES = ["Morning Routine", "GRWM", "Evening Routine", "Progress", "Experience", "Product", "Tips", "Day Update", "Just Sharing"];
type Screen = "media" | "preview" | "styles" | "context" | "finalPreview" | "share";

export function MomentCreationFlow({ onClose, initialCircleId }: { onClose: () => void; initialCircleId?: string }) {
  const routines = useUnmaskStore((state) => state.routines);
  const journeys = useUnmaskStore((state) => state.journeys);
  const circles = useUnmaskStore((state) => state.circles);
  const shelf = useUnmaskStore((state) => state.shelf);
  const viewerId = useUnmaskStore((state) => state.currentUser?.id);
  const [screen, setScreen] = useState<Screen>("media");
  const [files, setFiles] = useState<File[]>([]);
  const [caption, setCaption] = useState("");
  const [styles, setStyles] = useState<string[]>([]);
  const [visibility, setVisibility] = useState<"public" | "followers" | "circle" | "private">(initialCircleId ? "circle" : "public");
  const [circleId, setCircleId] = useState(initialCircleId ?? "");
  const [routineId, setRoutineId] = useState("");
  const [journeyId, setJourneyId] = useState("");
  const [productId, setProductId] = useState("");
  const [shelfItemId, setShelfItemId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [soundFile, setSoundFile] = useState<File | null>(null);
  const galleryRef = useRef<HTMLInputElement | null>(null);
  const cameraRef = useRef<HTMLInputElement | null>(null);
  const soundRef = useRef<HTMLInputElement | null>(null);
  const urls = useMemo(() => files.map((file) => URL.createObjectURL(file)), [files]);
  const soundUrl = useMemo(() => soundFile ? URL.createObjectURL(soundFile) : "", [soundFile]);
  useEffect(() => () => urls.forEach((url) => URL.revokeObjectURL(url)), [urls]);
  useEffect(() => () => { if (soundUrl) URL.revokeObjectURL(soundUrl); }, [soundUrl]);

  const pick = (event: React.ChangeEvent<HTMLInputElement>) => {
    const next = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (!next.length) return;
    setFiles((current) => [...current, ...next].slice(0, 10));
    setScreen("preview");
  };
  const toggleStyle = (style: string) => setStyles((current) => current.includes(style) ? current.filter((item) => item !== style) : [...current, style]);
  const share = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const filesToUpload = soundFile ? [...files, soundFile] : files;
      const created = await publishMomentRecord({
        body: caption.trim(),
        visibility,
        circleId: visibility === "circle" ? circleId : undefined,
        journeyId: journeyId || undefined,
        routineId: routineId || undefined,
        productId: productId || undefined,
        shelfItemId: shelfItemId || undefined,
        styles: [...styles, `beat:${styles[0] || "Just sharing"}`],
        files: filesToUpload,
      });
      const persisted = await loadMomentById(created.id, viewerId).catch(() => null);
      if (persisted) useUnmaskStore.setState((state) => ({ moments: [persisted, ...state.moments.filter((moment) => moment.id !== persisted.id)] }));
      onClose();
    } catch (publishError) {
      setError(publishError instanceof Error ? publishError.message : "Could not share this moment. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return <section className="absolute inset-0 z-30 flex min-h-0 flex-col bg-[#FCF9F8] text-[#1B090C] dark:bg-[#0D0708] dark:text-white" aria-label="Create a moment">
    <header className="flex h-14 shrink-0 items-center justify-between border-b border-[#EFE6E5] px-4 dark:border-[#241A1D]">
      <button type="button" aria-label="Back" onClick={() => screen === "media" ? onClose() : setScreen(screen === "preview" ? "media" : screen === "styles" ? "preview" : screen === "context" ? "styles" : screen === "finalPreview" ? "context" : "finalPreview")} className="flex h-11 w-11 items-center justify-center rounded-full"><ArrowLeft size={20} /></button>
      <h2 className="text-[18px] font-bold">{screen === "media" ? "Create Moment" : screen === "preview" ? "Edit Your Moment" : screen === "styles" ? "What are you sharing?" : screen === "context" ? "Add to Your Moment" : screen === "finalPreview" ? "Preview Your Moment" : "Share Moment"}</h2>
      <button type="button" aria-label="Close" onClick={onClose} className="flex h-11 w-11 items-center justify-center rounded-full"><X size={20} /></button>
    </header>

    {screen === "media" ? <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4">
      <div className="flex min-h-48 flex-col items-center justify-center rounded-3xl border border-dashed border-[#D7AAB4] bg-[#F9EEF0] p-5 text-center dark:bg-[#211217]"><ImageIcon size={32} className="mb-3 text-[#B0194A]" /><h3 className="text-[20px] font-bold">Add your content</h3><p className="mt-2 max-w-xs text-[14px] text-[#6B5B5E] dark:text-[#C5B9BB]">Choose a photo, video, multiple photos, or write a text moment.</p></div>
      <div className="grid grid-cols-3 gap-3">
        <button type="button" onClick={() => cameraRef.current?.click()} className="flex min-h-20 flex-col items-center justify-center gap-2 rounded-2xl bg-[#F7E7EA] text-[14px] font-semibold dark:bg-[#28151A]"><Camera size={22} />Camera</button>
        <button type="button" onClick={() => galleryRef.current?.click()} className="flex min-h-20 flex-col items-center justify-center gap-2 rounded-2xl bg-[#F7E7EA] text-[14px] font-semibold dark:bg-[#28151A]"><ImageIcon size={22} />Gallery</button>
        <button type="button" onClick={() => { setFiles([]); setScreen("preview"); }} className="flex min-h-20 flex-col items-center justify-center gap-2 rounded-2xl bg-[#F7E7EA] text-[14px] font-semibold dark:bg-[#28151A]"><span className="text-[21px]">Aa</span>Text</button>
      </div>
      <input ref={galleryRef} hidden type="file" accept="image/*,video/*" multiple onChange={pick} />
      <input ref={cameraRef} hidden type="file" accept="image/*,video/*" onChange={pick} />
      <button type="button" onClick={() => setScreen("preview")} className="mt-auto min-h-12 rounded-full bg-[#E22C69] px-5 font-bold text-white">Continue</button>
    </div> : null}

    {screen === "preview" ? <div className="flex min-h-0 flex-1 flex-col gap-3 p-4">
      <div className="relative min-h-0 flex-1 overflow-hidden rounded-3xl bg-[#1B090C]">
        {files.length ? <div className={`grid h-full gap-1 ${files.length === 1 ? "grid-cols-1" : "grid-cols-2"}`}>{files.slice(0, 4).map((file, index) => <div key={`${file.name}-${index}`} className="relative min-h-0 overflow-hidden">{file.type.startsWith("video/") ? <video src={urls[index]} muted playsInline className="h-full w-full object-cover" /> : <SafeImage src={urls[index]} alt={`Moment media ${index + 1}`} className="h-full w-full object-cover" />}{index === 3 && files.length > 4 ? <span className="absolute inset-0 flex items-center justify-center bg-black/55 text-xl font-bold text-white">+{files.length - 4}</span> : null}</div>)}</div> : <div className="flex h-full items-center justify-center text-white/60">Text moment</div>}
      </div>
      <div className="flex gap-2 overflow-x-auto">{files.map((file, index) => <button type="button" key={`${file.name}-${index}`} aria-label={`Remove ${file.name}`} onClick={() => setFiles((current) => current.filter((_, item) => item !== index))} className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl">{file.type.startsWith("video/") ? <video src={urls[index]} muted playsInline className="h-full w-full object-cover" /> : <SafeImage src={urls[index]} alt="" className="h-full w-full object-cover" />}<span className="absolute right-0 top-0 rounded-bl bg-black/70 p-1 text-white"><X size={12} /></span></button>)}<button type="button" onClick={() => galleryRef.current?.click()} className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-dashed border-[#B0194A] text-[#B0194A]"><ImageIcon size={20} /></button></div>
      <input ref={galleryRef} hidden type="file" accept="image/*,video/*" multiple onChange={pick} />
      <textarea value={caption} onChange={(event) => setCaption(event.target.value)} placeholder="Add text to your moment (optional)" className="min-h-20 resize-y rounded-2xl border border-[#E6D7D9] bg-transparent p-3 text-[16px] outline-none focus-visible:ring-2 focus-visible:ring-[#E22C69]" />
      <div className="flex items-center gap-2"><input ref={soundRef} hidden type="file" accept="audio/*" onChange={(event) => setSoundFile(event.target.files?.[0] ?? null)} /><button type="button" onClick={() => soundRef.current?.click()} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[#E6D7D9] px-4 text-[14px] font-semibold"><Music2 size={17} />{soundFile?.name || "Add sound (optional)"}</button>{soundFile ? <button type="button" aria-label="Remove sound" onClick={() => setSoundFile(null)} className="flex h-11 w-11 items-center justify-center rounded-full"><X size={16} /></button> : null}</div>
      {error ? <p role="alert" className="text-sm text-red-700 dark:text-red-300">{error}</p> : null}<button type="button" onClick={() => setScreen("styles")} className="min-h-12 rounded-full bg-[#E22C69] px-5 font-bold text-white">Next</button>
    </div> : null}

    {screen === "styles" ? <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4"><p className="text-[14px] text-[#6B5B5E] dark:text-[#C5B9BB]">Choose one or more styles that describe your moment.</p><div className="grid grid-cols-3 gap-2">{STYLES.map((style) => <button key={style} type="button" aria-pressed={styles.includes(style)} onClick={() => toggleStyle(style)} className={`min-h-20 rounded-2xl border p-2 text-[14px] font-semibold ${styles.includes(style) ? "border-[#E22C69] bg-[#FCE2EA] text-[#8F123A] dark:bg-[#421829] dark:text-white" : "border-[#E6D7D9] bg-white dark:bg-[#171012]"}`}>{style}{styles.includes(style) ? <Check size={16} className="mx-auto mt-1" /> : null}</button>)}</div><button type="button" onClick={() => setScreen("context")} className="mt-auto min-h-12 rounded-full bg-[#E22C69] px-5 font-bold text-white">Next</button></div> : null}

    {screen === "context" ? <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4"><p className="text-[14px] text-[#6B5B5E] dark:text-[#C5B9BB]">Connect this moment to your journey, routine, products, or shelf.</p><select value={journeyId} onChange={(event) => setJourneyId(event.target.value)} aria-label="Attach journey" className="min-h-12 rounded-xl border border-[#E6D7D9] bg-transparent px-3"><option value="">Journey (optional)</option>{journeys.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}</select><select value={routineId} onChange={(event) => setRoutineId(event.target.value)} aria-label="Attach routine" className="min-h-12 rounded-xl border border-[#E6D7D9] bg-transparent px-3"><option value="">Routine (optional)</option>{routines.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}</select><select value={productId} onChange={(event) => setProductId(event.target.value)} aria-label="Attach product" className="min-h-12 rounded-xl border border-[#E6D7D9] bg-transparent px-3"><option value="">Product (optional)</option>{CATALOG_PRODUCTS.map((item) => <option key={item.id} value={item.id}>{item.brand} · {item.name}</option>)}</select><select value={shelfItemId} onChange={(event) => setShelfItemId(event.target.value)} aria-label="Attach a shelf item" className="min-h-12 rounded-xl border border-[#E6D7D9] bg-transparent px-3"><option value="">Attach from your shelf (optional)</option>{shelf.map((item) => <option key={item.id} value={item.id}>{item.brand} · {item.productName}</option>)}</select><button type="button" onClick={() => setScreen("finalPreview")} className="mt-auto min-h-12 rounded-full bg-[#E22C69] px-5 font-bold text-white">Preview</button></div> : null}

    {screen === "finalPreview" ? <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4"><div className="relative rounded-3xl bg-[#1B090C] p-2">{files.length ? <CirclePostMediaGrid media={files.map((file, index) => ({ url: urls[index], media_type: file.type.startsWith("video/") ? "video" : "image" }))} /> : <div className="flex min-h-[min(58vh,520px)] items-center justify-center p-8 text-center text-white">{caption || "Text moment"}</div>}<div className="absolute inset-x-2 bottom-2 rounded-b-2xl bg-gradient-to-t from-black/85 to-transparent p-4 text-white"><p className="whitespace-pre-wrap font-semibold">{caption || "Your moment"}</p>{styles.length ? <p className="mt-2 text-sm text-white/85">{styles.map((style) => `#${style.replaceAll(" ", "")}`).join("  ")}</p> : null}</div></div><div className="flex flex-wrap gap-2 text-sm">{journeyId ? <span className="rounded-full bg-[#FCE2EA] px-3 py-2">Journey: {journeys.find((item) => item.id === journeyId)?.title}</span> : null}{routineId ? <span className="rounded-full bg-[#FCE2EA] px-3 py-2">Routine: {routines.find((item) => item.id === routineId)?.title}</span> : null}{shelfItemId ? <span className="rounded-full bg-[#FCE2EA] px-3 py-2">Shelf item attached</span> : productId ? <span className="rounded-full bg-[#FCE2EA] px-3 py-2">Product attached</span> : null}</div><button type="button" onClick={() => setScreen("share")} className="mt-auto min-h-12 rounded-full bg-[#E22C69] px-5 font-bold text-white">Next</button></div> : null}

    {screen === "share" ? <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4"><h3 className="text-[18px] font-bold">Who can see this?</h3>{([["public", "Public", "Everyone on Unmask", Globe2], ["followers", "Followers", "Only your followers", Users], ["circle", "Circle", "Share with a Circle", Users], ["private", "Only me", "Keep it private", Lock]] as const).map(([value, label, description, Icon]) => <button key={value} type="button" onClick={() => setVisibility(value)} className={`flex min-h-16 items-center gap-3 rounded-2xl border px-4 text-left ${visibility === value ? "border-[#E22C69] bg-[#FCE2EA] dark:bg-[#421829]" : "border-[#E6D7D9] bg-white dark:bg-[#171012]"}`}><Icon size={20} /><span className="min-w-0 flex-1"><span className="block font-bold">{label}</span><span className="block text-[14px] text-[#6B5B5E] dark:text-[#C5B9BB]">{description}</span></span>{visibility === value ? <Check size={19} /> : null}</button>)}{visibility === "circle" ? <select value={circleId} onChange={(event) => setCircleId(event.target.value)} aria-label="Choose a Circle" className="min-h-12 rounded-xl border border-[#E6D7D9] bg-transparent px-3"><option value="">Choose a Circle</option>{circles.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select> : null}{error ? <p role="alert" className="text-sm text-red-700 dark:text-red-300">{error}</p> : null}<button type="button" disabled={busy || (!caption.trim() && files.length === 0 && !soundFile) || (visibility === "circle" && !circleId)} onClick={() => void share()} className="mt-auto min-h-12 rounded-full bg-[#E22C69] px-5 font-bold text-white disabled:opacity-45">{busy ? "Sharing…" : "Share Moment ✨"}</button></div> : null}
  </section>;
}
