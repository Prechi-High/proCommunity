import { useEffect, useRef, useState, type ChangeEvent } from "react";
import {
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Heart,
  HelpCircle,
  Layers,
  PackagePlus,
  Pause,
  Play,
  Share2,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import { BottomSheet, SafeImage } from "@/components/ui/Primitives";
import { BEAUTY_DOMAINS, CATALOG_PRODUCTS, SAMPLE_MOMENT_MEDIA } from "@/data/mockData";
import { useUnmaskStore } from "@/store/useUnmaskStore";
import type { BeautyDomain, Ritual, ShelfItem } from "@/types/unmask";

/* 1. Universal Create (+) Sheet */
function CreateSheet() {
  const open = useUnmaskStore((s) => s.createSheetOpen);
  const setOpen = useUnmaskStore((s) => s.setCreateSheetOpen);
  const openMomentComposer = useUnmaskStore((s) => s.openMomentComposer);
  const openAskModal = useUnmaskStore((s) => s.openAskModal);
  const openAddShelfModal = useUnmaskStore((s) => s.openAddShelfModal);
  const setCreateRitualModalOpen = useUnmaskStore((s) => s.setCreateRitualModalOpen);

  const actions = [
    {
      id: "moment",
      title: "Post / Moment",
      detail: "Share a real routine check-in, GRWM, or texture shot.",
      Icon: Camera,
      onSelect: () => openMomentComposer("Morning routine"),
    },
    {
      id: "question",
      title: "Ask a Question",
      detail: "Get context-backed answers from real users and brands.",
      Icon: HelpCircle,
      onSelect: () => openAskModal(),
    },
    {
      id: "experience",
      title: "Share Experience",
      detail: "Document how a product behaves over days or weeks.",
      Icon: Sparkles,
      onSelect: () => openMomentComposer("Skin update"),
    },
    {
      id: "ritual",
      title: "Create Ritual",
      detail: "Build a repeatable morning, evening, or reset sequence.",
      Icon: Layers,
      onSelect: () => setCreateRitualModalOpen(true),
    },
    {
      id: "shelf",
      title: "Show Your Shelf / Add Product",
      detail: "Add an item to your shelf or verify ownership.",
      Icon: PackagePlus,
      onSelect: () => openAddShelfModal(),
    },
  ];

  return (
    <BottomSheet
      open={open}
      onClose={() => setOpen(false)}
      title="Create on Unmask"
      subtitle="Share real routine context with the community"
    >
      <div className="space-y-2.5">
        {actions.map(({ id, title, detail, Icon, onSelect }) => (
          <button
            key={id}
            type="button"
            onClick={onSelect}
            className="w-full min-h-[60px] p-3.5 rounded-[16px] bg-[#F9F8F7] dark:bg-[#40010B] border border-[#E8E7E5] dark:border-[#65101B] hover:border-[#690719]/45 dark:hover:border-[#E78796]/50 flex items-center gap-3.5 text-left transition-colors cursor-pointer"
          >
            <span className="w-10 h-10 rounded-[12px] bg-[#FFFFFF] dark:bg-[#5E0716] border border-[#E8E7E5] dark:border-[#65101B] flex items-center justify-center text-[#690719] dark:text-[#E78796] shrink-0">
              <Icon size={18} />
            </span>
            <div className="flex-1 min-w-0">
              <p className="text-[15px] font-semibold text-[#111111] dark:text-[#F7F5F4]">
                {title}
              </p>
              <p className="text-[12px] text-[#6B6B6B] dark:text-[#AAA4A5] leading-snug">
                {detail}
              </p>
            </div>
            <ChevronRight size={16} className="text-[#6B6B6B] dark:text-[#AAA4A5] shrink-0" />
          </button>
        ))}
      </div>
    </BottomSheet>
  );
}

/* 2. Moment / Experience Composer Sheet */
function MomentComposerSheet() {
  const open = useUnmaskStore((s) => s.momentComposerOpen);
  const initialBeat = useUnmaskStore((s) => s.momentComposerInitialBeat);
  const close = useUnmaskStore((s) => s.closeMomentComposer);
  const publishMoment = useUnmaskStore((s) => s.publishMoment);
  const profile = useUnmaskStore((s) => s.profile);
  const rituals = useUnmaskStore((s) => s.rituals);
  const journeys = useUnmaskStore((s) => s.journeys);
  const circles = useUnmaskStore((s) => s.circles);

  const beats = ["Morning routine", "GRWM", "Skin update", "Evening"];

  const [beat, setBeat] = useState(initialBeat || "Morning routine");
  const [media, setMedia] = useState(SAMPLE_MOMENT_MEDIA[0]);
  const [productId, setProductId] = useState<string>("");
  const [ritualId, setRitualId] = useState<string>("");
  const [journeyId, setJourneyId] = useState<string>("");
  const [circleId, setCircleId] = useState<string>("");
  const [skinType, setSkinType] = useState(profile.skinType || "Combination");
  const [timeline, setTimeline] = useState("Week 2");
  const [caption, setCaption] = useState("");

  useEffect(() => {
    if (open) {
      setBeat(initialBeat || "Morning routine");
      setSkinType(profile.skinType || "Combination");
    }
  }, [open, initialBeat, profile.skinType]);

  const handleUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setMedia(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!caption.trim()) return;
    publishMoment({
      caption: caption.trim(),
      momentBeat: beat,
      media,
      productId: productId || undefined,
      ritualId: ritualId || undefined,
      journeyId: journeyId || undefined,
      circleId: circleId || undefined,
      skinType: skinType.trim() || "Combination",
      timeline: timeline.trim() || "Day 1",
      kind: beat === "GRWM" ? "grwm" : beat === "Skin update" ? "experience" : "moment",
    });
    setCaption("");
    setProductId("");
    setRitualId("");
    setJourneyId("");
    setCircleId("");
  };

  return (
    <BottomSheet
      open={open}
      onClose={close}
      title="Share Moment"
      subtitle="Attach real products, ritual context, or journey evidence"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-2">
          <label className="block text-[12px] font-semibold text-[#6B6B6B] dark:text-[#AAA4A5]">
            Moment beat
          </label>
          <div className="flex flex-wrap gap-2">
            {beats.map((b) => {
              const active = beat === b;
              return (
                <button
                  key={b}
                  type="button"
                  onClick={() => setBeat(b)}
                  className={`min-h-[38px] px-3.5 py-1.5 rounded-[10px] text-[13px] font-semibold cursor-pointer transition-colors ${
                    active
                      ? "bg-[#690719] dark:bg-[#C65767] text-white dark:text-[#40010B]"
                      : "bg-[#F9F8F7] dark:bg-[#40010B] border border-[#E8E7E5] dark:border-[#65101B] text-[#6B6B6B] dark:text-[#AAA4A5]"
                  }`}
                >
                  {b}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-[12px] font-semibold text-[#6B6B6B] dark:text-[#AAA4A5]">
              Photo
            </label>
            <label className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#690719] dark:text-[#E78796] cursor-pointer hover:underline">
              <Upload size={13} />
              <span>Upload photo</span>
              <input type="file" accept="image/*" onChange={handleUpload} className="sr-only" />
            </label>
          </div>
          <div className="grid grid-cols-4 gap-2">
            {SAMPLE_MOMENT_MEDIA.map((src, i) => {
              const selected = media === src;
              return (
                <button
                  key={src}
                  type="button"
                  onClick={() => setMedia(src)}
                  className={`relative aspect-[3/4] rounded-[12px] overflow-hidden border-2 cursor-pointer ${
                    selected
                      ? "border-[#690719] dark:border-[#E78796]"
                      : "border-transparent opacity-80 hover:opacity-100"
                  }`}
                >
                  <SafeImage
                    src={src}
                    alt={`Moment media option ${i + 1}`}
                    className="w-full h-full object-cover"
                  />
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="block text-[12px] font-semibold text-[#6B6B6B] dark:text-[#AAA4A5]">
            What happened today?
          </label>
          <textarea
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            rows={3}
            required
            placeholder="Describe texture, finish, pilling, hydration, or honest wear after hours..."
            className="w-full px-3.5 py-2.5 rounded-[12px] bg-[#F9F8F7] dark:bg-[#40010B] border border-[#E8E7E5] dark:border-[#65101B] text-[14px] text-[#111111] dark:text-[#F7F5F4] outline-none focus:border-[#690719]"
          />
        </div>

        <div className="grid sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="block text-[12px] font-medium text-[#6B6B6B] dark:text-[#AAA4A5]">
              Tag product (optional)
            </label>
            <select
              value={productId}
              onChange={(e) => setProductId(e.target.value)}
              className="w-full min-h-[42px] px-3 rounded-[10px] bg-[#F9F8F7] dark:bg-[#40010B] border border-[#E8E7E5] dark:border-[#65101B] text-[13px]"
            >
              <option value="">None</option>
              {CATALOG_PRODUCTS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.brand} · {p.name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="block text-[12px] font-medium text-[#6B6B6B] dark:text-[#AAA4A5]">
              Link Circle (optional)
            </label>
            <select
              value={circleId}
              onChange={(e) => setCircleId(e.target.value)}
              className="w-full min-h-[42px] px-3 rounded-[10px] bg-[#F9F8F7] dark:bg-[#40010B] border border-[#E8E7E5] dark:border-[#65101B] text-[13px]"
            >
              <option value="">None</option>
              {circles.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="block text-[12px] font-medium text-[#6B6B6B] dark:text-[#AAA4A5]">
              Link Ritual (optional)
            </label>
            <select
              value={ritualId}
              onChange={(e) => setRitualId(e.target.value)}
              className="w-full min-h-[42px] px-3 rounded-[10px] bg-[#F9F8F7] dark:bg-[#40010B] border border-[#E8E7E5] dark:border-[#65101B] text-[13px]"
            >
              <option value="">None</option>
              {rituals.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.title}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="block text-[12px] font-medium text-[#6B6B6B] dark:text-[#AAA4A5]">
              Link Journey (optional)
            </label>
            <select
              value={journeyId}
              onChange={(e) => setJourneyId(e.target.value)}
              className="w-full min-h-[42px] px-3 rounded-[10px] bg-[#F9F8F7] dark:bg-[#40010B] border border-[#E8E7E5] dark:border-[#65101B] text-[13px]"
            >
              <option value="">None</option>
              {journeys.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.title}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <input
            type="text"
            value={skinType}
            onChange={(e) => setSkinType(e.target.value)}
            placeholder="Skin context (e.g. Combination)"
            className="min-h-[42px] px-3 rounded-[10px] bg-[#F9F8F7] dark:bg-[#40010B] border border-[#E8E7E5] dark:border-[#65101B] text-[13px]"
          />
          <input
            type="text"
            value={timeline}
            onChange={(e) => setTimeline(e.target.value)}
            placeholder="Timeline (e.g. Week 2)"
            className="min-h-[42px] px-3 rounded-[10px] bg-[#F9F8F7] dark:bg-[#40010B] border border-[#E8E7E5] dark:border-[#65101B] text-[13px]"
          />
        </div>

        <button
          type="submit"
          className="w-full min-h-[46px] rounded-[12px] bg-[#690719] dark:bg-[#C65767] text-white dark:text-[#40010B] text-[14px] font-semibold cursor-pointer hover:opacity-95"
        >
          Publish Moment
        </button>
      </form>
    </BottomSheet>
  );
}

/* 3. Ask Question Sheet */
function AskQuestionSheet() {
  const open = useUnmaskStore((s) => s.askModalOpen);
  const initialProductId = useUnmaskStore((s) => s.askModalProductId);
  const close = useUnmaskStore((s) => s.closeAskModal);
  const addQuestion = useUnmaskStore((s) => s.addQuestion);
  const profile = useUnmaskStore((s) => s.profile);

  const [productId, setProductId] = useState(initialProductId || "");
  const [category, setCategory] = useState<BeautyDomain>("Skincare");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [skinType, setSkinType] = useState(profile.skinType || "Combination");
  const [duration, setDuration] = useState("Considering buying");
  const [routine, setRoutine] = useState("Morning SPF + cleanser");

  useEffect(() => {
    if (open) {
      setProductId(initialProductId || "");
      setSkinType(profile.skinType || "Combination");
    }
  }, [open, initialProductId, profile.skinType]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) return;
    addQuestion({
      title: title.trim(),
      body: body.trim(),
      productId: productId || undefined,
      skinType: skinType.trim() || "Combination",
      duration: duration.trim() || "Considering buying",
      routine: routine.trim() || "Daily routine",
      category,
    });
    setTitle("");
    setBody("");
  };

  return (
    <BottomSheet
      open={open}
      onClose={close}
      title="Ask the community"
      subtitle="Include your routine context so people with similar skin can answer clearly"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="block text-[12px] font-medium text-[#6B6B6B] dark:text-[#AAA4A5]">
              Product (optional)
            </label>
            <select
              value={productId}
              onChange={(e) => setProductId(e.target.value)}
              className="w-full min-h-[42px] px-3 rounded-[10px] bg-[#F9F8F7] dark:bg-[#40010B] border border-[#E8E7E5] dark:border-[#65101B] text-[13px]"
            >
              <option value="">General routine question</option>
              {CATALOG_PRODUCTS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.brand} · {p.name}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label className="block text-[12px] font-medium text-[#6B6B6B] dark:text-[#AAA4A5]">
              Category
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as BeautyDomain)}
              className="w-full min-h-[42px] px-3 rounded-[10px] bg-[#F9F8F7] dark:bg-[#40010B] border border-[#E8E7E5] dark:border-[#65101B] text-[13px]"
            >
              {BEAUTY_DOMAINS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="space-y-1">
          <label className="block text-[12px] font-medium text-[#6B6B6B] dark:text-[#AAA4A5]">
            Question headline
          </label>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Does this pill under concealer in humid weather?"
            className="w-full min-h-[44px] px-3.5 rounded-[12px] bg-[#F9F8F7] dark:bg-[#40010B] border border-[#E8E7E5] dark:border-[#65101B] text-[14px]"
          />
        </div>

        <div className="space-y-1">
          <label className="block text-[12px] font-medium text-[#6B6B6B] dark:text-[#AAA4A5]">
            Routine & skin context
          </label>
          <textarea
            rows={3}
            required
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Share what you currently layer with it and what you want to avoid..."
            className="w-full px-3.5 py-2.5 rounded-[12px] bg-[#F9F8F7] dark:bg-[#40010B] border border-[#E8E7E5] dark:border-[#65101B] text-[14px]"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <input
            type="text"
            value={skinType}
            onChange={(e) => setSkinType(e.target.value)}
            placeholder="Skin type"
            className="min-h-[42px] px-3 rounded-[10px] bg-[#F9F8F7] dark:bg-[#40010B] border border-[#E8E7E5] dark:border-[#65101B] text-[13px]"
          />
          <input
            type="text"
            value={duration}
            onChange={(e) => setDuration(e.target.value)}
            placeholder="Usage stage"
            className="min-h-[42px] px-3 rounded-[10px] bg-[#F9F8F7] dark:bg-[#40010B] border border-[#E8E7E5] dark:border-[#65101B] text-[13px]"
          />
          <input
            type="text"
            value={routine}
            onChange={(e) => setRoutine(e.target.value)}
            placeholder="Routine context"
            className="min-h-[42px] px-3 rounded-[10px] bg-[#F9F8F7] dark:bg-[#40010B] border border-[#E8E7E5] dark:border-[#65101B] text-[13px]"
          />
        </div>

        <button
          type="submit"
          className="w-full min-h-[46px] rounded-[12px] bg-[#690719] dark:bg-[#C65767] text-white dark:text-[#40010B] text-[14px] font-semibold cursor-pointer hover:opacity-95"
        >
          Post Question
        </button>
      </form>
    </BottomSheet>
  );
}

/* 4. Add Shelf / Show Your Shelf Sheet */
function AddShelfSheet() {
  const open = useUnmaskStore((s) => s.addShelfModalOpen);
  const initialProductId = useUnmaskStore((s) => s.addShelfInitialProductId);
  const close = useUnmaskStore((s) => s.closeAddShelfModal);
  const addToShelf = useUnmaskStore((s) => s.addToShelf);

  const [productId, setProductId] = useState(
    initialProductId || CATALOG_PRODUCTS[0].id,
  );
  const [ownershipState, setOwnershipState] = useState<ShelfItem["ownershipState"]>("owned");
  const [verifiedShelf, setVerifiedShelf] = useState(false);
  const [shelfPhoto, setShelfPhoto] = useState<string | null>(null);
  const [usageContext, setUsageContext] = useState("Morning rotation");
  const [note, setNote] = useState("");

  useEffect(() => {
    if (open) {
      setProductId(initialProductId || CATALOG_PRODUCTS[0].id);
      setShelfPhoto(null);
    }
  }, [open, initialProductId]);

  const handleShelfPhoto = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setShelfPhoto(reader.result);
        setVerifiedShelf(true);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    addToShelf({
      productId,
      ownershipState,
      verifiedShelf,
      usageContext: usageContext.trim() || "Daily rotation",
      note: note.trim() || "Added to shelf.",
    });
    setNote("");
    setVerifiedShelf(false);
    setShelfPhoto(null);
  };

  return (
    <BottomSheet
      open={open}
      onClose={close}
      title="Add to Shelf"
      subtitle="Optionally verify ownership with Show Your Shelf"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1">
          <label className="block text-[12px] font-medium text-[#6B6B6B] dark:text-[#AAA4A5]">
            Product
          </label>
          <select
            value={productId}
            onChange={(e) => setProductId(e.target.value)}
            className="w-full min-h-[44px] px-3 rounded-[10px] bg-[#F9F8F7] dark:bg-[#40010B] border border-[#E8E7E5] dark:border-[#65101B] text-[13px]"
          >
            {CATALOG_PRODUCTS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.brand} · {p.name}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label className="block text-[12px] font-medium text-[#6B6B6B] dark:text-[#AAA4A5]">
            Shelf status
          </label>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: "owned", label: "Currently own" },
                { id: "finished", label: "Finished" },
                { id: "wishlist", label: "Considering" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setOwnershipState(opt.id)}
                className={`min-h-[40px] px-2.5 rounded-[10px] text-[12px] font-semibold cursor-pointer ${
                  ownershipState === opt.id
                    ? "bg-[#690719] dark:bg-[#C65767] text-white dark:text-[#40010B]"
                    : "bg-[#F9F8F7] dark:bg-[#40010B] border border-[#E8E7E5] dark:border-[#65101B] text-[#6B6B6B] dark:text-[#AAA4A5]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Show Your Shelf Verification */}
        <div className="rounded-[16px] bg-[#F9F8F7] dark:bg-[#40010B] border border-[#E8E7E5] dark:border-[#65101B] p-3.5 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-[14px] font-semibold">Show Your Shelf verification</p>
              <p className="text-[12px] text-[#6B6B6B] dark:text-[#AAA4A5]">
                Confirm physical ownership to boost trust on your notes.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setVerifiedShelf((v) => !v)}
              aria-label="Toggle Show Your Shelf verification"
              className={`w-11 h-6 rounded-full flex items-center px-0.5 cursor-pointer shrink-0 transition-colors ${
                verifiedShelf
                  ? "bg-[#690719] dark:bg-[#C65767] justify-end"
                  : "bg-[#E8E7E5] dark:bg-[#51010F] justify-start"
              }`}
            >
              <span className="w-5 h-5 rounded-full bg-white dark:bg-[#F7F5F4]" />
            </button>
          </div>

          <div className="flex items-center gap-3">
            <label className="min-h-[38px] px-3 rounded-[10px] border border-[#E8E7E5] dark:border-[#65101B] bg-[#FFFFFF] dark:bg-[#51010F] inline-flex items-center gap-1.5 text-[12px] font-semibold cursor-pointer">
              <Camera size={14} className="text-[#690719] dark:text-[#E78796]" />
              <span>{shelfPhoto ? "Retake shelf snapshot" : "Add shelf photo (optional)"}</span>
              <input
                type="file"
                accept="image/*"
                onChange={handleShelfPhoto}
                className="sr-only"
              />
            </label>
            {shelfPhoto ? (
              <SafeImage
                src={shelfPhoto}
                alt="Shelf verification preview"
                className="w-10 h-10 rounded-[8px] object-cover border border-[#E8E7E5] dark:border-[#65101B]"
              />
            ) : null}
          </div>
        </div>

        <input
          type="text"
          value={usageContext}
          onChange={(e) => setUsageContext(e.target.value)}
          placeholder="Usage context (e.g. Morning after serum)"
          className="w-full min-h-[42px] px-3 rounded-[10px] bg-[#F9F8F7] dark:bg-[#40010B] border border-[#E8E7E5] dark:border-[#65101B] text-[13px]"
        />

        <textarea
          rows={2}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Personal note on texture, finish, or repurchase verdict..."
          className="w-full px-3 py-2 rounded-[10px] bg-[#F9F8F7] dark:bg-[#40010B] border border-[#E8E7E5] dark:border-[#65101B] text-[13px]"
        />

        <button
          type="submit"
          className="w-full min-h-[46px] rounded-[12px] bg-[#690719] dark:bg-[#C65767] text-white dark:text-[#40010B] text-[14px] font-semibold cursor-pointer hover:opacity-95"
        >
          Save to Shelf
        </button>
      </form>
    </BottomSheet>
  );
}

/* 5. Create Ritual Sheet */
function CreateRitualSheet() {
  const open = useUnmaskStore((s) => s.createRitualModalOpen);
  const setOpen = useUnmaskStore((s) => s.setCreateRitualModalOpen);
  const createRitual = useUnmaskStore((s) => s.createRitual);

  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [timeOfDay, setTimeOfDay] = useState<Ritual["timeOfDay"]>("Morning");
  const [selectedIds, setSelectedIds] = useState<string[]>([
    CATALOG_PRODUCTS[0].id,
    CATALOG_PRODUCTS[2].id,
  ]);

  const toggleProduct = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedIds.length) return;
    createRitual({
      title: title.trim() || `${timeOfDay} Practice`,
      subtitle: subtitle.trim() || `${selectedIds.length}-step personal sequence`,
      timeOfDay,
      productIds: selectedIds,
    });
    setTitle("");
    setSubtitle("");
  };

  return (
    <BottomSheet
      open={open}
      onClose={() => setOpen(false)}
      title="Create Ritual"
      subtitle="Build a step-by-step practice from real products"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-3 gap-2">
          {(["Morning", "Evening", "Reset"] as const).map((tod) => (
            <button
              key={tod}
              type="button"
              onClick={() => setTimeOfDay(tod)}
              className={`min-h-[40px] rounded-[10px] text-[13px] font-semibold cursor-pointer ${
                timeOfDay === tod
                  ? "bg-[#690719] dark:bg-[#C65767] text-white dark:text-[#40010B]"
                  : "bg-[#F9F8F7] dark:bg-[#40010B] border border-[#E8E7E5] dark:border-[#65101B] text-[#6B6B6B] dark:text-[#AAA4A5]"
              }`}
            >
              {tod}
            </button>
          ))}
        </div>

        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Ritual title (e.g. Humid Morning Defense)"
          className="w-full min-h-[44px] px-3.5 rounded-[12px] bg-[#F9F8F7] dark:bg-[#40010B] border border-[#E8E7E5] dark:border-[#65101B] text-[14px]"
        />

        <input
          type="text"
          value={subtitle}
          onChange={(e) => setSubtitle(e.target.value)}
          placeholder="Short goal (e.g. Zero cast under commuter sun)"
          className="w-full min-h-[42px] px-3.5 rounded-[12px] bg-[#F9F8F7] dark:bg-[#40010B] border border-[#E8E7E5] dark:border-[#65101B] text-[13px]"
        />

        <div className="space-y-2">
          <p className="text-[12px] font-semibold text-[#6B6B6B] dark:text-[#AAA4A5]">
            Select products in order ({selectedIds.length} selected)
          </p>
          <div className="max-h-[220px] overflow-y-auto space-y-1.5 pr-1">
            {CATALOG_PRODUCTS.map((p) => {
              const orderIndex = selectedIds.indexOf(p.id);
              const selected = orderIndex !== -1;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => toggleProduct(p.id)}
                  className={`w-full p-2.5 rounded-[12px] border flex items-center gap-3 text-left cursor-pointer transition-colors ${
                    selected
                      ? "bg-[#F9F8F7] dark:bg-[#5E0716] border-[#690719] dark:border-[#E78796]"
                      : "bg-[#FFFFFF] dark:bg-[#40010B] border-[#E8E7E5] dark:border-[#65101B]"
                  }`}
                >
                  <SafeImage
                    src={p.heroImageUrl}
                    alt={p.name}
                    className="w-10 h-10 rounded-[8px] object-cover shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-[13px] font-semibold truncate">{p.name}</p>
                    <p className="text-[12px] text-[#6B6B6B] dark:text-[#AAA4A5] truncate">
                      {p.brand} · {p.category}
                    </p>
                  </div>
                  <span
                    className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-semibold shrink-0 tabular-nums ${
                      selected
                        ? "bg-[#690719] dark:bg-[#C65767] text-white dark:text-[#40010B]"
                        : "border border-[#E8E7E5] dark:border-[#65101B]"
                    }`}
                  >
                    {selected ? orderIndex + 1 : ""}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="submit"
          disabled={!selectedIds.length}
          className="w-full min-h-[46px] rounded-[12px] bg-[#690719] dark:bg-[#C65767] text-white dark:text-[#40010B] text-[14px] font-semibold cursor-pointer disabled:opacity-50"
        >
          Activate Ritual
        </button>
      </form>
    </BottomSheet>
  );
}

/* 6. Notifications Sheet */
function NotificationsSheet() {
  const open = useUnmaskStore((s) => s.notificationsOpen);
  const setOpen = useUnmaskStore((s) => s.setNotificationsOpen);
  const updates = useUnmaskStore((s) => s.updates);
  const markAllNotificationsRead = useUnmaskStore((s) => s.markAllNotificationsRead);
  const markNotificationRead = useUnmaskStore((s) => s.markNotificationRead);
  const navigateContext = useUnmaskStore((s) => s.navigateContext);
  const setRoute = useUnmaskStore((s) => s.setRoute);

  const unreadCount = updates.filter((u) => u.unread).length;

  return (
    <BottomSheet
      open={open}
      onClose={() => setOpen(false)}
      title="Notifications"
      subtitle="Replies, Circle momentum, and ritual updates"
    >
      <div className="space-y-3">
        {unreadCount > 0 ? (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={markAllNotificationsRead}
              className="text-[12px] font-semibold text-[#690719] dark:text-[#E78796] hover:underline cursor-pointer inline-flex items-center gap-1 min-h-[32px]"
            >
              <Check size={13} />
              <span>Mark all read</span>
            </button>
          </div>
        ) : null}

        <div className="space-y-2">
          {updates.map((u) => (
            <button
              key={u.id}
              type="button"
              onClick={() => {
                markNotificationRead(u.id);
                setOpen(false);
                if (u.targetContext) {
                  navigateContext(u.targetContext);
                } else if (u.targetRoute) {
                  setRoute(u.targetRoute);
                }
              }}
              className={`w-full p-3.5 rounded-[16px] border text-left transition-colors cursor-pointer flex items-start gap-3 ${
                u.unread
                  ? "bg-[#F9F8F7] dark:bg-[#5E0716] border-[#690719]/30 dark:border-[#C65767]/50"
                  : "bg-[#FFFFFF] dark:bg-[#40010B] border-[#E8E7E5] dark:border-[#65101B]"
              }`}
            >
              <span
                className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${
                  u.unread ? "bg-[#690719] dark:bg-[#E78796]" : "bg-transparent"
                }`}
              />
              <div className="flex-1 min-w-0 space-y-0.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[14px] font-semibold text-[#111111] dark:text-[#F7F5F4] truncate">
                    {u.title}
                  </p>
                  <span className="text-[11px] text-[#6B6B6B] dark:text-[#AAA4A5] shrink-0">
                    {u.timeAgo}
                  </span>
                </div>
                <p className="text-[13px] text-[#6B6B6B] dark:text-[#AAA4A5] leading-snug">
                  {u.detail}
                </p>
              </div>
            </button>
          ))}
        </div>
      </div>
    </BottomSheet>
  );
}

/* 7. Fullscreen Story Viewer */
function StoryViewer() {
  const queue = useUnmaskStore((s) => s.storyViewerQueue);
  const initialIndex = useUnmaskStore((s) => s.storyViewerIndex);
  const close = useUnmaskStore((s) => s.closeStoryViewer);
  const navigateContext = useUnmaskStore((s) => s.navigateContext);
  const storyLikes = useUnmaskStore((s) => s.storyLikes);
  const toggleStoryLike = useUnmaskStore((s) => s.toggleStoryLike);
  const reducedMotion = useUnmaskStore((s) => s.settings.reducedMotion);

  const [index, setIndex] = useState(initialIndex);
  const [paused, setPaused] = useState(false);
  const [progress, setProgress] = useState(0);
  const holdTimer = useRef<number | null>(null);

  useEffect(() => {
    setIndex(initialIndex);
    setProgress(0);
    setPaused(false);
  }, [queue, initialIndex]);

  useEffect(() => {
    if (!queue.length) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      if (e.key === "ArrowRight") {
        setIndex((i) => {
          if (i + 1 >= queue.length) {
            close();
            return i;
          }
          return i + 1;
        });
        setProgress(0);
      }
      if (e.key === "ArrowLeft") {
        setIndex((i) => Math.max(0, i - 1));
        setProgress(0);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [queue.length, close]);

  useEffect(() => {
    if (!queue.length || paused) return;
    const stepMs = reducedMotion ? 180 : 60;
    const increment = reducedMotion ? 2.5 : 1.15;
    const id = window.setInterval(() => {
      setProgress((prev) => {
        if (prev + increment >= 100) {
          if (index + 1 >= queue.length) {
            close();
            return 100;
          }
          setIndex(index + 1);
          return 0;
        }
        return prev + increment;
      });
    }, stepMs);
    return () => window.clearInterval(id);
  }, [queue.length, paused, index, close, reducedMotion]);

  if (!queue.length) return null;

  const active = queue[index] ?? queue[0];
  if (!active) return null;

  const liked = !!storyLikes[active.id];

  const goPrev = () => {
    setProgress(0);
    setIndex((i) => Math.max(0, i - 1));
  };

  const goNext = () => {
    if (index + 1 >= queue.length) {
      close();
    } else {
      setProgress(0);
      setIndex((i) => i + 1);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1B0308] text-white flex items-center justify-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`${active.name} story`}
    >
      <div className="relative w-full h-full sm:max-w-[430px] sm:max-h-[820px] sm:aspect-[9/16] sm:rounded-[28px] overflow-hidden bg-[#40010B] shadow-2xl flex flex-col justify-between">
        {/* Background Media */}
        <SafeImage
          src={active.media}
          alt={active.caption}
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/65 via-transparent to-black/80 pointer-events-none" />

        {/* Hold / Tap Zones */}
        <div
          className="absolute inset-0 z-10 grid grid-cols-3"
          onPointerDown={() => {
            holdTimer.current = window.setTimeout(() => setPaused(true), 160);
          }}
          onPointerUp={() => {
            if (holdTimer.current) window.clearTimeout(holdTimer.current);
            setPaused(false);
          }}
        >
          <button
            type="button"
            aria-label="Previous story"
            onClick={goPrev}
            className="h-full cursor-pointer"
          />
          <button
            type="button"
            aria-label={paused ? "Resume story" : "Pause story"}
            onClick={() => setPaused((p) => !p)}
            className="h-full cursor-pointer"
          />
          <button
            type="button"
            aria-label="Next story"
            onClick={goNext}
            className="h-full cursor-pointer"
          />
        </div>

        {/* Top Chrome */}
        <div className="relative z-20 p-4 space-y-3">
          <div className="flex gap-1.5">
            {queue.map((item, i) => (
              <div
                key={item.id}
                className="flex-1 h-1 rounded-full bg-white/30 overflow-hidden"
              >
                <div
                  className="h-full bg-white transition-all duration-75"
                  style={{
                    width:
                      i < index ? "100%" : i === index ? `${Math.min(100, progress)}%` : "0%",
                  }}
                />
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                close();
                navigateContext({ type: "creator", id: active.creatorId });
              }}
              className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer"
            >
              <SafeImage
                src={active.face}
                alt={active.name}
                className="w-9 h-9 rounded-full object-cover border border-white/40 shrink-0"
              />
              <div className="min-w-0">
                <p className="text-[14px] font-semibold truncate">{active.name}</p>
                <p className="text-[11px] text-white/80 truncate">
                  {[active.momentBeat, active.timeLabel].filter(Boolean).join(" · ")}
                </p>
              </div>
            </button>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                aria-label={paused ? "Play" : "Pause"}
                onClick={() => setPaused((p) => !p)}
                className="w-10 h-10 rounded-full bg-black/30 flex items-center justify-center cursor-pointer"
              >
                {paused ? <Play size={16} /> : <Pause size={16} />}
              </button>
              <button
                type="button"
                aria-label="Close story"
                onClick={close}
                className="w-10 h-10 rounded-full bg-black/30 flex items-center justify-center cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>
          </div>
        </div>

        {/* Bottom Overlay */}
        <div className="relative z-20 p-4 space-y-3">
          {(active.skinType || active.usageFrequency || active.usageDuration) ? (
            <p className="text-[12px] font-medium text-white/85">
              {[
                active.skinType ? `${active.skinType} skin` : undefined,
                active.usageFrequency,
                active.usageDuration,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          ) : null}

          <p className="text-[15px] leading-snug text-white">{active.caption}</p>

          <div className="flex items-center justify-between gap-2 pt-1">
            <div className="flex items-center gap-2 min-w-0">
              {active.product && active.productId ? (
                <button
                  type="button"
                  onClick={() => {
                    close();
                    navigateContext({ type: "product", id: active.productId! });
                  }}
                  className="min-h-[40px] px-3.5 py-2 rounded-[12px] bg-[#690719] text-white text-[12px] font-semibold truncate max-w-[210px] cursor-pointer hover:bg-[#801126]"
                >
                  {active.product}
                </button>
              ) : null}

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  aria-label="Previous"
                  onClick={goPrev}
                  disabled={index === 0}
                  className="w-9 h-9 rounded-full bg-white/15 flex items-center justify-center disabled:opacity-30 cursor-pointer"
                >
                  <ChevronLeft size={16} />
                </button>
                <button
                  type="button"
                  aria-label="Next"
                  onClick={goNext}
                  className="w-9 h-9 rounded-full bg-white/15 flex items-center justify-center cursor-pointer"
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                aria-label="Like story"
                onClick={() => toggleStoryLike(active.id)}
                className="w-10 h-10 rounded-full bg-white/15 flex items-center justify-center cursor-pointer"
              >
                <Heart
                  size={18}
                  className={liked ? "fill-[#E78796] text-[#E78796]" : "text-white"}
                />
              </button>
              <button
                type="button"
                aria-label="Share story"
                onClick={() => {
                  if (navigator.share) {
                    void navigator.share({
                      title: `${active.name} on Unmask`,
                      text: active.caption,
                    });
                  }
                }}
                className="w-10 h-10 rounded-full bg-white/15 flex items-center justify-center cursor-pointer"
              >
                <Share2 size={17} />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function GlobalSheets() {
  return (
    <>
      <CreateSheet />
      <MomentComposerSheet />
      <AskQuestionSheet />
      <AddShelfSheet />
      <CreateRitualSheet />
      <NotificationsSheet />
      <StoryViewer />
    </>
  );
}
