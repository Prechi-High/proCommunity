import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, ImagePlus, LockKeyhole, MessageCircle, Sparkles, Users, X } from "lucide-react";
import { SafeImage } from "@/components/ui/Primitives";
import { CreateCircleActivityWizard } from "@/components/circles/CreateCircleActivityWizard";
import { supabase } from "@/services/authClient";
import { createCircle as createCircleRemote, getCircle } from "@/services/circleService";
import { acceptCircleTerms, saveCircleContentSettings, updateCircleAvatar, updateCircleCover, updateCircleIdentity, uploadCircleMedia, type ContentSettings } from "@/services/circleProgramService";
import { routineErrorMessage } from "@/services/routineLifecycleService";
import { useUnmaskStore } from "@/store/useUnmaskStore";

interface CreateCircleModalProps {
  open: boolean;
  onClose: () => void;
  onCreated?: (circleId: string) => void;
}

const DEFAULT_COVER = "/assets/journal/shine.webp";
const CIRCLE_DRAFT_KEY = "unmask:create-circle:draft";
function readCircleDraft(): { name?: string; description?: string; categories?: string[]; otherCategory?: string; visibility?: "public" | "private"; settings?: ContentSettings; step?: number } {
  try { return JSON.parse(localStorage.getItem(CIRCLE_DRAFT_KEY) || "{}"); }
  catch { return {}; }
}
const FOCUS_OPTIONS = [
  { id: "Skincare", icon: "✦", detail: "Share routines and build healthy skin habits." },
  { id: "Routines", icon: "▱", detail: "Build repeatable routines together." },
  { id: "Skin Journey", icon: "◎", detail: "Track progress through a shared journey." },
  { id: "Beauty", icon: "✧", detail: "Explore beauty, products, and inspiration." },
  { id: "Self-care", icon: "❀", detail: "Make space for everyday self-care." },
  { id: "Other", icon: "•••", detail: "Create a community around another focus." },
];

const SETTING_OPTIONS: Array<{ key: keyof ContentSettings; label: string; detail: string; icon: typeof MessageCircle }> = [
  { key: "questions", label: "Ask Questions", detail: "Members can ask and answer questions.", icon: MessageCircle },
  { key: "experiences", label: "Share Experiences", detail: "Members can share product and routine experiences.", icon: Sparkles },
  { key: "moments", label: "Create Moments", detail: "Members can post photos and videos.", icon: ImagePlus },
  { key: "activities", label: "Participate in Activities", detail: "Members can join Circle activities.", icon: Users },
];

export function CreateCircleModal({ open, onClose, onCreated }: CreateCircleModalProps) {
  const [draft] = useState(readCircleDraft);
  const createCircle = useUnmaskStore((s) => s.createCircle);
  const [step, setStep] = useState(draft.step && draft.step <= 5 ? draft.step : 1);
  const [name, setName] = useState(draft.name ?? "");
  const [description, setDescription] = useState(draft.description ?? "");
  const [identityDialog, setIdentityDialog] = useState<"name" | "description" | null>(null);
  const [categories, setCategories] = useState<string[]>(draft.categories ?? ["Skincare"]);
  const [otherCategory, setOtherCategory] = useState(draft.otherCategory ?? "");
  const [visibility, setVisibility] = useState<"public" | "private">(draft.visibility ?? "public");
  const [settings, setSettings] = useState<ContentSettings>(draft.settings ?? { questions: true, experiences: true, moments: true, activities: true });
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const avatarInputRef = useRef<HTMLInputElement | null>(null);
  const avatarPreview = useMemo(() => avatarFile ? URL.createObjectURL(avatarFile) : DEFAULT_COVER, [avatarFile]);
  useEffect(() => () => { if (avatarFile) URL.revokeObjectURL(avatarPreview); }, [avatarFile, avatarPreview]);
  const [uploadedImagePath, setUploadedImagePath] = useState<string | null>(null);
  const [createdCircleId, setCreatedCircleId] = useState<string | null>(null);
  const [activityOpen, setActivityOpen] = useState(false);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);
  const previewUrl = useMemo(() => imageFile ? URL.createObjectURL(imageFile) : null, [imageFile]);
  const entrancePreview = previewUrl || avatarPreview;
  const chosenCategories = categories.map((value) => value === "Other" ? otherCategory.trim() : value).filter(Boolean);
  const chosenCategory = chosenCategories.join(", ");

  useEffect(() => () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
  }, [imageFile, previewUrl]);

  useEffect(() => {
    if (!open) return;
    const previousBody = document.body.style.overflow;
    const previousDocument = document.documentElement.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (activityOpen) setActivityOpen(false);
      else onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previousBody;
      document.documentElement.style.overflow = previousDocument;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, activityOpen, onClose]);

  useEffect(() => {
    if (!open || createdCircleId) return;
    try {
      localStorage.setItem(CIRCLE_DRAFT_KEY, JSON.stringify({
        name, description, categories, otherCategory, visibility, settings, step,
      }));
    } catch {
      /* Storage may be unavailable. The open component retains its state. */
    }
  }, [open, createdCircleId, name, description, categories, otherCategory, visibility, settings, step]);

  if (!open) return null;

  const finish = (circleId: string) => {
    try { localStorage.removeItem(CIRCLE_DRAFT_KEY); } catch { /* Storage unavailable. */ }
    try {
      sessionStorage.setItem(`circle-entered:${circleId}`, "1");
    } catch {
      /* CircleHome will also recognize the owner and skip the entry screen. */
    }
    onCreated?.(circleId);
    setStep(1);
    setName("");
    setDescription("");
    setCategories(["Skincare"]);
    setOtherCategory("");
    setVisibility("public");
    setSettings({ questions: true, experiences: true, moments: true, activities: true });
    setAgreed(false);
    setIdentityDialog(null);
    setError("");
    setImageFile(null);
    setAvatarFile(null);
    setUploadedImagePath(null);
    setCreatedCircleId(null);
    setActivityOpen(false);
    onClose();
  };

  const create = async () => {
    if (!name.trim() || !description.trim() || !agreed || busy) return;
    setBusy(true);
    setError("");
    try {
      let circleId = createdCircleId;
      if (!circleId && supabase) {
        circleId = await createCircleRemote({
          name: name.trim(),
          topic: chosenCategory,
          description: description.trim(),
          tagline: `${chosenCategories[0] || "Community"} Circle`,
          visibility,
          coverPath: DEFAULT_COVER,
          avatarPath: DEFAULT_COVER,
        });
        setCreatedCircleId(circleId);
      } else if (!circleId) {
        const local = createCircle({ name: name.trim(), topic: chosenCategory, description: description.trim(), tagline: `${chosenCategories[0] || "Community"} Circle`, coverImage: entrancePreview });
        setCreatedCircleId(local.id);
        setStep(6);
        return;
      }
      if (imageFile && supabase) {
        const isVideo = imageFile.type.startsWith("video/");
        const path = uploadedImagePath || await uploadCircleMedia(circleId, imageFile, isVideo ? "video" : "image");
        if (!uploadedImagePath) setUploadedImagePath(path);
        await updateCircleIdentity(isVideo ? { circleId, backgroundVideoPath: path } : { circleId, backgroundImagePath: path });
      }
      if (avatarFile && supabase) {
        const avatarPath = await uploadCircleMedia(circleId, avatarFile, "image");
        await updateCircleAvatar(circleId, avatarPath);
        await updateCircleCover(circleId, avatarPath);
      }
      await updateCircleIdentity({ circleId, category: chosenCategory, visibility });
      await acceptCircleTerms(circleId);
      await saveCircleContentSettings(circleId, settings);
      const store = useUnmaskStore.getState();
      const circle = await getCircle(circleId);
      if (circle) store.upsertServerCircle(circle);
      else await store.ensureCircleLoaded(circleId);
      store.joinCircle(circleId);
      store.updateProfile({ isCreator: true });
      setStep(6);
    } catch (cause) {
      setError(routineErrorMessage(cause, createdCircleId ? "The Circle was created, but some settings could not be saved. Retry to finish setup." : "Could not create the Circle."));
    } finally {
      setBusy(false);
    }
  };

  const stepTitle = step === 1 ? "Create Circle" : step === 2 ? "Circle Focus" : step === 3 ? "Circle Visibility" : step === 4 ? "Community Settings" : step === 5 ? "Review Circle" : "Your Circle is live!";

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-[#240711]/55 p-0 backdrop-blur-sm sm:p-4" onClick={onClose}>
      <section role="dialog" aria-modal="true" aria-label="Create a Circle" onClick={(event) => event.stopPropagation()} className="relative isolate flex h-[100dvh] w-full max-w-[560px] flex-col overflow-hidden bg-[#FFF9F7] text-[#270B12] shadow-2xl sm:h-[min(820px,94dvh)] sm:rounded-[30px] sm:border sm:border-[#E8D7D9]">
        {step === 1 && !activityOpen && <div className="pointer-events-none absolute inset-0 -z-10 bg-[#280B16]">
          {imageFile?.type.startsWith("video/") ? <video src={entrancePreview} autoPlay muted loop playsInline className="h-full w-full object-cover" /> : <SafeImage src={entrancePreview} alt="" className="h-full w-full object-cover" />}
          <div className="absolute inset-0 bg-gradient-to-b from-[#280B16]/75 via-[#280B16]/35 to-[#280B16]" />
        </div>}
        <header className={`flex h-[68px] shrink-0 items-center justify-between border-b px-4 ${step === 1 && !activityOpen ? "border-white/20 text-white" : "border-[#F0E2E1]"}`}>
          <button type="button" aria-label={step === 1 ? "Close" : "Previous step"} onClick={() => step === 1 ? onClose() : activityOpen ? setActivityOpen(false) : setStep((current) => Math.max(1, current - 1))} className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-[#F8E9EC]">{step === 1 ? <X size={19} /> : <ArrowLeft size={20} />}</button>
          <div className="text-center"><h2 className="text-[18px] font-bold">{activityOpen ? "Create Activity" : stepTitle}</h2>{step < 6 && !activityOpen ? <p className={`text-[12px] ${step === 1 ? "text-white/80" : "text-[#7B6468]"}`}>Step {step} of 5</p> : null}</div>
          <button type="button" aria-label="Close Circle creation" onClick={onClose} className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-[#F8E9EC]"><X size={19} /></button>
        </header>

        {step <= 5 && !activityOpen ? <div className="shrink-0 px-5 pt-3"><div className="flex gap-1.5" aria-label={`Step ${step} of 5`}>{[1, 2, 3, 4, 5].map((item) => <span key={item} className={`h-1.5 flex-1 rounded-full ${step === 1 ? (item <= step ? "bg-white" : "bg-white/35") : item <= step ? "bg-[#7D103A]" : "bg-[#EBDCDD]"}`} />)}</div></div> : null}

        {activityOpen && createdCircleId ? (
          <div className="min-h-0 flex-1 overflow-y-auto p-5"><CreateCircleActivityWizard circleId={createdCircleId} onBack={() => setActivityOpen(false)} onCreated={() => finish(createdCircleId)} /></div>
        ) : null}

        {!activityOpen && step === 1 ? <div className="relative flex min-h-0 flex-1 flex-col overflow-y-auto p-5 text-white">
          <input ref={imageInputRef} type="file" accept="image/*,video/*" className="hidden" onChange={(event) => { const file = event.target.files?.[0] ?? null; if (file) { setImageFile(file); setUploadedImagePath(null); } event.target.value = ""; }} />
          <input ref={videoInputRef} type="file" accept="video/*" className="hidden" onChange={(event) => { const file = event.target.files?.[0]; if (file) { setImageFile(file); setUploadedImagePath(null); } event.target.value = ""; }} />
          <div className="mt-auto space-y-4 pt-32">
            <p className="text-xs font-semibold uppercase tracking-widest text-white/75">Circle entrance preview</p>
            <h3 className="text-3xl font-bold">{name || "Your Circle name"}</h3>
            <p className="text-sm leading-relaxed text-white/85">{description || "Your Circle description will appear here."}</p>
            <button type="button" onClick={() => setIdentityDialog("name")} className="w-full rounded-full bg-[#E22C69] px-4 py-3 font-bold">{name ? "Edit Circle name" : "Enter Circle name"}</button>
            {name.trim() && <button type="button" onClick={() => setIdentityDialog("description")} className="w-full rounded-full border border-white/50 px-4 py-3">{description ? "Edit description" : "Add description"}</button>}
            <input ref={avatarInputRef} type="file" accept="image/*" className="hidden" onChange={(event) => { const file = event.target.files?.[0]; if (file?.type.startsWith("image/")) setAvatarFile(file); event.target.value = ""; }} />
            <button type="button" onClick={() => avatarInputRef.current?.click()} className="flex w-full items-center gap-3 rounded-2xl border border-white/50 px-4 py-2 text-left">
              <SafeImage src={avatarPreview} alt="" className="h-10 w-10 rounded-full object-cover" />
              <span className="flex-1"><span className="block font-semibold">{avatarFile ? "Change profile picture" : "Choose profile picture"}</span><span className="block text-xs text-white/75">Used for the Circle icon and entrance when no entrance media is selected.</span></span>
            </button>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => imageInputRef.current?.click()} className="rounded-full border border-white/50 px-3 py-3">Choose image</button>
              <button type="button" onClick={() => videoInputRef.current?.click()} className="rounded-full border border-white/50 px-3 py-3">Choose video</button>
            </div>
            {imageFile && <button type="button" onClick={() => { setImageFile(null); setUploadedImagePath(null); }} className="w-full rounded-full border border-white/50 px-3 py-3">Use profile picture for entrance</button>}
            <p className="text-xs leading-relaxed text-white/80">A live video can give your entrance a more cinematic feel and help draw members in. A still image works too.</p>
            <button type="button" disabled={!name.trim() || !description.trim()} onClick={() => setStep(2)} className="w-full rounded-full bg-white px-4 py-3 font-bold text-[#641032] disabled:opacity-40">Continue →</button>
          </div>
          {identityDialog && <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-5"><form onSubmit={(event) => { event.preventDefault(); setIdentityDialog(identityDialog === "name" ? "description" : null); }} className="w-full max-w-sm space-y-4 rounded-2xl bg-[#FFF7F8] p-5 text-[#270B12]">
            <h3 className="text-lg font-bold">{identityDialog === "name" ? "Name your Circle" : "Describe your Circle"}</h3>
            {identityDialog === "name" ? <input autoFocus required maxLength={48} value={name} onChange={(event) => setName(event.target.value)} className="w-full rounded-xl border p-3" /> : <textarea autoFocus required maxLength={160} value={description} onChange={(event) => setDescription(event.target.value)} className="w-full rounded-xl border p-3" />}
            <button type="submit" disabled={!(identityDialog === "name" ? name : description).trim()} className="rounded-full bg-[#80113E] px-5 py-2 text-white disabled:opacity-40">OK</button>
            <button type="button" onClick={() => setIdentityDialog(null)} className="px-3 py-2">Close</button>
          </form></div>}
        </div> : null}
        {!activityOpen && step === 2 ? <div className="min-h-0 flex-1 overflow-y-auto p-5"><p className="mb-4 text-[14px] text-[#725D61]">Choose one or more things your community focuses on.</p><div className="grid grid-cols-2 gap-2.5">{FOCUS_OPTIONS.map((option) => { const selected = categories.includes(option.id); return <button key={option.id} type="button" aria-pressed={selected} onClick={() => setCategories((current) => selected ? current.filter((value) => value !== option.id) : [...current, option.id])} className={`relative min-h-[118px] rounded-[18px] border p-3 text-left transition-colors ${selected ? "border-[#E26770] bg-[#FCE6E3] ring-1 ring-[#E26770]" : "border-[#EBDCDD] bg-white"}`}><span className="mb-2 flex h-9 w-9 items-center justify-center rounded-full bg-[#F7DDE1] text-[20px] text-[#711337]">{option.icon}</span><span className="block text-[14px] font-bold">{option.id}</span><span className="mt-1 block text-[11px] leading-snug text-[#725D61]">{option.detail}</span>{selected ? <Check size={16} className="absolute right-3 top-3 text-[#76143A]" /> : null}</button>; })}</div>{categories.includes("Other") ? <input value={otherCategory} onChange={(event) => setOtherCategory(event.target.value)} placeholder="What is your Circle about?" className="mt-3 min-h-12 w-full rounded-xl border border-[#E6D5D8] bg-white px-3.5 outline-none focus:border-[#8E1646]" /> : null}<button type="button" disabled={!categories.length || (categories.includes("Other") && !otherCategory.trim())} onClick={() => setStep(3)} className="mt-5 flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[#80113E] font-bold text-white disabled:opacity-40">Continue <ArrowRight size={17} /></button></div> : null}

        {!activityOpen && step === 3 ? <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-5"><p className="mb-4 text-[14px] text-[#725D61]">Choose who can discover and join your Circle.</p>{(["public", "private"] as const).map((item) => { const selected = visibility === item; const Icon = item === "public" ? Users : LockKeyhole; return <button key={item} type="button" aria-pressed={selected} onClick={() => setVisibility(item)} className={`flex min-h-[96px] w-full items-center gap-3 rounded-[18px] border p-4 text-left ${selected ? "border-[#E26770] bg-[#FCE6E3]" : "border-[#EBDCDD] bg-white"}`}><Icon size={21} className="shrink-0 text-[#74133A]" /><span className="min-w-0 flex-1"><span className="block font-bold">{item === "public" ? "Public" : "Private"}</span><span className="mt-1 block text-[12px] leading-snug text-[#725D61]">{item === "public" ? "Anyone can discover and join your Circle." : "People need your approval to join."}</span></span>{selected ? <Check size={19} className="text-[#78163C]" /> : null}</button>; })}<button type="button" onClick={() => setStep(4)} className="mt-5 flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[#80113E] font-bold text-white">Continue <ArrowRight size={17} /></button></div> : null}

        {!activityOpen && step === 4 ? <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-5"><p className="mb-4 text-[14px] text-[#725D61]">Choose what Circle members can do. You can change these later.</p>{SETTING_OPTIONS.map(({ key, label, detail, icon: Icon }) => <button key={key} type="button" aria-pressed={settings[key]} onClick={() => setSettings((current) => ({ ...current, [key]: !current[key] }))} className="flex min-h-[70px] w-full items-center gap-3 rounded-[16px] border border-[#EBDCDD] bg-white px-3.5 text-left"><Icon size={19} className="shrink-0 text-[#74133A]" /><span className="min-w-0 flex-1"><span className="block text-[13px] font-bold">{label}</span><span className="mt-0.5 block text-[11px] leading-snug text-[#725D61]">{detail}</span></span><span className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${settings[key] ? "bg-[#80113E]" : "bg-[#D9C9CC]"}`}><span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-transform ${settings[key] ? "translate-x-6" : "translate-x-1"}`} /></span></button>)}<button type="button" onClick={() => setStep(5)} className="mt-5 flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[#80113E] font-bold text-white">Review Circle <ArrowRight size={17} /></button></div> : null}

        {!activityOpen && step === 5 ? (
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5">
            <article className="overflow-hidden rounded-[20px] border border-[#EBDCDD] bg-white shadow-sm">
              <div className="relative h-36">
                {imageFile?.type.startsWith("video/") ? <video src={entrancePreview} muted autoPlay loop playsInline className="h-full w-full object-cover" /> : <SafeImage src={entrancePreview} alt="Circle entrance preview" className="h-full w-full object-cover" />}
                <button type="button" onClick={() => setStep(1)} className="absolute right-3 top-3 min-h-10 rounded-full bg-white px-3 text-[12px] font-bold text-[#76143A] shadow">Edit identity</button>
                <span className="absolute bottom-3 left-3 flex h-12 w-12 items-center justify-center overflow-hidden rounded-full border-2 border-white bg-[#F8E4E7] shadow"><SafeImage src={avatarPreview} alt="" className="h-full w-full object-cover" /></span>
              </div>
              <div className="space-y-3 p-4 pt-2">
                <h3 className="text-[18px] font-bold">{name}</h3>
                <p className="text-[13px] leading-relaxed text-[#725D61]">{description}</p>
                <div className="grid grid-cols-3 divide-x divide-[#EBDCDD] border-y border-[#EBDCDD] py-2 text-center text-[11px]">
                  <span><b className="block text-[#270B12]">Focus</b>{chosenCategory}</span>
                  <span><b className="block text-[#270B12]">Visibility</b>{visibility === "public" ? "Public" : "Private"}</span>
                  <span><b className="block text-[#270B12]">Features</b>{Object.values(settings).filter(Boolean).length} enabled</span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <button type="button" onClick={() => setStep(2)} className="min-h-10 rounded-full border border-[#EBDCDD] text-[12px] font-semibold text-[#76143A]">Edit focus</button>
                  <button type="button" onClick={() => setStep(3)} className="min-h-10 rounded-full border border-[#EBDCDD] text-[12px] font-semibold text-[#76143A]">Edit visibility</button>
                  <button type="button" onClick={() => setStep(4)} className="min-h-10 rounded-full border border-[#EBDCDD] text-[12px] font-semibold text-[#76143A]">Edit features</button>
                </div>
                <p className="text-[12px] text-[#725D61]">{SETTING_OPTIONS.filter(({ key }) => settings[key]).map(({ label }) => label).join(" · ") || "No member features enabled yet"}</p>
              </div>
            </article>
            <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl bg-[#F8EDEF] px-3 py-2 text-[12px] leading-snug"><input type="checkbox" checked={agreed} onChange={(event) => setAgreed(event.target.checked)} className="m-0 h-4 w-4 shrink-0 accent-[#80113E]" /><span className="min-w-0">I agree to the Circle creator terms and community guidelines.</span></label>
            {error ? <p role="alert" className="rounded-xl bg-red-50 p-3 text-[13px] font-semibold text-red-800">{error}</p> : null}
            <button type="button" disabled={!agreed || busy} onClick={() => void create()} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[#80113E] font-bold text-white disabled:opacity-45">{busy ? "Creating your Circle…" : <>Create Circle <Check size={17} /></>}</button>
          </div>
        ) : null}

        {!activityOpen && step === 6 ? <div className="min-h-0 flex-1 overflow-y-auto p-5">
          <div className="relative isolate overflow-hidden rounded-[24px] bg-[#4F0A25] px-5 py-9 text-center text-white">
            <div className="absolute inset-0 -z-10">
              {imageFile?.type.startsWith("video/") ? <video src={entrancePreview} autoPlay muted loop playsInline className="h-full w-full object-cover" /> : <SafeImage src={entrancePreview} alt="" className="h-full w-full object-cover" />}
              <div className="absolute inset-0 bg-[#35091D]/65" />
            </div>
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-white/75 bg-white/15"><Check size={30} strokeWidth={2} /></span>
            <h3 className="mt-4 text-[22px] font-bold">Your Circle is live</h3>
            <p className="mt-1 text-[15px] font-semibold">{name}</p>
            <p className="mt-1 text-[13px] text-white/85">Bring your community together.</p>
          </div>
          <h3 className="mb-3 mt-6 text-[16px] font-bold">What’s next?</h3>
          <div className="space-y-3">
            {([
              { title: "Create your first Activity", detail: "Give your community something to do together.", action: () => setActivityOpen(true), icon: ImagePlus },
              { title: "Invite members", detail: "Bring people into your Circle.", action: () => createdCircleId && finish(createdCircleId), icon: Users },
              { title: "Explore your Circle", detail: "See how it looks and start sharing.", action: () => createdCircleId && finish(createdCircleId), icon: ArrowRight },
            ]).map(({ title, detail, action, icon: Icon }) => <button key={title} type="button" onClick={action} className="flex min-h-[76px] w-full items-center gap-3 rounded-[18px] border border-[#EBDCDD] bg-white px-4 py-4 text-left">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#F8E4E7] text-[#76143A]"><Icon size={20} /></span>
              <span className="min-w-0 flex-1"><span className="block text-[14px] font-bold leading-tight">{title}</span><span className="mt-0.5 block text-[12px] leading-snug text-[#725D61]">{detail}</span></span>
              <ArrowRight size={18} className="shrink-0 text-[#76143A]" />
            </button>)}
          </div>
          <button type="button" onClick={() => createdCircleId && finish(createdCircleId)} className="mt-5 min-h-12 w-full rounded-full bg-[#80113E] font-bold text-white">Done</button>
        </div> : null}
      </section>
    </div>
  );
}
