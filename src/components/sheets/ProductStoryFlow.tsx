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
  Camera,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Image as ImageIcon,
  Info,
  Layers,
  Link2,
  MessageCircle,
  MoreHorizontal,
  Music,
  Pause,
  PenLine,
  Play,
  Plus,
  Scissors,
  Send,
  Share2,
  Smile,
  Sparkles,
  Tag,
  Trash2,
  Type,
  Users,
  Video,
  X,
} from "lucide-react";
import imgMomentMorning from "@/assets/images/unmask_moment_morning_1796043601307.jpg";
import imgMomentStudio from "@/assets/images/unmask_moment_studio_1796043602069.jpg";
import imgProdCleanser from "@/assets/images/unmask_product_cleanser_1796043603029.jpg";
import imgProdSerum from "@/assets/images/unmask_product_serum_1796043603146.jpg";
import { SafeImage } from "@/components/ui/Primitives";
import { CATALOG_PRODUCTS, EMPTY_PRODUCT } from "@/data/runtimeData";
import { useNavigationStore } from "@/store/useNavigationStore";
import { useUnmaskStore } from "@/store/useUnmaskStore";

const imgCare = "/assets/search-home/categories/care.jpg";
const imgProgress = "/assets/journal/skin-progress-example.webp";
const imgSensitivity = "/assets/journal/sensitivity.webp";

type ProductStoryStep =
  | "enter"
  | "media"
  | "context"
  | "style"
  | "publish"
  | "live";

type MediaFormatMode = "photos" | "video";

interface StorySlide {
  id: string;
  src: string;
  label: string;
  selected: boolean;
}

const EXAMPLE_STORIES = [
  {
    id: "ex-1",
    src: imgProgress,
    label: "Week 1 vs Week 4 cheek texture",
    productId: "prod-ordinary-niacinamide",
    note: "Started using Niacinamide 10% every other morning—by week 4 my T-zone shine settled and rough cheek texture smoothed out.",
  },
  {
    id: "ex-2",
    src: imgMomentMorning,
    label: "Daily serum absorption check",
    productId: "prod-nova-barrier",
    note: "Pressing two drops onto damp skin stopped midday tightness completely under SPF.",
  },
  {
    id: "ex-3",
    src: imgProdCleanser,
    label: "Shelf bottle review",
    productId: "prod-cerave-cleanser",
    note: "Three months into this cleanser—gentle enough post-actives with zero squeaky residue.",
  },
  {
    id: "ex-4",
    src: imgSensitivity,
    label: "Redness calm check-in",
    productId: "prod-dew-days",
    note: "Kept every other step unchanged for 6 weeks to isolate how this cream buffered irritation.",
  },
  {
    id: "ex-5",
    src: imgCare,
    label: "Morning barrier prep",
    productId: "prod-sunroom-spf",
    note: "Zero white cast after 60 seconds dry-down, even in Lagos humidity.",
  },
  {
    id: "ex-6",
    src: imgProdSerum,
    label: "Dropper texture close-up",
    productId: "prod-ordinary-niacinamide",
    note: "Two drops is the sweet spot—any more pills under thick moisturizers.",
  },
];

const DEFAULT_MEDIA_SLIDES: StorySlide[] = [
  {
    id: "ps-1",
    src: imgProgress,
    label: "Before texture",
    selected: true,
  },
  {
    id: "ps-2",
    src: imgProdCleanser,
    label: "Product lineup",
    selected: false,
  },
  {
    id: "ps-3",
    src: imgCare,
    label: "Application moment",
    selected: true,
  },
  {
    id: "ps-4",
    src: imgMomentMorning,
    label: "Week 4 glow",
    selected: false,
  },
  {
    id: "ps-5",
    src: imgSensitivity,
    label: "Texture close-up",
    selected: false,
  },
];

const STORY_SOUNDS = [
  { id: "ps-snd-1", title: "Calm Morning", duration: "1:36" },
  { id: "ps-snd-2", title: "Window Light", duration: "2:04" },
  { id: "ps-snd-3", title: "Quiet Shelf", duration: "1:48" },
  { id: "ps-snd-none", title: "Original Audio", duration: "0:00" },
];

const STORY_STICKERS = [
  "None",
  "Before & After",
  "Real Results ✨",
  "4-Week Check",
  "Honest Take",
] as const;

const STORY_FILTERS = [
  { id: "original", label: "Original", filterClass: "" },
  {
    id: "natural",
    label: "Natural Light",
    filterClass: "brightness-[1.03] contrast-[0.98]",
  },
  {
    id: "warm",
    label: "Warm Glow",
    filterClass: "sepia-[0.14] saturate-[1.16] brightness-[1.02]",
  },
  {
    id: "dew",
    label: "Soft Dew",
    filterClass: "contrast-[0.95] brightness-[1.05] saturate-[1.08]",
  },
  {
    id: "film",
    label: "Film",
    filterClass: "contrast-[1.08] saturate-[0.92]",
  },
] as const;

export function ProductStoryFlow({
  initialMedia,
  initialMediaLabel,
  initialIsVideo,
  initialCircleId,
  onBackToFormats,
  onClose,
}: {
  initialMedia?: string;
  initialMediaLabel?: string;
  initialIsVideo?: boolean;
  initialCircleId?: string;
  onBackToFormats: () => void;
  onClose: () => void;
}) {
  const profile = useUnmaskStore((s) => s.profile);
  const rituals = useUnmaskStore((s) => s.rituals);
  const journeys = useUnmaskStore((s) => s.journeys);
  const circles = useUnmaskStore((s) => s.circles);
  const publishMoment = useUnmaskStore((s) => s.publishMoment);
  const addJourney = useUnmaskStore((s) => s.addJourney);
  const addJourneyMilestone = useUnmaskStore((s) => s.addJourneyMilestone);
  const saveMomentDraft = useUnmaskStore((s) => s.saveMomentDraft);

  const startingSlides: StorySlide[] = initialMedia
    ? [
        {
          id: "ps-initial",
          src: initialMedia,
          label: initialMediaLabel || "Selected media",
          selected: true,
        },
        ...DEFAULT_MEDIA_SLIDES.slice(1),
      ]
    : DEFAULT_MEDIA_SLIDES;

  const [step, setStep] = useState<ProductStoryStep>(
    initialMedia ? "media" : "enter",
  );
  const [seeAllExamples, setSeeAllExamples] = useState(false);

  // Screen 02: Select Your Media
  const [formatMode, setFormatMode] = useState<MediaFormatMode>(
    initialIsVideo ? "video" : "photos",
  );
  const [slides, setSlides] = useState<StorySlide[]>(startingSlides);
  const [focusedSlideIdx, setFocusedSlideIdx] = useState(0);
  const [reorderMode, setReorderMode] = useState(false);
  const [draggingIdx, setDraggingIdx] = useState<number | null>(null);
  const [mediaToolDrawer, setMediaToolDrawer] = useState<
    "none" | "edit" | "add" | "trim"
  >("none");
  const [trimSeconds, setTrimSeconds] = useState(38);
  const [isPlaying, setIsPlaying] = useState(false);

  // Screen 03: Add Context
  const defaultProduct =
    CATALOG_PRODUCTS.find((p) => p.id === "prod-ordinary-niacinamide") ??
    EMPTY_PRODUCT;
  const [productId, setProductId] = useState(defaultProduct.id);
  const [productPickerOpen, setProductPickerOpen] = useState(false);
  const [attachedRitualId, setAttachedRitualId] = useState<string>(
    rituals[0]?.id ?? "",
  );
  const [attachedJourneyId, setAttachedJourneyId] = useState<string>("");
  const [contextTipOpen, setContextTipOpen] = useState(false);
  const [storyText, setStoryText] = useState("");
  const [storyError, setStoryError] = useState(false);

  // Screen 04: Make It Yours
  const [headlineText, setHeadlineText] = useState("My Product Story");
  const [selectedSticker, setSelectedSticker] = useState<string>("None");
  const [selectedSoundId, setSelectedSoundId] = useState(STORY_SOUNDS[0].id);
  const [selectedFilterId, setSelectedFilterId] = useState("original");
  const [coverFrame, setCoverFrame] = useState("");
  const [styleTool, setStyleTool] = useState<
    "none" | "cover" | "text" | "sticker" | "sound" | "filter"
  >("none");
  const [previewSlideIdx, setPreviewSlideIdx] = useState(0);

  // Screen 05: Publish
  const [publishToMoments, setPublishToMoments] = useState(true);
  const [saveToJourney, setSaveToJourney] = useState(true);
  const [shareToCircle, setShareToCircle] = useState(Boolean(initialCircleId));
  const [circleId, setCircleId] = useState(
    initialCircleId || circles[0]?.id || "circle-tara",
  );
  const [publishMenuOpen, setPublishMenuOpen] = useState(false);

  // Camera & Share Toast
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraMode, setCameraMode] = useState<"photo" | "video">("photo");
  const [cameraRecording, setCameraRecording] = useState(false);
  const [cameraFlip, setCameraFlip] = useState(0);
  const [shareToast, setShareToast] = useState<string | null>(null);

  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);
  const recTimerRef = useRef<number | null>(null);

  const activeSlides = slides.filter((s) => s.selected);
  const effectiveSlides = activeSlides.length > 0 ? activeSlides : [slides[0]];
  const safeFocusedIdx = Math.min(
    focusedSlideIdx,
    Math.max(0, slides.length - 1),
  );
  const focusedSlide = slides[safeFocusedIdx] ?? slides[0];
  const safePreviewIdx = Math.min(
    previewSlideIdx,
    Math.max(0, effectiveSlides.length - 1),
  );
  const activePreviewSlide =
    effectiveSlides[safePreviewIdx] ?? effectiveSlides[0];

  const selectedProduct =
    CATALOG_PRODUCTS.find((p) => p.id === productId) ?? defaultProduct;
  const attachedRitual = rituals.find((r) => r.id === attachedRitualId);
  const attachedJourney = journeys.find((j) => j.id === attachedJourneyId);
  const selectedCircle = circles.find((c) => c.id === circleId) ?? circles[0];
  const selectedSound =
    STORY_SOUNDS.find((s) => s.id === selectedSoundId) ?? STORY_SOUNDS[0];
  const activeFilter =
    STORY_FILTERS.find((f) => f.id === selectedFilterId) ?? STORY_FILTERS[0];

  useEffect(() => {
    if (!isPlaying || step !== "style" || effectiveSlides.length <= 1) return;
    const id = window.setInterval(() => {
      setPreviewSlideIdx((prev) => (prev + 1) % effectiveSlides.length);
    }, 2400);
    return () => window.clearInterval(id);
  }, [isPlaying, step, effectiveSlides.length]);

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

  const handleGalleryUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;

    const firstVideo = files.find((f) => f.type.startsWith("video/"));
    if (firstVideo) {
      const url = URL.createObjectURL(firstVideo);
      setFormatMode("video");
      setSlides((prev) => [
        {
          id: `ps-vid-${Date.now()}`,
          src: url,
          label: firstVideo.name,
          selected: true,
        },
        ...prev.slice(1),
      ]);
      setFocusedSlideIdx(0);
      setMediaToolDrawer("none");
      setStep("media");
      e.target.value = "";
      return;
    }

    const readers = files.slice(0, 10).map(
      (file, idx) =>
        new Promise<StorySlide>((resolve) => {
          const reader = new FileReader();
          reader.onload = () => {
            resolve({
              id: `ps-up-${Date.now()}-${idx}`,
              src:
                typeof reader.result === "string"
                  ? reader.result
                  : imgMomentMorning,
              label: file.name,
              selected: true,
            });
          };
          reader.readAsDataURL(file);
        }),
    );

    void Promise.all(readers).then((uploaded) => {
      setFormatMode("photos");
      setSlides((prev) => [...uploaded, ...prev].slice(0, 10));
      setFocusedSlideIdx(0);
      setMediaToolDrawer("none");
      setStep("media");
    });

    e.target.value = "";
  };

  const handleVideoUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    setFormatMode("video");
    setSlides((prev) => [
      {
        id: `ps-vid-${Date.now()}`,
        src: url,
        label: file.name,
        selected: true,
      },
      ...prev.slice(1),
    ]);
    setFocusedSlideIdx(0);
    setStep("media");
    e.target.value = "";
  };

  const handleCameraShutter = () => {
    const frames = [imgCare, imgMomentMorning, imgProdSerum, imgProgress];
    const picked = frames[cameraFlip % frames.length];

    if (cameraMode === "photo") {
      setFormatMode("photos");
      setSlides((prev) =>
        [
          {
            id: `ps-cam-${Date.now()}`,
            src: picked,
            label: "Captured photo",
            selected: true,
          },
          ...prev,
        ].slice(0, 10),
      );
      setFocusedSlideIdx(0);
      setCameraOpen(false);
      setStep("media");
      return;
    }

    if (cameraRecording) {
      if (recTimerRef.current !== null) {
        window.clearTimeout(recTimerRef.current);
        recTimerRef.current = null;
      }
      setCameraRecording(false);
      setFormatMode("video");
      setSlides((prev) => [
        {
          id: `ps-cam-${Date.now()}`,
          src: picked,
          label: "Recorded product video",
          selected: true,
        },
        ...prev.slice(1),
      ]);
      setCameraOpen(false);
      setStep("media");
      return;
    }

    setCameraRecording(true);
    recTimerRef.current = window.setTimeout(() => {
      setCameraRecording(false);
      recTimerRef.current = null;
      setFormatMode("video");
      setSlides((prev) => [
        {
          id: `ps-cam-${Date.now()}`,
          src: picked,
          label: "Recorded product video",
          selected: true,
        },
        ...prev.slice(1),
      ]);
      setCameraOpen(false);
      setStep("media");
    }, 1100);
  };

  const toggleSlideSelection = (idx: number) => {
    setFocusedSlideIdx(idx);
    setSlides((prev) => {
      const target = prev[idx];
      if (!target) return prev;
      const selectedCount = prev.filter((s) => s.selected).length;
      if (target.selected && selectedCount <= 1) return prev;
      return prev.map((s, i) =>
        i === idx ? { ...s, selected: !s.selected } : s,
      );
    });
  };

  const moveSlide = (from: number, to: number) => {
    if (to < 0 || to >= slides.length || from === to) return;
    setSlides((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(from, 1);
      copy.splice(to, 0, moved);
      return copy;
    });
    setFocusedSlideIdx(to);
  };

  const handleDropSlide = (targetIdx: number, e: DragEvent) => {
    e.preventDefault();
    if (draggingIdx === null) return;
    moveSlide(draggingIdx, targetIdx);
    setDraggingIdx(null);
  };

  const removeSlideAt = (idx: number) => {
    if (slides.length <= 1) return;
    setSlides((prev) => {
      const next = prev.filter((_, i) => i !== idx);
      if (!next.some((s) => s.selected) && next[0]) {
        next[0] = { ...next[0], selected: true };
      }
      return next;
    });
    setFocusedSlideIdx((prev) => Math.max(0, Math.min(prev, slides.length - 2)));
  };

  const handleContinueFromContext = () => {
    if (!storyText.trim()) {
      setStoryError(true);
      return;
    }
    setStoryError(false);
    setPreviewSlideIdx(0);
    setStep("style");
  };

  const handleFinalPublish = () => {
    const finalCaption =
      storyText.trim() ||
      `Honest thoughts after testing ${selectedProduct.name} in my daily routine.`;
    const cover = coverFrame || effectiveSlides[0]?.src || imgCare;

    let linkedJourneyId = attachedJourney?.id;
    if (saveToJourney) {
      const existingJourney =
        attachedJourney ||
        journeys.find(
          (j) =>
            j.productId === selectedProduct.id && j.authorId === profile.id,
        );
      if (existingJourney) {
        addJourneyMilestone(
          existingJourney.id,
          "Product Story",
          finalCaption,
          "Story Update",
          cover,
        );
        linkedJourneyId = existingJourney.id;
      } else {
        linkedJourneyId = addJourney({
          title: `${selectedProduct.name} Story`,
          productId: selectedProduct.id,
          frequency: attachedRitual?.title || "Daily use",
          visibility: "public",
          note: finalCaption,
          ritualId: attachedRitual?.id,
        });
      }
    }

    publishMoment({
      caption: finalCaption,
      momentBeat: "Product story",
      media: cover,
      productId: selectedProduct.id,
      productTags: [
        {
          id: selectedProduct.id,
          name: selectedProduct.name,
          brand: selectedProduct.brand,
          thumb: selectedProduct.heroImageUrl,
        },
      ],
      ritualId: attachedRitual?.id,
      journeyId: linkedJourneyId,
      circleId: shareToCircle ? selectedCircle?.id : undefined,
      skinType: profile.skinType || "Combination",
      timeline: attachedJourney?.usageDuration || (attachedRitual ? `Day ${attachedRitual.dayCount}` : "Product Story"),
      slides:
        formatMode === "photos" && effectiveSlides.length > 1
          ? effectiveSlides.map((s) => s.src)
          : undefined,
      kind: "experience",
      keepOpen: true,
      skipFeed: !publishToMoments,
    });

    setStep("live");
  };

  const handleExternalShare = (platform: string) => {
    const shareUrl = `${window.location.origin}/?moment=product-story`;
    if (platform === "More" && navigator.share) {
      void navigator.share({
        title: `${selectedProduct.brand} Product Story on Unmask`,
        text: storyText,
        url: shareUrl,
      });
    } else if (navigator.clipboard) {
      void navigator.clipboard.writeText(shareUrl);
    }
    setShareToast(`Ready for ${platform} — Product Story link copied`);
    window.setTimeout(() => setShareToast(null), 2600);
  };

  const handleFinishLive = (goHome = false) => {
    onClose();
    if (goHome) {
      useNavigationStore.getState().selectTab("home", { clearTabStack: true });
    }
  };

  const renderCoverMedia = coverFrame || activePreviewSlide?.src || imgCare;

  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-[#FCF9F8] dark:bg-[#0D0708] text-[#111111] dark:text-[#F5F3F2] relative">
      <input
        ref={galleryInputRef}
        type="file"
        multiple
        accept="image/*,video/*"
        onChange={handleGalleryUpload}
        className="sr-only"
      />
      <input
        ref={videoInputRef}
        type="file"
        accept="video/*"
        onChange={handleVideoUpload}
        className="sr-only"
      />

      {/* ============================================================ */}
      {/* SCREEN 01: ENTER PRODUCT STORY                               */}
      {/* ============================================================ */}
      {step === "enter" ? (
        <div className="flex-1 flex flex-col overflow-y-auto no-scrollbar">
          <header className="flex items-center justify-between px-4 pt-3.5 pb-2 shrink-0">
            <button
              type="button"
              onClick={onBackToFormats}
              aria-label="Back to Choose a Moment"
              className="w-10 h-10 -ml-1 rounded-full flex items-center justify-center text-[#1B090C] dark:text-[#F5F3F2] hover:bg-[#F5ECEB] dark:hover:bg-[#1B1316] cursor-pointer"
            >
              <ArrowLeft size={20} />
            </button>
            <h2 className="font-editorial text-[21px] font-bold tracking-tight inline-flex items-center gap-1.5 text-[#22070B] dark:text-[#F5F3F2]">
              <span>My Product Story</span>
              <Sparkles size={16} className="text-[#EAB308]" />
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

          <div className="px-4 pb-6 space-y-3">
            {/* Hero Product Story Card */}
            <div className="relative aspect-[4/4.3] rounded-[26px] overflow-hidden bg-[#3B1C10] shadow-[0_12px_28px_rgba(48,12,18,0.16)]">
              <SafeImage
                src={imgCare}
                alt="Creator applying skincare product"
                className="w-full h-full object-cover object-top"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-[#240D08]/90 via-black/15 to-transparent"
              />
              <div className="absolute inset-x-5 bottom-5 space-y-1.5">
                <h3 className="font-editorial italic font-bold text-[34px] leading-[0.94] text-white drop-shadow-sm">
                  My
                  <br />
                  Product
                  <br />
                  <span className="inline-flex items-center gap-1.5">
                    <span>Story</span>
                    <Sparkles size={18} className="text-[#FDE047]" />
                  </span>
                </h3>
                <p className="text-[12.5px] font-medium text-white/95 leading-snug max-w-[235px]">
                  A real experience with a product — your results, thoughts, and more.
                </p>
              </div>
            </div>

            {/* 3 Entry Action Buttons: Add Media, Choose from Gallery, Upload Video */}
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => setCameraOpen(true)}
                className="w-full min-h-[46px] rounded-full bg-gradient-to-r from-[#850C22] via-[#690719] to-[#450410] dark:from-[#8F122A] dark:to-[#690719] text-white text-[14px] font-semibold inline-flex items-center justify-center gap-2 shadow-sm hover:opacity-95 active:scale-[0.99] transition-all cursor-pointer"
              >
                <Camera size={17} />
                <span>Add Media</span>
              </button>

              <button
                type="button"
                onClick={() => galleryInputRef.current?.click()}
                className="w-full min-h-[44px] rounded-full bg-[#FFFFFF] dark:bg-[#171012] border border-[#F0D9DC] dark:border-[#342228] hover:border-[#690719]/45 text-[#1B090C] dark:text-[#F5F3F2] text-[13.5px] font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <ImageIcon
                  size={17}
                  className="text-[#4A0410] dark:text-[#E78796]"
                />
                <span>Choose from Gallery</span>
              </button>

              <button
                type="button"
                onClick={() => videoInputRef.current?.click()}
                className="w-full min-h-[44px] rounded-full bg-[#FFFFFF] dark:bg-[#171012] border border-[#F0D9DC] dark:border-[#342228] hover:border-[#690719]/45 text-[#1B090C] dark:text-[#F5F3F2] text-[13.5px] font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Video
                  size={17}
                  className="text-[#4A0410] dark:text-[#E78796]"
                />
                <span>Upload Video</span>
              </button>
            </div>

            {/* Examples Row */}
            <div className="space-y-2 pt-0.5">
              <div className="flex items-center justify-between">
                <p className="text-[13px] font-bold text-[#1B090C] dark:text-[#F5F3F2]">
                  Examples
                </p>
                <button
                  type="button"
                  onClick={() => setSeeAllExamples((v) => !v)}
                  className="text-[12px] font-semibold text-[#8C2B3D] dark:text-[#E78796] hover:underline cursor-pointer"
                >
                  {seeAllExamples ? "Show fewer" : "See All"}
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {(seeAllExamples
                  ? EXAMPLE_STORIES
                  : EXAMPLE_STORIES.slice(0, 3)
                ).map((ex) => (
                  <button
                    key={ex.id}
                    type="button"
                    onClick={() => {
                      setFormatMode("photos");
                      setSlides((prev) =>
                        prev.map((s, idx) =>
                          idx === 0
                            ? { ...s, src: ex.src, label: ex.label, selected: true }
                            : s,
                        ),
                      );
                      setProductId(ex.productId);
                      setStoryText(ex.note);
                      setStep("media");
                    }}
                    className="relative aspect-[4/3.6] rounded-[13px] overflow-hidden border border-[#EAE0DF] dark:border-[#2C2023] cursor-pointer group"
                  >
                    <SafeImage
                      src={ex.src}
                      alt={ex.label}
                      className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-105"
                    />
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {/* ============================================================ */}
      {/* SCREEN 02: SELECT YOUR MEDIA                                 */}
      {/* ============================================================ */}
      {step === "media" ? (
        <div className="flex-1 flex flex-col overflow-hidden">
          <header className="flex items-center justify-between px-4 pt-3.5 pb-2 shrink-0">
            <button
              type="button"
              onClick={() => setStep("enter")}
              aria-label="Back to My Product Story"
              className="w-10 h-10 -ml-1 rounded-full flex items-center justify-center text-[#1B090C] dark:text-[#F5F3F2] hover:bg-[#F5ECEB] dark:hover:bg-[#1B1316] cursor-pointer"
            >
              <ArrowLeft size={20} />
            </button>
            <h2 className="font-editorial text-[21px] font-bold tracking-tight text-[#22070B] dark:text-[#F5F3F2]">
              Select Your Media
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

          <div className="flex-1 overflow-y-auto px-4 pb-5 space-y-3.5">
            {/* Format Switcher: Photos (Slides) vs Video */}
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setFormatMode("photos")}
                className={`min-h-[44px] px-3 rounded-[14px] border text-[12.5px] font-semibold inline-flex items-center justify-center gap-2 transition-all cursor-pointer ${
                  formatMode === "photos"
                    ? "bg-gradient-to-r from-[#7D0C21] to-[#4E0412] text-white border-[#4E0412] shadow-sm"
                    : "bg-[#FFFFFF] dark:bg-[#171012] border-[#EED9DC] dark:border-[#342228] text-[#1B090C] dark:text-[#F5F3F2]"
                }`}
              >
                <ImageIcon size={16} />
                <span>Photos (Slides)</span>
              </button>

              <button
                type="button"
                onClick={() => setFormatMode("video")}
                className={`min-h-[44px] px-3 rounded-[14px] border text-[12.5px] font-semibold inline-flex items-center justify-center gap-2 transition-all cursor-pointer ${
                  formatMode === "video"
                    ? "bg-gradient-to-r from-[#7D0C21] to-[#4E0412] text-white border-[#4E0412] shadow-sm"
                    : "bg-[#FFFFFF] dark:bg-[#171012] border-[#EED9DC] dark:border-[#342228] text-[#1B090C] dark:text-[#F5F3F2]"
                }`}
              >
                <Video size={16} />
                <span>Video</span>
              </button>
            </div>

            {/* Photos Grid (up to 10) OR Video Clip Frame */}
            {formatMode === "photos" ? (
              <div className="space-y-2">
                {reorderMode ? (
                  <p className="text-[11.5px] font-medium text-[#690719] dark:text-[#E78796] text-center">
                    Drag tiles or use arrows to reorder slides
                  </p>
                ) : null}

                <div className="grid grid-cols-3 gap-2">
                  {slides.map((slide, idx) => {
                    const isFocused = safeFocusedIdx === idx;
                    return (
                      <div
                        key={slide.id}
                        draggable={reorderMode}
                        onDragStart={() => setDraggingIdx(idx)}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={(e) => handleDropSlide(idx, e)}
                        onClick={() => toggleSlideSelection(idx)}
                        className={`relative aspect-[4/4.6] rounded-[15px] overflow-hidden cursor-pointer bg-[#1D0B0E] ${
                          isFocused
                            ? "ring-2 ring-[#690719] dark:ring-[#D1687A] ring-offset-2 ring-offset-[#FCF9F8] dark:ring-offset-[#0D0708]"
                            : "border border-[#EAE0DF] dark:border-[#2C2023]"
                        }`}
                      >
                        <SafeImage
                          src={slide.src}
                          alt={slide.label}
                          className={`w-full h-full object-cover transition-opacity ${
                            slide.selected ? "opacity-100" : "opacity-70"
                          }`}
                        />

                        {/* Top-Right Selection Checkmark */}
                        <span
                          className={`absolute top-1.5 right-1.5 w-6 h-6 rounded-full flex items-center justify-center shadow transition-colors ${
                            slide.selected
                              ? "bg-[#9E1C35] text-white"
                              : "bg-black/45 border border-white/75 text-transparent"
                          }`}
                        >
                          <Check size={12} strokeWidth={3} />
                        </span>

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
                        ) : null}
                      </div>
                    );
                  })}

                  {slides.length < 10 ? (
                    <button
                      type="button"
                      onClick={() =>
                        setMediaToolDrawer((d) => (d === "add" ? "none" : "add"))
                      }
                      className="aspect-[4/4.6] rounded-[15px] border-2 border-dashed border-[#E2C9CE] dark:border-[#3A272C] bg-[#FFFFFF] dark:bg-[#171012] hover:border-[#690719]/50 flex flex-col items-center justify-center gap-1 text-[#5A2D35] dark:text-[#E78796] cursor-pointer px-1 text-center"
                    >
                      <Plus size={22} strokeWidth={1.8} />
                      <span className="text-[11.5px] font-semibold leading-tight">
                        Add more
                      </span>
                      <span className="text-[10px] text-[#8A7679] dark:text-[#A8A1A2]">
                        (up to 10)
                      </span>
                    </button>
                  ) : null}
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                <div className="relative aspect-[4/3.6] rounded-[20px] overflow-hidden bg-[#1D0B0E]">
                  <SafeImage
                    src={focusedSlide.src}
                    alt={focusedSlide.label}
                    className="w-full h-full object-cover"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-black/20"
                  />
                  <button
                    type="button"
                    onClick={() => setIsPlaying((p) => !p)}
                    aria-label={isPlaying ? "Pause video" : "Play video"}
                    className="absolute inset-0 m-auto w-14 h-14 rounded-full bg-black/45 border border-white/65 text-white flex items-center justify-center cursor-pointer"
                  >
                    {isPlaying ? (
                      <Pause size={22} className="fill-current" />
                    ) : (
                      <Play size={22} className="fill-current ml-0.5" />
                    )}
                  </button>
                  <span className="absolute bottom-2.5 right-2.5 px-2 py-0.5 rounded-[7px] bg-black/65 text-white text-[11px] font-semibold tabular-nums">
                    {formatSec(trimSeconds)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 rounded-[14px] bg-[#FFFFFF] dark:bg-[#171012] border border-[#EAE0DF] dark:border-[#2C2023] px-3 py-2">
                  <span className="text-[12px] font-semibold flex items-center gap-1.5">
                    <Scissors size={14} className="text-[#690719] dark:text-[#E78796]" />
                    <span>Trim ({formatSec(trimSeconds)})</span>
                  </span>
                  <input
                    type="range"
                    min={10}
                    max={90}
                    value={trimSeconds}
                    onChange={(e) => setTrimSeconds(Number(e.target.value))}
                    className="w-36 accent-[#690719]"
                  />
                </div>
              </div>
            )}

            {/* Add More Inline Picker */}
            {mediaToolDrawer === "add" ? (
              <div className="rounded-[16px] bg-[#FFFFFF] dark:bg-[#171012] border border-[#EAE0DF] dark:border-[#2C2023] p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[12px] font-bold">
                    Add photo ({slides.length}/10)
                  </span>
                  <button
                    type="button"
                    onClick={() => galleryInputRef.current?.click()}
                    className="text-[11.5px] font-semibold text-[#690719] dark:text-[#E78796] hover:underline cursor-pointer"
                  >
                    From device gallery
                  </button>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {EXAMPLE_STORIES.slice(0, 4).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setSlides((prev) => [
                          ...prev,
                          {
                            id: `ps-extra-${Date.now()}-${item.id}`,
                            src: item.src,
                            label: item.label,
                            selected: true,
                          },
                        ]);
                        setMediaToolDrawer("none");
                      }}
                      className="aspect-square rounded-[10px] overflow-hidden border border-[#EAE0DF] dark:border-[#2C2023] cursor-pointer"
                    >
                      <SafeImage
                        src={item.src}
                        alt={item.label}
                        className="w-full h-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            {/* Edit Active Slide Label Drawer */}
            {mediaToolDrawer === "edit" ? (
              <div className="rounded-[16px] bg-[#FFFFFF] dark:bg-[#171012] border border-[#EAE0DF] dark:border-[#2C2023] p-3 space-y-2">
                <label className="block text-[12px] font-bold">
                  Slide {safeFocusedIdx + 1} note / label
                </label>
                <input
                  type="text"
                  value={focusedSlide.label}
                  onChange={(e) =>
                    setSlides((prev) =>
                      prev.map((s, i) =>
                        i === safeFocusedIdx ? { ...s, label: e.target.value } : s,
                      ),
                    )
                  }
                  placeholder="e.g. Week 1 before photo"
                  className="w-full min-h-[38px] px-3 rounded-[10px] bg-[#FAF6F5] dark:bg-[#1E1417] border border-[#EAE0DF] dark:border-[#2C2023] text-[12.5px] outline-none"
                />
              </div>
            ) : null}

            {/* Slide Story (Optional) Info Card */}
            <div className="rounded-[16px] bg-[#FFFFFF] dark:bg-[#171012] border border-[#F0D9DC] dark:border-[#342228] px-3.5 py-2.5 flex items-center gap-3">
              <span className="w-9 h-9 rounded-[11px] bg-[#FCEBEC] dark:bg-[#29141A] text-[#690719] dark:text-[#E78796] flex items-center justify-center shrink-0">
                <Layers size={18} />
              </span>
              <div className="min-w-0">
                <p className="text-[13px] font-bold text-[#1B090C] dark:text-[#F5F3F2]">
                  Slide Story{" "}
                  <span className="font-normal text-[#6B5B5E] dark:text-[#A8A1A2]">
                    (Optional)
                  </span>
                </p>
                <p className="text-[11.5px] text-[#6B5B5E] dark:text-[#A8A1A2] leading-snug">
                  Create a multi-photo story (before, progress, and results).
                </p>
              </div>
            </div>

            {/* 3 Tool Buttons: Reorder, Edit, Remove */}
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setReorderMode((v) => !v)}
                className={`min-h-[60px] rounded-[15px] border flex flex-col items-center justify-center gap-1 text-[12px] font-semibold cursor-pointer ${
                  reorderMode
                    ? "bg-[#F8EFF1] dark:bg-[#231418] border-[#690719] text-[#690719] dark:text-[#F2BDC7]"
                    : "bg-[#FFFFFF] dark:bg-[#171012] border-[#EFE2E1] dark:border-[#2C2023]"
                }`}
              >
                <ArrowUpDown
                  size={17}
                  className="text-[#4A0410] dark:text-[#E78796]"
                />
                <span>Reorder</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  setMediaToolDrawer((d) => (d === "edit" ? "none" : "edit"))
                }
                className={`min-h-[60px] rounded-[15px] border flex flex-col items-center justify-center gap-1 text-[12px] font-semibold cursor-pointer ${
                  mediaToolDrawer === "edit"
                    ? "bg-[#F8EFF1] dark:bg-[#231418] border-[#690719] text-[#690719] dark:text-[#F2BDC7]"
                    : "bg-[#FFFFFF] dark:bg-[#171012] border-[#EFE2E1] dark:border-[#2C2023]"
                }`}
              >
                <PenLine
                  size={17}
                  className="text-[#4A0410] dark:text-[#E78796]"
                />
                <span>Edit</span>
              </button>

              <button
                type="button"
                disabled={slides.length <= 1}
                onClick={() => removeSlideAt(safeFocusedIdx)}
                className="min-h-[60px] rounded-[15px] bg-[#FFFFFF] dark:bg-[#171012] border border-[#EFE2E1] dark:border-[#2C2023] hover:border-[#690719]/40 disabled:opacity-45 flex flex-col items-center justify-center gap-1 text-[12px] font-semibold cursor-pointer"
              >
                <Trash2
                  size={17}
                  className="text-[#4A0410] dark:text-[#E78796]"
                />
                <span>Remove</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setStep("context")}
              className="w-full min-h-[48px] rounded-full bg-gradient-to-r from-[#850C22] via-[#690719] to-[#450410] dark:from-[#8F122A] dark:to-[#690719] text-white text-[14.5px] font-semibold inline-flex items-center justify-center gap-2 shadow-sm hover:opacity-95 cursor-pointer"
            >
              <span>Continue</span>
              <ArrowRight size={17} />
            </button>
          </div>
        </div>
      ) : null}

      {/* ============================================================ */}
      {/* SCREEN 03: ADD CONTEXT                                       */}
      {/* ============================================================ */}
      {step === "context" ? (
        <div className="flex-1 flex flex-col overflow-hidden">
          <header className="flex items-center justify-between px-4 pt-3.5 pb-2.5 border-b border-[#EFE6E5] dark:border-[#241A1D] shrink-0">
            <button
              type="button"
              onClick={() => setStep("media")}
              aria-label="Back to Select Your Media"
              className="w-10 h-10 -ml-1 rounded-full flex items-center justify-center text-[#1B090C] dark:text-[#F5F3F2] hover:bg-[#F5ECEB] dark:hover:bg-[#1B1316] cursor-pointer"
            >
              <ArrowLeft size={20} />
            </button>
            <h2 className="font-editorial text-[21px] font-bold tracking-tight text-[#22070B] dark:text-[#F5F3F2]">
              Add Context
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

          <div className="flex-1 overflow-y-auto px-4 py-3.5 space-y-4">
            {/* 1. Tag the product * */}
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 text-[13px] font-bold text-[#1B090C] dark:text-[#F5F3F2]">
                <Tag size={14} className="text-[#850C22] dark:text-[#E78796]" />
                <span>Tag the product</span>
                <span className="text-[#B31D38]">*</span>
              </div>

              <button
                type="button"
                onClick={() => setProductPickerOpen((v) => !v)}
                className="w-full rounded-[16px] bg-[#FFFFFF] dark:bg-[#171012] border border-[#F0D9DC] dark:border-[#342228] p-2.5 flex items-center gap-3 text-left cursor-pointer hover:border-[#690719]/45"
              >
                <div className="w-11 h-11 rounded-[10px] overflow-hidden bg-[#FAF2F2] shrink-0">
                  <SafeImage
                    src={selectedProduct.heroImageUrl}
                    alt={selectedProduct.name}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[13.5px] font-bold text-[#1B090C] dark:text-[#F5F3F2] truncate">
                    {selectedProduct.brand}
                  </p>
                  <p className="text-[12px] text-[#6B5B5E] dark:text-[#A8A1A2] truncate">
                    {selectedProduct.name}
                  </p>
                </div>
                <ChevronRight
                  size={18}
                  className="text-[#690719] dark:text-[#D1687A] shrink-0"
                />
              </button>

              {productPickerOpen ? (
                <div className="rounded-[16px] bg-[#FFFFFF] dark:bg-[#171012] border border-[#EAE0DF] dark:border-[#2C2023] p-2 space-y-1 max-h-[170px] overflow-y-auto">
                  {CATALOG_PRODUCTS.map((prod) => (
                    <button
                      key={prod.id}
                      type="button"
                      onClick={() => {
                        setProductId(prod.id);
                        setProductPickerOpen(false);
                      }}
                      className={`w-full p-2 rounded-[11px] flex items-center gap-2.5 text-left cursor-pointer ${
                        prod.id === productId
                          ? "bg-[#F8EFF1] dark:bg-[#231418]"
                          : "hover:bg-[#FAF6F5] dark:hover:bg-[#1E1417]"
                      }`}
                    >
                      <SafeImage
                        src={prod.heroImageUrl}
                        alt={prod.name}
                        className="w-8 h-8 rounded-[7px] object-cover shrink-0"
                      />
                      <span className="text-[12.5px] font-semibold flex-1 truncate">
                        {prod.brand} · {prod.name}
                      </span>
                      {prod.id === productId ? (
                        <Check
                          size={14}
                          className="text-[#690719] dark:text-[#E78796] shrink-0"
                        />
                      ) : null}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>

            {/* 2. Attach a Ritual or Journey (Optional) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-[13px] font-bold text-[#1B090C] dark:text-[#F5F3F2]">
                  <Link2
                    size={14}
                    className="text-[#850C22] dark:text-[#E78796]"
                  />
                  <span>
                    Attach a Ritual or Journey{" "}
                    <span className="font-normal text-[#6B5B5E] dark:text-[#A8A1A2]">
                      (Optional)
                    </span>
                  </span>
                </div>
                <button
                  type="button"
                  aria-label="About attaching a ritual or journey"
                  onClick={() => setContextTipOpen((v) => !v)}
                  className="w-6 h-6 rounded-full flex items-center justify-center text-[#6B5B5E] dark:text-[#A8A1A2] hover:bg-[#F5ECEB] dark:hover:bg-[#1B1316] cursor-pointer"
                >
                  <Info size={14} />
                </button>
              </div>

              {contextTipOpen ? (
                <p className="text-[11.5px] text-[#6B5B5E] dark:text-[#A8A1A2] bg-[#FAF2F2] dark:bg-[#1E1316] rounded-[12px] px-3 py-2 leading-snug">
                  Attaching an existing Ritual or Journey connects your product story to your day-by-day timeline so readers see how you used it.
                </p>
              ) : null}

              <div className="space-y-2">
                {/* Ritual Option(s) */}
                {rituals.slice(0, 2).map((ritual) => {
                  const selected = attachedRitualId === ritual.id;
                  return (
                    <button
                      key={ritual.id}
                      type="button"
                      onClick={() =>
                        setAttachedRitualId(selected ? "" : ritual.id)
                      }
                      className={`w-full rounded-[16px] p-2.5 border flex items-center gap-3 text-left transition-colors cursor-pointer ${
                        selected
                          ? "bg-[#FDF6F7] dark:bg-[#211216] border-[#690719] dark:border-[#D1687A]"
                          : "bg-[#FFFFFF] dark:bg-[#171012] border-[#F0D9DC] dark:border-[#342228]"
                      }`}
                    >
                      <SafeImage
                        src={ritual.coverImage || imgMomentMorning}
                        alt={ritual.title}
                        className="w-10 h-10 rounded-[10px] object-cover shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-[13px] font-bold text-[#1B090C] dark:text-[#F5F3F2] truncate">
                          {ritual.title}
                        </p>
                        <p className="text-[11.5px] text-[#6B5B5E] dark:text-[#A8A1A2] truncate tabular-nums">
                          {ritual.status === "active" ? "Active" : "Saved"} · Day{" "}
                          {ritual.dayCount} of {ritual.totalDays || 28}
                        </p>
                      </div>
                      <span
                        className={`w-6 h-6 rounded-[7px] flex items-center justify-center shrink-0 transition-colors ${
                          selected
                            ? "bg-[#690719] text-white"
                            : "border-2 border-[#D6BFC3] dark:border-[#4A353B]"
                        }`}
                      >
                        {selected ? (
                          <Check size={14} strokeWidth={2.8} />
                        ) : null}
                      </span>
                    </button>
                  );
                })}

                {/* Journey Option */}
                {journeys.slice(0, 1).map((journey) => {
                  const selected = attachedJourneyId === journey.id;
                  return (
                    <button
                      key={journey.id}
                      type="button"
                      onClick={() =>
                        setAttachedJourneyId(selected ? "" : journey.id)
                      }
                      className={`w-full rounded-[16px] p-2.5 border flex items-center gap-3 text-left transition-colors cursor-pointer ${
                        selected
                          ? "bg-[#FDF6F7] dark:bg-[#211216] border-[#690719] dark:border-[#D1687A]"
                          : "bg-[#FFFFFF] dark:bg-[#171012] border-[#F0D9DC] dark:border-[#342228]"
                      }`}
                    >
                      <SafeImage
                        src={journey.image}
                        alt={journey.title}
                        className="w-10 h-10 rounded-[10px] object-cover shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-[13px] font-bold text-[#1B090C] dark:text-[#F5F3F2] truncate">
                          {journey.title}
                        </p>
                        <p className="text-[11.5px] text-[#6B5B5E] dark:text-[#A8A1A2] truncate">
                          {journey.status === "finished"
                            ? "Completed"
                            : "Active"}{" "}
                          · {journey.usageDuration}
                        </p>
                      </div>
                      <span
                        className={`w-6 h-6 rounded-[7px] flex items-center justify-center shrink-0 transition-colors ${
                          selected
                            ? "bg-[#690719] text-white"
                            : "border-2 border-[#D6BFC3] dark:border-[#4A353B]"
                        }`}
                      >
                        {selected ? (
                          <Check size={14} strokeWidth={2.8} />
                        ) : null}
                      </span>
                    </button>
                  );
                })}

                {/* Use without a Ritual/Journey */}
                <button
                  type="button"
                  onClick={() => {
                    setAttachedRitualId("");
                    setAttachedJourneyId("");
                  }}
                  className={`w-full min-h-[42px] px-3 rounded-full border text-[12.5px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                    !attachedRitualId && !attachedJourneyId
                      ? "bg-[#FCEBEC] dark:bg-[#29141A] border-[#690719] text-[#690719] dark:text-[#F2BDC7]"
                      : "bg-[#FBF2F3] dark:bg-[#171012] border-[#EED9DC] dark:border-[#342228] text-[#4A0410] dark:text-[#D9C8CA]"
                  }`}
                >
                  <Plus size={15} />
                  <span>Use without a Ritual/Journey</span>
                </button>
              </div>
            </div>

            {/* 3. Your story * */}
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 text-[13px] font-bold text-[#1B090C] dark:text-[#F5F3F2]">
                <PenLine
                  size={14}
                  className="text-[#850C22] dark:text-[#E78796]"
                />
                <span>Your story</span>
                <span className="text-[#B31D38]">*</span>
              </div>

              <div
                className={`rounded-[16px] bg-[#FFFFFF] dark:bg-[#171012] border p-3 ${
                  storyError
                    ? "border-[#B91C1C]"
                    : "border-[#F0D9DC] dark:border-[#342228]"
                }`}
              >
                <textarea
                  rows={4}
                  maxLength={500}
                  value={storyText}
                  onChange={(e) => {
                    setStoryText(e.target.value);
                    if (storyError && e.target.value.trim()) {
                      setStoryError(false);
                    }
                  }}
                  placeholder="Share your full experience — how you used it, what changed, what you loved, or anything else you want to say."
                  className="w-full bg-transparent text-[13px] leading-snug outline-none resize-none"
                />
                <div className="flex items-center justify-between pt-1">
                  <span className="text-[11px] text-[#B91C1C]">
                    {storyError ? "Add a quick note about your experience." : ""}
                  </span>
                  <span className="text-[11px] text-[#6B5B5E] dark:text-[#A8A1A2] tabular-nums">
                    {storyText.length}/500
                  </span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleContinueFromContext}
              className="w-full min-h-[48px] rounded-full bg-gradient-to-r from-[#850C22] via-[#690719] to-[#450410] dark:from-[#8F122A] dark:to-[#690719] text-white text-[14.5px] font-semibold inline-flex items-center justify-center gap-2 shadow-sm hover:opacity-95 cursor-pointer"
            >
              <span>Continue</span>
              <ArrowRight size={17} />
            </button>
          </div>
        </div>
      ) : null}

      {/* ============================================================ */}
      {/* SCREEN 04: MAKE IT YOURS                                     */}
      {/* ============================================================ */}
      {step === "style" ? (
        <div className="flex-1 flex flex-col overflow-hidden">
          <header className="flex items-center justify-between px-4 pt-3.5 pb-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setIsPlaying(false);
                setStep("context");
              }}
              aria-label="Back to Add Context"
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
            {/* Live Story Preview Canvas */}
            <div className="relative aspect-[9/12.2] rounded-[26px] overflow-hidden bg-[#260D09] shadow-[0_12px_30px_rgba(38,10,16,0.24)] flex flex-col justify-between p-4">
              <SafeImage
                src={renderCoverMedia}
                alt={headlineText}
                className={`absolute inset-0 w-full h-full object-cover object-top ${activeFilter.filterClass}`}
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-b from-black/40 via-transparent to-[#1B080A]/92"
              />

              {/* Top Overlay */}
              <div className="relative z-10 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 font-editorial italic font-bold text-[19px] text-white drop-shadow-xs">
                  <span>Unmask</span>
                  <Sparkles size={13} className="text-[#FDE047]" />
                </span>

                <div className="flex items-center gap-2">
                  {selectedSound.id !== "ps-snd-none" ? (
                    <span className="px-2.5 py-0.5 rounded-full bg-black/45 text-white text-[10.5px] font-medium inline-flex items-center gap-1">
                      <Music size={10} />
                      <span>{selectedSound.title}</span>
                    </span>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => setIsPlaying((p) => !p)}
                    aria-label={isPlaying ? "Pause preview" : "Play preview"}
                    className="w-8 h-8 rounded-full bg-black/40 border border-white/65 text-white flex items-center justify-center cursor-pointer"
                  >
                    {isPlaying ? (
                      <Pause size={13} className="fill-current" />
                    ) : (
                      <Play size={13} className="fill-current ml-0.5" />
                    )}
                  </button>
                </div>
              </div>

              {/* Slide Navigation Arrows when multi-slide */}
              {effectiveSlides.length > 1 ? (
                <div className="relative z-10 flex items-center justify-between my-auto pointer-events-none">
                  <button
                    type="button"
                    aria-label="Previous slide"
                    onClick={() => {
                      setCoverFrame("");
                      setPreviewSlideIdx(
                        (safePreviewIdx - 1 + effectiveSlides.length) %
                          effectiveSlides.length,
                      );
                    }}
                    className="pointer-events-auto w-8 h-8 rounded-full bg-black/30 hover:bg-black/55 text-white flex items-center justify-center cursor-pointer"
                  >
                    <ChevronLeft size={16} />
                  </button>
                  <button
                    type="button"
                    aria-label="Next slide"
                    onClick={() => {
                      setCoverFrame("");
                      setPreviewSlideIdx(
                        (safePreviewIdx + 1) % effectiveSlides.length,
                      );
                    }}
                    className="pointer-events-auto w-8 h-8 rounded-full bg-black/30 hover:bg-black/55 text-white flex items-center justify-center cursor-pointer"
                  >
                    <ChevronRight size={16} />
                  </button>
                </div>
              ) : null}

              {/* Bottom Styled Unmask Overlay */}
              <div className="relative z-10 space-y-2.5">
                <div className="flex items-end justify-between gap-2">
                  <h3 className="font-editorial italic font-bold text-[31px] leading-[0.95] text-white drop-shadow-sm">
                    {headlineText || "My Product Story"}{" "}
                    <Sparkles
                      size={18}
                      className="inline text-[#FDE047] -mt-1"
                    />
                  </h3>
                  {selectedSticker !== "None" ? (
                    <span className="px-2.5 py-1 rounded-full bg-white/20 backdrop-blur-md border border-white/30 text-white text-[10.5px] font-semibold shrink-0">
                      {selectedSticker}
                    </span>
                  ) : null}
                </div>

                {/* Tagged Product Floating Pill */}
                <div className="rounded-[15px] bg-[#2D1A18]/80 backdrop-blur-md border border-white/18 px-3 py-2 flex items-center gap-2.5 text-white">
                  <SafeImage
                    src={selectedProduct.heroImageUrl}
                    alt={selectedProduct.name}
                    className="w-9 h-9 rounded-[8px] object-cover shrink-0 bg-white"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-[12.5px] font-bold truncate">
                      {selectedProduct.brand}
                    </p>
                    <p className="text-[11px] text-white/80 truncate">
                      {selectedProduct.name}
                    </p>
                  </div>
                  <ChevronRight size={16} className="text-white/80 shrink-0" />
                </div>

                {/* Optional Context Note */}
                {(attachedRitual || attachedJourney) ? (
                  <p className="text-[11px] text-white/85 truncate px-0.5">
                    Linked:{" "}
                    {[attachedRitual?.title, attachedJourney?.title]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                ) : null}

                {/* Pagination Dots */}
                {effectiveSlides.length > 1 ? (
                  <div className="flex items-center justify-center gap-1 pt-0.5">
                    {effectiveSlides.map((s, idx) => (
                      <button
                        key={s.id}
                        type="button"
                        aria-label={`Preview slide ${idx + 1}`}
                        onClick={() => {
                          setCoverFrame("");
                          setPreviewSlideIdx(idx);
                        }}
                        className={`h-1.5 rounded-full transition-all cursor-pointer ${
                          idx === safePreviewIdx
                            ? "w-4 bg-white"
                            : "w-1.5 bg-white/45"
                        }`}
                      />
                    ))}
                  </div>
                ) : null}
              </div>
            </div>

            {/* Expandable Inline Drawer for Cover, Text, Sticker, Sound, Filter */}
            {styleTool !== "none" ? (
              <div className="rounded-[18px] bg-[#FFFFFF] dark:bg-[#171012] border border-[#EAE0DF] dark:border-[#2C2023] p-3 space-y-2">
                {styleTool === "cover" ? (
                  <div className="grid grid-cols-4 gap-2">
                    {[
                      imgCare,
                      imgProgress,
                      imgMomentMorning,
                      selectedProduct.heroImageUrl,
                    ].map((src, idx) => (
                      <button
                        key={`${src}-${idx}`}
                        type="button"
                        onClick={() => setCoverFrame(src)}
                        className={`aspect-square rounded-[10px] overflow-hidden border-2 cursor-pointer ${
                          renderCoverMedia === src
                            ? "border-[#690719]"
                            : "border-transparent"
                        }`}
                      >
                        <SafeImage
                          src={src}
                          alt={`Cover choice ${idx + 1}`}
                          className="w-full h-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                ) : null}

                {styleTool === "text" ? (
                  <div className="space-y-2">
                    <input
                      type="text"
                      value={headlineText}
                      onChange={(e) => setHeadlineText(e.target.value)}
                      placeholder="Headline overlay (e.g. My Product Story)"
                      className="w-full min-h-[38px] px-3 rounded-[10px] bg-[#FAF6F5] dark:bg-[#1E1417] border border-[#EAE0DF] dark:border-[#2C2023] text-[12.5px] outline-none"
                    />
                    <textarea
                      rows={2}
                      maxLength={500}
                      value={storyText}
                      onChange={(e) => setStoryText(e.target.value)}
                      placeholder="Edit your product story caption..."
                      className="w-full p-2.5 rounded-[10px] bg-[#FAF6F5] dark:bg-[#1E1417] border border-[#EAE0DF] dark:border-[#2C2023] text-[12.5px] outline-none resize-none"
                    />
                  </div>
                ) : null}

                {styleTool === "sticker" ? (
                  <div className="flex flex-wrap gap-1.5">
                    {STORY_STICKERS.map((stk) => (
                      <button
                        key={stk}
                        type="button"
                        onClick={() => setSelectedSticker(stk)}
                        className={`px-3 py-1.5 rounded-full text-[11.5px] font-semibold cursor-pointer ${
                          selectedSticker === stk
                            ? "bg-[#690719] text-white"
                            : "bg-[#F8EFF1] dark:bg-[#231418]"
                        }`}
                      >
                        {stk}
                      </button>
                    ))}
                  </div>
                ) : null}

                {styleTool === "sound" ? (
                  <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
                    {STORY_SOUNDS.map((snd) => (
                      <button
                        key={snd.id}
                        type="button"
                        onClick={() => setSelectedSoundId(snd.id)}
                        className={`px-3 py-1.5 rounded-full text-[11.5px] font-semibold whitespace-nowrap cursor-pointer ${
                          selectedSoundId === snd.id
                            ? "bg-[#690719] text-white"
                            : "bg-[#F8EFF1] dark:bg-[#231418]"
                        }`}
                      >
                        {snd.title}
                      </button>
                    ))}
                  </div>
                ) : null}

                {styleTool === "filter" ? (
                  <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
                    {STORY_FILTERS.map((f) => (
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
              </div>
            ) : null}

            {/* 5 Style Toolbar Buttons: Cover, Text, Sticker, Sound, Filter */}
            <div className="grid grid-cols-5 gap-1.5">
              {(
                [
                  { id: "cover", label: "Cover", Icon: ImageIcon },
                  { id: "text", label: "Text", Icon: Type },
                  { id: "sticker", label: "Sticker", Icon: Smile },
                  { id: "sound", label: "Sound", Icon: Music },
                  { id: "filter", label: "Filter", Icon: Sparkles },
                ] as const
              ).map(({ id, label, Icon }) => {
                const active = styleTool === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setStyleTool(active ? "none" : id)}
                    className={`min-h-[54px] rounded-[13px] border flex flex-col items-center justify-center gap-1 text-[11px] font-semibold cursor-pointer ${
                      active
                        ? "bg-[#F8EFF1] dark:bg-[#231418] border-[#690719] text-[#690719] dark:text-[#F2BDC7]"
                        : "bg-[#FFFFFF] dark:bg-[#171012] border-[#EFE2E1] dark:border-[#2C2023]"
                    }`}
                  >
                    <Icon size={16} />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => {
                setIsPlaying(false);
                setStyleTool("none");
                setStep("publish");
              }}
              className="w-full min-h-[48px] rounded-full bg-gradient-to-r from-[#850C22] via-[#690719] to-[#450410] dark:from-[#8F122A] dark:to-[#690719] text-white text-[14.5px] font-semibold inline-flex items-center justify-center gap-2 shadow-sm hover:opacity-95 cursor-pointer"
            >
              <span>Preview &amp; Publish</span>
              <ArrowRight size={17} />
            </button>
          </div>
        </div>
      ) : null}

      {/* ============================================================ */}
      {/* SCREEN 05: PUBLISH YOUR STORY                                */}
      {/* ============================================================ */}
      {step === "publish" ? (
        <div className="flex-1 flex flex-col overflow-hidden relative bg-[#1D0B0E]">
          <header className="relative z-20 flex items-center justify-between px-4 pt-3.5 pb-2.5 bg-[#FCF9F8] dark:bg-[#0D0708] shrink-0">
            <button
              type="button"
              onClick={() => setStep("style")}
              aria-label="Back to Make It Yours"
              className="w-10 h-10 -ml-1 rounded-full flex items-center justify-center text-[#1B090C] dark:text-[#F5F3F2] hover:bg-[#F5ECEB] dark:hover:bg-[#1B1316] cursor-pointer"
            >
              <ArrowLeft size={20} />
            </button>
            <h2 className="font-editorial text-[21px] font-bold tracking-tight text-[#22070B] dark:text-[#F5F3F2]">
              Make It Yours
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
                      title: `${selectedProduct.brand} · ${selectedProduct.name}`,
                      formatId: "my-product-story",
                      formatLabel: "My Product Story",
                      media: renderCoverMedia,
                      caption: storyText,
                      productId: selectedProduct.id,
                      ritualId: attachedRitual?.id,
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

          {/* Upper Dimmed Backdrop */}
          <div className="relative h-[43%] min-h-[200px] px-4 pt-2 bg-[#FCF9F8] dark:bg-[#0D0708]">
            <div className="relative w-full h-full rounded-t-[24px] overflow-hidden">
              <SafeImage
                src={renderCoverMedia}
                alt={headlineText}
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
                <span className="w-8 h-8 rounded-full bg-black/40 border border-white/60 flex items-center justify-center">
                  <Play size={12} className="fill-current ml-0.5" />
                </span>
              </div>
            </div>
          </div>

          {/* Overlapping Destination Bottom Sheet */}
          <div className="flex-1 -mt-6 relative z-10 rounded-t-[28px] bg-[#FFF9F8] dark:bg-[#171012] border-t border-[#EFE2E1] dark:border-[#2C2023] px-5 pt-3 pb-5 flex flex-col justify-between shadow-[0_-10px_30px_rgba(20,4,8,0.18)]">
            <div className="space-y-3.5">
              <div className="w-10 h-1 rounded-full bg-[#D8CACA] dark:bg-[#3A2B30] mx-auto" />

              <div className="text-center space-y-0.5">
                <h3 className="font-editorial text-[24px] font-bold tracking-tight text-[#2A040B] dark:text-[#F5F3F2]">
                  Publish Your Moment
                </h3>
                <p className="text-[12.5px] text-[#664F53] dark:text-[#A8A1A2]">
                  Choose where this Product Story lives within Unmask.
                </p>
              </div>

              <div className="space-y-2.5">
                {/* 1. Publish to Moments */}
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
                      Publish to Moments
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
              <span>Publish Product Story</span>
              <Sparkles size={15} className="text-[#FDE047]" />
            </button>
          </div>
        </div>
      ) : null}

      {/* ============================================================ */}
      {/* SCREEN 06: YOUR STORY IS LIVE                                */}
      {/* ============================================================ */}
      {step === "live" ? (
        <div className="flex-1 relative overflow-hidden bg-[#1D070B] text-white flex flex-col justify-between">
          <SafeImage
            src={renderCoverMedia}
            alt="Published Product Story"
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
              <h2 className="font-editorial italic font-bold text-[32px] leading-[1.04] text-white">
                Your Product
                <br />
                Story is Live!{" "}
                <Sparkles
                  size={20}
                  className="inline text-[#FDE047] -mt-2"
                />
              </h2>
              <p className="text-[13px] text-white/85 max-w-[260px] mx-auto leading-snug">
                Your Product Story has been published on Unmask.
              </p>
            </div>
          </div>

          <div className="relative z-10 p-4">
            <div className="rounded-[24px] bg-[#2D1418]/72 backdrop-blur-xl border border-white/18 p-4 space-y-3.5 text-center">
              <div className="space-y-0.5">
                <h3 className="font-editorial text-[21px] font-bold text-white">
                  Also share externally?
                </h3>
                <p className="text-[12px] text-white/75">
                  Take your story beyond Unmask.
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
              [imgCare, imgMomentMorning, imgProdSerum, imgMomentStudio][
                cameraFlip % 4
              ]
            }
            alt="Product Story camera viewfinder"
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
              {cameraRecording
                ? "Recording Product Story…"
                : "Natural Light · Unfiltered"}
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
              {(["photo", "video"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setCameraMode(m)}
                  className={`px-4 py-1.5 rounded-full text-[12.5px] font-semibold capitalize cursor-pointer ${
                    cameraMode === m
                      ? "bg-white text-[#1B090C]"
                      : "bg-black/40 text-white/75"
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>

            <div className="flex items-center justify-center">
              <button
                type="button"
                onClick={handleCameraShutter}
                aria-label={
                  cameraMode === "video" ? "Record video" : "Take photo"
                }
                className={`w-[70px] h-[70px] rounded-full border-4 border-white flex items-center justify-center cursor-pointer transition-transform active:scale-95 ${
                  cameraRecording ? "bg-[#B31D38]/30" : "bg-transparent"
                }`}
              >
                <span
                  className={`transition-all ${
                    cameraRecording
                      ? "w-6 h-6 rounded-[6px] bg-[#E11D48]"
                      : cameraMode === "video"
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
