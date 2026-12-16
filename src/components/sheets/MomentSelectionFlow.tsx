import { useEffect, useRef, useState, type ChangeEvent } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  BookOpen,
  Camera,
  Check,
  ChevronRight,
  Crown,
  Folder,
  Image as ImageIcon,
  Moon,
  MoreHorizontal,
  Play,
  Sparkles,
  Sun,
  Trash2,
  UploadCloud,
  Users,
  Video,
  X,
  Zap,
} from "lucide-react";
import imgMomentGrwm from "@/assets/images/unmask_moment_grwm_1796043602284.jpg";
import imgMomentMorning from "@/assets/images/unmask_moment_morning_1796043601307.jpg";
import imgMomentStudio from "@/assets/images/unmask_moment_studio_1796043602069.jpg";
import imgProdSerum from "@/assets/images/unmask_product_serum_1796043603146.jpg";
import { GrwmMomentFlow } from "@/components/sheets/GrwmMomentFlow";
import { ProductStoryFlow } from "@/components/sheets/ProductStoryFlow";
import {
  RoutineMomentFlow,
  type RoutinePeriod,
} from "@/components/sheets/RoutineMomentFlow";
import { SafeImage } from "@/components/ui/Primitives";
import { CATALOG_PRODUCTS, MOMENT_RECENT_MEDIA } from "@/data/runtimeData";
import { useUnmaskStore } from "@/store/useUnmaskStore";
import type { MomentDraft, MomentFormatId, PulseMoment } from "@/types/unmask";

const imgCare = "/assets/search-home/categories/care.jpg";
const imgStyle = "/assets/search-home/categories/style.jpg";
const imgProgress = "/assets/journal/skin-progress-example.webp";

interface MomentFormatConfig {
  id: MomentFormatId;
  title: string;
  description: string;
  beat: string;
  kind: PulseMoment["kind"];
  image: string;
  secondaryImage?: string;
  gradientClass: string;
  iconColorClass: string;
  placeholder: string;
  Icon: typeof Sun;
}

const MOMENT_FORMATS: MomentFormatConfig[] = [
  {
    id: "my-morning",
    title: "My Morning",
    description: "Start the day with me.",
    beat: "Morning routine",
    kind: "moment",
    image: imgMomentMorning,
    gradientClass:
      "from-[#4A2515]/95 via-[#522918]/78 to-[#3B1C10]/35",
    iconColorClass: "text-[#F4C44E]",
    placeholder: "Walk us through your morning cleanse, treatment, and SPF layering...",
    Icon: Sun,
  },
  {
    id: "grwm",
    title: "GRWM",
    description: "Get ready with me.",
    beat: "GRWM",
    kind: "grwm",
    image: imgMomentGrwm,
    gradientClass:
      "from-[#470E1F]/95 via-[#551126]/80 to-[#2D0813]/30",
    iconColorClass: "text-[#FF4D6D]",
    placeholder: "Share what you're prepping with, shade choices, or skin-prep steps...",
    Icon: Sparkles,
  },
  {
    id: "my-product-story",
    title: "My Product Story",
    description:
      "Tell the story of a product — from first use to real results.",
    beat: "Product story",
    kind: "experience",
    image: imgProdSerum,
    gradientClass:
      "from-[#63192D]/95 via-[#7A2038]/78 to-[#C47E8C]/35",
    iconColorClass: "text-[#FCE7F3]",
    placeholder: "How did this product start on Day 1, and what changed over time?",
    Icon: BookOpen,
  },
  {
    id: "my-evening",
    title: "My Evening",
    description: "Wind down with me.",
    beat: "Evening routine",
    kind: "moment",
    image: imgMomentStudio,
    gradientClass:
      "from-[#330815]/95 via-[#430B1B]/80 to-[#26060F]/35",
    iconColorClass: "text-[#E9D5FF]",
    placeholder: "Share how you take the day off and calm your barrier before sleep...",
    Icon: Moon,
  },
  {
    id: "currently-using",
    title: "Currently Using",
    description: "What I'm using right now.",
    beat: "Currently using",
    kind: "experience",
    image: imgCare,
    gradientClass:
      "from-[#492914]/95 via-[#5D351B]/78 to-[#8C5B35]/30",
    iconColorClass: "text-[#FACC15]",
    placeholder: "What's on your daily shelf right now and how is it pairing?",
    Icon: Sparkles,
  },
  {
    id: "quick-experience",
    title: "Quick Experience",
    description: "A quick thought, update or first impression.",
    beat: "Skin update",
    kind: "experience",
    image: imgProgress,
    gradientClass:
      "from-[#5B2729]/95 via-[#753939]/76 to-[#B47D75]/35",
    iconColorClass: "text-[#FDE047]",
    placeholder: "Drop a fast texture note, first impression, or honest Day 3 check-in...",
    Icon: Zap,
  },
  {
    id: "just-post",
    title: "Just Post",
    description: "Share a photo or video without a format.",
    beat: "Just post",
    kind: "moment",
    image: imgStyle,
    secondaryImage: imgMomentStudio,
    gradientClass:
      "from-[#4E2335]/95 via-[#602C42]/80 to-[#8D4D66]/45",
    iconColorClass: "text-white",
    placeholder: "Say whatever you'd like about your skin, routine, or shelf today...",
    Icon: Camera,
  },
];

function formatFromBeat(beat?: string): MomentFormatConfig | null {
  if (!beat) return null;
  const lower = beat.toLowerCase();
  if (lower.includes("grwm")) return MOMENT_FORMATS[1];
  if (lower.includes("product story")) return MOMENT_FORMATS[2];
  if (lower.includes("evening")) return MOMENT_FORMATS[3];
  if (lower.includes("skin update") || lower.includes("experience")) {
    return MOMENT_FORMATS[5];
  }
  if (lower.includes("morning")) return MOMENT_FORMATS[0];
  return null;
}

export function MomentSelectionFlow() {
  const open = useUnmaskStore((s) => s.momentComposerOpen);
  const initialBeat = useUnmaskStore((s) => s.momentComposerInitialBeat);
  const initialCircleId = useUnmaskStore((s) => s.momentComposerInitialCircleId);
  const close = useUnmaskStore((s) => s.closeMomentComposer);
  const publishMoment = useUnmaskStore((s) => s.publishMoment);
  const saveMomentDraft = useUnmaskStore((s) => s.saveMomentDraft);
  const deleteMomentDraft = useUnmaskStore((s) => s.deleteMomentDraft);
  const setNotificationsOpen = useUnmaskStore((s) => s.setNotificationsOpen);

  const profile = useUnmaskStore((s) => s.profile);
  const routines = useUnmaskStore((s) => s.routines);
  const journeys = useUnmaskStore((s) => s.journeys);
  const circles = useUnmaskStore((s) => s.circles);
  const momentDrafts = useUnmaskStore((s) => s.momentDrafts);
  const unreadCount = useUnmaskStore((s) => s.unreadCount);

  const [step, setStep] = useState<
    "studio" | "formats" | "compose" | "routine" | "grwm" | "product-story"
  >("studio");
  const [routinePeriod, setRoutinePeriod] = useState<RoutinePeriod>("morning");
  const [audienceScope, setAudienceScope] = useState<"everyone" | "creators">("everyone");
  const [selectedFormat, setSelectedFormat] = useState<MomentFormatConfig | null>(null);
  const [highlightedFormatId, setHighlightedFormatId] = useState<MomentFormatId | null>(null);
  const [selectedMedia, setSelectedMedia] = useState<string>("");
  const [selectedMediaLabel, setSelectedMediaLabel] = useState<string>("");
  const [selectedIsVideo, setSelectedIsVideo] = useState(false);

  const [uploadSheetOpen, setUploadSheetOpen] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [draftsOpen, setDraftsOpen] = useState(false);
  const [formatsMenuOpen, setFormatsMenuOpen] = useState(false);
  const [activeDraftId, setActiveDraftId] = useState<string | undefined>(undefined);

  // Camera state
  const [cameraMode, setCameraMode] = useState<"photo" | "video">("video");
  const [cameraRecording, setCameraRecording] = useState(false);
  const [cameraIndex, setCameraIndex] = useState(0);

  // Compose details state
  const [caption, setCaption] = useState("");
  const [productId, setProductId] = useState("");
  const [routineId, setRoutineId] = useState("");
  const [journeyId, setJourneyId] = useState("");
  const [circleId, setCircleId] = useState("");
  const [skinType, setSkinType] = useState(profile.skinType || "Combination");
  const [timeline, setTimeline] = useState("Day 1");

  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const cameraFileInputRef = useRef<HTMLInputElement | null>(null);
  const recTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!open) return;
    const lowerBeat = initialBeat?.toLowerCase() ?? "";
    const isDirectMorning = lowerBeat.includes("morning");
    const isDirectEvening = lowerBeat.includes("evening");
    const isDirectGrwm = lowerBeat.includes("grwm");
    const isDirectProductStory = lowerBeat.includes("product story");
    const isDirectRoutine = isDirectMorning || isDirectEvening;

    setStep(
      isDirectGrwm
        ? "grwm"
        : isDirectProductStory
          ? "product-story"
          : isDirectRoutine
            ? "routine"
            : "studio",
    );
    setRoutinePeriod(isDirectEvening ? "evening" : "morning");
    setAudienceScope("everyone");
    setSelectedFormat(
      isDirectGrwm
        ? MOMENT_FORMATS[1]
        : isDirectProductStory
          ? MOMENT_FORMATS[2]
          : isDirectMorning
            ? MOMENT_FORMATS[0]
            : isDirectEvening
              ? MOMENT_FORMATS[3]
              : null,
    );
    setHighlightedFormatId(formatFromBeat(initialBeat)?.id ?? null);
    setSelectedMedia("");
    setSelectedMediaLabel("");
    setSelectedIsVideo(false);
    setUploadSheetOpen(false);
    setCameraOpen(false);
    setDraftsOpen(false);
    setFormatsMenuOpen(false);
    setActiveDraftId(undefined);
    setCameraRecording(false);
    setCaption("");
    setProductId("");
    setRoutineId("");
    setJourneyId("");
    setCircleId(initialCircleId || "");
    setSkinType(profile.skinType || "Combination");
    setTimeline("Day 1");
  }, [open, initialBeat, initialCircleId, profile.skinType]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (cameraOpen) {
          setCameraOpen(false);
        } else if (draftsOpen) {
          setDraftsOpen(false);
        } else if (uploadSheetOpen) {
          setUploadSheetOpen(false);
        } else {
          close();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, uploadSheetOpen, cameraOpen, draftsOpen, close]);

  useEffect(() => {
    return () => {
      if (recTimerRef.current !== null) {
        window.clearTimeout(recTimerRef.current);
      }
    };
  }, []);

  if (!open) return null;

  const completeMediaSelection = (
    mediaUrl: string,
    label: string,
    isVideo = false,
  ) => {
    setSelectedMedia(mediaUrl);
    setSelectedMediaLabel(label);
    setSelectedIsVideo(isVideo);
    setUploadSheetOpen(false);
    setCameraOpen(false);
    setDraftsOpen(false);

    if (selectedFormat?.id === "grwm") {
      setStep("grwm");
    } else if (selectedFormat?.id === "my-product-story") {
      setStep("product-story");
    } else if (
      selectedFormat?.id === "my-morning" ||
      selectedFormat?.id === "my-evening"
    ) {
      setRoutinePeriod(
        selectedFormat.id === "my-evening" ? "evening" : "morning",
      );
      setStep("routine");
    } else if (selectedFormat) {
      setStep("compose");
    } else {
      setStep("formats");
    }
  };

  const handleFilePicked = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const isVideo = file.type.startsWith("video/");
    if (isVideo) {
      const objectUrl = URL.createObjectURL(file);
      completeMediaSelection(objectUrl, file.name, true);
    } else {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === "string") {
          completeMediaSelection(reader.result, file.name, false);
        }
      };
      reader.readAsDataURL(file);
    }
    e.target.value = "";
  };

  const handleCameraShutter = () => {
    const previewFrames = [imgMomentMorning, imgMomentGrwm, imgMomentStudio];
    const captured = previewFrames[cameraIndex % previewFrames.length];

    if (cameraMode === "photo") {
      completeMediaSelection(captured, "Captured photo", false);
      return;
    }

    if (cameraRecording) {
      if (recTimerRef.current !== null) {
        window.clearTimeout(recTimerRef.current);
        recTimerRef.current = null;
      }
      setCameraRecording(false);
      completeMediaSelection(captured, "Recorded video clip (0:14)", true);
      return;
    }

    setCameraRecording(true);
    recTimerRef.current = window.setTimeout(() => {
      setCameraRecording(false);
      recTimerRef.current = null;
      completeMediaSelection(captured, "Recorded video clip (0:15)", true);
    }, 1300);
  };

  const handleSelectFormat = (fmt: MomentFormatConfig) => {
    setSelectedFormat(fmt);
    setFormatsMenuOpen(false);
    if (fmt.id === "grwm") {
      setStep("grwm");
      return;
    }
    if (fmt.id === "my-product-story") {
      setStep("product-story");
      return;
    }
    if (fmt.id === "my-morning" || fmt.id === "my-evening") {
      setRoutinePeriod(fmt.id === "my-evening" ? "evening" : "morning");
      setStep("routine");
      return;
    }
    if (selectedMedia) {
      setStep("compose");
    } else {
      setUploadSheetOpen(true);
    }
  };

  const handleLoadDraft = (draft: MomentDraft) => {
    const fmt =
      MOMENT_FORMATS.find((f) => f.id === draft.formatId) ?? MOMENT_FORMATS[0];
    setSelectedFormat(fmt);
    setSelectedMedia(draft.media);
    setSelectedMediaLabel(draft.title);
    setSelectedIsVideo(false);
    setCaption(draft.caption);
    setProductId(draft.productId || "");
    setRoutineId(draft.routineId || "");
    setCircleId(draft.circleId || initialCircleId || "");
    setActiveDraftId(draft.id);
    setDraftsOpen(false);
    setStep("compose");
  };

  const handleSaveDraft = () => {
    const fmt = selectedFormat ?? MOMENT_FORMATS[0];
    saveMomentDraft({
      id: activeDraftId,
      title: caption.trim().slice(0, 38) || `${fmt.title} Draft`,
      formatId: fmt.id,
      formatLabel: fmt.title,
      media: selectedMedia || fmt.image,
      caption: caption.trim() || `${fmt.title} update in progress.`,
      productId: productId || undefined,
      routineId: routineId || undefined,
      circleId: circleId || undefined,
    });
  };

  const handlePublish = (e: React.FormEvent) => {
    e.preventDefault();
    if (!caption.trim()) return;
    const fmt = selectedFormat ?? MOMENT_FORMATS[0];
    publishMoment({
      caption: caption.trim(),
      momentBeat: fmt.beat,
      media: selectedMedia || fmt.image,
      productId: productId || undefined,
      routineId: routineId || undefined,
      journeyId: journeyId || undefined,
      circleId: circleId || undefined,
      skinType: skinType.trim() || "Combination",
      timeline: timeline.trim() || "Day 1",
      kind: fmt.kind,
      draftId: activeDraftId,
    });
  };

  const activeCircle = circles.find((c) => c.id === circleId);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-[3px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Create a Moment"
      onClick={close}
    >
      {/* Hidden native inputs for Gallery & Mobile Camera */}
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/*,video/*"
        onChange={handleFilePicked}
        className="sr-only"
      />
      <input
        ref={cameraFileInputRef}
        type="file"
        accept="image/*,video/*"
        capture="environment"
        onChange={handleFilePicked}
        className="sr-only"
      />

      <div
        onClick={(e) => e.stopPropagation()}
        className={`relative w-full h-[100dvh] ${
          step === "routine" || step === "grwm" || step === "product-story"
            ? "sm:h-[min(780px,90vh)]"
            : "sm:h-auto sm:max-h-[90vh]"
        } sm:max-w-[440px] sm:rounded-[30px] overflow-hidden bg-[#FCF9F8] dark:bg-[#0D0708] text-[#111111] dark:text-[#F5F3F2] border-0 sm:border sm:border-[#EAE0DF] dark:sm:border-[#261C1F] shadow-2xl flex flex-col`}
      >
        {/* ============================================================ */}
        {/* FLOW 9a: UNIFIED ROUTINE MOMENT FLOW (MORNING & EVENING)     */}
        {/* ============================================================ */}
        {step === "routine" ? (
          <RoutineMomentFlow
            key={routinePeriod}
            routinePeriod={routinePeriod}
            initialMedia={selectedMedia || undefined}
            initialMediaLabel={selectedMediaLabel || undefined}
            initialIsVideo={selectedMedia ? selectedIsVideo : undefined}
            initialCircleId={initialCircleId}
            onBackToFormats={() => {
              setSelectedFormat(null);
              setStep("formats");
            }}
            onClose={close}
          />
        ) : null}

        {/* ============================================================ */}
        {/* FLOW 9c: GRWM (GET READY WITH ME) FLOW                       */}
        {/* ============================================================ */}
        {step === "grwm" ? (
          <GrwmMomentFlow
            initialMedia={selectedMedia || undefined}
            initialCircleId={initialCircleId}
            onBackToFormats={() => {
              setSelectedFormat(null);
              setStep("formats");
            }}
            onClose={close}
          />
        ) : null}

        {/* ============================================================ */}
        {/* FLOW 9d: MY PRODUCT STORY FLOW                               */}
        {/* ============================================================ */}
        {step === "product-story" ? (
          <ProductStoryFlow
            initialMedia={selectedMedia || undefined}
            initialMediaLabel={selectedMediaLabel || undefined}
            initialIsVideo={selectedMedia ? selectedIsVideo : undefined}
            initialCircleId={initialCircleId}
            onBackToFormats={() => {
              setSelectedFormat(null);
              setStep("formats");
            }}
            onClose={close}
          />
        ) : null}

        {/* ============================================================ */}
        {/* SCREEN 01: ENTER THE MOMENT STUDIO                           */}
        {/* ============================================================ */}
        {step === "studio" ? (
          <div className="flex-1 overflow-y-auto no-scrollbar flex flex-col">
            {/* Top Bar: Unmask + Sparkle + Bell + Close */}
            <header className="flex items-center justify-between px-4 pt-3.5 pb-2 bg-[#FAF1EE]/90 dark:bg-[#160C0E]/90 backdrop-blur-sm">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={close}
                  aria-label="Close Moment Studio"
                  className="w-10 h-10 -ml-2 rounded-full flex items-center justify-center text-[#3A020C] dark:text-[#F5F3F2] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                >
                  <X size={20} />
                </button>
                <span className="inline-flex items-center gap-1 select-none">
                  <span className="font-editorial italic font-bold text-[22px] tracking-tight text-[#3F0410] dark:text-[#F5F3F2] leading-none">
                    Unmask
                  </span>
                  <Sparkles
                    size={14}
                    className="text-[#E06C61] dark:text-[#F28C82] -mt-2"
                  />
                </span>
              </div>

              <button
                type="button"
                onClick={() => {
                  close();
                  setNotificationsOpen(true);
                }}
                aria-label="Notifications"
                className="relative w-10 h-10 -mr-1 rounded-full flex items-center justify-center text-[#3A020C] dark:text-[#F5F3F2] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
              >
                <Bell size={20} strokeWidth={1.85} />
                {unreadCount > 0 ? (
                  <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-[#B31D38] ring-2 ring-[#FAF1EE] dark:ring-[#160C0E]" />
                ) : null}
              </button>
            </header>

            {/* Editorial Hero Banner */}
            <section className="relative overflow-hidden bg-gradient-to-b from-[#FAF1EE] via-[#F7E9E6] to-[#FCF9F8] dark:from-[#160C0E] dark:via-[#1C0E12] dark:to-[#0D0708] px-5 pt-2 pb-4">
              {/* Right Portrait Photo */}
              <div className="absolute top-0 right-0 bottom-0 w-[62%] pointer-events-none">
                <SafeImage
                  src={imgMomentMorning}
                  alt="Creator applying daily cream"
                  className="w-full h-full object-cover object-top opacity-95 dark:opacity-80"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-r from-[#FAF1EE] via-[#FAF1EE]/75 to-transparent dark:from-[#160C0E] dark:via-[#160C0E]/75"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#FCF9F8] via-[#FCF9F8]/60 to-transparent dark:from-[#0D0708] dark:via-[#0D0708]/60"
                />
              </div>

              {/* Left Editorial Copy */}
              <div className="relative z-10 max-w-[235px] pt-2 pb-4 space-y-2.5">
                {activeCircle ? (
                  <p className="text-[11.5px] font-semibold text-[#8C2B3D] dark:text-[#E78796] truncate">
                    Sharing to {activeCircle.name}
                  </p>
                ) : null}
                <h1 className="font-editorial text-[36px] sm:text-[38px] leading-[0.96] tracking-tight text-[#3A020C] dark:text-[#F5F3F2]">
                  <span className="italic font-bold block">Create a</span>
                  <span className="font-bold block">Moment</span>
                </h1>
                <div className="space-y-1 pt-0.5">
                  <p className="text-[13.5px] font-medium text-[#4A2229] dark:text-[#D9C8CA] leading-snug">
                    What are you Unmasking
                    <br />
                    today?
                  </p>
                  {/* Hand-drawn rose swash */}
                  <svg
                    width="124"
                    height="14"
                    viewBox="0 0 124 14"
                    fill="none"
                    aria-hidden="true"
                    className="text-[#EB8C92] dark:text-[#D1687A]"
                  >
                    <path
                      d="M2 8.5C28 4.2 76 2.2 120 4.8"
                      stroke="currentColor"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                    />
                    <path
                      d="M14 11.8C44 8.6 82 8.2 110 10.2"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      opacity="0.7"
                    />
                  </svg>
                </div>
              </div>

              {/* Audience Selector Pills: For everyone | Creators & users */}
              <div className="relative z-10 grid grid-cols-2 gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setAudienceScope("everyone")}
                  className={`min-h-[42px] px-3 rounded-full text-[12.5px] font-semibold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-xs whitespace-nowrap ${
                    audienceScope === "everyone"
                      ? "bg-[#FFFFFF] dark:bg-[#231418] text-[#3A020C] dark:text-[#F5F3F2] border border-[#690719]/35 dark:border-[#D1687A]/50"
                      : "bg-[#FFFFFF]/82 dark:bg-[#181012]/85 text-[#5A3E42] dark:text-[#B8B0B2] border border-[#EAE0DF] dark:border-[#2C2023]"
                  }`}
                >
                  <Users
                    size={15}
                    className="text-[#690719] dark:text-[#D1687A] shrink-0"
                  />
                  <span>For everyone</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAudienceScope("creators")}
                  className={`min-h-[42px] px-3 rounded-full text-[12.5px] font-semibold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-xs whitespace-nowrap ${
                    audienceScope === "creators"
                      ? "bg-[#FFFFFF] dark:bg-[#231418] text-[#3A020C] dark:text-[#F5F3F2] border border-[#690719]/35 dark:border-[#D1687A]/50"
                      : "bg-[#FFFFFF]/82 dark:bg-[#181012]/85 text-[#5A3E42] dark:text-[#B8B0B2] border border-[#EAE0DF] dark:border-[#2C2023]"
                  }`}
                >
                  <Crown
                    size={15}
                    className="text-[#690719] dark:text-[#D1687A] shrink-0"
                  />
                  <span>Creators &amp; users</span>
                </button>
              </div>
            </section>

            {/* Studio Body Cards */}
            <div className="px-4 pb-6 pt-1 space-y-3 flex-1">
              {/* Primary Wine Card: Upload from your phone */}
              <div className="rounded-[24px] bg-gradient-to-br from-[#6A081A] via-[#530513] to-[#2B030A] p-4 shadow-[0_12px_28px_rgba(74,4,16,0.28)] space-y-4 overflow-hidden relative">
                <div className="flex items-center justify-between gap-3">
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="w-9 h-9 rounded-[11px] bg-white/12 flex items-center justify-center text-white">
                      <UploadCloud size={20} strokeWidth={1.9} />
                    </div>
                    <h2 className="font-editorial text-[21px] font-bold text-white leading-tight pt-0.5">
                      Upload from
                      <br />
                      your phone
                    </h2>
                    <p className="text-[12px] text-white/80 leading-snug max-w-[175px]">
                      Use a video or photo you&apos;ve already created.
                    </p>
                  </div>

                  {/* Stacked Tilted Preview Thumbnails */}
                  <button
                    type="button"
                    onClick={() => setUploadSheetOpen(true)}
                    aria-label="Open phone gallery picker"
                    className="relative w-[132px] h-[116px] shrink-0 cursor-pointer group"
                  >
                    <div className="absolute right-0 top-1.5 w-[86px] h-[102px] rounded-[14px] overflow-hidden border border-white/25 rotate-[8deg] opacity-80 transition-transform group-hover:rotate-[11deg]">
                      <SafeImage
                        src={imgCare}
                        alt="Recent shelf preview"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="absolute left-2 top-0.5 w-[92px] h-[108px] rounded-[15px] overflow-hidden border-2 border-white/85 -rotate-[4deg] shadow-lg transition-transform group-hover:scale-[1.03]">
                      <SafeImage
                        src={imgMomentMorning}
                        alt="Recent moment clip"
                        className="w-full h-full object-cover"
                      />
                      <span
                        aria-hidden="true"
                        className="absolute inset-0 bg-black/15 flex items-center justify-center"
                      >
                        <span className="w-9 h-9 rounded-full bg-white/85 text-[#4A0410] flex items-center justify-center shadow-md">
                          <Play size={15} className="fill-current ml-0.5" />
                        </span>
                      </span>
                    </div>
                  </button>
                </div>

                {/* Inner Frosted Pill CTA: Choose from Gallery -> */}
                <button
                  type="button"
                  onClick={() => setUploadSheetOpen(true)}
                  className="w-full min-h-[46px] rounded-full bg-gradient-to-b from-[#FFFFFF] to-[#F7ECEA] text-[#3A020C] text-[14px] font-bold inline-flex items-center justify-center gap-2 shadow-sm hover:brightness-98 active:scale-[0.99] transition-all cursor-pointer"
                >
                  <span>Choose from Gallery</span>
                  <ArrowRight size={16} strokeWidth={2.3} />
                </button>
              </div>

              {/* Camera Row */}
              <button
                type="button"
                onClick={() => setCameraOpen(true)}
                className="w-full min-h-[68px] px-4 py-3 rounded-[20px] bg-[#FFFFFF] dark:bg-[#171012] border border-[#EFE6E5] dark:border-[#261C1F] hover:border-[#690719]/35 flex items-center gap-3.5 text-left transition-colors cursor-pointer shadow-[0_2px_8px_rgba(0,0,0,0.02)]"
              >
                <span className="w-10 h-10 rounded-[12px] bg-[#FAF2F2] dark:bg-[#231418] text-[#4A0410] dark:text-[#E78796] flex items-center justify-center shrink-0">
                  <Camera size={20} strokeWidth={1.85} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[15px] font-bold text-[#1B090C] dark:text-[#F5F3F2]">
                    Camera
                  </p>
                  <p className="text-[12px] text-[#6B5B5E] dark:text-[#A8A1A2] truncate">
                    Record a new video or take a photo
                  </p>
                </div>
                <ChevronRight
                  size={18}
                  className="text-[#4A0410] dark:text-[#D1687A] shrink-0"
                />
              </button>

              {/* Drafts Row */}
              <button
                type="button"
                onClick={() => setDraftsOpen(true)}
                className="w-full min-h-[62px] px-4 py-3 rounded-[20px] bg-[#FFFFFF] dark:bg-[#171012] border border-[#EFE6E5] dark:border-[#261C1F] hover:border-[#690719]/35 flex items-center gap-3.5 text-left transition-colors cursor-pointer shadow-[0_2px_8px_rgba(0,0,0,0.02)]"
              >
                <span className="w-10 h-10 rounded-[12px] bg-[#FAF2F2] dark:bg-[#231418] text-[#4A0410] dark:text-[#E78796] flex items-center justify-center shrink-0">
                  <Folder size={20} strokeWidth={1.85} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[15px] font-bold text-[#1B090C] dark:text-[#F5F3F2]">
                    Drafts
                  </p>
                </div>
                <span className="min-w-[26px] h-[26px] px-2 rounded-full bg-[#F4E1E4] dark:bg-[#2C181E] text-[#690719] dark:text-[#F2BDC7] text-[12px] font-bold inline-flex items-center justify-center tabular-nums">
                  {momentDrafts.length}
                </span>
                <ChevronRight
                  size={18}
                  className="text-[#4A0410] dark:text-[#D1687A] shrink-0"
                />
              </button>

              {/* Explore Moment Formats CTA (Routes cleanly to Screen 02 & 04) */}
              <button
                type="button"
                onClick={() => setStep("formats")}
                className="w-full min-h-[54px] px-4 py-3 rounded-[20px] bg-[#F7ECEA] dark:bg-[#1E1316] border border-[#EBD6D8] dark:border-[#342026] hover:border-[#690719]/45 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-9 h-9 rounded-full bg-[#690719] dark:bg-[#7A0B20] text-white flex items-center justify-center shrink-0">
                    <Sparkles size={16} />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[14px] font-bold text-[#3A020C] dark:text-[#F5F3F2] truncate">
                      Explore Moment Formats
                    </p>
                    <p className="text-[11.5px] text-[#6E4950] dark:text-[#A8A1A2] truncate">
                      My Morning, GRWM, Product Story &amp; 4 more
                    </p>
                  </div>
                </div>
                <ArrowRight
                  size={17}
                  className="text-[#690719] dark:text-[#D1687A] shrink-0"
                />
              </button>
            </div>
          </div>
        ) : null}

        {/* ============================================================ */}
        {/* SCREEN 02 & 04: CHOOSE A MOMENT (ALL 7 MOMENT FORMATS)       */}
        {/* ============================================================ */}
        {step === "formats" ? (
          <div className="flex-1 flex flex-col overflow-hidden bg-[#FCF9F8] dark:bg-[#0D0708]">
            <header className="relative flex items-center justify-between px-4 pt-3.5 pb-3 border-b border-[#EFE6E5] dark:border-[#241A1D] shrink-0">
              <button
                type="button"
                onClick={() => {
                  setFormatsMenuOpen(false);
                  setStep("studio");
                }}
                aria-label="Back to Moment Studio"
                className="w-10 h-10 -ml-1 rounded-full flex items-center justify-center text-[#1B090C] dark:text-[#F5F3F2] hover:bg-[#F5ECEB] dark:hover:bg-[#1B1316] cursor-pointer"
              >
                <ArrowLeft size={20} />
              </button>
              <h2 className="font-editorial text-[20px] font-bold tracking-tight text-[#1B090C] dark:text-[#F5F3F2]">
                Choose a Moment
              </h2>
              <button
                type="button"
                onClick={() => setFormatsMenuOpen((v) => !v)}
                aria-label="Moment format options"
                className="w-10 h-10 -mr-1 rounded-full flex items-center justify-center text-[#1B090C] dark:text-[#F5F3F2] hover:bg-[#F5ECEB] dark:hover:bg-[#1B1316] cursor-pointer"
              >
                <MoreHorizontal size={20} />
              </button>

              {formatsMenuOpen ? (
                <div className="absolute right-4 top-14 z-20 w-52 rounded-[16px] bg-white dark:bg-[#1B1316] border border-[#EAE0DF] dark:border-[#2C2023] shadow-xl py-1.5 text-[13px]">
                  <button
                    type="button"
                    onClick={() => {
                      setFormatsMenuOpen(false);
                      setUploadSheetOpen(true);
                    }}
                    className="w-full px-3.5 py-2.5 text-left hover:bg-[#FAF2F2] dark:hover:bg-[#241A1D] cursor-pointer"
                  >
                    Upload media first
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setFormatsMenuOpen(false);
                      setDraftsOpen(true);
                    }}
                    className="w-full px-3.5 py-2.5 text-left hover:bg-[#FAF2F2] dark:hover:bg-[#241A1D] cursor-pointer"
                  >
                    Open drafts ({momentDrafts.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setFormatsMenuOpen(false);
                      setSelectedMedia("");
                      setSelectedFormat(null);
                      setStep("studio");
                    }}
                    className="w-full px-3.5 py-2.5 text-left text-[#8C2B3D] dark:text-[#D1687A] hover:bg-[#FAF2F2] dark:hover:bg-[#241A1D] cursor-pointer"
                  >
                    Reset selection
                  </button>
                </div>
              ) : null}
            </header>

            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3.5">
              {/* Attached media pill when returning from Screen 03 Upload */}
              {selectedMedia ? (
                <div className="rounded-[16px] bg-[#FFFFFF] dark:bg-[#181012] border border-[#EAE0DF] dark:border-[#2C2023] p-2.5 flex items-center gap-3">
                  <div className="w-11 h-11 rounded-[10px] overflow-hidden shrink-0 relative bg-black">
                    <SafeImage
                      src={selectedMedia}
                      alt={selectedMediaLabel || "Selected media"}
                      className="w-full h-full object-cover"
                    />
                    {selectedIsVideo ? (
                      <span className="absolute inset-0 bg-black/25 flex items-center justify-center text-white">
                        <Play size={12} className="fill-current" />
                      </span>
                    ) : null}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[12.5px] font-bold text-[#1B090C] dark:text-[#F5F3F2] truncate">
                      Media ready · Pick a format below
                    </p>
                    <p className="text-[11px] text-[#6B5B5E] dark:text-[#A8A1A2] truncate">
                      {selectedMediaLabel || "Selected from your library"}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setUploadSheetOpen(true)}
                    className="min-h-[34px] px-3 rounded-full bg-[#FAF2F2] dark:bg-[#241A1D] text-[12px] font-semibold text-[#690719] dark:text-[#D1687A] cursor-pointer shrink-0"
                  >
                    Change
                  </button>
                </div>
              ) : null}

              {/* All 7 Moment Format Photo Banner Cards */}
              {MOMENT_FORMATS.map((fmt) => {
                const { Icon } = fmt;
                const isPreselected =
                  selectedFormat?.id === fmt.id || highlightedFormatId === fmt.id;
                return (
                  <button
                    key={fmt.id}
                    type="button"
                    onClick={() => handleSelectFormat(fmt)}
                    className={`relative w-full min-h-[136px] rounded-[24px] overflow-hidden text-left group cursor-pointer shadow-[0_6px_18px_rgba(40,6,14,0.12)] transition-transform duration-150 active:scale-[0.99] ${
                      isPreselected
                        ? "ring-2 ring-[#690719] dark:ring-[#D1687A] ring-offset-2 ring-offset-[#FCF9F8] dark:ring-offset-[#0D0708]"
                        : ""
                    }`}
                  >
                    {/* Right/Full Background Photo */}
                    <SafeImage
                      src={fmt.image}
                      alt={fmt.title}
                      className="absolute inset-0 w-full h-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.03]"
                    />

                    {/* Custom Gradient Scrim for 4.5:1 Legibility */}
                    <div
                      aria-hidden="true"
                      className={`absolute inset-0 bg-gradient-to-r ${fmt.gradientClass}`}
                    />

                    {/* Special stacked media card flourish on "Just Post" (matching Screen 04) */}
                    {fmt.id === "just-post" ? (
                      <div
                        aria-hidden="true"
                        className="absolute right-10 top-1/2 -translate-y-1/2 w-[104px] h-[94px] pointer-events-none"
                      >
                        <div className="absolute right-0 top-1 w-[74px] h-[86px] rounded-[14px] overflow-hidden border border-white/40 rotate-[7deg] opacity-90 shadow-md">
                          <SafeImage
                            src={fmt.secondaryImage || fmt.image}
                            alt=""
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="absolute left-0 top-0 w-[80px] h-[90px] rounded-[14px] overflow-hidden border-2 border-white/85 -rotate-[5deg] shadow-lg">
                          <SafeImage
                            src={fmt.image}
                            alt=""
                            className="w-full h-full object-cover"
                          />
                          <span className="absolute inset-0 bg-black/15 flex items-center justify-center">
                            <span className="w-7 h-7 rounded-full bg-white/85 text-[#4E2335] flex items-center justify-center">
                              <Play size={12} className="fill-current ml-0.5" />
                            </span>
                          </span>
                        </div>
                      </div>
                    ) : null}

                    {/* Card Text Content */}
                    <div className="relative z-10 p-5 pr-16 flex flex-col justify-center min-h-[136px] space-y-1.5">
                      <div className="flex items-center gap-2">
                        <Icon
                          size={22}
                          strokeWidth={2}
                          className={`${fmt.iconColorClass} shrink-0 drop-shadow-xs`}
                        />
                        <h3 className="text-[20px] sm:text-[21px] font-bold tracking-tight text-white leading-tight">
                          {fmt.title}
                        </h3>
                      </div>
                      <p className="text-[13px] text-white/90 leading-snug max-w-[235px]">
                        {fmt.description}
                      </p>
                    </div>

                    {/* Bottom-Right Circular Chevron Button */}
                    <span
                      aria-hidden="true"
                      className="absolute right-3.5 bottom-3.5 z-10 w-8 h-8 rounded-full bg-black/45 border border-white/25 text-white flex items-center justify-center group-hover:bg-[#690719] transition-colors"
                    >
                      <ChevronRight size={17} />
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}

        {/* ============================================================ */}
        {/* FINAL STEP: BRING YOUR MOMENT TO LIFE (COMPOSE & PUBLISH)    */}
        {/* ============================================================ */}
        {step === "compose" ? (
          <div className="flex-1 flex flex-col overflow-hidden bg-[#FCF9F8] dark:bg-[#0D0708]">
            <header className="flex items-center justify-between px-4 pt-3.5 pb-3 border-b border-[#EFE6E5] dark:border-[#241A1D] shrink-0">
              <button
                type="button"
                onClick={() => setStep("formats")}
                aria-label="Back to Choose a Moment"
                className="w-10 h-10 -ml-1 rounded-full flex items-center justify-center text-[#1B090C] dark:text-[#F5F3F2] hover:bg-[#F5ECEB] dark:hover:bg-[#1B1316] cursor-pointer"
              >
                <ArrowLeft size={20} />
              </button>
              <div className="text-center min-w-0">
                <p className="text-[11px] font-semibold text-[#690719] dark:text-[#D1687A] truncate">
                  {selectedFormat?.title ?? "Moment"}
                </p>
                <h2 className="font-editorial text-[18px] font-bold leading-tight truncate">
                  Bring It to Life
                </h2>
              </div>
              <button
                type="button"
                onClick={handleSaveDraft}
                className="min-h-[34px] px-3 rounded-full bg-[#F5ECEB] dark:bg-[#1E1316] text-[12px] font-semibold text-[#4A0410] dark:text-[#E78796] cursor-pointer shrink-0"
              >
                Save draft
              </button>
            </header>

            <form
              onSubmit={handlePublish}
              className="flex-1 overflow-y-auto px-4 py-4 space-y-4"
            >
              {/* Attached Media Preview */}
              <div className="rounded-[20px] overflow-hidden bg-[#120C0E] relative aspect-[16/10] border border-[#EAE0DF] dark:border-[#261C1F]">
                <SafeImage
                  src={selectedMedia || selectedFormat?.image || imgMomentMorning}
                  alt={selectedMediaLabel || selectedFormat?.title || "Moment preview"}
                  className="w-full h-full object-cover"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/25"
                />
                <div className="absolute top-3 left-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/55 backdrop-blur-sm text-white text-[11px] font-semibold">
                  {selectedIsVideo ? <Video size={12} /> : <ImageIcon size={12} />}
                  <span>{selectedFormat?.title ?? "Moment"}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setUploadSheetOpen(true)}
                  className="absolute bottom-3 right-3 min-h-[34px] px-3.5 rounded-full bg-white/92 text-[#3A020C] text-[12px] font-bold cursor-pointer hover:bg-white shadow-sm"
                >
                  Replace media
                </button>
              </div>

              {/* Caption */}
              <div className="space-y-1.5">
                <label className="block text-[12.5px] font-bold text-[#3A2327] dark:text-[#D9C8CA]">
                  Your story &amp; context
                </label>
                <textarea
                  rows={3}
                  required
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  placeholder={
                    selectedFormat?.placeholder ??
                    "Describe texture, finish, or honest wear results..."
                  }
                  className="w-full px-3.5 py-3 rounded-[16px] bg-[#FFFFFF] dark:bg-[#171012] border border-[#EAE0DF] dark:border-[#2C2023] focus:border-[#690719] dark:focus:border-[#8F122A] text-[14px] leading-snug outline-none resize-none"
                />
              </div>

              {/* Context Tagging */}
              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label className="block text-[11.5px] font-semibold text-[#6B5B5E] dark:text-[#A8A1A2]">
                    Tag product
                  </label>
                  <select
                    value={productId}
                    onChange={(e) => setProductId(e.target.value)}
                    className="w-full min-h-[42px] px-2.5 rounded-[12px] bg-[#FFFFFF] dark:bg-[#171012] border border-[#EAE0DF] dark:border-[#2C2023] text-[12.5px] dark:text-[#F5F3F2]"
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
                  <label className="block text-[11.5px] font-semibold text-[#6B5B5E] dark:text-[#A8A1A2]">
                    Link Circle
                  </label>
                  <select
                    value={circleId}
                    onChange={(e) => setCircleId(e.target.value)}
                    className="w-full min-h-[42px] px-2.5 rounded-[12px] bg-[#FFFFFF] dark:bg-[#171012] border border-[#EAE0DF] dark:border-[#2C2023] text-[12.5px] dark:text-[#F5F3F2]"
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
                  <label className="block text-[11.5px] font-semibold text-[#6B5B5E] dark:text-[#A8A1A2]">
                    Link Routine
                  </label>
                  <select
                    value={routineId}
                    onChange={(e) => setRoutineId(e.target.value)}
                    className="w-full min-h-[42px] px-2.5 rounded-[12px] bg-[#FFFFFF] dark:bg-[#171012] border border-[#EAE0DF] dark:border-[#2C2023] text-[12.5px] dark:text-[#F5F3F2]"
                  >
                    <option value="">None</option>
                    {routines.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="block text-[11.5px] font-semibold text-[#6B5B5E] dark:text-[#A8A1A2]">
                    Link Journey
                  </label>
                  <select
                    value={journeyId}
                    onChange={(e) => setJourneyId(e.target.value)}
                    className="w-full min-h-[42px] px-2.5 rounded-[12px] bg-[#FFFFFF] dark:bg-[#171012] border border-[#EAE0DF] dark:border-[#2C2023] text-[12.5px] dark:text-[#F5F3F2]"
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

              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={skinType}
                  onChange={(e) => setSkinType(e.target.value)}
                  placeholder="Skin type (e.g. Combination)"
                  className="min-h-[42px] px-3 rounded-[12px] bg-[#FFFFFF] dark:bg-[#171012] border border-[#EAE0DF] dark:border-[#2C2023] text-[13px] dark:text-[#F5F3F2]"
                />
                <input
                  type="text"
                  value={timeline}
                  onChange={(e) => setTimeline(e.target.value)}
                  placeholder="Timeline (e.g. Day 8)"
                  className="min-h-[42px] px-3 rounded-[12px] bg-[#FFFFFF] dark:bg-[#171012] border border-[#EAE0DF] dark:border-[#2C2023] text-[13px] dark:text-[#F5F3F2]"
                />
              </div>

              <button
                type="submit"
                className="w-full min-h-[48px] rounded-full bg-gradient-to-r from-[#8C0D24] via-[#690719] to-[#460410] dark:from-[#8F122A] dark:to-[#690719] text-white text-[15px] font-semibold inline-flex items-center justify-center gap-2 shadow-sm hover:opacity-95 cursor-pointer"
              >
                <span>Publish Moment</span>
                <ArrowRight size={17} />
              </button>
            </form>
          </div>
        ) : null}

        {/* ============================================================ */}
        {/* SCREEN 03: UPLOAD FROM YOUR PHONE BOTTOM SHEET               */}
        {/* ============================================================ */}
        {uploadSheetOpen ? (
          <div
            className="absolute inset-0 z-30 bg-black/48 backdrop-blur-[1.5px] flex items-end justify-center"
            onClick={() => setUploadSheetOpen(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full rounded-t-[28px] bg-[#FFF8F7] dark:bg-[#171012] border-t border-[#EFE2E1] dark:border-[#2D2024] px-5 pt-3 pb-6 shadow-2xl unmask-sheet-slide-up space-y-4"
            >
              {/* Grab handle */}
              <div className="w-10 h-1 rounded-full bg-[#D8CACA] dark:bg-[#3A2B30] mx-auto" />

              {/* Soft Rose Layered Photo Icon Badge */}
              <div className="flex justify-center pt-1">
                <div className="relative w-16 h-14 flex items-center justify-center">
                  <div className="w-12 h-11 rounded-[12px] bg-[#F5DADF] dark:bg-[#341A21] border-2 border-[#FFF8F7] dark:border-[#171012] -rotate-12 -translate-x-2" />
                  <div className="absolute w-12 h-11 rounded-[12px] bg-[#FCEBEC] dark:bg-[#29141A] border-2 border-[#EB9CA6]/70 dark:border-[#8F122A] rotate-6 translate-x-1.5 flex items-center justify-center text-[#DE7C88] dark:text-[#E78796] shadow-xs">
                    <ImageIcon size={22} strokeWidth={1.8} />
                  </div>
                </div>
              </div>

              {/* Heading */}
              <div className="text-center space-y-1">
                <h3 className="font-editorial text-[26px] font-bold tracking-tight text-[#2A040B] dark:text-[#F5F3F2] leading-tight">
                  Upload from your phone
                </h3>
                <p className="text-[13px] text-[#664F53] dark:text-[#B8B0B2] leading-snug max-w-[260px] mx-auto">
                  Use a video or photo you&apos;ve already created.
                </p>
              </div>

              {/* Primary CTA: Choose from Gallery */}
              <div className="space-y-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => galleryInputRef.current?.click()}
                  className="w-full min-h-[48px] rounded-full bg-gradient-to-r from-[#850C22] via-[#690719] to-[#450410] dark:from-[#8F122A] dark:to-[#690719] text-white text-[14.5px] font-semibold inline-flex items-center justify-center gap-2 shadow-sm hover:opacity-95 active:scale-[0.99] transition-all cursor-pointer"
                >
                  <ImageIcon size={18} strokeWidth={2} />
                  <span>Choose from Gallery</span>
                </button>

                {/* Secondary CTA: Camera */}
                <button
                  type="button"
                  onClick={() => {
                    setUploadSheetOpen(false);
                    setCameraOpen(true);
                  }}
                  className="w-full min-h-[54px] px-4 py-2 rounded-full bg-[#FFFFFF] dark:bg-[#1E1417] border border-[#F1DCDE] dark:border-[#342228] hover:border-[#690719]/40 flex items-center justify-center gap-3 text-left cursor-pointer transition-colors"
                >
                  <Camera
                    size={20}
                    className="text-[#4A0410] dark:text-[#E78796] shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-[13.5px] font-bold text-[#1B090C] dark:text-[#F5F3F2] leading-tight">
                      Camera
                    </p>
                    <p className="text-[11px] text-[#6B5B5E] dark:text-[#A8A1A2] truncate">
                      Record a new video or take a photo
                    </p>
                  </div>
                </button>
              </div>

              {/* Your recent media */}
              <div className="space-y-2 pt-1">
                <p className="text-[13.5px] font-bold text-[#1B090C] dark:text-[#F5F3F2]">
                  Your recent media
                </p>
                <div className="grid grid-cols-4 gap-2">
                  {MOMENT_RECENT_MEDIA.map((item) => {
                    const active = selectedMedia === item.src;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() =>
                          completeMediaSelection(
                            item.src,
                            item.label,
                            Boolean(item.isVideo),
                          )
                        }
                        className={`relative aspect-[4/4.6] rounded-[14px] overflow-hidden cursor-pointer group ${
                          active
                            ? "ring-2 ring-[#690719] dark:ring-[#D1687A] ring-offset-2 ring-offset-[#FFF8F7] dark:ring-offset-[#171012]"
                            : "border border-[#EAE0DF] dark:border-[#2C2023]"
                        }`}
                      >
                        <SafeImage
                          src={item.src}
                          alt={item.label}
                          className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-105"
                        />
                        {item.isVideo ? (
                          <div className="absolute inset-x-0 bottom-0 p-1.5 bg-gradient-to-t from-black/75 to-transparent flex items-center gap-1 text-white text-[10px] font-semibold tabular-nums">
                            <Video size={10} />
                            <span>{item.duration}</span>
                          </div>
                        ) : null}
                        {active ? (
                          <span className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-[#690719] text-white flex items-center justify-center shadow">
                            <Check size={11} strokeWidth={2.6} />
                          </span>
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        ) : null}

        {/* ============================================================ */}
        {/* INTERACTIVE CAMERA CAPTURE OVERLAY                           */}
        {/* ============================================================ */}
        {cameraOpen ? (
          <div className="absolute inset-0 z-40 bg-[#0A0506] text-white flex flex-col justify-between">
            <SafeImage
              src={
                [imgMomentMorning, imgMomentGrwm, imgMomentStudio][
                  cameraIndex % 3
                ]
              }
              alt="Camera preview"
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
                {cameraRecording ? "Recording…" : "Natural Light · Unfiltered"}
              </span>
              <button
                type="button"
                onClick={() => setCameraIndex((i) => i + 1)}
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

              <div className="flex items-center justify-between px-4">
                <button
                  type="button"
                  onClick={() => cameraFileInputRef.current?.click()}
                  className="text-[12px] font-semibold text-white/85 underline cursor-pointer"
                >
                  Device camera
                </button>

                <button
                  type="button"
                  onClick={handleCameraShutter}
                  aria-label={cameraMode === "video" ? "Record video" : "Take photo"}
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

                <span className="w-[74px]" />
              </div>
            </div>
          </div>
        ) : null}

        {/* ============================================================ */}
        {/* INTERACTIVE DRAFTS DRAWER                                    */}
        {/* ============================================================ */}
        {draftsOpen ? (
          <div
            className="absolute inset-0 z-40 bg-black/48 backdrop-blur-[1.5px] flex items-end justify-center"
            onClick={() => setDraftsOpen(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-h-[82%] rounded-t-[28px] bg-[#FCF9F8] dark:bg-[#171012] border-t border-[#EAE0DF] dark:border-[#2C2023] p-5 flex flex-col gap-3.5 unmask-sheet-slide-up"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-editorial text-[22px] font-bold">
                    Saved Drafts
                  </h3>
                  <p className="text-[12px] text-[#6B5B5E] dark:text-[#A8A1A2]">
                    Pick up where you left off
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDraftsOpen(false)}
                  aria-label="Close drafts"
                  className="w-9 h-9 rounded-full bg-[#F5ECEB] dark:bg-[#241A1D] flex items-center justify-center cursor-pointer"
                >
                  <X size={17} />
                </button>
              </div>

              <div className="overflow-y-auto space-y-2.5 pr-0.5">
                {momentDrafts.length === 0 ? (
                  <p className="py-8 text-center text-[13px] text-[#6B5B5E] dark:text-[#A8A1A2]">
                    No saved drafts right now.
                  </p>
                ) : (
                  momentDrafts.map((d) => (
                    <div
                      key={d.id}
                      className="rounded-[18px] bg-white dark:bg-[#1E1417] border border-[#EAE0DF] dark:border-[#2C2023] p-3 flex items-center gap-3"
                    >
                      <button
                        type="button"
                        onClick={() => handleLoadDraft(d)}
                        className="flex-1 min-w-0 flex items-center gap-3 text-left cursor-pointer"
                      >
                        <SafeImage
                          src={d.media}
                          alt={d.title}
                          className="w-14 h-14 rounded-[12px] object-cover shrink-0"
                        />
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="flex items-center gap-2">
                            <span className="text-[11px] font-semibold text-[#690719] dark:text-[#D1687A] truncate">
                              {d.formatLabel}
                            </span>
                            <span className="text-[11px] text-[#8A7D7F]">
                              · {d.updatedAt}
                            </span>
                          </div>
                          <p className="text-[14px] font-bold truncate">
                            {d.title}
                          </p>
                          <p className="text-[12px] text-[#6B5B5E] dark:text-[#A8A1A2] truncate">
                            {d.caption}
                          </p>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteMomentDraft(d.id)}
                        aria-label={`Delete ${d.title}`}
                        className="w-9 h-9 rounded-full flex items-center justify-center text-[#8A7D7F] hover:text-[#690719] hover:bg-[#FAF2F2] dark:hover:bg-[#2A191F] cursor-pointer shrink-0"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
