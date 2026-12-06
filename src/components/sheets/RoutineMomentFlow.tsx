import { useEffect, useRef, useState, type ChangeEvent } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Calendar,
  Camera,
  Check,
  ChevronDown,
  ChevronRight,
  Crop,
  Image as ImageIcon,
  Layers,
  MessageCircle,
  Moon,
  MoreHorizontal,
  Music,
  Pause,
  PenLine,
  Play,
  Plus,
  Quote,
  RefreshCw,
  Scissors,
  Send,
  Share2,
  Sparkles,
  Sun,
  Type,
  User,
  Users,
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
import type { MomentFormatId, Ritual } from "@/types/unmask";

const imgCare = "/assets/search-home/categories/care.jpg";
const imgProgress = "/assets/journal/skin-progress-example.webp";

export type RoutinePeriod = "morning" | "evening";

type RoutineStep =
  | "choose"
  | "media"
  | "context"
  | "style"
  | "publish"
  | "live";

interface SoundTrack {
  id: string;
  title: string;
  duration: string;
  mood: string;
  bars: number[];
}

const ROUTINE_SOUNDS: SoundTrack[] = [
  {
    id: "snd-morning-vibes",
    title: "Morning Vibes",
    duration: "1:24",
    mood: "Warm acoustic lo-fi",
    bars: [35, 65, 90, 50, 78, 95, 60, 45, 82, 70, 55, 88, 64, 42, 74, 52],
  },
  {
    id: "snd-self-care",
    title: "Self Care",
    duration: "2:08",
    mood: "Soft piano & sun",
    bars: [50, 75, 45, 88, 60, 40, 72, 95, 68, 52, 85, 60, 48, 78, 55, 40],
  },
  {
    id: "snd-golden-dew",
    title: "Golden Dew",
    duration: "1:46",
    mood: "Breezy synth",
    bars: [40, 58, 82, 70, 92, 48, 66, 80, 54, 72, 88, 62, 44, 76, 65, 50],
  },
  {
    id: "snd-quiet-window",
    title: "Quiet Window",
    duration: "1:12",
    mood: "Calm ambient chimes",
    bars: [28, 48, 72, 60, 44, 84, 68, 52, 76, 90, 58, 42, 64, 52, 38, 30],
  },
];

const RECENT_MEDIA_ITEMS = [
  {
    id: "mr-1",
    src: imgCare,
    label: "Morning towel skincare clip",
    duration: "00:24",
    isVideo: true,
  },
  {
    id: "mr-2",
    src: imgProdCleanser,
    label: "Shelf bottles lineup",
    duration: "00:18",
    isVideo: false,
  },
  {
    id: "mr-3",
    src: imgMomentMorning,
    label: "Cheek moisturizer glow",
    duration: "00:32",
    isVideo: false,
  },
  {
    id: "mr-4",
    src: imgMomentStudio,
    label: "Evening candlelit skin check-in",
    duration: "00:38",
    isVideo: true,
  },
  {
    id: "mr-5",
    src: imgProdSerum,
    label: "Serum dropper texture",
    duration: "00:42",
    isVideo: true,
  },
  {
    id: "mr-6",
    src: imgProgress,
    label: "Skin texture close-up",
    duration: "00:15",
    isVideo: false,
  },
];

const FILTER_PRESETS = [
  { id: "original", label: "Original", filterClass: "" },
  {
    id: "warm",
    label: "Warm Glow",
    filterClass: "sepia-[0.16] saturate-[1.18] brightness-[1.03]",
  },
  {
    id: "dew",
    label: "Soft Dew",
    filterClass: "contrast-[0.95] brightness-[1.06] saturate-[1.08]",
  },
  {
    id: "golden",
    label: "Golden Hour",
    filterClass: "sepia-[0.24] contrast-[1.04] saturate-[1.22]",
  },
  {
    id: "film",
    label: "Film",
    filterClass: "contrast-[1.1] saturate-[0.9] brightness-[0.98]",
  },
] as const;

const SKIN_TYPE_OPTIONS = [
  "Combination",
  "Oily",
  "Dry",
  "Sensitive",
  "Normal",
];

const JOURNEY_DAY_OPTIONS = [
  "Day 1",
  "Day 7",
  "Day 14",
  "Day 21",
  "Week 4",
  "Week 6",
];

interface RoutinePeriodConfig {
  formatId: MomentFormatId;
  headerTitle: string;
  momentBeat: string;
  heroLines: [string, string];
  heroSubtitle: string;
  heroImage: string;
  heroBackdropClass: string;
  bringInTitle: string;
  defaultSoundId: string;
  defaultNoticed: string;
  defaultRitualTimeOfDay: Ritual["timeOfDay"];
  defaultRoutineLabel: string;
  routineFrequency: string;
  journeyMilestoneStatus: string;
  headlinePresets: string[];
  publishCta: string;
  liveSubtitle: string;
  cameraBadge: string;
  defaultMediaLabel: string;
  shareSlug: string;
  Icon: typeof Sun;
  iconClass: string;
  iconBadgeClass: string;
}

const ROUTINE_CONFIG: Record<RoutinePeriod, RoutinePeriodConfig> = {
  morning: {
    formatId: "my-morning",
    headerTitle: "My Morning",
    momentBeat: "Morning routine",
    heroLines: ["My", "Morning"],
    heroSubtitle: "Start the day with me. ♡",
    heroImage: imgCare,
    heroBackdropClass: "bg-[#3B1C10]",
    bringInTitle: "Bring your morning in",
    defaultSoundId: "snd-morning-vibes",
    defaultNoticed: "Skin feels less oily and texture feels smoother.",
    defaultRitualTimeOfDay: "Morning",
    defaultRoutineLabel: "Morning Ritual",
    routineFrequency: "Daily AM",
    journeyMilestoneStatus: "Morning Moment",
    headlinePresets: ["My Morning", "Morning Reset", "AM Barrier Glow"],
    publishCta: "Publish Morning Moment",
    liveSubtitle: "Your Morning Moment has been published on Unmask.",
    cameraBadge: "Morning Light",
    defaultMediaLabel: "Morning towel skincare clip",
    shareSlug: "morning-routine",
    Icon: Sun,
    iconClass: "text-[#F59E0B] fill-[#FBBF24]",
    iconBadgeClass: "bg-[#FFF6E5] dark:bg-[#2A2012] text-[#F59E0B]",
  },
  evening: {
    formatId: "my-evening",
    headerTitle: "My Evening",
    momentBeat: "Evening routine",
    heroLines: ["My", "Evening"],
    heroSubtitle: "Wind down with me. ♡",
    heroImage: imgMomentStudio,
    heroBackdropClass: "bg-[#26060F]",
    bringInTitle: "Bring your evening in",
    defaultSoundId: "snd-quiet-window",
    defaultNoticed: "Barrier feels calmer and redness settled after cleansing.",
    defaultRitualTimeOfDay: "Evening",
    defaultRoutineLabel: "Evening Ritual",
    routineFrequency: "Daily PM",
    journeyMilestoneStatus: "Evening Moment",
    headlinePresets: ["My Evening", "Evening Wind-Down", "PM Barrier Reset"],
    publishCta: "Publish Evening Moment",
    liveSubtitle: "Your Evening Moment has been published on Unmask.",
    cameraBadge: "Evening Light",
    defaultMediaLabel: "Evening candlelit skin check-in",
    shareSlug: "evening-routine",
    Icon: Moon,
    iconClass: "text-[#C084FC] fill-[#D8B4FE]",
    iconBadgeClass: "bg-[#F3E8FF] dark:bg-[#24162E] text-[#A855F7]",
  },
};

export function RoutineMomentFlow({
  routinePeriod,
  initialMedia,
  initialMediaLabel,
  initialIsVideo,
  initialCircleId,
  onBackToFormats,
  onClose,
}: {
  routinePeriod: RoutinePeriod;
  initialMedia?: string;
  initialMediaLabel?: string;
  initialIsVideo?: boolean;
  initialCircleId?: string;
  onBackToFormats: () => void;
  onClose: () => void;
}) {
  const cfg = ROUTINE_CONFIG[routinePeriod];
  const PeriodIcon = cfg.Icon;

  const profile = useUnmaskStore((s) => s.profile);
  const rituals = useUnmaskStore((s) => s.rituals);
  const circles = useUnmaskStore((s) => s.circles);
  const journeys = useUnmaskStore((s) => s.journeys);
  const publishMoment = useUnmaskStore((s) => s.publishMoment);
  const addJourney = useUnmaskStore((s) => s.addJourney);
  const addJourneyMilestone = useUnmaskStore((s) => s.addJourneyMilestone);
  const saveMomentDraft = useUnmaskStore((s) => s.saveMomentDraft);

  const matchingRitual =
    rituals.find((r) => r.timeOfDay === cfg.defaultRitualTimeOfDay) ??
    rituals[0];

  const [step, setStep] = useState<RoutineStep>(
    initialMedia ? "media" : "choose",
  );
  const [seeAllRecent, setSeeAllRecent] = useState(false);

  // Media & editing state (Screens 01 & 02)
  const [media, setMedia] = useState(initialMedia || cfg.heroImage);
  const [mediaLabel, setMediaLabel] = useState(
    initialMediaLabel || cfg.defaultMediaLabel,
  );
  const [isVideo, setIsVideo] = useState(initialIsVideo ?? true);
  const [isPlaying, setIsPlaying] = useState(false);
  const [extraClipsCount, setExtraClipsCount] = useState(0);
  const [trimSeconds, setTrimSeconds] = useState(58);
  const [activeToolPanel, setActiveToolPanel] = useState<
    "none" | "trim" | "crop"
  >("none");
  const [cropPreset, setCropPreset] = useState<"fill" | "4:5" | "1:1">("fill");

  // Sound state
  const [selectedSoundId, setSelectedSoundId] = useState<string>(
    cfg.defaultSoundId,
  );
  const [playingSoundId, setPlayingSoundId] = useState<string | null>(null);
  const [savedSounds, setSavedSounds] = useState<Record<string, boolean>>({});
  const [seeAllSounds, setSeeAllSounds] = useState(false);

  // Unmask layer state (Screen 03)
  const defaultProduct =
    CATALOG_PRODUCTS.find((p) => p.id === "prod-ordinary-niacinamide") ??
    EMPTY_PRODUCT;
  const [productId, setProductId] = useState(defaultProduct.id);
  const [productPickerOpen, setProductPickerOpen] = useState(false);
  const [skinType, setSkinType] = useState(profile.skinType || "Combination");
  const [journeyDay, setJourneyDay] = useState("Day 14");
  const [ritualId, setRitualId] = useState(matchingRitual?.id || "");
  const [ritualPickerOpen, setRitualPickerOpen] = useState(false);
  const [noticedText, setNoticedText] = useState(cfg.defaultNoticed);
  const [addToJourney, setAddToJourney] = useState(true);

  // Style state (Screen 04)
  const [stylePanel, setStylePanel] = useState<
    "none" | "cover" | "text" | "music" | "filter" | "trim"
  >("none");
  const [headlineText, setHeadlineText] = useState(cfg.headerTitle);
  const [selectedFilterId, setSelectedFilterId] = useState<string>("original");
  const [coverFrame, setCoverFrame] = useState<string>("");

  // Publish destination state (Screen 05)
  const [publishToMoments, setPublishToMoments] = useState(true);
  const [saveToJourney, setSaveToJourney] = useState(true);
  const [shareToCircle, setShareToCircle] = useState(Boolean(initialCircleId));
  const [circleId, setCircleId] = useState(
    initialCircleId || circles[0]?.id || "circle-glow",
  );
  const [publishMenuOpen, setPublishMenuOpen] = useState(false);

  // Camera overlay & toast (Screens 01/06)
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraMode, setCameraMode] = useState<"photo" | "video">("video");
  const [cameraRecording, setCameraRecording] = useState(false);
  const [cameraFlip, setCameraFlip] = useState(0);
  const [shareToast, setShareToast] = useState<string | null>(null);

  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const recTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setSaveToJourney(addToJourney);
  }, [addToJourney]);

  useEffect(() => {
    return () => {
      if (recTimerRef.current !== null) {
        window.clearTimeout(recTimerRef.current);
      }
    };
  }, []);

  const selectedProduct =
    CATALOG_PRODUCTS.find((p) => p.id === productId) ?? defaultProduct;
  const selectedRitual =
    rituals.find((r) => r.id === ritualId) ?? matchingRitual;
  const selectedCircle = circles.find((c) => c.id === circleId) ?? circles[0];
  const selectedSound = ROUTINE_SOUNDS.find((s) => s.id === selectedSoundId);
  const activeFilter =
    FILTER_PRESETS.find((f) => f.id === selectedFilterId) ?? FILTER_PRESETS[0];

  const formatDuration = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${String(s).padStart(2, "0")}`;
  };

  const handleGalleryUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const videoFile = file.type.startsWith("video/");
    if (videoFile) {
      const url = URL.createObjectURL(file);
      setMedia(url);
      setMediaLabel(file.name);
      setIsVideo(true);
      setStep("media");
    } else {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === "string") {
          setMedia(reader.result);
          setMediaLabel(file.name);
          setIsVideo(false);
          setStep("media");
        }
      };
      reader.readAsDataURL(file);
    }
    e.target.value = "";
  };

  const handleCameraShutter = () => {
    const frames = [cfg.heroImage, imgMomentMorning, imgMomentGrwm, imgMomentStudio];
    const picked = frames[cameraFlip % frames.length];
    if (cameraMode === "photo") {
      setMedia(picked);
      setMediaLabel(`${cfg.headerTitle} camera photo`);
      setIsVideo(false);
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
      setMedia(picked);
      setMediaLabel(`${cfg.headerTitle} camera clip`);
      setIsVideo(true);
      setCameraOpen(false);
      setStep("media");
      return;
    }

    setCameraRecording(true);
    recTimerRef.current = window.setTimeout(() => {
      setCameraRecording(false);
      recTimerRef.current = null;
      setMedia(picked);
      setMediaLabel(`${cfg.headerTitle} camera clip`);
      setIsVideo(true);
      setCameraOpen(false);
      setStep("media");
    }, 1200);
  };

  const handleFinalPublish = () => {
    const finalNote = noticedText.trim() || cfg.defaultNoticed;
    const finalMedia = coverFrame || media;

    let linkedJourneyId: string | undefined;
    if (saveToJourney) {
      const existingJourney = journeys.find(
        (j) =>
          j.productId === selectedProduct.id && j.authorId === profile.id,
      );
      if (existingJourney) {
        addJourneyMilestone(
          existingJourney.id,
          journeyDay,
          finalNote,
          cfg.journeyMilestoneStatus,
          finalMedia,
        );
        linkedJourneyId = existingJourney.id;
      } else {
        linkedJourneyId = addJourney({
          title: `${selectedProduct.name} Log`,
          productId: selectedProduct.id,
          frequency: cfg.routineFrequency,
          visibility: "public",
          note: finalNote,
          ritualId: selectedRitual?.id,
        });
      }
    }

    publishMoment({
      caption: finalNote,
      momentBeat: cfg.momentBeat,
      media: finalMedia,
      productId: selectedProduct.id,
      ritualId: selectedRitual?.id,
      journeyId: linkedJourneyId,
      circleId: shareToCircle ? selectedCircle?.id : undefined,
      skinType,
      timeline: journeyDay,
      kind: "moment",
      keepOpen: true,
      skipFeed: !publishToMoments,
    });

    setStep("live");
  };

  const handleExternalShare = (platform: string) => {
    const shareUrl = `${window.location.origin}/?moment=${cfg.shareSlug}`;
    if (platform === "More" && navigator.share) {
      void navigator.share({
        title: `${headlineText} on Unmask`,
        text: noticedText,
        url: shareUrl,
      });
    } else if (navigator.clipboard) {
      void navigator.clipboard.writeText(shareUrl);
    }
    setShareToast(`Ready for ${platform} — Moment link copied`);
    window.setTimeout(() => setShareToast(null), 2600);
  };

  const handleFinishLive = (goHome = false) => {
    onClose();
    if (goHome) {
      useNavigationStore.getState().selectTab("home", { clearTabStack: true });
    }
  };

  const renderedMedia = coverFrame || media;

  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-[#FCF9F8] dark:bg-[#0D0708] text-[#111111] dark:text-[#F5F3F2] relative">
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/*,video/*"
        onChange={handleGalleryUpload}
        className="sr-only"
      />

      {/* ============================================================ */}
      {/* SCREEN 01: CHOOSE THE MOMENT (MY MORNING / MY EVENING)       */}
      {/* ============================================================ */}
      {step === "choose" ? (
        <div className="flex-1 flex flex-col overflow-y-auto no-scrollbar">
          <header className="flex items-center justify-between px-4 pt-3.5 pb-2.5 shrink-0">
            <button
              type="button"
              onClick={onBackToFormats}
              aria-label="Back to Choose a Moment"
              className="w-10 h-10 -ml-1 rounded-full flex items-center justify-center text-[#1B090C] dark:text-[#F5F3F2] hover:bg-[#F5ECEB] dark:hover:bg-[#1B1316] cursor-pointer"
            >
              <ArrowLeft size={20} />
            </button>
            <h2 className="font-editorial text-[21px] font-bold tracking-tight inline-flex items-center gap-1.5 text-[#22070B] dark:text-[#F5F3F2]">
              <span>{cfg.headerTitle}</span>
              <PeriodIcon size={18} className={cfg.iconClass} />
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

          <div className="px-4 pb-6 space-y-3.5">
            {/* Hero Routine Photo Card */}
            <div
              className={`relative aspect-[4/4.6] rounded-[26px] overflow-hidden ${cfg.heroBackdropClass} shadow-[0_12px_28px_rgba(48,12,18,0.16)]`}
            >
              <SafeImage
                src={cfg.heroImage}
                alt={`${cfg.headerTitle} skincare portrait`}
                className="w-full h-full object-cover object-top"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-[#240D08]/88 via-black/15 to-transparent"
              />
              <div className="absolute inset-x-5 bottom-5 space-y-1.5">
                <h3 className="font-editorial italic font-bold text-[36px] leading-[0.94] text-white drop-shadow-sm">
                  {cfg.heroLines[0]}
                  <br />
                  {cfg.heroLines[1]}
                </h3>
                <p className="text-[13px] font-medium text-white/95">
                  {cfg.heroSubtitle}
                </p>
                <svg
                  width="126"
                  height="12"
                  viewBox="0 0 126 12"
                  fill="none"
                  aria-hidden="true"
                  className="text-[#F4939D]"
                >
                  <path
                    d="M2 6C36 2.5 84 2.5 124 6"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                </svg>
              </div>
            </div>

            {/* Primary CTA: Choose from Gallery */}
            <button
              type="button"
              onClick={() => galleryInputRef.current?.click()}
              className="w-full min-h-[48px] rounded-full bg-gradient-to-r from-[#850C22] via-[#690719] to-[#450410] dark:from-[#8F122A] dark:to-[#690719] text-white text-[14.5px] font-semibold inline-flex items-center justify-center gap-2 shadow-sm hover:opacity-95 active:scale-[0.99] transition-all cursor-pointer"
            >
              <ImageIcon size={18} strokeWidth={2} />
              <span>Choose from Gallery</span>
            </button>

            {/* Secondary CTA: Use Camera */}
            <button
              type="button"
              onClick={() => setCameraOpen(true)}
              className="w-full min-h-[46px] rounded-full bg-[#FFFFFF] dark:bg-[#171012] border border-[#F0D9DC] dark:border-[#342228] hover:border-[#690719]/45 text-[#1B090C] dark:text-[#F5F3F2] text-[14px] font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Camera
                size={18}
                className="text-[#4A0410] dark:text-[#E78796]"
              />
              <span>Use Camera</span>
            </button>

            {/* Recent Media Section */}
            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between">
                <p className="text-[13.5px] font-bold text-[#1B090C] dark:text-[#F5F3F2]">
                  Recent media
                </p>
                <button
                  type="button"
                  onClick={() => setSeeAllRecent((v) => !v)}
                  className="text-[12.5px] font-semibold text-[#8C2B3D] dark:text-[#E78796] hover:underline cursor-pointer"
                >
                  {seeAllRecent ? "Show less" : "See All"}
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {(seeAllRecent
                  ? RECENT_MEDIA_ITEMS
                  : RECENT_MEDIA_ITEMS.slice(0, 3)
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setMedia(item.src);
                      setMediaLabel(item.label);
                      setIsVideo(item.isVideo);
                      setCoverFrame("");
                      setStep("media");
                    }}
                    className="relative aspect-[4/4.2] rounded-[14px] overflow-hidden border border-[#EAE0DF] dark:border-[#2C2023] cursor-pointer group"
                  >
                    <SafeImage
                      src={item.src}
                      alt={item.label}
                      className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-105"
                    />
                    {item.isVideo ? (
                      <div className="absolute inset-x-0 bottom-0 p-1.5 bg-gradient-to-t from-black/75 to-transparent flex items-center gap-1 text-white text-[10px] font-semibold tabular-nums">
                        <Play size={10} className="fill-current" />
                        <span>{item.duration}</span>
                      </div>
                    ) : null}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {/* ============================================================ */}
      {/* SCREEN 02: BRING YOUR ROUTINE IN (CONTENT & SOUND)           */}
      {/* ============================================================ */}
      {step === "media" ? (
        <div className="flex-1 flex flex-col overflow-hidden">
          <header className="flex items-center justify-between px-4 pt-3.5 pb-1 shrink-0">
            <button
              type="button"
              onClick={() => setStep("choose")}
              aria-label={`Back to ${cfg.headerTitle}`}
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
            <div className="text-center space-y-0.5">
              <h2 className="font-editorial text-[24px] font-bold tracking-tight text-[#22070B] dark:text-[#F5F3F2]">
                {cfg.bringInTitle}
              </h2>
              <p className="text-[12.5px] text-[#6B5B5E] dark:text-[#A8A1A2]">
                Use a video or photo you&apos;ve already created.
              </p>
            </div>

            {/* Video / Media Preview Frame */}
            <div
              className={`relative mx-auto rounded-[22px] overflow-hidden bg-[#160B0D] shadow-md transition-all ${
                cropPreset === "1:1"
                  ? "aspect-square max-w-[290px]"
                  : cropPreset === "4:5"
                    ? "aspect-[4/5] max-w-[300px]"
                    : "aspect-[4/3.7] w-full"
              }`}
            >
              <SafeImage
                src={renderedMedia}
                alt={mediaLabel}
                className={`w-full h-full object-cover ${activeFilter.filterClass}`}
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-black/15"
              />

              <button
                type="button"
                onClick={() => setIsPlaying((p) => !p)}
                aria-label={isPlaying ? "Pause clip" : "Play clip"}
                className="absolute inset-0 m-auto w-14 h-14 rounded-full bg-black/40 border border-white/65 backdrop-blur-xs text-white flex items-center justify-center hover:bg-black/55 cursor-pointer transition-colors"
              >
                {isPlaying ? (
                  <Pause size={22} className="fill-current" />
                ) : (
                  <Play size={22} className="fill-current ml-0.5" />
                )}
              </button>

              {extraClipsCount > 0 ? (
                <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-black/55 text-white text-[11px] font-semibold tabular-nums">
                  +{extraClipsCount} extra clip{extraClipsCount > 1 ? "s" : ""}
                </span>
              ) : null}

              <span className="absolute bottom-2.5 right-2.5 px-2 py-0.5 rounded-[7px] bg-black/65 text-white text-[11px] font-semibold tabular-nums">
                {isVideo ? formatDuration(trimSeconds) : "Photo"}
              </span>
            </div>

            {/* 4 Media Action Tools: Replace, Trim, Crop, Add more */}
            <div className="grid grid-cols-4 gap-2">
              <button
                type="button"
                onClick={() => galleryInputRef.current?.click()}
                className="min-h-[60px] rounded-[14px] bg-[#FFFFFF] dark:bg-[#171012] border border-[#EFE6E5] dark:border-[#2C2023] hover:border-[#690719]/40 flex flex-col items-center justify-center gap-1 text-[11.5px] font-semibold cursor-pointer"
              >
                <RefreshCw
                  size={17}
                  className="text-[#4A0410] dark:text-[#E78796]"
                />
                <span>Replace</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  setActiveToolPanel((p) => (p === "trim" ? "none" : "trim"))
                }
                className={`min-h-[60px] rounded-[14px] border flex flex-col items-center justify-center gap-1 text-[11.5px] font-semibold cursor-pointer ${
                  activeToolPanel === "trim"
                    ? "bg-[#F8EFF1] dark:bg-[#231418] border-[#690719] text-[#690719] dark:text-[#F2BDC7]"
                    : "bg-[#FFFFFF] dark:bg-[#171012] border-[#EFE6E5] dark:border-[#2C2023]"
                }`}
              >
                <Scissors
                  size={17}
                  className="text-[#4A0410] dark:text-[#E78796]"
                />
                <span>Trim</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  setActiveToolPanel((p) => (p === "crop" ? "none" : "crop"))
                }
                className={`min-h-[60px] rounded-[14px] border flex flex-col items-center justify-center gap-1 text-[11.5px] font-semibold cursor-pointer ${
                  activeToolPanel === "crop"
                    ? "bg-[#F8EFF1] dark:bg-[#231418] border-[#690719] text-[#690719] dark:text-[#F2BDC7]"
                    : "bg-[#FFFFFF] dark:bg-[#171012] border-[#EFE6E5] dark:border-[#2C2023]"
                }`}
              >
                <Crop
                  size={17}
                  className="text-[#4A0410] dark:text-[#E78796]"
                />
                <span>Crop</span>
              </button>

              <button
                type="button"
                onClick={() => setExtraClipsCount((c) => c + 1)}
                className="min-h-[60px] rounded-[14px] bg-[#FFFFFF] dark:bg-[#171012] border border-[#EFE6E5] dark:border-[#2C2023] hover:border-[#690719]/40 flex flex-col items-center justify-center gap-1 text-[11.5px] font-semibold cursor-pointer"
              >
                <Plus
                  size={17}
                  className="text-[#4A0410] dark:text-[#E78796]"
                />
                <span>Add more</span>
              </button>
            </div>

            {/* Inline Trim or Crop Drawer */}
            {activeToolPanel === "trim" ? (
              <div className="rounded-[16px] bg-[#FFFFFF] dark:bg-[#171012] border border-[#EAE0DF] dark:border-[#2C2023] p-3 space-y-2">
                <div className="flex items-center justify-between text-[12px] font-semibold">
                  <span>Clip length</span>
                  <span className="tabular-nums text-[#690719] dark:text-[#D1687A]">
                    0:00 – {formatDuration(trimSeconds)}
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

            {activeToolPanel === "crop" ? (
              <div className="rounded-[16px] bg-[#FFFFFF] dark:bg-[#171012] border border-[#EAE0DF] dark:border-[#2C2023] p-2.5 flex items-center justify-between gap-2">
                <span className="text-[12px] font-semibold pl-1">Framing</span>
                <div className="flex items-center gap-1.5">
                  {(["fill", "4:5", "1:1"] as const).map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setCropPreset(preset)}
                      className={`px-3 py-1 rounded-full text-[11.5px] font-semibold uppercase cursor-pointer ${
                        cropPreset === preset
                          ? "bg-[#690719] text-white"
                          : "bg-[#F8EFF1] dark:bg-[#231418] text-[#5B2B33] dark:text-[#C5BFC0]"
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            {/* Add Sound Card */}
            <button
              type="button"
              onClick={() => setSeeAllSounds((v) => !v)}
              className="w-full min-h-[58px] px-3.5 py-2.5 rounded-[18px] bg-[#FFFFFF] dark:bg-[#171012] border border-[#F0D9DC] dark:border-[#342228] hover:border-[#690719]/40 flex items-center gap-3 text-left cursor-pointer"
            >
              <span className="w-10 h-10 rounded-[12px] bg-[#FCEBEC] dark:bg-[#29141A] text-[#690719] dark:text-[#E78796] flex items-center justify-center shrink-0">
                <Music size={18} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[14px] font-bold text-[#1B090C] dark:text-[#F5F3F2]">
                  Add Sound
                </p>
                <p className="text-[11.5px] text-[#6B5B5E] dark:text-[#A8A1A2] truncate">
                  {selectedSound
                    ? `Selected: ${selectedSound.title} (${selectedSound.duration})`
                    : "Use Unmask sounds or your own"}
                </p>
              </div>
              <ChevronRight
                size={18}
                className="text-[#4A0410] dark:text-[#D1687A] shrink-0"
              />
            </button>

            {/* Sound Suggestions for you */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-[13px] font-bold text-[#1B090C] dark:text-[#F5F3F2]">
                  Sound suggestions for you
                </p>
                <button
                  type="button"
                  onClick={() => setSeeAllSounds((v) => !v)}
                  className="text-[12px] font-semibold text-[#8C2B3D] dark:text-[#E78796] hover:underline cursor-pointer"
                >
                  {seeAllSounds ? "Show fewer" : "See All"}
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {(seeAllSounds
                  ? ROUTINE_SOUNDS
                  : ROUTINE_SOUNDS.slice(0, 2)
                ).map((snd) => {
                  const active = selectedSoundId === snd.id;
                  const playing = playingSoundId === snd.id;
                  const saved = !!savedSounds[snd.id];
                  return (
                    <div
                      key={snd.id}
                      onClick={() => setSelectedSoundId(snd.id)}
                      className={`rounded-[16px] p-2.5 border transition-colors cursor-pointer space-y-1.5 ${
                        active
                          ? "bg-[#FDF6F7] dark:bg-[#211216] border-[#690719] dark:border-[#D1687A]"
                          : "bg-[#FFFFFF] dark:bg-[#171012] border-[#EFE6E5] dark:border-[#2C2023]"
                      }`}
                    >
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          aria-label={
                            playing
                              ? `Pause ${snd.title}`
                              : `Preview ${snd.title}`
                          }
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedSoundId(snd.id);
                            setPlayingSoundId(playing ? null : snd.id);
                          }}
                          className="w-7 h-7 rounded-full bg-[#3A020C] dark:bg-[#7A0B20] text-white flex items-center justify-center shrink-0 cursor-pointer"
                        >
                          {playing ? (
                            <Pause size={11} className="fill-current" />
                          ) : (
                            <Play size={11} className="fill-current ml-0.5" />
                          )}
                        </button>

                        {/* Mini Audio Waveform */}
                        <div className="flex-1 flex items-center gap-[2px] h-5 overflow-hidden">
                          {snd.bars.slice(0, 12).map((h, idx) => (
                            <span
                              key={idx}
                              style={{ height: `${Math.max(22, h)}%` }}
                              className={`flex-1 rounded-full transition-colors ${
                                active
                                  ? "bg-[#8C0D24] dark:bg-[#E78796]"
                                  : "bg-[#D9BDC2] dark:bg-[#493238]"
                              }`}
                            />
                          ))}
                        </div>

                        <button
                          type="button"
                          aria-label={`Save ${snd.title}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            setSavedSounds((prev) => ({
                              ...prev,
                              [snd.id]: !prev[snd.id],
                            }));
                          }}
                          className="p-1 text-[#6B5B5E] dark:text-[#A8A1A2] cursor-pointer"
                        >
                          <Bookmark
                            size={13}
                            className={
                              saved
                                ? "fill-[#690719] text-[#690719] dark:fill-[#E78796] dark:text-[#E78796]"
                                : ""
                            }
                          />
                        </button>
                      </div>
                      <div className="flex items-center justify-between gap-1 text-[11.5px]">
                        <span className="font-bold truncate">{snd.title}</span>
                        <span className="text-[#6B5B5E] dark:text-[#A8A1A2] tabular-nums shrink-0">
                          {snd.duration}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Continue -> */}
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
      {/* SCREEN 03: ADD YOUR UNMASK LAYER                             */}
      {/* ============================================================ */}
      {step === "context" ? (
        <div className="flex-1 flex flex-col overflow-hidden">
          <header className="flex items-center justify-between px-4 pt-3.5 pb-2.5 border-b border-[#EFE6E5] dark:border-[#241A1D] shrink-0">
            <button
              type="button"
              onClick={() => setStep("media")}
              aria-label={`Back to ${cfg.bringInTitle}`}
              className="w-10 h-10 -ml-1 rounded-full flex items-center justify-center text-[#1B090C] dark:text-[#F5F3F2] hover:bg-[#F5ECEB] dark:hover:bg-[#1B1316] cursor-pointer"
            >
              <ArrowLeft size={20} />
            </button>
            <h2 className="font-editorial text-[20px] font-bold tracking-tight text-[#22070B] dark:text-[#F5F3F2]">
              Add your Unmask layer
            </h2>
            <span className="w-10" />
          </header>

          <div className="flex-1 overflow-y-auto px-4 py-3.5 space-y-3.5">
            {/* Compact Top Video Thumbnail Strip */}
            <div className="relative h-[108px] rounded-[18px] overflow-hidden bg-[#1A0C0F]">
              <SafeImage
                src={renderedMedia}
                alt={mediaLabel}
                className={`w-full h-full object-cover ${activeFilter.filterClass}`}
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent"
              />
              <button
                type="button"
                onClick={() => setIsPlaying((p) => !p)}
                aria-label="Preview clip"
                className="absolute left-3 bottom-2.5 w-8 h-8 rounded-full bg-white/85 text-[#3A020C] flex items-center justify-center cursor-pointer shadow"
              >
                {isPlaying ? (
                  <Pause size={13} className="fill-current" />
                ) : (
                  <Play size={13} className="fill-current ml-0.5" />
                )}
              </button>
              <span className="absolute right-3 bottom-2.5 px-2 py-0.5 rounded-[7px] bg-black/65 text-white text-[11px] font-semibold tabular-nums">
                {isVideo ? formatDuration(trimSeconds) : "Photo"}
              </span>
            </div>

            {/* Tag Product * */}
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 text-[13px] font-bold text-[#1B090C] dark:text-[#F5F3F2]">
                <PenLine
                  size={14}
                  className="text-[#690719] dark:text-[#E78796]"
                />
                <span>Tag product</span>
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
                <div className="rounded-[16px] bg-[#FFFFFF] dark:bg-[#171012] border border-[#EAE0DF] dark:border-[#2C2023] p-2 space-y-1 max-h-[168px] overflow-y-auto">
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
                      <div className="min-w-0 flex-1">
                        <p className="text-[12.5px] font-semibold truncate">
                          {prod.brand} · {prod.name}
                        </p>
                      </div>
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

            {/* Skin Type & Journey 2-Column Pickers */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-[16px] bg-[#FFFFFF] dark:bg-[#171012] border border-[#EFE6E5] dark:border-[#2C2023] px-3 py-2 flex items-center gap-2">
                <span className="w-7 h-7 rounded-full bg-[#FCEBEC] dark:bg-[#29141A] text-[#690719] dark:text-[#E78796] flex items-center justify-center shrink-0">
                  <User size={14} />
                </span>
                <div className="min-w-0 flex-1">
                  <label className="block text-[11px] font-bold text-[#1B090C] dark:text-[#F5F3F2]">
                    Skin type
                  </label>
                  <select
                    value={skinType}
                    onChange={(e) => setSkinType(e.target.value)}
                    className="w-full bg-transparent text-[12px] text-[#6B5B5E] dark:text-[#B8B0B2] outline-none cursor-pointer"
                  >
                    {SKIN_TYPE_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="rounded-[16px] bg-[#FFFFFF] dark:bg-[#171012] border border-[#EFE6E5] dark:border-[#2C2023] px-3 py-2 flex items-center gap-2">
                <span className="w-7 h-7 rounded-[9px] bg-[#FCEBEC] dark:bg-[#29141A] text-[#690719] dark:text-[#E78796] flex items-center justify-center shrink-0">
                  <Calendar size={14} />
                </span>
                <div className="min-w-0 flex-1">
                  <label className="block text-[11px] font-bold text-[#1B090C] dark:text-[#F5F3F2]">
                    Journey
                  </label>
                  <select
                    value={journeyDay}
                    onChange={(e) => setJourneyDay(e.target.value)}
                    className="w-full bg-transparent text-[12px] text-[#6B5B5E] dark:text-[#B8B0B2] outline-none cursor-pointer tabular-nums"
                  >
                    {JOURNEY_DAY_OPTIONS.map((day) => (
                      <option key={day} value={day}>
                        {day}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Routine Selector */}
            <div className="space-y-1.5">
              <button
                type="button"
                onClick={() => setRitualPickerOpen((v) => !v)}
                className="w-full rounded-[16px] bg-[#FFFFFF] dark:bg-[#171012] border border-[#EFE6E5] dark:border-[#2C2023] px-3.5 py-2.5 flex items-center gap-3 text-left cursor-pointer hover:border-[#690719]/40"
              >
                <span
                  className={`w-8 h-8 rounded-full ${cfg.iconBadgeClass} flex items-center justify-center shrink-0`}
                >
                  <PeriodIcon size={17} className={cfg.iconClass} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[12.5px] font-bold text-[#1B090C] dark:text-[#F5F3F2]">
                    Routine
                  </p>
                  <p className="text-[12px] text-[#6B5B5E] dark:text-[#A8A1A2] truncate">
                    {selectedRitual?.title || cfg.defaultRoutineLabel}
                  </p>
                </div>
                <ChevronRight
                  size={18}
                  className="text-[#690719] dark:text-[#D1687A] shrink-0"
                />
              </button>

              {ritualPickerOpen ? (
                <div className="rounded-[14px] bg-[#FFFFFF] dark:bg-[#171012] border border-[#EAE0DF] dark:border-[#2C2023] p-1.5 space-y-1">
                  {rituals.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => {
                        setRitualId(r.id);
                        setRitualPickerOpen(false);
                      }}
                      className={`w-full px-3 py-2 rounded-[10px] text-left text-[12.5px] font-medium flex items-center justify-between cursor-pointer ${
                        r.id === ritualId
                          ? "bg-[#F8EFF1] dark:bg-[#231418] text-[#690719] dark:text-[#F2BDC7]"
                          : "hover:bg-[#FAF6F5] dark:hover:bg-[#1E1417]"
                      }`}
                    >
                      <span className="truncate">{r.title}</span>
                      {r.id === ritualId ? <Check size={14} /> : null}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>

            {/* What I noticed */}
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 text-[13px] font-bold text-[#1B090C] dark:text-[#F5F3F2]">
                <PenLine
                  size={14}
                  className="text-[#690719] dark:text-[#E78796]"
                />
                <span>What I noticed</span>
              </div>
              <div className="rounded-[16px] bg-[#FFFFFF] dark:bg-[#171012] border border-[#F0D9DC] dark:border-[#342228] p-3">
                <textarea
                  rows={2}
                  maxLength={180}
                  value={noticedText}
                  onChange={(e) => setNoticedText(e.target.value)}
                  placeholder={cfg.defaultNoticed}
                  className="w-full bg-transparent text-[13.5px] leading-snug outline-none resize-none"
                />
                <div className="flex justify-end">
                  <span className="text-[11px] text-[#6B5B5E] dark:text-[#A8A1A2] tabular-nums">
                    {noticedText.length}/180
                  </span>
                </div>
              </div>
            </div>

            {/* Add to my Journey toggle */}
            <div className="rounded-[16px] bg-[#FFFFFF] dark:bg-[#171012] border border-[#EFE6E5] dark:border-[#2C2023] px-3.5 py-2.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-8 h-8 rounded-[10px] bg-[#FCEBEC] dark:bg-[#29141A] text-[#690719] dark:text-[#E78796] flex items-center justify-center shrink-0">
                  <Bookmark size={16} />
                </span>
                <div className="min-w-0">
                  <p className="text-[13px] font-bold text-[#1B090C] dark:text-[#F5F3F2]">
                    Add to my Journey
                  </p>
                  <p className="text-[11px] text-[#6B5B5E] dark:text-[#A8A1A2] truncate">
                    Track this moment in my product journey
                  </p>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={addToJourney}
                aria-label="Add to my Journey"
                onClick={() => setAddToJourney((v) => !v)}
                className={`min-w-[46px] h-7 px-1 rounded-full flex items-center cursor-pointer transition-colors shrink-0 ${
                  addToJourney
                    ? "bg-[#690719] dark:bg-[#7A0B20] justify-end"
                    : "bg-[#E2D6D8] dark:bg-[#2C2023] justify-start"
                }`}
              >
                <span className="w-5 h-5 rounded-full bg-white shadow-xs" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => setStep("style")}
              className="w-full min-h-[48px] rounded-full bg-gradient-to-r from-[#850C22] via-[#690719] to-[#450410] dark:from-[#8F122A] dark:to-[#690719] text-white text-[14.5px] font-semibold inline-flex items-center justify-center gap-2 shadow-sm hover:opacity-95 cursor-pointer"
            >
              <span>Continue to Style</span>
              <ArrowRight size={17} />
            </button>
          </div>
        </div>
      ) : null}

      {/* ============================================================ */}
      {/* SCREEN 04: STYLE YOUR MOMENT (MAKE IT YOURS)                 */}
      {/* ============================================================ */}
      {step === "style" ? (
        <div className="flex-1 flex flex-col overflow-hidden">
          <header className="flex items-center justify-between px-4 pt-3.5 pb-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setStep("context")}
              aria-label="Back to Add your Unmask layer"
              className="w-10 h-10 -ml-1 rounded-full flex items-center justify-center text-[#1B090C] dark:text-[#F5F3F2] hover:bg-[#F5ECEB] dark:hover:bg-[#1B1316] cursor-pointer"
            >
              <ArrowLeft size={20} />
            </button>
            <h2 className="font-editorial text-[21px] font-bold tracking-tight text-[#22070B] dark:text-[#F5F3F2]">
              Make it yours
            </h2>
            <span className="w-10" />
          </header>

          <div className="flex-1 overflow-y-auto px-4 pb-5 space-y-3">
            {/* Live Styled Unmask Moment Canvas */}
            <div className="relative aspect-[9/12.2] rounded-[26px] overflow-hidden bg-[#260D09] shadow-[0_12px_30px_rgba(38,10,16,0.24)] flex flex-col justify-between p-4">
              <SafeImage
                src={renderedMedia}
                alt={headlineText}
                className={`absolute inset-0 w-full h-full object-cover object-top ${activeFilter.filterClass}`}
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-b from-black/40 via-transparent to-[#1B080A]/90"
              />

              {/* Top Canvas Overlay */}
              <div className="relative z-10 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 font-editorial italic font-bold text-[19px] text-white drop-shadow-xs">
                  <span>Unmask</span>
                  <Sparkles size={13} className="text-[#FDE047]" />
                </span>
                <div className="flex items-center gap-2">
                  {selectedSound ? (
                    <span className="px-2.5 py-1 rounded-full bg-black/45 backdrop-blur-xs text-white text-[10.5px] font-medium inline-flex items-center gap-1">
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

              {/* Bottom Unmask Layer Stickers */}
              <div className="relative z-10 space-y-2.5">
                <div className="space-y-1">
                  <h3 className="font-editorial italic font-bold text-[34px] leading-[0.94] text-white drop-shadow-sm inline-flex items-end gap-1.5">
                    <span>
                      {headlineText.split(" ").slice(0, 1).join(" ")}
                      <br />
                      {headlineText.split(" ").slice(1).join(" ") ||
                        cfg.heroLines[1]}
                    </span>
                    <PeriodIcon size={22} className={`${cfg.iconClass} mb-1`} />
                  </h3>
                  <svg
                    width="124"
                    height="10"
                    viewBox="0 0 124 10"
                    fill="none"
                    aria-hidden="true"
                    className="text-[#F4939D]"
                  >
                    <path
                      d="M2 5C36 2 84 2 122 5"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                    />
                  </svg>
                </div>

                {/* Tagged Product Card Overlay */}
                <div className="rounded-[15px] bg-[#2D1A18]/78 backdrop-blur-md border border-white/18 px-3 py-2 flex items-center gap-2.5 text-white">
                  <SafeImage
                    src={selectedProduct.heroImageUrl}
                    alt={selectedProduct.name}
                    className="w-9 h-9 rounded-[8px] object-cover shrink-0"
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

                {/* Context Pills Row */}
                <div className="grid grid-cols-3 gap-1.5 text-white text-[10.5px] font-semibold">
                  <div className="rounded-[11px] bg-[#2D1A18]/78 backdrop-blur-md border border-white/15 px-2 py-1.5 flex items-center gap-1 truncate">
                    <User size={12} className="text-[#F5B0BA] shrink-0" />
                    <span className="truncate">{skinType} Skin</span>
                  </div>
                  <div className="rounded-[11px] bg-[#2D1A18]/78 backdrop-blur-md border border-white/15 px-2 py-1.5 flex items-center gap-1 truncate tabular-nums">
                    <Calendar size={12} className="text-[#F5B0BA] shrink-0" />
                    <span className="truncate">{journeyDay}</span>
                  </div>
                  <div className="rounded-[11px] bg-[#2D1A18]/78 backdrop-blur-md border border-white/15 px-2 py-1.5 flex items-center gap-1 truncate">
                    <PeriodIcon size={12} className={`${cfg.iconClass} shrink-0`} />
                    <span className="truncate">
                      {selectedRitual?.title || cfg.defaultRoutineLabel}
                    </span>
                  </div>
                </div>

                {/* Quote Card */}
                <div className="rounded-[15px] bg-[#3B211E]/82 backdrop-blur-md border border-white/18 px-3 py-2.5 flex items-start gap-2 text-white">
                  <Quote
                    size={16}
                    className="text-[#F4A5AF] shrink-0 mt-0.5 rotate-180"
                  />
                  <p className="text-[12px] leading-snug text-white/95 line-clamp-2">
                    {noticedText || cfg.defaultNoticed} ♡
                  </p>
                </div>
              </div>
            </div>

            {/* Expandable Inline Tool Popover for Cover, Text, Music, Filter, Trim */}
            {stylePanel !== "none" ? (
              <div className="rounded-[18px] bg-[#FFFFFF] dark:bg-[#171012] border border-[#EAE0DF] dark:border-[#2C2023] p-3 space-y-2">
                {stylePanel === "filter" ? (
                  <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
                    {FILTER_PRESETS.map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setSelectedFilterId(f.id)}
                        className={`px-3 py-1.5 rounded-full text-[12px] font-semibold whitespace-nowrap cursor-pointer ${
                          selectedFilterId === f.id
                            ? "bg-[#690719] text-white"
                            : "bg-[#F8EFF1] dark:bg-[#231418] text-[#4A2229] dark:text-[#D9C8CA]"
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                ) : null}

                {stylePanel === "text" ? (
                  <div className="space-y-2">
                    <input
                      type="text"
                      value={headlineText}
                      onChange={(e) => setHeadlineText(e.target.value)}
                      placeholder={`Overlay title (e.g. ${cfg.headerTitle})`}
                      className="w-full min-h-[38px] px-3 rounded-[10px] bg-[#FAF6F5] dark:bg-[#1E1417] border border-[#EAE0DF] dark:border-[#2C2023] text-[13px] outline-none"
                    />
                    <div className="flex flex-wrap gap-1.5">
                      {cfg.headlinePresets.map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setHeadlineText(preset)}
                          className="px-2.5 py-1 rounded-full bg-[#F8EFF1] dark:bg-[#231418] text-[11.5px] font-semibold text-[#690719] dark:text-[#E78796] cursor-pointer"
                        >
                          {preset}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null}

                {stylePanel === "music" ? (
                  <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
                    {ROUTINE_SOUNDS.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setSelectedSoundId(s.id)}
                        className={`px-3 py-1.5 rounded-full text-[12px] font-semibold whitespace-nowrap cursor-pointer ${
                          selectedSoundId === s.id
                            ? "bg-[#690719] text-white"
                            : "bg-[#F8EFF1] dark:bg-[#231418] text-[#4A2229] dark:text-[#D9C8CA]"
                        }`}
                      >
                        {s.title} · {s.duration}
                      </button>
                    ))}
                  </div>
                ) : null}

                {stylePanel === "cover" ? (
                  <div className="grid grid-cols-4 gap-2">
                    {[
                      cfg.heroImage,
                      imgMomentMorning,
                      imgProdCleanser,
                      imgMomentStudio,
                    ].map((src, idx) => (
                      <button
                        key={src}
                        type="button"
                        onClick={() => setCoverFrame(src)}
                        className={`aspect-square rounded-[10px] overflow-hidden border-2 cursor-pointer ${
                          (coverFrame || media) === src
                            ? "border-[#690719]"
                            : "border-transparent"
                        }`}
                      >
                        <SafeImage
                          src={src}
                          alt={`Cover option ${idx + 1}`}
                          className="w-full h-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                ) : null}

                {stylePanel === "trim" ? (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[12px] font-semibold">
                      <span>Trim duration</span>
                      <span className="tabular-nums text-[#690719] dark:text-[#D1687A]">
                        {formatDuration(trimSeconds)}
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
              </div>
            ) : null}

            {/* 5 Style Toolbar Buttons: Cover, Text, Music, Filter, Trim */}
            <div className="grid grid-cols-5 gap-1.5">
              {(
                [
                  { id: "cover", label: "Cover", Icon: ImageIcon },
                  { id: "text", label: "Text", Icon: Type },
                  { id: "music", label: "Music", Icon: Music },
                  { id: "filter", label: "Filter", Icon: Sparkles },
                  { id: "trim", label: "Trim", Icon: Scissors },
                ] as const
              ).map(({ id, label, Icon }) => {
                const active = stylePanel === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setStylePanel(active ? "none" : id)}
                    className={`min-h-[56px] rounded-[14px] border flex flex-col items-center justify-center gap-1 text-[11px] font-semibold cursor-pointer ${
                      active
                        ? "bg-[#F8EFF1] dark:bg-[#231418] border-[#690719] text-[#690719] dark:text-[#F2BDC7]"
                        : "bg-[#FFFFFF] dark:bg-[#171012] border-[#EFE6E5] dark:border-[#2C2023]"
                    }`}
                  >
                    <Icon size={17} />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setStep("publish")}
              className="w-full min-h-[48px] rounded-full bg-gradient-to-r from-[#850C22] via-[#690719] to-[#450410] dark:from-[#8F122A] dark:to-[#690719] text-white text-[14.5px] font-semibold inline-flex items-center justify-center gap-2 shadow-sm hover:opacity-95 cursor-pointer"
            >
              <Send size={16} />
              <span>{cfg.publishCta}</span>
              <Sparkles size={15} className="text-[#FDE047]" />
            </button>
          </div>
        </div>
      ) : null}

      {/* ============================================================ */}
      {/* SCREEN 05: PUBLISH (CHOOSE DESTINATION)                      */}
      {/* ============================================================ */}
      {step === "publish" ? (
        <div className="flex-1 flex flex-col overflow-hidden relative bg-[#1D0B0E]">
          <header className="relative z-20 flex items-center justify-between px-4 pt-3.5 pb-2.5 bg-[#FCF9F8] dark:bg-[#0D0708] shrink-0">
            <button
              type="button"
              onClick={() => setStep("style")}
              aria-label="Back to Style"
              className="w-10 h-10 -ml-1 rounded-full flex items-center justify-center text-[#1B090C] dark:text-[#F5F3F2] hover:bg-[#F5ECEB] dark:hover:bg-[#1B1316] cursor-pointer"
            >
              <ArrowLeft size={20} />
            </button>
            <h2 className="font-editorial text-[21px] font-bold tracking-tight text-[#22070B] dark:text-[#F5F3F2]">
              Make it yours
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
                      title: `${headlineText} · ${selectedProduct.brand}`,
                      formatId: cfg.formatId,
                      formatLabel: cfg.headerTitle,
                      media: renderedMedia,
                      caption: noticedText,
                      productId: selectedProduct.id,
                      ritualId: selectedRitual?.id,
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

          {/* Upper Styled Preview Backdrop */}
          <div className="relative h-[44%] min-h-[210px] px-4 pt-2 bg-[#FCF9F8] dark:bg-[#0D0708]">
            <div className="relative w-full h-full rounded-t-[24px] overflow-hidden">
              <SafeImage
                src={renderedMedia}
                alt={headlineText}
                className={`w-full h-full object-cover object-top ${activeFilter.filterClass}`}
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-b from-black/35 via-transparent to-black/60"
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

          {/* Overlapping Destination Sheet */}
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
                {/* 1. Publish to Moments */}
                <button
                  type="button"
                  onClick={() => setPublishToMoments((v) => !v)}
                  className="w-full min-h-[60px] px-3.5 py-2.5 rounded-[18px] bg-[#FFFFFF] dark:bg-[#1E1417] border border-[#F0D9DC] dark:border-[#342228] flex items-center gap-3 text-left cursor-pointer"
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
                  className="w-full min-h-[60px] px-3.5 py-2.5 rounded-[18px] bg-[#FFFFFF] dark:bg-[#1E1417] border border-[#F0D9DC] dark:border-[#342228] flex items-center gap-3 text-left cursor-pointer"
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
                <div className="rounded-[18px] bg-[#FFFFFF] dark:bg-[#1E1417] border border-[#F0D9DC] dark:border-[#342228] px-3.5 py-2.5 space-y-2">
                  <button
                    type="button"
                    onClick={() => setShareToCircle((v) => !v)}
                    className="w-full flex items-center gap-3 text-left cursor-pointer"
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
              className="w-full min-h-[48px] mt-4 rounded-full bg-gradient-to-r from-[#850C22] via-[#690719] to-[#450410] dark:from-[#8F122A] dark:to-[#690719] text-white text-[14.5px] font-semibold inline-flex items-center justify-center gap-2 shadow-sm hover:opacity-95 disabled:opacity-45 cursor-pointer"
            >
              <span>{cfg.publishCta}</span>
              <Sparkles size={15} className="text-[#FDE047]" />
            </button>
          </div>
        </div>
      ) : null}

      {/* ============================================================ */}
      {/* SCREEN 06: MOMENT LIVE & SHARE EXTERNALLY                    */}
      {/* ============================================================ */}
      {step === "live" ? (
        <div className="flex-1 relative overflow-hidden bg-[#1D070B] text-white flex flex-col justify-between">
          <SafeImage
            src={renderedMedia}
            alt={`Published ${cfg.headerTitle} Moment`}
            className={`absolute inset-0 w-full h-full object-cover object-top ${activeFilter.filterClass}`}
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-b from-[#1D050A]/82 via-black/35 to-[#160408]/95"
          />

          {/* Top Close + Success Celebration */}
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
                Your Moment
                <br />
                is Live!{" "}
                <Sparkles
                  size={20}
                  className="inline text-[#FDE047] -mt-2"
                />
              </h2>
              <p className="text-[13px] text-white/85 max-w-[260px] mx-auto leading-snug">
                {cfg.liveSubtitle}
              </p>
            </div>
          </div>

          {/* Bottom Frosted External Share Card */}
          <div className="relative z-10 p-4">
            <div className="rounded-[24px] bg-[#2D1418]/72 backdrop-blur-xl border border-white/18 p-4 space-y-3.5 text-center">
              <div className="space-y-0.5">
                <h3 className="font-editorial text-[21px] font-bold text-white">
                  Also share externally?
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
      {/* CAMERA VIEWFINDER OVERLAY (FROM USE CAMERA ON SCREEN 01)     */}
      {/* ============================================================ */}
      {cameraOpen ? (
        <div className="absolute inset-0 z-40 bg-[#0A0506] text-white flex flex-col justify-between">
          <SafeImage
            src={
              [cfg.heroImage, imgMomentMorning, imgMomentGrwm, imgMomentStudio][
                cameraFlip % 4
              ]
            }
            alt={`${cfg.headerTitle} camera viewfinder`}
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
                ? `Recording ${cfg.headerTitle} Clip…`
                : cfg.cameraBadge}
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
                  cameraMode === "video"
                    ? `Record ${cfg.headerTitle} video`
                    : "Take photo"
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
