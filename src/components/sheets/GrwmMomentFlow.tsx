import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
} from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpDown,
  Bookmark,
  Calendar,
  Camera,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Heart,
  Image as ImageIcon,
  Layers,
  MapPin,
  MessageCircle,
  MoreHorizontal,
  Music,
  Pause,
  Plane,
  Play,
  Plus,
  Scissors,
  Send,
  Share2,
  SlidersHorizontal,
  Smile,
  Sparkles,
  Tag,
  Ticket,
  Type,
  UploadCloud,
  UserCheck,
  Users,
  Utensils,
  Wine,
  X,
} from "lucide-react";
import imgMomentGrwm from "@/assets/images/unmask_moment_grwm_1796043602284.jpg";
import imgMomentMorning from "@/assets/images/unmask_moment_morning_1796043601307.jpg";
import imgMomentStudio from "@/assets/images/unmask_moment_studio_1796043602069.jpg";
import imgProdCleanser from "@/assets/images/unmask_product_cleanser_1796043603029.jpg";
import imgProdSerum from "@/assets/images/unmask_product_serum_1796043603146.jpg";
import { SafeImage } from "@/components/ui/Primitives";
import { CATALOG_PRODUCTS, EMPTY_PRODUCT } from "@/data/runtimeData";
import { useNavigationStore } from "@/store/useNavigationStore";
import { useUnmaskStore } from "@/store/useUnmaskStore";
import type { ProductTag } from "@/types/unmask";

const imgCare = "/assets/search-home/categories/care.jpg";
const imgStyle = "/assets/search-home/categories/style.jpg";
const imgFood = "/assets/search-home/categories/food.jpg";
const imgShine = "/assets/journal/shine.webp";

type GrwmStep =
  | "create"
  | "select"
  | "yours"
  | "preview"
  | "publish"
  | "live";

type GrwmFormatMode = "photos" | "video";

interface GrwmSlide {
  id: string;
  src: string;
  label: string;
  overlayTitle: string;
  sticker: string;
}

interface GrwmSoundTrack {
  id: string;
  title: string;
  artist: string;
  duration: string;
  cover: string;
  bars: number[];
}

const GRWM_SOUNDS: GrwmSoundTrack[] = [
  {
    id: "grwm-calm-nights",
    title: "Calm Nights",
    artist: "Tems",
    duration: "2:36",
    cover: imgMomentStudio,
    bars: [30, 52, 85, 68, 92, 46, 74, 88, 56, 78, 95, 62, 48, 82, 65, 42, 70, 50],
  },
  {
    id: "grwm-golden-hour",
    title: "Golden Hour",
    artist: "Ayra Starr",
    duration: "2:14",
    cover: imgMomentGrwm,
    bars: [42, 70, 55, 88, 64, 94, 52, 76, 62, 85, 48, 74, 90, 58, 68, 44, 72, 54],
  },
  {
    id: "grwm-velvet-dusk",
    title: "Velvet Dusk",
    artist: "SZA Mood",
    duration: "1:58",
    cover: imgStyle,
    bars: [28, 48, 76, 60, 44, 82, 90, 54, 70, 86, 58, 42, 74, 62, 80, 50, 64, 38],
  },
  {
    id: "grwm-bistro-glow",
    title: "Soft Bistro",
    artist: "Late Set",
    duration: "1:42",
    cover: imgFood,
    bars: [36, 62, 48, 78, 84, 56, 70, 92, 60, 44, 76, 64, 52, 80, 68, 46, 58, 40],
  },
];

const OCCASION_PRESETS = [
  {
    id: "Date Night",
    label: "Date Night",
    caption: "Come get ready with me for date night ✨",
    location: "Lagos — Victoria Island Rooftop",
    Icon: Wine,
  },
  {
    id: "Dinner",
    label: "Dinner",
    caption: "Come get ready with me for dinner ✨",
    location: "Abuja — Dinner at 9ja Bistro",
    Icon: Utensils,
  },
  {
    id: "Girls' Night",
    label: "Girls' Night",
    caption: "Getting ready for girls' night out ✨",
    location: "Abuja — Dinner at 9ja Bistro",
    Icon: Users,
  },
  {
    id: "Event",
    label: "Event",
    caption: "Gallery preview look + skin prep ✨",
    location: "London — Shoreditch Launch",
    Icon: Ticket,
  },
  {
    id: "Holiday",
    label: "Holiday",
    caption: "Packing my glow essentials for holiday ✨",
    location: "Accra — Coastal Escape",
    Icon: Plane,
  },
  {
    id: "Just Because",
    label: "Just Because",
    caption: "Slow evening glam just because ✨",
    location: "At Home — Golden Hour",
    Icon: Heart,
  },
] as const;

const STICKER_OPTIONS = [
  "GRWM",
  "Night Out ✨",
  "Outfit Check",
  "Skin Prep",
  "None",
] as const;

const FILTER_PRESETS = [
  { id: "original", label: "Original", filterClass: "" },
  {
    id: "warm",
    label: "Warm Glow",
    filterClass: "sepia-[0.14] saturate-[1.18] brightness-[1.03]",
  },
  {
    id: "evening",
    label: "Candlelit",
    filterClass: "contrast-[1.06] saturate-[1.12] brightness-[0.96]",
  },
  {
    id: "dew",
    label: "Soft Dew",
    filterClass: "contrast-[0.96] brightness-[1.05] saturate-[1.08]",
  },
] as const;

const DEFAULT_SLIDES: GrwmSlide[] = [
  {
    id: "grwm-s1",
    src: imgMomentGrwm,
    label: "Base & Brush Prep",
    overlayTitle: "GRWM",
    sticker: "GRWM",
  },
  {
    id: "grwm-s2",
    src: imgStyle,
    label: "Mirror Outfit Check",
    overlayTitle: "GRWM",
    sticker: "GRWM",
  },
  {
    id: "grwm-s3",
    src: imgMomentStudio,
    label: "Evening Glow Check",
    overlayTitle: "GRWM",
    sticker: "Night Out ✨",
  },
  {
    id: "grwm-s4",
    src: imgFood,
    label: "Dinner Table Toast",
    overlayTitle: "GRWM",
    sticker: "Night Out ✨",
  },
  {
    id: "grwm-s5",
    src: imgShine,
    label: "Night Out Atmosphere",
    overlayTitle: "GRWM",
    sticker: "GRWM",
  },
];

const EXTRA_MEDIA_POOL = [
  { id: "pool-care", src: imgCare, label: "Pre-glam towel wrap" },
  { id: "pool-morning", src: imgMomentMorning, label: "Dewy skin prep" },
  { id: "pool-serum", src: imgProdSerum, label: "Serum & gloss lineup" },
  { id: "pool-cleanser", src: imgProdCleanser, label: "Bathroom counter essentials" },
];

const PEOPLE_DIRECTORY = [
  { handle: "@tara.rituals", name: "Tara M." },
  { handle: "@zuri.chen", name: "Zuri Chen" },
  { handle: "@maya.resets", name: "Maya Cole" },
  { handle: "@kemi.r", name: "Kemi R." },
];

function LipKissMark({ className = "w-6 h-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M2.5 11.5C6.8 6.2 12.2 4.5 15.5 7.2C16.7 8.2 17.5 8.5 18 8.5C18.5 8.5 19.3 8.2 20.5 7.2C23.8 4.5 29.2 6.2 33.5 11.5C28.8 11.2 23.8 12.3 18 12.3C12.2 12.3 7.2 11.2 2.5 11.5Z"
        fill="#E11D48"
      />
      <path
        d="M4.2 13.4C9.5 19.6 26.5 19.6 31.8 13.4C26.5 14.3 22 14.5 18 14.5C14 14.5 9.5 14.3 4.2 13.4Z"
        fill="#BE123C"
      />
      <path
        d="M11 9.5C12.8 8.7 14.6 9 15.8 9.6"
        stroke="#FDA4AF"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function GrwmMomentFlow({
  initialMedia,
  initialCircleId,
  onBackToFormats,
  onClose,
}: {
  initialMedia?: string;
  initialCircleId?: string;
  onBackToFormats: () => void;
  onClose: () => void;
}) {
  const profile = useUnmaskStore((s) => s.profile);
  const circles = useUnmaskStore((s) => s.circles);
  const journeys = useUnmaskStore((s) => s.journeys);
  const publishMoment = useUnmaskStore((s) => s.publishMoment);
  const addJourney = useUnmaskStore((s) => s.addJourney);
  const addJourneyMilestone = useUnmaskStore((s) => s.addJourneyMilestone);
  const saveMomentDraft = useUnmaskStore((s) => s.saveMomentDraft);

  const initialSlides: GrwmSlide[] = initialMedia
    ? [
        {
          id: "grwm-custom-0",
          src: initialMedia,
          label: "Uploaded moment",
          overlayTitle: "GRWM",
          sticker: "GRWM",
        },
        ...DEFAULT_SLIDES.slice(1),
      ]
    : DEFAULT_SLIDES;

  const [step, setStep] = useState<GrwmStep>(initialMedia ? "select" : "create");
  const [formatMode, setFormatMode] = useState<GrwmFormatMode>("photos");
  const [collagePage, setCollagePage] = useState(0);

  // Slides & Video state
  const [slides, setSlides] = useState<GrwmSlide[]>(initialSlides);
  const [activeSlideIdx, setActiveSlideIdx] = useState(0);
  const [reorderMode, setReorderMode] = useState(false);
  const [draggingIdx, setDraggingIdx] = useState<number | null>(null);
  const [addMoreDrawerOpen, setAddMoreDrawerOpen] = useState(false);
  const [trimSeconds, setTrimSeconds] = useState(42);
  const [trimDrawerOpen, setTrimDrawerOpen] = useState(false);
  const [trimHint, setTrimHint] = useState<string | null>(null);

  // Soundtrack state
  const [selectedSoundId, setSelectedSoundId] = useState(GRWM_SOUNDS[0].id);
  const [soundPlaying, setSoundPlaying] = useState(false);
  const [soundDrawerOpen, setSoundDrawerOpen] = useState(false);

  // Context metadata (Screen 03)
  const [selectedProductIds, setSelectedProductIds] = useState<string[]>([
    "prod-ordinary-niacinamide",
    "prod-nars-foundation",
  ]);
  const [locationText, setLocationText] = useState(
    "Abuja — Dinner at 9ja Bistro",
  );
  const [occasion, setOccasion] = useState<string>("Girls' Night");
  const [taggedPeople, setTaggedPeople] = useState<string[]>([
    "@tara.rituals",
    "@zuri.chen",
  ]);
  const [customPerson, setCustomPerson] = useState("");
  const [openContextDrawer, setOpenContextDrawer] = useState<
    "none" | "products" | "location" | "occasion" | "people"
  >("none");

  // Creative toolbar (Screen 03 & 04)
  const [creativeTool, setCreativeTool] = useState<
    "none" | "text" | "sticker" | "sound" | "filter"
  >("none");
  const [applyToAllSlides, setApplyToAllSlides] = useState(true);
  const [storyCaption, setStoryCaption] = useState(
    "Come get ready with me for dinner ✨",
  );
  const [selectedFilterId, setSelectedFilterId] = useState("original");
  const [previewPlaying, setPreviewPlaying] = useState(false);

  // Publish destinations (Screen 05)
  const [publishToMoments, setPublishToMoments] = useState(true);
  const [saveToJourney, setSaveToJourney] = useState(true);
  const [shareToCircle, setShareToCircle] = useState(Boolean(initialCircleId));
  const [circleId, setCircleId] = useState(
    initialCircleId || circles[0]?.id || "circle-tara",
  );
  const [publishMenuOpen, setPublishMenuOpen] = useState(false);

  // Camera & Toast (Screens 01/02/06)
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraRecording, setCameraRecording] = useState(false);
  const [cameraFlip, setCameraFlip] = useState(0);
  const [shareToast, setShareToast] = useState<string | null>(null);

  const multiFileInputRef = useRef<HTMLInputElement | null>(null);
  const recTimerRef = useRef<number | null>(null);

  const safeIdx = Math.min(activeSlideIdx, Math.max(0, slides.length - 1));
  const activeSlide = slides[safeIdx] ?? slides[0];
  const selectedSound =
    GRWM_SOUNDS.find((s) => s.id === selectedSoundId) ?? GRWM_SOUNDS[0];
  const activeFilter =
    FILTER_PRESETS.find((f) => f.id === selectedFilterId) ?? FILTER_PRESETS[0];
  const selectedProducts = CATALOG_PRODUCTS.filter((p) =>
    selectedProductIds.includes(p.id),
  );
  const selectedCircle = circles.find((c) => c.id === circleId) ?? circles[0];

  useEffect(() => {
    if (!previewPlaying || step !== "preview" || slides.length <= 1) return;
    const id = window.setInterval(() => {
      setActiveSlideIdx((prev) => (prev + 1) % slides.length);
    }, 2400);
    return () => window.clearInterval(id);
  }, [previewPlaying, step, slides.length]);

  useEffect(() => {
    return () => {
      if (recTimerRef.current !== null) {
        window.clearTimeout(recTimerRef.current);
      }
    };
  }, []);

  const formatSec = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${String(s).padStart(2, "0")}`;
  };

  const handleUploadFiles = (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;

    const firstVideo = files.find((f) => f.type.startsWith("video/"));
    if (firstVideo) {
      const url = URL.createObjectURL(firstVideo);
      setFormatMode("video");
      setSlides((prev) => [
        {
          id: `grwm-vid-${Date.now()}`,
          src: url,
          label: firstVideo.name,
          overlayTitle: "GRWM",
          sticker: "GRWM",
        },
        ...prev.slice(1),
      ]);
      setActiveSlideIdx(0);
      setStep("select");
      e.target.value = "";
      return;
    }

    const readers = files.map(
      (file, i) =>
        new Promise<GrwmSlide>((resolve) => {
          const reader = new FileReader();
          reader.onload = () => {
            resolve({
              id: `grwm-up-${Date.now()}-${i}`,
              src: typeof reader.result === "string" ? reader.result : imgMomentGrwm,
              label: file.name,
              overlayTitle: "GRWM",
              sticker: "GRWM",
            });
          };
          reader.readAsDataURL(file);
        }),
    );

    void Promise.all(readers).then((uploaded) => {
      setFormatMode("photos");
      setSlides((prev) => {
        if (step === "create") {
          return [...uploaded, ...prev.slice(uploaded.length)].slice(0, Math.max(5, uploaded.length));
        }
        return [...prev, ...uploaded];
      });
      setActiveSlideIdx(0);
      setAddMoreDrawerOpen(false);
      setStep("select");
    });

    e.target.value = "";
  };

  const handleCameraCapture = () => {
    const pool = [imgMomentGrwm, imgStyle, imgMomentStudio, imgCare, imgFood];
    const picked = pool[cameraFlip % pool.length];

    if (formatMode === "video") {
      if (cameraRecording) {
        if (recTimerRef.current !== null) {
          window.clearTimeout(recTimerRef.current);
          recTimerRef.current = null;
        }
        setCameraRecording(false);
        setSlides((prev) => [
          {
            id: `grwm-cam-${Date.now()}`,
            src: picked,
            label: "Captured GRWM clip",
            overlayTitle: "GRWM",
            sticker: "GRWM",
          },
          ...prev.slice(1),
        ]);
        setCameraOpen(false);
        setStep("select");
        return;
      }

      setCameraRecording(true);
      recTimerRef.current = window.setTimeout(() => {
        setCameraRecording(false);
        recTimerRef.current = null;
        setSlides((prev) => [
          {
            id: `grwm-cam-${Date.now()}`,
            src: picked,
            label: "Captured GRWM clip",
            overlayTitle: "GRWM",
            sticker: "GRWM",
          },
          ...prev.slice(1),
        ]);
        setCameraOpen(false);
        setStep("select");
      }, 1100);
      return;
    }

    setSlides((prev) => [
      ...prev,
      {
        id: `grwm-cam-${Date.now()}`,
        src: picked,
        label: "Captured GRWM frame",
        overlayTitle: "GRWM",
        sticker: "GRWM",
      },
    ]);
    setActiveSlideIdx(slides.length);
    setCameraOpen(false);
    setStep("select");
  };

  const moveSlide = (from: number, to: number) => {
    if (to < 0 || to >= slides.length || from === to) return;
    setSlides((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(from, 1);
      copy.splice(to, 0, moved);
      return copy;
    });
    setActiveSlideIdx(to);
  };

  const handleDropSlide = (targetIdx: number, e: DragEvent) => {
    e.preventDefault();
    if (draggingIdx === null) return;
    moveSlide(draggingIdx, targetIdx);
    setDraggingIdx(null);
  };

  const removeSlide = (idx: number) => {
    if (slides.length <= 1) return;
    setSlides((prev) => prev.filter((_, i) => i !== idx));
    setActiveSlideIdx((prev) => Math.max(0, Math.min(prev, slides.length - 2)));
  };

  const updateSlideStyle = (patch: Partial<Pick<GrwmSlide, "overlayTitle" | "sticker">>) => {
    setSlides((prev) =>
      prev.map((slide, idx) =>
        applyToAllSlides || idx === safeIdx ? { ...slide, ...patch } : slide,
      ),
    );
  };

  const toggleProduct = (id: string) => {
    setSelectedProductIds((prev) => {
      if (prev.includes(id)) {
        return prev.length > 1 ? prev.filter((item) => item !== id) : prev;
      }
      return [...prev, id];
    });
  };

  const togglePerson = (handle: string) => {
    setTaggedPeople((prev) =>
      prev.includes(handle)
        ? prev.filter((p) => p !== handle)
        : [...prev, handle],
    );
  };

  const handleAddCustomPerson = () => {
    const clean = customPerson.trim();
    if (!clean) return;
    const formatted = clean.startsWith("@") ? clean : `@${clean}`;
    if (!taggedPeople.includes(formatted)) {
      setTaggedPeople((prev) => [...prev, formatted]);
    }
    setCustomPerson("");
  };

  const handlePickOccasionFromCreate = (preset: (typeof OCCASION_PRESETS)[number]) => {
    setOccasion(preset.label);
    setStoryCaption(preset.caption);
    setLocationText(preset.location);
  };

  const handleFinalPublish = () => {
    const primaryProduct = selectedProducts[0] ?? EMPTY_PRODUCT;
    const productTags: ProductTag[] = selectedProducts.map((p) => ({
      id: p.id,
      name: p.name,
      brand: p.brand,
      thumb: p.heroImageUrl,
    }));
    const finalCaption = `${storyCaption.trim() || "Come get ready with me ✨"}${
      locationText.trim() ? ` · ${locationText.trim()}` : ""
    }`;

    let linkedJourneyId: string | undefined;
    if (saveToJourney && primaryProduct) {
      const existingJourney = journeys.find(
        (j) =>
          j.productId === primaryProduct.id && j.authorId === profile.id,
      );
      if (existingJourney) {
        addJourneyMilestone(
          existingJourney.id,
          occasion,
          finalCaption,
          "GRWM Moment",
          slides[0]?.src,
        );
        linkedJourneyId = existingJourney.id;
      } else {
        linkedJourneyId = addJourney({
          title: `${primaryProduct.brand} GRWM Log`,
          productId: primaryProduct.id,
          frequency: occasion,
          visibility: "public",
          note: finalCaption,
        });
      }
    }

    publishMoment({
      caption: finalCaption,
      momentBeat: "GRWM",
      media: slides[0]?.src || imgMomentGrwm,
      productId: primaryProduct?.id,
      productTags,
      journeyId: linkedJourneyId,
      circleId: shareToCircle ? selectedCircle?.id : undefined,
      skinType: profile.skinType || "Combination",
      timeline: occasion,
      occasion,
      location: locationText.trim() || undefined,
      taggedPeople: taggedPeople.length > 0 ? taggedPeople : undefined,
      slides: slides.map((s) => s.src),
      kind: "grwm",
      keepOpen: true,
      skipFeed: !publishToMoments,
    });

    setStep("live");
  };

  const handleExternalShare = (platform: string) => {
    const shareUrl = `${window.location.origin}/?moment=grwm`;
    if (platform === "More" && navigator.share) {
      void navigator.share({
        title: "GRWM on Unmask",
        text: storyCaption,
        url: shareUrl,
      });
    } else if (navigator.clipboard) {
      void navigator.clipboard.writeText(shareUrl);
    }
    setShareToast(`Ready for ${platform} — GRWM link copied`);
    window.setTimeout(() => setShareToast(null), 2600);
  };

  const handleFinishLive = (goHome = false) => {
    onClose();
    if (goHome) {
      useNavigationStore.getState().selectTab("home", { clearTabStack: true });
    }
  };

  const collageFrames = [
    [imgMomentGrwm, imgStyle, imgFood, imgMomentStudio, imgCare, imgShine],
    [imgStyle, imgMomentGrwm, imgMomentStudio, imgFood, imgShine, imgCare],
    [imgMomentStudio, imgFood, imgMomentGrwm, imgStyle, imgCare, imgShine],
    [imgFood, imgShine, imgMomentGrwm, imgStyle, imgMomentMorning, imgCare],
  ][collagePage % 4];

  const renderProductSummary = () => {
    if (selectedProducts.length === 0) return "Tap to tag products";
    return selectedProducts.map((p) => p.brand).join(", ");
  };

  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-[#FCF9F8] dark:bg-[#0D0708] text-[#111111] dark:text-[#F5F3F2] relative">
      <input
        ref={multiFileInputRef}
        type="file"
        multiple={formatMode === "photos"}
        accept={formatMode === "video" ? "video/*" : "image/*,video/*"}
        onChange={handleUploadFiles}
        className="sr-only"
      />

      {/* ============================================================ */}
      {/* SCREEN 01: CREATE A GRWM                                     */}
      {/* ============================================================ */}
      {step === "create" ? (
        <div className="flex-1 flex flex-col overflow-y-auto no-scrollbar">
          <header className="flex items-center justify-between px-4 pt-3.5 pb-1 shrink-0">
            <button
              type="button"
              onClick={onBackToFormats}
              aria-label="Back to Choose a Moment"
              className="w-10 h-10 -ml-1 rounded-full flex items-center justify-center text-[#1B090C] dark:text-[#F5F3F2] hover:bg-[#F5ECEB] dark:hover:bg-[#1B1316] cursor-pointer"
            >
              <ArrowLeft size={20} />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="w-10 h-10 -mr-1 rounded-full flex items-center justify-center text-[#6B5B5E] dark:text-[#A8A1A2] hover:bg-[#F5ECEB] dark:hover:bg-[#1B1316] cursor-pointer"
            >
              <X size={19} />
            </button>
          </header>

          <div className="px-4 pb-6 space-y-3">
            {/* Title + Subtitle */}
            <div className="text-center space-y-0.5">
              <h2 className="font-editorial text-[26px] font-bold tracking-tight text-[#22070B] dark:text-[#F5F3F2] inline-flex items-center justify-center gap-1.5">
                <span>Get Ready With Me</span>
                <LipKissMark className="w-7 h-5 inline-block shrink-0" />
              </h2>
              <p className="text-[12.5px] text-[#5B4549] dark:text-[#B8B0B2]">
                Show us where you&apos;re going.
              </p>
            </div>

            {/* Multi-photo Lifestyle Collage Card */}
            <div className="space-y-1.5">
              <div className="grid grid-cols-[1.55fr_1fr] gap-1.5">
                {/* Main Hero Tile */}
                <button
                  type="button"
                  onClick={() => setStep("select")}
                  className="relative aspect-[4/4.4] rounded-[18px] overflow-hidden bg-[#260D09] text-left cursor-pointer group"
                >
                  <SafeImage
                    src={collageFrames[0]}
                    alt="GRWM beauty prep"
                    className="w-full h-full object-cover object-top transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/10"
                  />
                  <Sparkles
                    size={13}
                    className="absolute top-2.5 right-2.5 text-white/85"
                  />
                  <div className="absolute left-3 bottom-2.5 inline-flex items-center gap-1.5">
                    <span className="font-editorial italic font-bold text-[24px] leading-none text-white drop-shadow">
                      GRWM
                    </span>
                    <LipKissMark className="w-6 h-4 shrink-0" />
                  </div>
                </button>

                {/* Right 3 Stacked Lifestyle Frames */}
                <div className="grid grid-rows-3 gap-1.5">
                  {collageFrames.slice(1, 4).map((src, i) => (
                    <button
                      key={`${src}-${i}`}
                      type="button"
                      onClick={() => {
                        setActiveSlideIdx(Math.min(i + 1, slides.length - 1));
                        setStep("select");
                      }}
                      className="relative rounded-[12px] overflow-hidden bg-[#1D0B0E] cursor-pointer group"
                    >
                      <SafeImage
                        src={src}
                        alt={`GRWM vibe ${i + 2}`}
                        className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-105"
                      />
                    </button>
                  ))}
                </div>
              </div>

              {/* Bottom 2 Wide Frames */}
              <div className="grid grid-cols-[1fr_1.55fr] gap-1.5">
                {collageFrames.slice(4, 6).map((src, i) => (
                  <button
                    key={`${src}-wide-${i}`}
                    type="button"
                    onClick={() => setStep("select")}
                    className="relative h-[68px] rounded-[14px] overflow-hidden bg-[#1D0B0E] cursor-pointer group"
                  >
                    <SafeImage
                      src={src}
                      alt={`Evening preview ${i + 1}`}
                      className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-105"
                    />
                  </button>
                ))}
              </div>

              {/* Interactive Pagination Dots */}
              <div className="flex items-center justify-center gap-1.5 pt-0.5">
                {[0, 1, 2, 3].map((dot) => (
                  <button
                    key={dot}
                    type="button"
                    aria-label={`Collage look ${dot + 1}`}
                    onClick={() => setCollagePage(dot)}
                    className={`h-1.5 rounded-full transition-all cursor-pointer ${
                      collagePage === dot
                        ? "w-4 bg-[#690719] dark:bg-[#E78796]"
                        : "w-1.5 bg-[#D6C2C5] dark:bg-[#3A282D]"
                    }`}
                  />
                ))}
              </div>
            </div>

            {/* Format Switcher: Photos / Carousel vs Video */}
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setFormatMode("photos")}
                className={`min-h-[48px] px-3 rounded-[15px] border text-[13px] font-semibold inline-flex items-center justify-center gap-2 transition-all cursor-pointer ${
                  formatMode === "photos"
                    ? "bg-gradient-to-r from-[#7D0C21] to-[#4E0412] text-white border-[#4E0412] shadow-sm"
                    : "bg-[#FFFFFF] dark:bg-[#171012] border-[#EED9DC] dark:border-[#342228] text-[#1B090C] dark:text-[#F5F3F2]"
                }`}
              >
                <ImageIcon size={17} />
                <span className="leading-tight text-left">
                  Photos /
                  <br />
                  Carousel
                </span>
                {formatMode === "photos" ? (
                  <span className="w-4 h-4 rounded-full bg-white text-[#690719] inline-flex items-center justify-center shrink-0">
                    <Check size={11} strokeWidth={3} />
                  </span>
                ) : null}
              </button>

              <button
                type="button"
                onClick={() => setFormatMode("video")}
                className={`min-h-[48px] px-3 rounded-[15px] border text-[13px] font-semibold inline-flex items-center justify-center gap-2 transition-all cursor-pointer ${
                  formatMode === "video"
                    ? "bg-gradient-to-r from-[#7D0C21] to-[#4E0412] text-white border-[#4E0412] shadow-sm"
                    : "bg-[#FFFFFF] dark:bg-[#171012] border-[#EED9DC] dark:border-[#342228] text-[#1B090C] dark:text-[#F5F3F2]"
                }`}
              >
                <span
                  className={`w-6 h-6 rounded-full border flex items-center justify-center shrink-0 ${
                    formatMode === "video"
                      ? "border-white/70 text-white"
                      : "border-[#690719] text-[#690719] dark:border-[#D1687A] dark:text-[#D1687A]"
                  }`}
                >
                  <Play size={11} className="fill-current ml-0.5" />
                </span>
                <span>Video</span>
              </button>
            </div>

            {/* Primary CTA: Upload from phone */}
            <button
              type="button"
              onClick={() => multiFileInputRef.current?.click()}
              className="w-full min-h-[46px] rounded-full bg-gradient-to-r from-[#850C22] via-[#690719] to-[#450410] dark:from-[#8F122A] dark:to-[#690719] text-white text-[14px] font-semibold inline-flex items-center justify-center gap-2 shadow-sm hover:opacity-95 active:scale-[0.99] transition-all cursor-pointer"
            >
              <UploadCloud size={17} />
              <span>Upload from phone</span>
            </button>

            {/* Secondary CTA: Capture now */}
            <button
              type="button"
              onClick={() => setCameraOpen(true)}
              className="w-full min-h-[44px] rounded-full bg-[#FFFFFF] dark:bg-[#171012] border border-[#EED9DC] dark:border-[#342228] hover:border-[#690719]/45 text-[#1B090C] dark:text-[#F5F3F2] text-[13.5px] font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Camera
                size={17}
                className="text-[#4A0410] dark:text-[#E78796]"
              />
              <span>Capture now</span>
            </button>

            {/* Or get inspired — 6 Occasion Chips */}
            <div className="space-y-2 pt-0.5">
              <div className="flex items-center justify-between">
                <p className="text-[12px] font-bold text-[#3A2327] dark:text-[#D9C8CA]">
                  Or get inspired
                </p>
                <button
                  type="button"
                  onClick={() => setStep("select")}
                  className="text-[12px] font-semibold text-[#850C22] dark:text-[#E78796] inline-flex items-center gap-0.5 hover:underline cursor-pointer"
                >
                  <span>Build story</span>
                  <ArrowRight size={13} />
                </button>
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                {OCCASION_PRESETS.map((preset) => {
                  const active = occasion === preset.label;
                  const { Icon } = preset;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handlePickOccasionFromCreate(preset)}
                      className={`min-h-[42px] px-2 py-1.5 rounded-[12px] border text-[11px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                        active
                          ? "bg-[#FCEBEC] dark:bg-[#29141A] border-[#690719] dark:border-[#D1687A] text-[#690719] dark:text-[#F2BDC7]"
                          : "bg-[#FFFFFF] dark:bg-[#171012] border-[#EFE2E1] dark:border-[#2C2023] text-[#2A1519] dark:text-[#D9C8CA] hover:border-[#690719]/35"
                      }`}
                    >
                      <Icon size={13} className="shrink-0 text-[#850C22] dark:text-[#E78796]" />
                      <span className="leading-tight truncate">{preset.label}</span>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => setStep("select")}
                className="w-full min-h-[44px] rounded-full bg-[#F8EFF1] dark:bg-[#1E1316] border border-[#EED9DC] dark:border-[#342228] text-[#690719] dark:text-[#F2BDC7] text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-[#F3E3E6] dark:hover:bg-[#26171C] transition-colors cursor-pointer"
              >
                <span>Continue with {occasion}</span>
                <ArrowRight size={15} />
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* ============================================================ */}
      {/* SCREEN 02: SELECT YOUR STORY                                 */}
      {/* ============================================================ */}
      {step === "select" ? (
        <div className="flex-1 flex flex-col overflow-hidden">
          <header className="flex items-center justify-between px-4 pt-3.5 pb-1 shrink-0">
            <button
              type="button"
              onClick={() => setStep("create")}
              aria-label="Back to Create a GRWM"
              className="w-10 h-10 -ml-1 rounded-full flex items-center justify-center text-[#1B090C] dark:text-[#F5F3F2] hover:bg-[#F5ECEB] dark:hover:bg-[#1B1316] cursor-pointer"
            >
              <ArrowLeft size={20} />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="w-10 h-10 -mr-1 rounded-full flex items-center justify-center text-[#6B5B5E] dark:text-[#A8A1A2] hover:bg-[#F5ECEB] dark:hover:bg-[#1B1316] cursor-pointer"
            >
              <X size={19} />
            </button>
          </header>

          <div className="flex-1 overflow-y-auto px-4 pb-5 space-y-3.5">
            <div className="text-center space-y-1">
              <h2 className="font-editorial text-[25px] font-bold tracking-tight text-[#22070B] dark:text-[#F5F3F2]">
                Select Your Story
              </h2>
              <p className="text-[12px] text-[#5B4549] dark:text-[#B8B0B2] leading-snug max-w-[280px] mx-auto">
                Choose your photos or video, arrange them, and add a sound for your GRWM.
              </p>
            </div>

            {/* Photos / Carousel Grid OR Video Clip Frame */}
            {formatMode === "photos" ? (
              <div className="space-y-2">
                {reorderMode ? (
                  <p className="text-[11.5px] font-medium text-[#690719] dark:text-[#E78796] text-center">
                    Drag slides or use arrows below each frame to reorder
                  </p>
                ) : null}

                <div className="grid grid-cols-3 gap-2">
                  {slides.map((slide, idx) => {
                    const isSelected = safeIdx === idx;
                    return (
                      <div
                        key={slide.id}
                        draggable={reorderMode}
                        onDragStart={() => setDraggingIdx(idx)}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={(e) => handleDropSlide(idx, e)}
                        onClick={() => setActiveSlideIdx(idx)}
                        className={`relative aspect-[4/5] rounded-[15px] overflow-hidden cursor-pointer group bg-[#1D0B0E] ${
                          isSelected
                            ? "ring-2 ring-[#690719] dark:ring-[#D1687A] ring-offset-2 ring-offset-[#FCF9F8] dark:ring-offset-[#0D0708]"
                            : "border border-[#EAE0DF] dark:border-[#2C2023]"
                        }`}
                      >
                        <SafeImage
                          src={slide.src}
                          alt={slide.label}
                          className="w-full h-full object-cover"
                        />
                        <div
                          aria-hidden="true"
                          className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-black/25 pointer-events-none"
                        />

                        {/* Number Badge */}
                        <span className="absolute top-1.5 left-1.5 w-6 h-6 rounded-full bg-white/92 text-[#22070B] text-[11px] font-bold flex items-center justify-center shadow tabular-nums">
                          {idx + 1}
                        </span>

                        {/* Remove slide button */}
                        {slides.length > 1 ? (
                          <button
                            type="button"
                            aria-label={`Remove slide ${idx + 1}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              removeSlide(idx);
                            }}
                            className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/55 text-white flex items-center justify-center opacity-85 hover:bg-[#690719] cursor-pointer"
                          >
                            <X size={12} />
                          </button>
                        ) : null}

                        {/* Reorder Controls */}
                        {reorderMode ? (
                          <div className="absolute inset-x-1.5 bottom-1.5 flex items-center justify-between gap-1">
                            <button
                              type="button"
                              aria-label={`Move slide ${idx + 1} earlier`}
                              disabled={idx === 0}
                              onClick={(e) => {
                                e.stopPropagation();
                                moveSlide(idx, idx - 1);
                              }}
                              className="w-7 h-7 rounded-full bg-black/70 text-white flex items-center justify-center disabled:opacity-35 cursor-pointer"
                            >
                              <ChevronLeft size={14} />
                            </button>
                            <button
                              type="button"
                              aria-label={`Move slide ${idx + 1} later`}
                              disabled={idx === slides.length - 1}
                              onClick={(e) => {
                                e.stopPropagation();
                                moveSlide(idx, idx + 1);
                              }}
                              className="w-7 h-7 rounded-full bg-black/70 text-white flex items-center justify-center disabled:opacity-35 cursor-pointer"
                            >
                              <ChevronRight size={14} />
                            </button>
                          </div>
                        ) : (
                          <span className="absolute bottom-1.5 right-1.5 w-5 h-5 rounded-[6px] bg-black/45 text-white/90 flex items-center justify-center">
                            <ArrowUpDown size={11} />
                          </span>
                        )}
                      </div>
                    );
                  })}

                  {/* + Add more card */}
                  <button
                    type="button"
                    onClick={() => setAddMoreDrawerOpen((v) => !v)}
                    className="aspect-[4/5] rounded-[15px] border-2 border-dashed border-[#E2C9CE] dark:border-[#3A272C] bg-[#FFFFFF] dark:bg-[#171012] hover:border-[#690719]/50 flex flex-col items-center justify-center gap-1.5 text-[#5A2D35] dark:text-[#E78796] cursor-pointer transition-colors"
                  >
                    <Plus size={24} strokeWidth={1.8} />
                    <span className="text-[12px] font-semibold leading-tight text-center">
                      Add
                      <br />
                      more
                    </span>
                  </button>
                </div>

                {/* Inline Add More Drawer */}
                {addMoreDrawerOpen ? (
                  <div className="rounded-[16px] bg-[#FFFFFF] dark:bg-[#171012] border border-[#EAE0DF] dark:border-[#2C2023] p-3 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[12px] font-bold">Add slides to your GRWM</span>
                      <button
                        type="button"
                        onClick={() => multiFileInputRef.current?.click()}
                        className="text-[11.5px] font-semibold text-[#690719] dark:text-[#E78796] hover:underline cursor-pointer"
                      >
                        Upload from device
                      </button>
                    </div>
                    <div className="grid grid-cols-4 gap-2">
                      {EXTRA_MEDIA_POOL.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            setSlides((prev) => [
                              ...prev,
                              {
                                id: `${item.id}-${Date.now()}`,
                                src: item.src,
                                label: item.label,
                                overlayTitle: "GRWM",
                                sticker: "GRWM",
                              },
                            ]);
                            setAddMoreDrawerOpen(false);
                          }}
                          className="relative aspect-square rounded-[10px] overflow-hidden border border-[#EAE0DF] dark:border-[#2C2023] cursor-pointer group"
                        >
                          <SafeImage
                            src={item.src}
                            alt={item.label}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>
            ) : (
              <div className="relative aspect-[4/3.6] rounded-[20px] overflow-hidden bg-[#1D0B0E]">
                <SafeImage
                  src={activeSlide.src}
                  alt={activeSlide.label}
                  className="w-full h-full object-cover"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-black/20"
                />
                <button
                  type="button"
                  onClick={() => setPreviewPlaying((p) => !p)}
                  aria-label={previewPlaying ? "Pause video" : "Play video"}
                  className="absolute inset-0 m-auto w-14 h-14 rounded-full bg-black/45 border border-white/65 text-white flex items-center justify-center cursor-pointer"
                >
                  {previewPlaying ? (
                    <Pause size={22} className="fill-current" />
                  ) : (
                    <Play size={22} className="fill-current ml-0.5" />
                  )}
                </button>
                <span className="absolute bottom-2.5 right-2.5 px-2 py-0.5 rounded-[7px] bg-black/65 text-white text-[11px] font-semibold tabular-nums">
                  {formatSec(trimSeconds)}
                </span>
              </div>
            )}

            {/* Add Sound Card */}
            <div className="rounded-[18px] bg-[#FFFFFF] dark:bg-[#171012] border border-[#F0D9DC] dark:border-[#342228] overflow-hidden">
              <button
                type="button"
                onClick={() => setSoundDrawerOpen((v) => !v)}
                className="w-full px-3.5 py-2.5 border-b border-[#F5ECEB] dark:border-[#261C1F] flex items-center justify-between gap-2 text-left cursor-pointer hover:bg-[#FAF6F5] dark:hover:bg-[#1E1417]"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Music
                    size={16}
                    className="text-[#850C22] dark:text-[#E78796] shrink-0"
                  />
                  <span className="text-[13px] font-bold truncate">
                    Add Sound{" "}
                    <span className="font-normal text-[#6B5B5E] dark:text-[#A8A1A2]">
                      (One track for all slides)
                    </span>
                  </span>
                </div>
                <ChevronRight
                  size={16}
                  className="text-[#690719] dark:text-[#D1687A] shrink-0"
                />
              </button>

              <div className="p-3 space-y-2.5">
                {/* Waveform Player Row */}
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    aria-label={soundPlaying ? "Pause soundtrack" : "Play soundtrack"}
                    onClick={() => setSoundPlaying((p) => !p)}
                    className="w-8 h-8 rounded-full bg-[#3A020C] dark:bg-[#7A0B20] text-white flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    {soundPlaying ? (
                      <Pause size={12} className="fill-current" />
                    ) : (
                      <Play size={12} className="fill-current ml-0.5" />
                    )}
                  </button>
                  <div className="flex-1 flex items-center gap-[2px] h-6">
                    {selectedSound.bars.map((h, i) => (
                      <span
                        key={i}
                        style={{ height: `${Math.max(20, h)}%` }}
                        className={`flex-1 rounded-full transition-colors ${
                          soundPlaying && i % 2 === 0
                            ? "bg-[#690719] dark:bg-[#F2BDC7]"
                            : "bg-[#B83249] dark:bg-[#D1687A]"
                        }`}
                      />
                    ))}
                  </div>
                  <span className="text-[11.5px] font-semibold text-[#5B4549] dark:text-[#A8A1A2] tabular-nums shrink-0">
                    {selectedSound.duration}
                  </span>
                </div>

                {/* Selected Track Metadata + Change */}
                <div className="flex items-center justify-between gap-2.5 pt-0.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <SafeImage
                      src={selectedSound.cover}
                      alt={selectedSound.title}
                      className="w-9 h-9 rounded-[8px] object-cover shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-[12.5px] font-bold truncate">
                        {selectedSound.title}
                      </p>
                      <p className="text-[11px] text-[#6B5B5E] dark:text-[#A8A1A2] truncate">
                        {selectedSound.artist}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSoundDrawerOpen((v) => !v)}
                    className="min-h-[34px] px-3 rounded-full text-[12px] font-semibold text-[#850C22] dark:text-[#E78796] hover:bg-[#FAF2F2] dark:hover:bg-[#231418] cursor-pointer shrink-0"
                  >
                    Change
                  </button>
                </div>
              </div>

              {soundDrawerOpen ? (
                <div className="px-3 pb-3 pt-1 border-t border-[#F5ECEB] dark:border-[#261C1F] space-y-1.5">
                  {GRWM_SOUNDS.map((track) => {
                    const active = track.id === selectedSoundId;
                    return (
                      <button
                        key={track.id}
                        type="button"
                        onClick={() => {
                          setSelectedSoundId(track.id);
                          setSoundDrawerOpen(false);
                        }}
                        className={`w-full px-2.5 py-2 rounded-[12px] flex items-center justify-between gap-2 text-left cursor-pointer ${
                          active
                            ? "bg-[#F8EFF1] dark:bg-[#231418] text-[#690719] dark:text-[#F2BDC7]"
                            : "hover:bg-[#FAF6F5] dark:hover:bg-[#1E1417]"
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="text-[12.5px] font-semibold truncate">
                            {track.title} · {track.artist}
                          </p>
                        </div>
                        <span className="text-[11px] tabular-nums shrink-0">
                          {track.duration}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : null}
            </div>

            {/* 3 Tool Buttons: Edit Slide, Reorder, Trim */}
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => {
                  setCreativeTool("text");
                  setStep("yours");
                }}
                className="min-h-[68px] px-2 rounded-[15px] bg-[#FFFFFF] dark:bg-[#171012] border border-[#EFE2E1] dark:border-[#2C2023] hover:border-[#690719]/40 flex flex-col items-center justify-center gap-1 text-center cursor-pointer"
              >
                <ImageIcon
                  size={17}
                  className="text-[#4A0410] dark:text-[#E78796]"
                />
                <span className="text-[12px] font-bold leading-tight">
                  Edit Slide
                </span>
                <span className="text-[10px] text-[#6B5B5E] dark:text-[#A8A1A2]">
                  (Text, sticker)
                </span>
              </button>

              <button
                type="button"
                onClick={() => setReorderMode((v) => !v)}
                className={`min-h-[68px] px-2 rounded-[15px] border flex flex-col items-center justify-center gap-1 text-center cursor-pointer ${
                  reorderMode
                    ? "bg-[#F8EFF1] dark:bg-[#231418] border-[#690719] text-[#690719] dark:text-[#F2BDC7]"
                    : "bg-[#FFFFFF] dark:bg-[#171012] border-[#EFE2E1] dark:border-[#2C2023]"
                }`}
              >
                <ArrowUpDown
                  size={17}
                  className="text-[#4A0410] dark:text-[#E78796]"
                />
                <span className="text-[12px] font-bold leading-tight">
                  Reorder
                </span>
                <span className="text-[10px] text-[#6B5B5E] dark:text-[#A8A1A2]">
                  (Drag &amp; drop)
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (formatMode === "video") {
                    setTrimDrawerOpen((v) => !v);
                    setTrimHint(null);
                  } else {
                    setTrimHint("Switch to Video on Step 1 to trim clip length.");
                  }
                }}
                className={`min-h-[68px] px-2 rounded-[15px] border flex flex-col items-center justify-center gap-1 text-center cursor-pointer ${
                  trimDrawerOpen && formatMode === "video"
                    ? "bg-[#F8EFF1] dark:bg-[#231418] border-[#690719] text-[#690719] dark:text-[#F2BDC7]"
                    : "bg-[#FFFFFF] dark:bg-[#171012] border-[#EFE2E1] dark:border-[#2C2023] opacity-90"
                }`}
              >
                <Scissors
                  size={17}
                  className="text-[#4A0410] dark:text-[#E78796]"
                />
                <span className="text-[12px] font-bold leading-tight">
                  Trim
                </span>
                <span className="text-[10px] text-[#6B5B5E] dark:text-[#A8A1A2]">
                  (Video only)
                </span>
              </button>
            </div>

            {trimHint && formatMode === "photos" ? (
              <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-[12px] bg-[#FAF2F2] dark:bg-[#1E1316] text-[11.5px] text-[#690719] dark:text-[#E78796]">
                <span>{trimHint}</span>
                <button
                  type="button"
                  onClick={() => {
                    setFormatMode("video");
                    setTrimHint(null);
                    setTrimDrawerOpen(true);
                  }}
                  className="font-bold underline shrink-0 cursor-pointer"
                >
                  Use Video
                </button>
              </div>
            ) : null}

            {trimDrawerOpen && formatMode === "video" ? (
              <div className="rounded-[16px] bg-[#FFFFFF] dark:bg-[#171012] border border-[#EAE0DF] dark:border-[#2C2023] p-3 space-y-1.5">
                <div className="flex items-center justify-between text-[12px] font-semibold">
                  <span>Video duration</span>
                  <span className="tabular-nums text-[#690719] dark:text-[#D1687A]">
                    0:00 – {formatSec(trimSeconds)}
                  </span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={90}
                  value={trimSeconds}
                  onChange={(e) => setTrimSeconds(Number(e.target.value))}
                  className="w-full accent-[#690719]"
                />
              </div>
            ) : null}

            {/* Primary CTA */}
            <button
              type="button"
              onClick={() => setStep("yours")}
              className="w-full min-h-[48px] rounded-full bg-gradient-to-r from-[#850C22] via-[#690719] to-[#450410] dark:from-[#8F122A] dark:to-[#690719] text-white text-[14.5px] font-semibold inline-flex items-center justify-center gap-2 shadow-sm hover:opacity-95 cursor-pointer"
            >
              <span>Continue</span>
              <ArrowRight size={17} />
            </button>
          </div>
        </div>
      ) : null}

      {/* ============================================================ */}
      {/* SCREEN 03: MAKE IT YOURS                                     */}
      {/* ============================================================ */}
      {step === "yours" ? (
        <div className="flex-1 flex flex-col overflow-hidden">
          <header className="flex items-center justify-between px-4 pt-3.5 pb-2 shrink-0">
            <button
              type="button"
              onClick={() => setStep("select")}
              aria-label="Back to Select Your Story"
              className="w-10 h-10 -ml-1 rounded-full flex items-center justify-center text-[#1B090C] dark:text-[#F5F3F2] hover:bg-[#F5ECEB] dark:hover:bg-[#1B1316] cursor-pointer"
            >
              <ArrowLeft size={20} />
            </button>
            <h2 className="font-editorial text-[21px] font-bold tracking-tight text-[#22070B] dark:text-[#F5F3F2]">
              Make It Yours
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="w-10 h-10 -mr-1 rounded-full flex items-center justify-center text-[#6B5B5E] dark:text-[#A8A1A2] hover:bg-[#F5ECEB] dark:hover:bg-[#1B1316] cursor-pointer"
            >
              <X size={19} />
            </button>
          </header>

          <div className="flex-1 overflow-y-auto px-4 pb-5 space-y-3">
            {/* Active Slide Preview Canvas */}
            <div className="relative aspect-[4/3.6] rounded-[22px] overflow-hidden bg-[#260D09] shadow-md">
              <SafeImage
                src={activeSlide.src}
                alt={activeSlide.label}
                className={`w-full h-full object-cover object-top ${activeFilter.filterClass}`}
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-black/72 via-transparent to-black/20"
              />

              {/* Slide index pill top-right */}
              <span className="absolute top-2.5 right-2.5 px-2.5 py-0.5 rounded-full bg-black/50 text-white text-[11px] font-semibold tabular-nums">
                {safeIdx + 1} of {slides.length}
              </span>

              {/* Prev / Next Arrows */}
              {slides.length > 1 ? (
                <>
                  <button
                    type="button"
                    aria-label="Previous slide"
                    onClick={() =>
                      setActiveSlideIdx(
                        (safeIdx - 1 + slides.length) % slides.length,
                      )
                    }
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/45 text-white flex items-center justify-center hover:bg-black/65 cursor-pointer"
                  >
                    <ChevronLeft size={16} />
                  </button>
                  <button
                    type="button"
                    aria-label="Next slide"
                    onClick={() =>
                      setActiveSlideIdx((safeIdx + 1) % slides.length)
                    }
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/45 text-white flex items-center justify-center hover:bg-black/65 cursor-pointer"
                  >
                    <ChevronRight size={16} />
                  </button>
                </>
              ) : null}

              {/* Live Overlay Text & Sticker */}
              <div className="absolute left-4 bottom-3.5 right-4 flex items-end justify-between gap-2">
                <div className="space-y-0.5">
                  <div className="inline-flex items-center gap-1.5">
                    <span className="font-editorial italic font-bold text-[28px] leading-none text-white drop-shadow">
                      {activeSlide.overlayTitle || "GRWM"}
                    </span>
                    <LipKissMark className="w-6 h-4 shrink-0" />
                  </div>
                  <svg
                    width="96"
                    height="8"
                    viewBox="0 0 96 8"
                    fill="none"
                    aria-hidden="true"
                    className="text-[#F4939D]"
                  >
                    <path
                      d="M2 4.5C28 2 66 2 94 4.5"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                    />
                  </svg>
                </div>

                {activeSlide.sticker && activeSlide.sticker !== "None" && activeSlide.sticker !== "GRWM" ? (
                  <span className="px-2.5 py-1 rounded-full bg-white/20 backdrop-blur-md border border-white/30 text-white text-[11px] font-semibold">
                    {activeSlide.sticker}
                  </span>
                ) : null}
              </div>
            </div>

            {/* Slide Strip Thumbnails */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
              {slides.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setActiveSlideIdx(idx)}
                  aria-label={`Select slide ${idx + 1}`}
                  className={`w-14 h-12 rounded-[10px] overflow-hidden shrink-0 cursor-pointer border-2 transition-all ${
                    idx === safeIdx
                      ? "border-[#690719] dark:border-[#D1687A] scale-[1.03]"
                      : "border-transparent opacity-75 hover:opacity-100"
                  }`}
                >
                  <SafeImage
                    src={s.src}
                    alt={s.label}
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>

            {/* 4 Unmask Context Rows */}
            <div className="rounded-[20px] bg-[#FFFFFF] dark:bg-[#171012] border border-[#F0D9DC] dark:border-[#342228] divide-y divide-[#F5ECEB] dark:divide-[#261C1F]">
              {/* 1. Tag Product(s) */}
              <div>
                <button
                  type="button"
                  onClick={() =>
                    setOpenContextDrawer((d) =>
                      d === "products" ? "none" : "products",
                    )
                  }
                  className="w-full px-3.5 py-2.5 flex items-center gap-3 text-left cursor-pointer hover:bg-[#FAF6F5] dark:hover:bg-[#1E1417]"
                >
                  <SafeImage
                    src={
                      selectedProducts[0]?.heroImageUrl ??
                      CATALOG_PRODUCTS[0].heroImageUrl
                    }
                    alt="Tagged product"
                    className="w-8 h-8 rounded-[8px] object-cover shrink-0 bg-[#FAF2F2]"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-bold text-[#1B090C] dark:text-[#F5F3F2]">
                      Tag Product(s)
                    </p>
                    <p className="text-[11.5px] text-[#6B5B5E] dark:text-[#A8A1A2] truncate">
                      {renderProductSummary()}
                    </p>
                  </div>
                  <ChevronRight
                    size={16}
                    className="text-[#850C22] dark:text-[#D1687A] shrink-0"
                  />
                </button>

                {openContextDrawer === "products" ? (
                  <div className="px-3.5 pb-3 pt-1 space-y-1.5 max-h-[168px] overflow-y-auto bg-[#FCF9F8] dark:bg-[#130C0E]">
                    {CATALOG_PRODUCTS.map((prod) => {
                      const picked = selectedProductIds.includes(prod.id);
                      return (
                        <button
                          key={prod.id}
                          type="button"
                          onClick={() => toggleProduct(prod.id)}
                          className={`w-full px-2.5 py-1.5 rounded-[10px] flex items-center gap-2.5 text-left cursor-pointer ${
                            picked
                              ? "bg-[#F8EFF1] dark:bg-[#231418]"
                              : "hover:bg-[#F5ECEB]/70 dark:hover:bg-[#1E1417]"
                          }`}
                        >
                          <SafeImage
                            src={prod.heroImageUrl}
                            alt={prod.name}
                            className="w-7 h-7 rounded-[6px] object-cover shrink-0"
                          />
                          <span className="text-[12px] font-semibold flex-1 truncate">
                            {prod.brand} · {prod.name}
                          </span>
                          {picked ? (
                            <Check
                              size={14}
                              className="text-[#690719] dark:text-[#E78796] shrink-0"
                            />
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                ) : null}
              </div>

              {/* 2. Location / Going To */}
              <div>
                <button
                  type="button"
                  onClick={() =>
                    setOpenContextDrawer((d) =>
                      d === "location" ? "none" : "location",
                    )
                  }
                  className="w-full px-3.5 py-2.5 flex items-center gap-3 text-left cursor-pointer hover:bg-[#FAF6F5] dark:hover:bg-[#1E1417]"
                >
                  <span className="w-8 h-8 rounded-[9px] bg-[#FCEBEC] dark:bg-[#29141A] text-[#850C22] dark:text-[#E78796] flex items-center justify-center shrink-0">
                    <MapPin size={16} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-bold text-[#1B090C] dark:text-[#F5F3F2]">
                      Location / Going To
                    </p>
                    <p className="text-[11.5px] text-[#6B5B5E] dark:text-[#A8A1A2] truncate">
                      {locationText || "Add destination"}
                    </p>
                  </div>
                  <ChevronRight
                    size={16}
                    className="text-[#850C22] dark:text-[#D1687A] shrink-0"
                  />
                </button>

                {openContextDrawer === "location" ? (
                  <div className="px-3.5 pb-3 pt-1.5 space-y-2 bg-[#FCF9F8] dark:bg-[#130C0E]">
                    <input
                      type="text"
                      value={locationText}
                      onChange={(e) => setLocationText(e.target.value)}
                      placeholder="City — Venue or plan"
                      className="w-full min-h-[38px] px-3 rounded-[10px] bg-white dark:bg-[#1B1316] border border-[#EAE0DF] dark:border-[#2C2023] text-[12.5px] outline-none"
                    />
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        "Abuja — Dinner at 9ja Bistro",
                        "Lagos — Victoria Island Rooftop",
                        "London — Soho Dinner",
                      ].map((loc) => (
                        <button
                          key={loc}
                          type="button"
                          onClick={() => setLocationText(loc)}
                          className="px-2.5 py-1 rounded-full bg-[#F8EFF1] dark:bg-[#231418] text-[11px] font-medium text-[#690719] dark:text-[#E78796] cursor-pointer"
                        >
                          {loc}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>

              {/* 3. Occasion */}
              <div>
                <button
                  type="button"
                  onClick={() =>
                    setOpenContextDrawer((d) =>
                      d === "occasion" ? "none" : "occasion",
                    )
                  }
                  className="w-full px-3.5 py-2.5 flex items-center gap-3 text-left cursor-pointer hover:bg-[#FAF6F5] dark:hover:bg-[#1E1417]"
                >
                  <span className="w-8 h-8 rounded-[9px] bg-[#FCEBEC] dark:bg-[#29141A] text-[#850C22] dark:text-[#E78796] flex items-center justify-center shrink-0">
                    <Calendar size={16} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-bold text-[#1B090C] dark:text-[#F5F3F2]">
                      Occasion
                    </p>
                    <p className="text-[11.5px] text-[#6B5B5E] dark:text-[#A8A1A2] truncate">
                      {occasion}
                    </p>
                  </div>
                  <ChevronRight
                    size={16}
                    className="text-[#850C22] dark:text-[#D1687A] shrink-0"
                  />
                </button>

                {openContextDrawer === "occasion" ? (
                  <div className="px-3.5 pb-3 pt-1.5 flex flex-wrap gap-1.5 bg-[#FCF9F8] dark:bg-[#130C0E]">
                    {OCCASION_PRESETS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setOccasion(opt.label);
                          setOpenContextDrawer("none");
                        }}
                        className={`px-2.5 py-1.5 rounded-full text-[11.5px] font-semibold cursor-pointer ${
                          occasion === opt.label
                            ? "bg-[#690719] text-white"
                            : "bg-white dark:bg-[#1B1316] border border-[#EAE0DF] dark:border-[#2C2023]"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>

              {/* 4. Tag People */}
              <div>
                <button
                  type="button"
                  onClick={() =>
                    setOpenContextDrawer((d) =>
                      d === "people" ? "none" : "people",
                    )
                  }
                  className="w-full px-3.5 py-2.5 flex items-center gap-3 text-left cursor-pointer hover:bg-[#FAF6F5] dark:hover:bg-[#1E1417]"
                >
                  <span className="w-8 h-8 rounded-[9px] bg-[#FCEBEC] dark:bg-[#29141A] text-[#850C22] dark:text-[#E78796] flex items-center justify-center shrink-0">
                    <UserCheck size={16} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-bold text-[#1B090C] dark:text-[#F5F3F2]">
                      Tag People
                    </p>
                    <p className="text-[11.5px] text-[#6B5B5E] dark:text-[#A8A1A2] truncate">
                      {taggedPeople.length === 0
                        ? "No one tagged"
                        : `${taggedPeople.length} ${
                            taggedPeople.length === 1 ? "person" : "people"
                          } (${taggedPeople.join(", ")})`}
                    </p>
                  </div>
                  <ChevronRight
                    size={16}
                    className="text-[#850C22] dark:text-[#D1687A] shrink-0"
                  />
                </button>

                {openContextDrawer === "people" ? (
                  <div className="px-3.5 pb-3 pt-1.5 space-y-2 bg-[#FCF9F8] dark:bg-[#130C0E]">
                    <div className="flex flex-wrap gap-1.5">
                      {PEOPLE_DIRECTORY.map((person) => {
                        const active = taggedPeople.includes(person.handle);
                        return (
                          <button
                            key={person.handle}
                            type="button"
                            onClick={() => togglePerson(person.handle)}
                            className={`px-2.5 py-1 rounded-full text-[11.5px] font-semibold cursor-pointer ${
                              active
                                ? "bg-[#690719] text-white"
                                : "bg-white dark:bg-[#1B1316] border border-[#EAE0DF] dark:border-[#2C2023]"
                            }`}
                          >
                            {person.name}
                          </button>
                        );
                      })}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={customPerson}
                        onChange={(e) => setCustomPerson(e.target.value)}
                        placeholder="Add @handle..."
                        className="flex-1 min-h-[36px] px-2.5 rounded-[10px] bg-white dark:bg-[#1B1316] border border-[#EAE0DF] dark:border-[#2C2023] text-[12px] outline-none"
                      />
                      <button
                        type="button"
                        onClick={handleAddCustomPerson}
                        className="min-h-[36px] px-3 rounded-[10px] bg-[#690719] text-white text-[12px] font-semibold cursor-pointer"
                      >
                        Add
                      </button>
                    </div>
                  </div>
                ) : null}
              </div>
            </div>

            {/* Inline Drawer for Text / Sticker / Sound */}
            {creativeTool !== "none" ? (
              <div className="rounded-[16px] bg-[#FFFFFF] dark:bg-[#171012] border border-[#EAE0DF] dark:border-[#2C2023] p-3 space-y-2">
                {creativeTool === "text" ? (
                  <div className="space-y-2">
                    <input
                      type="text"
                      value={activeSlide.overlayTitle}
                      onChange={(e) =>
                        updateSlideStyle({ overlayTitle: e.target.value })
                      }
                      placeholder="Slide overlay title (e.g. GRWM)"
                      className="w-full min-h-[38px] px-3 rounded-[10px] bg-[#FAF6F5] dark:bg-[#1E1417] border border-[#EAE0DF] dark:border-[#2C2023] text-[12.5px] outline-none"
                    />
                    <input
                      type="text"
                      value={storyCaption}
                      onChange={(e) => setStoryCaption(e.target.value)}
                      placeholder="Story caption..."
                      className="w-full min-h-[38px] px-3 rounded-[10px] bg-[#FAF6F5] dark:bg-[#1E1417] border border-[#EAE0DF] dark:border-[#2C2023] text-[12.5px] outline-none"
                    />
                  </div>
                ) : null}

                {creativeTool === "sticker" ? (
                  <div className="flex flex-wrap gap-1.5">
                    {STICKER_OPTIONS.map((stk) => (
                      <button
                        key={stk}
                        type="button"
                        onClick={() => updateSlideStyle({ sticker: stk })}
                        className={`px-3 py-1.5 rounded-full text-[11.5px] font-semibold cursor-pointer ${
                          activeSlide.sticker === stk
                            ? "bg-[#690719] text-white"
                            : "bg-[#F8EFF1] dark:bg-[#231418] text-[#4A2229] dark:text-[#D9C8CA]"
                        }`}
                      >
                        {stk}
                      </button>
                    ))}
                  </div>
                ) : null}

                {creativeTool === "sound" ? (
                  <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
                    {GRWM_SOUNDS.map((track) => (
                      <button
                        key={track.id}
                        type="button"
                        onClick={() => setSelectedSoundId(track.id)}
                        className={`px-3 py-1.5 rounded-full text-[11.5px] font-semibold whitespace-nowrap cursor-pointer ${
                          selectedSoundId === track.id
                            ? "bg-[#690719] text-white"
                            : "bg-[#F8EFF1] dark:bg-[#231418] text-[#4A2229] dark:text-[#D9C8CA]"
                        }`}
                      >
                        {track.title} · {track.artist}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
            ) : null}

            {/* Creative Bottom Toolbar: Text, Sticker, Sound + Apply to All Slides */}
            <div className="flex items-center justify-between gap-2 rounded-[16px] bg-[#FFFFFF] dark:bg-[#171012] border border-[#EFE2E1] dark:border-[#2C2023] px-3 py-2">
              <div className="flex items-center gap-3">
                {(
                  [
                    { id: "text", label: "Text", Icon: Type },
                    { id: "sticker", label: "Sticker", Icon: Smile },
                    { id: "sound", label: "Sound", Icon: Music },
                  ] as const
                ).map(({ id, label, Icon }) => {
                  const active = creativeTool === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setCreativeTool(active ? "none" : id)}
                      className={`flex flex-col items-center gap-0.5 text-[10.5px] font-semibold cursor-pointer ${
                        active
                          ? "text-[#690719] dark:text-[#F2BDC7]"
                          : "text-[#3A2327] dark:text-[#C5BFC0]"
                      }`}
                    >
                      <Icon size={16} />
                      <span>{label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2">
                <span className="text-[10.5px] font-semibold text-right leading-tight text-[#3A2327] dark:text-[#D9C8CA]">
                  Apply to
                  <br />
                  All Slides
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={applyToAllSlides}
                  aria-label="Apply to All Slides"
                  onClick={() => setApplyToAllSlides((v) => !v)}
                  className={`min-w-[44px] h-6 px-1 rounded-full flex items-center cursor-pointer transition-colors shrink-0 ${
                    applyToAllSlides
                      ? "bg-[#690719] dark:bg-[#7A0B20] justify-end"
                      : "bg-[#DFD0D3] dark:bg-[#2C2023] justify-start"
                  }`}
                >
                  <span className="w-4 h-4 rounded-full bg-white shadow-xs" />
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setCreativeTool("none");
                setStep("preview");
              }}
              className="w-full min-h-[48px] rounded-full bg-gradient-to-r from-[#850C22] via-[#690719] to-[#450410] dark:from-[#8F122A] dark:to-[#690719] text-white text-[14.5px] font-semibold inline-flex items-center justify-center gap-2 shadow-sm hover:opacity-95 cursor-pointer"
            >
              <span>Continue to Preview</span>
              <ArrowRight size={17} />
            </button>
          </div>
        </div>
      ) : null}

      {/* ============================================================ */}
      {/* SCREEN 04: GRWM PREVIEW                                      */}
      {/* ============================================================ */}
      {step === "preview" ? (
        <div className="flex-1 flex flex-col overflow-hidden">
          <header className="flex items-center justify-between px-4 pt-3.5 pb-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setPreviewPlaying(false);
                setStep("yours");
              }}
              aria-label="Back to Make It Yours"
              className="w-10 h-10 -ml-1 rounded-full flex items-center justify-center text-[#1B090C] dark:text-[#F5F3F2] hover:bg-[#F5ECEB] dark:hover:bg-[#1B1316] cursor-pointer"
            >
              <ArrowLeft size={20} />
            </button>
            <h2 className="font-editorial text-[21px] font-bold tracking-tight text-[#22070B] dark:text-[#F5F3F2]">
              GRWM Preview
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="w-10 h-10 -mr-1 rounded-full flex items-center justify-center text-[#6B5B5E] dark:text-[#A8A1A2] hover:bg-[#F5ECEB] dark:hover:bg-[#1B1316] cursor-pointer"
            >
              <X size={19} />
            </button>
          </header>

          <div className="flex-1 overflow-y-auto px-4 pb-5 space-y-3">
            {/* Full Story Preview Card */}
            <div className="relative aspect-[9/12.4] rounded-[26px] overflow-hidden bg-[#260D09] shadow-[0_12px_30px_rgba(38,10,16,0.24)] flex flex-col justify-between p-4">
              <SafeImage
                src={activeSlide.src}
                alt={activeSlide.label}
                className={`absolute inset-0 w-full h-full object-cover object-top ${activeFilter.filterClass}`}
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-b from-black/45 via-transparent to-[#1B080A]/92"
              />

              {/* Top Overlay: Unmask + Slide Counter */}
              <div className="relative z-10 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 font-editorial italic font-bold text-[19px] text-white drop-shadow-xs">
                  <span>Unmask</span>
                  <Sparkles size={13} className="text-[#FDE047]" />
                </span>

                <div className="flex items-center gap-1.5">
                  <span className="px-2.5 py-0.5 rounded-full bg-black/45 text-white text-[11px] font-semibold tabular-nums">
                    {safeIdx + 1} / {slides.length}
                  </span>
                </div>
              </div>

              {/* Tap Left / Right Slide Controls */}
              {slides.length > 1 ? (
                <div className="relative z-10 flex items-center justify-between my-auto pointer-events-none">
                  <button
                    type="button"
                    aria-label="Previous preview slide"
                    onClick={() =>
                      setActiveSlideIdx(
                        (safeIdx - 1 + slides.length) % slides.length,
                      )
                    }
                    className="pointer-events-auto w-8 h-8 rounded-full bg-black/30 hover:bg-black/55 text-white flex items-center justify-center cursor-pointer"
                  >
                    <ChevronLeft size={16} />
                  </button>
                  <button
                    type="button"
                    aria-label="Next preview slide"
                    onClick={() =>
                      setActiveSlideIdx((safeIdx + 1) % slides.length)
                    }
                    className="pointer-events-auto w-8 h-8 rounded-full bg-black/30 hover:bg-black/55 text-white flex items-center justify-center cursor-pointer"
                  >
                    <ChevronRight size={16} />
                  </button>
                </div>
              ) : null}

              {/* Bottom Unmask GRWM Overlays */}
              <div className="relative z-10 space-y-2.5">
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-1.5">
                    <h3 className="font-editorial italic font-bold text-[34px] leading-[0.94] text-white drop-shadow-sm">
                      {activeSlide.overlayTitle || "GRWM"}
                    </h3>
                    <LipKissMark className="w-7 h-5 shrink-0" />
                  </div>
                  <p className="text-[13px] text-white/95 leading-snug max-w-[260px]">
                    {storyCaption}
                  </p>
                </div>

                {/* Location & Occasion Pills */}
                <div className="flex flex-wrap items-center gap-1.5 text-white text-[11px] font-semibold">
                  {locationText ? (
                    <span className="px-2.5 py-1 rounded-full bg-[#2D1A18]/80 backdrop-blur-md border border-white/20 inline-flex items-center gap-1">
                      <MapPin size={11} className="text-[#F5B0BA]" />
                      <span className="truncate max-w-[165px]">
                        {locationText}
                      </span>
                    </span>
                  ) : null}
                  <span className="px-2.5 py-1 rounded-full bg-[#2D1A18]/80 backdrop-blur-md border border-white/20 inline-flex items-center gap-1">
                    <Calendar size={11} className="text-[#F5B0BA]" />
                    <span>{occasion}</span>
                  </span>
                </div>

                {/* Tagged Products Row */}
                {selectedProducts.length > 0 ? (
                  <div className="grid grid-cols-2 gap-1.5">
                    {selectedProducts.slice(0, 2).map((prod) => (
                      <div
                        key={prod.id}
                        className="rounded-[13px] bg-[#2D1A18]/82 backdrop-blur-md border border-white/18 px-2.5 py-1.5 flex items-center gap-2 text-white min-w-0"
                      >
                        <SafeImage
                          src={prod.heroImageUrl}
                          alt={prod.name}
                          className="w-8 h-8 rounded-[7px] object-cover shrink-0 bg-white"
                        />
                        <div className="min-w-0">
                          <p className="text-[11px] font-bold truncate">
                            {prod.brand}
                          </p>
                          <p className="text-[10px] text-white/75 truncate">
                            {prod.name}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : null}

                {/* Dots + Play Indicator */}
                <div className="flex items-center justify-between pt-0.5">
                  <span className="px-2 py-0.5 rounded-full bg-black/45 text-white/85 text-[10px] font-medium inline-flex items-center gap-1">
                    <Music size={10} />
                    <span>{selectedSound.title}</span>
                  </span>

                  <div className="flex items-center gap-1">
                    {slides.map((s, idx) => (
                      <button
                        key={s.id}
                        type="button"
                        aria-label={`Slide ${idx + 1}`}
                        onClick={() => setActiveSlideIdx(idx)}
                        className={`h-1.5 rounded-full transition-all cursor-pointer ${
                          idx === safeIdx ? "w-3.5 bg-white" : "w-1.5 bg-white/45"
                        }`}
                      />
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => setPreviewPlaying((p) => !p)}
                    aria-label={previewPlaying ? "Pause slideshow" : "Play slideshow"}
                    className="w-8 h-8 rounded-full bg-black/45 border border-white/60 text-white flex items-center justify-center cursor-pointer"
                  >
                    {previewPlaying ? (
                      <Pause size={12} className="fill-current" />
                    ) : (
                      <Play size={12} className="fill-current ml-0.5" />
                    )}
                  </button>
                </div>
              </div>
            </div>

            {/* Inline Quick-Edit Drawers for Screen 04 */}
            {creativeTool === "filter" ? (
              <div className="rounded-[15px] bg-[#FFFFFF] dark:bg-[#171012] border border-[#EAE0DF] dark:border-[#2C2023] p-2.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                {FILTER_PRESETS.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setSelectedFilterId(f.id)}
                    className={`px-3 py-1.5 rounded-full text-[11.5px] font-semibold whitespace-nowrap cursor-pointer ${
                      selectedFilterId === f.id
                        ? "bg-[#690719] text-white"
                        : "bg-[#F8EFF1] dark:bg-[#231418]"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            ) : null}

            {creativeTool === "sound" ? (
              <div className="rounded-[15px] bg-[#FFFFFF] dark:bg-[#171012] border border-[#EAE0DF] dark:border-[#2C2023] p-2.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                {GRWM_SOUNDS.map((track) => (
                  <button
                    key={track.id}
                    type="button"
                    onClick={() => setSelectedSoundId(track.id)}
                    className={`px-3 py-1.5 rounded-full text-[11.5px] font-semibold whitespace-nowrap cursor-pointer ${
                      selectedSoundId === track.id
                        ? "bg-[#690719] text-white"
                        : "bg-[#F8EFF1] dark:bg-[#231418]"
                    }`}
                  >
                    {track.title} · {track.artist}
                  </button>
                ))}
              </div>
            ) : null}

            {creativeTool === "text" ? (
              <div className="rounded-[15px] bg-[#FFFFFF] dark:bg-[#171012] border border-[#EAE0DF] dark:border-[#2C2023] p-2.5">
                <input
                  type="text"
                  value={storyCaption}
                  onChange={(e) => setStoryCaption(e.target.value)}
                  placeholder="Edit your GRWM story caption..."
                  className="w-full min-h-[38px] px-3 rounded-[10px] bg-[#FAF6F5] dark:bg-[#1E1417] border border-[#EAE0DF] dark:border-[#2C2023] text-[12.5px] outline-none"
                />
              </div>
            ) : null}

            {/* 5 Action Tool Buttons: Edit, Sound, Text, Tags, Reorder */}
            <div className="grid grid-cols-5 gap-1.5">
              <button
                type="button"
                onClick={() =>
                  setCreativeTool((t) => (t === "filter" ? "none" : "filter"))
                }
                className={`min-h-[54px] rounded-[13px] border flex flex-col items-center justify-center gap-1 text-[11px] font-semibold cursor-pointer ${
                  creativeTool === "filter"
                    ? "bg-[#F8EFF1] dark:bg-[#231418] border-[#690719] text-[#690719] dark:text-[#F2BDC7]"
                    : "bg-[#FFFFFF] dark:bg-[#171012] border-[#EFE2E1] dark:border-[#2C2023]"
                }`}
              >
                <SlidersHorizontal size={16} />
                <span>Edit</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  setCreativeTool((t) => (t === "sound" ? "none" : "sound"))
                }
                className={`min-h-[54px] rounded-[13px] border flex flex-col items-center justify-center gap-1 text-[11px] font-semibold cursor-pointer ${
                  creativeTool === "sound"
                    ? "bg-[#F8EFF1] dark:bg-[#231418] border-[#690719] text-[#690719] dark:text-[#F2BDC7]"
                    : "bg-[#FFFFFF] dark:bg-[#171012] border-[#EFE2E1] dark:border-[#2C2023]"
                }`}
              >
                <Music size={16} />
                <span>Sound</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  setCreativeTool((t) => (t === "text" ? "none" : "text"))
                }
                className={`min-h-[54px] rounded-[13px] border flex flex-col items-center justify-center gap-1 text-[11px] font-semibold cursor-pointer ${
                  creativeTool === "text"
                    ? "bg-[#F8EFF1] dark:bg-[#231418] border-[#690719] text-[#690719] dark:text-[#F2BDC7]"
                    : "bg-[#FFFFFF] dark:bg-[#171012] border-[#EFE2E1] dark:border-[#2C2023]"
                }`}
              >
                <Type size={16} />
                <span>Text</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setPreviewPlaying(false);
                  setOpenContextDrawer("products");
                  setStep("yours");
                }}
                className="min-h-[54px] rounded-[13px] bg-[#FFFFFF] dark:bg-[#171012] border border-[#EFE2E1] dark:border-[#2C2023] flex flex-col items-center justify-center gap-1 text-[11px] font-semibold cursor-pointer"
              >
                <Tag size={16} />
                <span>Tags</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setPreviewPlaying(false);
                  setReorderMode(true);
                  setStep("select");
                }}
                className="min-h-[54px] rounded-[13px] bg-[#FFFFFF] dark:bg-[#171012] border border-[#EFE2E1] dark:border-[#2C2023] flex flex-col items-center justify-center gap-1 text-[11px] font-semibold cursor-pointer"
              >
                <ArrowUpDown size={16} />
                <span>Reorder</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setPreviewPlaying(false);
                setCreativeTool("none");
                setStep("publish");
              }}
              className="w-full min-h-[48px] rounded-full bg-gradient-to-r from-[#850C22] via-[#690719] to-[#450410] dark:from-[#8F122A] dark:to-[#690719] text-white text-[14.5px] font-semibold inline-flex items-center justify-center gap-2 shadow-sm hover:opacity-95 cursor-pointer"
            >
              <span>Continue to Publish</span>
              <ArrowRight size={17} />
            </button>
          </div>
        </div>
      ) : null}

      {/* ============================================================ */}
      {/* SCREEN 05: PUBLISH YOUR MOMENT                               */}
      {/* ============================================================ */}
      {step === "publish" ? (
        <div className="flex-1 flex flex-col overflow-hidden relative bg-[#1D0B0E]">
          <header className="relative z-20 flex items-center justify-between px-4 pt-3.5 pb-2.5 bg-[#FCF9F8] dark:bg-[#0D0708] shrink-0">
            <button
              type="button"
              onClick={() => setStep("preview")}
              aria-label="Back to GRWM Preview"
              className="w-10 h-10 -ml-1 rounded-full flex items-center justify-center text-[#1B090C] dark:text-[#F5F3F2] hover:bg-[#F5ECEB] dark:hover:bg-[#1B1316] cursor-pointer"
            >
              <ArrowLeft size={20} />
            </button>
            <h2 className="font-editorial text-[21px] font-bold tracking-tight text-[#22070B] dark:text-[#F5F3F2]">
              GRWM Preview
            </h2>
            <button
              type="button"
              onClick={() => setPublishMenuOpen((v) => !v)}
              aria-label="More options"
              className="w-10 h-10 -mr-1 rounded-full flex items-center justify-center text-[#1B090C] dark:text-[#F5F3F2] hover:bg-[#F5ECEB] dark:hover:bg-[#1B1316] cursor-pointer"
            >
              <MoreHorizontal size={20} />
            </button>

            {publishMenuOpen ? (
              <div className="absolute right-4 top-14 z-30 w-48 rounded-[14px] bg-white dark:bg-[#1B1316] border border-[#EAE0DF] dark:border-[#2C2023] shadow-xl py-1 text-[13px]">
                <button
                  type="button"
                  onClick={() => {
                    saveMomentDraft({
                      title: `GRWM · ${occasion}`,
                      formatId: "grwm",
                      formatLabel: "GRWM",
                      media: slides[0]?.src || imgMomentGrwm,
                      caption: storyCaption,
                      productId: selectedProducts[0]?.id,
                      circleId: shareToCircle ? selectedCircle?.id : undefined,
                    });
                  }}
                  className="w-full px-3.5 py-2.5 text-left hover:bg-[#FAF2F2] dark:hover:bg-[#241A1D] cursor-pointer"
                >
                  Save as Draft
                </button>
              </div>
            ) : null}
          </header>

          {/* Upper Dimmed GRWM Preview Backdrop */}
          <div className="relative h-[43%] min-h-[200px] px-4 pt-2 bg-[#FCF9F8] dark:bg-[#0D0708]">
            <div className="relative w-full h-full rounded-t-[24px] overflow-hidden">
              <SafeImage
                src={slides[0]?.src || imgMomentGrwm}
                alt="GRWM preview"
                className={`w-full h-full object-cover object-top ${activeFilter.filterClass}`}
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-b from-black/45 via-black/15 to-black/70"
              />
              <div className="absolute top-3 left-3.5 right-3.5 flex items-center justify-between text-white">
                <span className="inline-flex items-center gap-1 font-editorial italic font-bold text-[18px]">
                  <span>Unmask</span>
                  <Sparkles size={12} className="text-[#FDE047]" />
                </span>
                <span className="px-2 py-0.5 rounded-full bg-black/45 text-[11px] font-semibold tabular-nums">
                  {safeIdx + 1} / {slides.length}
                </span>
              </div>
            </div>
          </div>

          {/* Overlapping Publish Destination Sheet */}
          <div className="flex-1 -mt-6 relative z-10 rounded-t-[28px] bg-[#FFF9F8] dark:bg-[#171012] border-t border-[#EFE2E1] dark:border-[#2C2023] px-5 pt-3 pb-5 flex flex-col justify-between shadow-[0_-10px_30px_rgba(20,4,8,0.18)]">
            <div className="space-y-3.5">
              <div className="w-10 h-1 rounded-full bg-[#D8CACA] dark:bg-[#3A2B30] mx-auto" />

              <div className="text-center space-y-0.5">
                <h3 className="font-editorial text-[24px] font-bold tracking-tight text-[#2A040B] dark:text-[#F5F3F2]">
                  Publish Your Moment
                </h3>
                <p className="text-[12.5px] text-[#664F53] dark:text-[#A8A1A2]">
                  Choose where this Moment lives within Unmask.
                </p>
              </div>

              <div className="space-y-2.5">
                {/* 1. Publish to Unmask */}
                <button
                  type="button"
                  onClick={() => setPublishToMoments((v) => !v)}
                  className="w-full min-h-[58px] px-3.5 py-2 rounded-[18px] bg-[#FFFFFF] dark:bg-[#1E1417] border border-[#F0D9DC] dark:border-[#342228] flex items-center gap-3 text-left cursor-pointer"
                >
                  <span className="w-9 h-9 rounded-[11px] bg-[#FCEBEC] dark:bg-[#29141A] text-[#690719] dark:text-[#E78796] flex items-center justify-center shrink-0">
                    <Send size={16} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[14px] font-bold text-[#1B090C] dark:text-[#F5F3F2]">
                      Publish to Unmask
                    </p>
                    <p className="text-[11.5px] text-[#6B5B5E] dark:text-[#A8A1A2]">
                      Show on the main feed
                    </p>
                  </div>
                  <span
                    className={`w-6 h-6 rounded-[7px] flex items-center justify-center transition-colors shrink-0 ${
                      publishToMoments
                        ? "bg-[#690719] text-white"
                        : "border-2 border-[#D6BFC3] dark:border-[#4A353B]"
                    }`}
                  >
                    {publishToMoments ? (
                      <Check size={14} strokeWidth={2.8} />
                    ) : null}
                  </span>
                </button>

                {/* 2. Save to My Journey */}
                <button
                  type="button"
                  onClick={() => setSaveToJourney((v) => !v)}
                  className="w-full min-h-[58px] px-3.5 py-2 rounded-[18px] bg-[#FFFFFF] dark:bg-[#1E1417] border border-[#F0D9DC] dark:border-[#342228] flex items-center gap-3 text-left cursor-pointer"
                >
                  <span className="w-9 h-9 rounded-[11px] bg-[#FCEBEC] dark:bg-[#29141A] text-[#690719] dark:text-[#E78796] flex items-center justify-center shrink-0">
                    <Bookmark size={16} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[14px] font-bold text-[#1B090C] dark:text-[#F5F3F2]">
                      Save to My Journey
                    </p>
                    <p className="text-[11.5px] text-[#6B5B5E] dark:text-[#A8A1A2]">
                      Keep in your product timeline
                    </p>
                  </div>
                  <span
                    className={`w-6 h-6 rounded-[7px] flex items-center justify-center transition-colors shrink-0 ${
                      saveToJourney
                        ? "bg-[#690719] text-white"
                        : "border-2 border-[#D6BFC3] dark:border-[#4A353B]"
                    }`}
                  >
                    {saveToJourney ? (
                      <Check size={14} strokeWidth={2.8} />
                    ) : null}
                  </span>
                </button>

                {/* 3. Share to my Circle */}
                <div className="rounded-[18px] bg-[#FFFFFF] dark:bg-[#1E1417] border border-[#F0D9DC] dark:border-[#342228] px-3.5 py-2 space-y-2">
                  <button
                    type="button"
                    onClick={() => setShareToCircle((v) => !v)}
                    className="w-full min-h-[42px] flex items-center gap-3 text-left cursor-pointer"
                  >
                    <span className="w-9 h-9 rounded-[11px] bg-[#FCEBEC] dark:bg-[#29141A] text-[#690719] dark:text-[#E78796] flex items-center justify-center shrink-0">
                      <Users size={16} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[14px] font-bold text-[#1B090C] dark:text-[#F5F3F2]">
                        Share to my Circle
                      </p>
                      <p className="text-[11.5px] text-[#6B5B5E] dark:text-[#A8A1A2] truncate">
                        {selectedCircle?.name} (
                        {selectedCircle?.memberCount.toLocaleString()} members)
                      </p>
                    </div>
                    <span
                      className={`w-6 h-6 rounded-[7px] flex items-center justify-center transition-colors shrink-0 ${
                        shareToCircle
                          ? "bg-[#690719] text-white"
                          : "border-2 border-[#D6BFC3] dark:border-[#4A353B]"
                      }`}
                    >
                      {shareToCircle ? (
                        <Check size={14} strokeWidth={2.8} />
                      ) : null}
                    </span>
                  </button>

                  {shareToCircle ? (
                    <div className="flex items-center gap-2 pl-12">
                      <ChevronDown
                        size={13}
                        className="text-[#8C2B3D] shrink-0"
                      />
                      <select
                        value={circleId}
                        onChange={(e) => setCircleId(e.target.value)}
                        className="flex-1 bg-transparent text-[12px] font-medium text-[#690719] dark:text-[#E78796] outline-none cursor-pointer"
                      >
                        {circles.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  ) : null}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleFinalPublish}
              disabled={!publishToMoments && !saveToJourney && !shareToCircle}
              className="w-full min-h-[48px] mt-3 rounded-full bg-gradient-to-r from-[#850C22] via-[#690719] to-[#450410] dark:from-[#8F122A] dark:to-[#690719] text-white text-[14.5px] font-semibold inline-flex items-center justify-center gap-2 shadow-sm hover:opacity-95 disabled:opacity-45 cursor-pointer"
            >
              <span>Publish Moment</span>
              <Sparkles size={15} className="text-[#FDE047]" />
            </button>
          </div>
        </div>
      ) : null}

      {/* ============================================================ */}
      {/* SCREEN 06: YOUR GRWM IS LIVE!                                */}
      {/* ============================================================ */}
      {step === "live" ? (
        <div className="flex-1 relative overflow-hidden bg-[#1D070B] text-white flex flex-col justify-between">
          <SafeImage
            src={slides[0]?.src || imgMomentGrwm}
            alt="Published GRWM Moment"
            className={`absolute inset-0 w-full h-full object-cover object-top ${activeFilter.filterClass}`}
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-b from-[#1D050A]/82 via-black/30 to-[#160408]/95"
          />

          <div className="relative z-10 px-4 pt-4 space-y-5 text-center">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => handleFinishLive(true)}
                aria-label="Close and view feed"
                className="w-10 h-10 -ml-1 rounded-full bg-black/35 hover:bg-black/55 flex items-center justify-center text-white cursor-pointer"
              >
                <X size={20} />
              </button>
              <button
                type="button"
                onClick={() => handleFinishLive(true)}
                className="px-3.5 py-1.5 rounded-full bg-white/15 hover:bg-white/25 backdrop-blur-sm text-[12px] font-semibold cursor-pointer"
              >
                View in Feed →
              </button>
            </div>

            <div className="space-y-2.5 pt-2">
              <div className="w-14 h-14 mx-auto rounded-full bg-[#F5B5BF] text-[#4A0410] flex items-center justify-center shadow-[0_0_28px_rgba(245,181,191,0.55)] ring-4 ring-white/20">
                <Check size={28} strokeWidth={2.8} />
              </div>
              <h2 className="font-editorial italic font-bold text-[34px] leading-[1.02] text-white">
                Your GRWM
                <br />
                is Live!{" "}
                <Sparkles
                  size={20}
                  className="inline text-[#FDE047] -mt-2"
                />
              </h2>
              <p className="text-[13px] text-white/85 max-w-[260px] mx-auto leading-snug">
                Your Get Ready With Me has been published on Unmask.
              </p>
            </div>
          </div>

          <div className="relative z-10 p-4">
            <div className="rounded-[24px] bg-[#2D1418]/72 backdrop-blur-xl border border-white/18 p-4 space-y-3.5 text-center">
              <div className="space-y-0.5">
                <h3 className="font-editorial text-[21px] font-bold text-white">
                  Share externally?
                </h3>
                <p className="text-[12px] text-white/75">
                  Take your Moment beyond Unmask.
                </p>
              </div>

              <div className="grid grid-cols-5 gap-2">
                {[
                  {
                    name: "Instagram",
                    bg: "bg-gradient-to-tr from-[#F58529] via-[#DD2A7B] to-[#8134AF]",
                    Icon: Camera,
                  },
                  {
                    name: "TikTok",
                    bg: "bg-[#111111] border border-white/20",
                    Icon: Music,
                  },
                  {
                    name: "WhatsApp",
                    bg: "bg-[#25D366]",
                    Icon: MessageCircle,
                  },
                  {
                    name: "Snapchat",
                    bg: "bg-[#FFFC00] text-[#111111]",
                    Icon: Layers,
                  },
                  {
                    name: "More",
                    bg: "bg-white/18 border border-white/20",
                    Icon: Share2,
                  },
                ].map(({ name, bg, Icon }) => (
                  <button
                    key={name}
                    type="button"
                    onClick={() => handleExternalShare(name)}
                    className="flex flex-col items-center gap-1.5 cursor-pointer group"
                  >
                    <span
                      className={`w-12 h-12 rounded-[14px] ${bg} flex items-center justify-center shadow-md transition-transform group-hover:scale-105`}
                    >
                      <Icon size={20} />
                    </span>
                    <span className="text-[10.5px] font-medium text-white/90 truncate max-w-full">
                      {name}
                    </span>
                  </button>
                ))}
              </div>

              {shareToast ? (
                <p className="text-[11.5px] font-semibold text-[#FDE047]">
                  {shareToast}
                </p>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}

      {/* ============================================================ */}
      {/* CAMERA VIEWFINDER OVERLAY                                    */}
      {/* ============================================================ */}
      {cameraOpen ? (
        <div className="absolute inset-0 z-40 bg-[#0A0506] text-white flex flex-col justify-between">
          <SafeImage
            src={
              [imgMomentGrwm, imgStyle, imgMomentStudio, imgFood][
                cameraFlip % 4
              ]
            }
            alt="GRWM camera viewfinder"
            className="absolute inset-0 w-full h-full object-cover opacity-85"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-b from-black/70 via-transparent to-black/85"
          />

          <div className="relative z-10 flex items-center justify-between p-4">
            <button
              type="button"
              onClick={() => setCameraOpen(false)}
              aria-label="Close camera"
              className="w-10 h-10 rounded-full bg-black/45 flex items-center justify-center cursor-pointer"
            >
              <X size={20} />
            </button>
            <span className="px-3 py-1 rounded-full bg-black/50 text-[12px] font-semibold">
              {cameraRecording ? "Recording GRWM…" : `${occasion} · Unfiltered`}
            </span>
            <button
              type="button"
              onClick={() => setCameraFlip((c) => c + 1)}
              className="px-3 py-1.5 rounded-full bg-black/45 text-[12px] font-semibold cursor-pointer"
            >
              Flip
            </button>
          </div>

          <div className="relative z-10 p-5 space-y-4">
            <div className="flex items-center justify-center gap-3">
              {(["photos", "video"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setFormatMode(m)}
                  className={`px-4 py-1.5 rounded-full text-[12.5px] font-semibold cursor-pointer ${
                    formatMode === m
                      ? "bg-white text-[#1B090C]"
                      : "bg-black/40 text-white/75"
                  }`}
                >
                  {m === "photos" ? "Photo" : "Video"}
                </button>
              ))}
            </div>

            <div className="flex items-center justify-center">
              <button
                type="button"
                onClick={handleCameraCapture}
                aria-label={
                  formatMode === "video" ? "Record GRWM video" : "Take GRWM photo"
                }
                className={`w-[70px] h-[70px] rounded-full border-4 border-white flex items-center justify-center cursor-pointer transition-transform active:scale-95 ${
                  cameraRecording ? "bg-[#B31D38]/30" : "bg-transparent"
                }`}
              >
                <span
                  className={`transition-all ${
                    cameraRecording
                      ? "w-6 h-6 rounded-[6px] bg-[#E11D48]"
                      : formatMode === "video"
                        ? "w-12 h-12 rounded-full bg-[#B31D38]"
                        : "w-12 h-12 rounded-full bg-white"
                  }`}
                />
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
