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
  Smile,
  Lock,
  Globe2,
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
import { ConfirmSheet } from "@/components/routine/routineUi";
import { CATALOG_PRODUCTS, MOMENT_RECENT_MEDIA } from "@/data/runtimeData";
import { findCatalogProducts } from "@/services/momentService";
import { useUnmaskStore } from "@/store/useUnmaskStore";
import type { MomentDraft, MomentFormatId, PulseMoment } from "@/types/unmask";

const imgCare = "/assets/search-home/categories/care.jpg";
const imgStyle = "/assets/search-home/categories/style.jpg";
const imgProgress = "/assets/journal/skin-progress-example.webp";
const MAX_MOMENT_ITEMS = 10;
// Existing publishMoment() validation rejects files above 50 MB; keep the same client-side cap.
const MAX_MEDIA_MB = 50;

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
  const [selectedSlides, setSelectedSlides] = useState<string[]>([]);
  const [selectedSound, setSelectedSound] = useState<string>("");
  const [catalogHits, setCatalogHits] = useState<Array<{ id: string; label: string }>>([]);
  const [productQuery, setProductQuery] = useState("");

  const [uploadSheetOpen, setUploadSheetOpen] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [draftsOpen, setDraftsOpen] = useState(false);
  const [formatsMenuOpen, setFormatsMenuOpen] = useState(false);
  const [activeDraftId, setActiveDraftId] = useState<string | undefined>(undefined);

  const [validatingMedia, setValidatingMedia] = useState(false);
  const [mediaNotice, setMediaNotice] = useState<string | null>(null);
  const [discardConfirmOpen, setDiscardConfirmOpen] = useState(false);

  // Compose details state
  const [caption, setCaption] = useState("");
  const [productId, setProductId] = useState("");
  const [routineId, setRoutineId] = useState("");
  const [journeyId, setJourneyId] = useState("");
  const [circleId, setCircleId] = useState("");
  const [skinType, setSkinType] = useState(profile.skinType || "Combination");
  const [timeline, setTimeline] = useState("Day 1");

  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const cameraPhotoInputRef = useRef<HTMLInputElement | null>(null);
  const cameraVideoInputRef = useRef<HTMLInputElement | null>(null);
  const cameraRowRef = useRef<HTMLButtonElement | null>(null);
  const cameraSheetRef = useRef<HTMLDivElement | null>(null);
  const cameraTouchStartYRef = useRef<number | null>(null);
  const noticeTimerRef = useRef<number | null>(null);
  const objectUrlsRef = useRef<Set<string>>(new Set());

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
    setSelectedSlides([]);
    setSelectedSound("");
    setProductQuery("");
    setUploadSheetOpen(false);
    setCameraOpen(false);
    setDraftsOpen(false);
    setFormatsMenuOpen(false);
    setActiveDraftId(undefined);
    setCaption("");
    setValidatingMedia(false);
    setMediaNotice(null);
    setDiscardConfirmOpen(false);
    setProductId("");
    setRoutineId("");
    setJourneyId("");
    setCircleId(initialCircleId || "");
    setSkinType(profile.skinType || "Combination");
    setTimeline("Day 1");
  }, [open, initialBeat, initialCircleId, profile.skinType]);

  useEffect(() => {
    if (open) return;
    for (const url of objectUrlsRef.current) URL.revokeObjectURL(url);
    objectUrlsRef.current.clear();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onBackRequest = (event: Event) => {
      const customEvent = event as CustomEvent;
      if (validatingMedia || selectedMedia || caption.trim()) {
        customEvent.preventDefault();
        const currentDepth =
          typeof window.history.state?.unmaskLayerDepth === "number"
            ? window.history.state.unmaskLayerDepth
            : 0;
        window.history.pushState(
          { ...window.history.state, unmaskLayerDepth: currentDepth + 1 },
          "",
        );
      }
      requestClose();
    };
    window.addEventListener("unmask:moment-composer-back", onBackRequest);
    return () => window.removeEventListener("unmask:moment-composer-back", onBackRequest);
  }, [open, validatingMedia, selectedMedia, caption]);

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
      if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
      for (const url of objectUrlsRef.current) URL.revokeObjectURL(url);
      objectUrlsRef.current.clear();
    };
  }, []);

  useEffect(() => {
    if (!cameraOpen) return;
    const firstOption = cameraSheetRef.current?.querySelector<HTMLElement>("[data-camera-option]");
    firstOption?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setCameraOpen(false);
        return;
      }
      if (event.key !== "Tab" || !cameraSheetRef.current) return;
      const focusable = Array.from(
        cameraSheetRef.current.querySelectorAll<HTMLElement>("button:not([disabled])"),
      );
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      cameraRowRef.current?.focus();
    };
  }, [cameraOpen]);

  const showMediaNotice = (message: string) => {
    setMediaNotice(message);
    if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => setMediaNotice(null), 4000);
  };

  const revokeObjectUrl = (url: string) => {
    if (!url.startsWith("blob:")) return;
    URL.revokeObjectURL(url);
    objectUrlsRef.current.delete(url);
  };

  const revokeSelectedMedia = () => {
    revokeObjectUrl(selectedMedia);
    selectedSlides.forEach(revokeObjectUrl);
  };

  const clearSelectedMedia = () => {
    revokeSelectedMedia();
    setSelectedMedia("");
    setSelectedMediaLabel("");
    setSelectedIsVideo(false);
    setSelectedSlides([]);
  };

  const requestClose = () => {
    if (validatingMedia) return;
    if (selectedMedia || caption.trim()) {
      setDiscardConfirmOpen(true);
      return;
    }
    revokeSelectedMedia();
    close();
  };

  const discardAndClose = () => {
    revokeSelectedMedia();
    objectUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    objectUrlsRef.current.clear();
    setDiscardConfirmOpen(false);
    close();
  };

  if (!open) return null;

  const completeMediaSelection = (
    mediaUrl: string,
    label: string,
    isVideo = false,
    revokePrevious = true,
  ) => {
    if (revokePrevious) revokeSelectedMedia();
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

  const handleSelectedFiles = async (
    files: FileList | File[] | null,
    source: "gallery" | "camera-photo" | "camera-video",
  ) => {
    const picked = Array.from(files ?? []);
    if (!picked.length) {
      if (source !== "gallery") setCameraOpen(false);
      return;
    }

    setValidatingMedia(true);
    setMediaNotice(null);
    const valid: File[] = [];
    const reasons = new Map<string, number>();

    for (const file of picked) {
      const type = file.type || "";
      let reason = "";
      if (!type.startsWith("image/") && !type.startsWith("video/")) {
        reason = "That file type isn't supported.";
      } else if (file.size === 0) {
        reason = "That file looks empty.";
      } else if (file.size > MAX_MEDIA_MB * 1024 * 1024) {
        reason = `That file is too large. Photos and videos up to ${MAX_MEDIA_MB} MB.`;
      }
      if (reason) {
        reasons.set(reason, (reasons.get(reason) ?? 0) + 1);
      } else {
        valid.push(file);
      }
    }

    const limited = valid.slice(0, MAX_MOMENT_ITEMS);
    const skippedByLimit = Math.max(0, valid.length - limited.length);
    if (skippedByLimit) {
      reasons.set(
        `Only ${MAX_MOMENT_ITEMS} items can be added to a Moment.`,
        (reasons.get(`Only ${MAX_MOMENT_ITEMS} items can be added to a Moment.`) ?? 0) + skippedByLimit,
      );
    }

    if (reasons.size) {
      const summary = Array.from(reasons.entries())
        .map(([reason, count]) => `${count} skipped: ${reason.replace(/\.$/, "")}`)
        .join(" ");
      showMediaNotice(summary);
    }

    if (!limited.length) {
      setValidatingMedia(false);
      if (source !== "gallery") setCameraOpen(false);
      return;
    }

    revokeSelectedMedia();
    const urls = limited.map((file) => URL.createObjectURL(file));
    urls.forEach((url) => objectUrlsRef.current.add(url));
    setSelectedSlides(urls.slice(1));
    setSelectedSound("");
    completeMediaSelection(
      urls[0],
      limited[0].name,
      limited[0].type.startsWith("video/"),
      false,
    );
    setValidatingMedia(false);
  };

  const handleGalleryPicked = (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    e.target.value = "";
    void handleSelectedFiles(files, "gallery");
  };

  const handleCameraPicked = (e: ChangeEvent<HTMLInputElement>, source: "camera-photo" | "camera-video") => {
    const files = e.target.files;
    e.target.value = "";
    void handleSelectedFiles(files, source);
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
    if (!selectedMedia && !selectedSound) return;
    publishMoment({
      caption: caption.trim(),
      momentBeat: fmt.beat,
      media: selectedMedia || selectedSound,
      slides: selectedSlides,
      sound: selectedSound || undefined,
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
      <div
        onClick={(e) => e.stopPropagation()}
        className={`relative w-full h-[100dvh] ${
          step === "routine" || step === "grwm" || step === "product-story"
            ? "sm:h-[min(780px,90vh)]"
            : "sm:h-auto sm:max-h-[90vh]"
        } sm:max-w-[440px] sm:rounded-[30px] overflow-hidden bg-[#FCF9F8] dark:bg-[#0D0708] text-[#111111] dark:text-[#F5F3F2] border-0 sm:border sm:border-[#EAE0DF] dark:sm:border-[#261C1F] shadow-2xl flex flex-col`}
      >
      {/* Hidden native inputs for Gallery & Mobile Camera */}
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/*,video/*"
        multiple
        onChange={handleGalleryPicked}
        aria-hidden="true"
        className="pointer-events-none absolute h-px w-px opacity-0"
      />
      <input
        ref={cameraPhotoInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={(event) => handleCameraPicked(event, "camera-photo")}
        aria-hidden="true"
        className="pointer-events-none absolute h-px w-px opacity-0"
      />
      <input
        ref={cameraVideoInputRef}
        type="file"
        accept="video/*"
        capture="environment"
        onChange={(event) => handleCameraPicked(event, "camera-video")}
        aria-hidden="true"
        className="pointer-events-none absolute h-px w-px opacity-0"
      />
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
            onClose={requestClose}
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
            onClose={requestClose}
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
            onClose={requestClose}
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
                  onClick={requestClose}
                  aria-label="Close Moment Studio"
                  className="w-11 h-11 -ml-2 rounded-full flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tag)] focus-visible:ring-offset-2 text-[#3A020C] dark:text-[#F5F3F2] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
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
                className="relative w-11 h-11 -mr-1 rounded-full flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tag)] focus-visible:ring-offset-2 text-[#3A020C] dark:text-[#F5F3F2] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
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
            <div className="px-4 pt-1 pb-[calc(24px+env(safe-area-inset-bottom))] space-y-3 flex-1 min-w-0">
              {/* Primary Wine Card: Upload from your phone */}
              <div
                role="button"
                tabIndex={0}
                onClick={() => galleryInputRef.current?.click()}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    galleryInputRef.current?.click();
                  }
                }}
                aria-label="Choose photos or videos from your gallery"
                className="w-full text-left rounded-[24px] bg-gradient-to-br from-[#6A081A] via-[#530513] to-[#2B030A] p-4 shadow-[0_12px_28px_rgba(74,4,16,0.28)] space-y-4 overflow-hidden relative cursor-pointer active:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tag)] focus-visible:ring-offset-2">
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
                    onClick={(event) => {
                      event.stopPropagation();
                      galleryInputRef.current?.click();
                    }}
                    aria-label="Choose photos or videos from your gallery"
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
                  onClick={(event) => {
                    event.stopPropagation();
                    galleryInputRef.current?.click();
                  }}
                  className="w-full min-h-[46px] rounded-full bg-gradient-to-b from-[#FFFFFF] to-[#F7ECEA] text-[#3A020C] text-[14px] font-bold inline-flex items-center justify-center gap-2 shadow-sm hover:brightness-98 active:scale-[0.99] transition-all cursor-pointer"
                >
                  <span>Choose from Gallery</span>
                  <ArrowRight size={16} strokeWidth={2.3} />
                </button>
                {mediaNotice ? (
                  <p role="status" className="rounded-[12px] bg-white/12 px-3 py-2 text-[12px] font-medium text-white">
                    {mediaNotice}
                  </p>
                ) : null}
              </div>

              {/* Camera Row */}
              <button
                ref={cameraRowRef}
                type="button"
                onClick={() => setCameraOpen(true)}
                disabled={validatingMedia}
                className="w-full min-h-[56px] px-4 py-2.5 rounded-[20px] bg-[#FFFFFF] dark:bg-[#171012] border border-[#EFE6E5] dark:border-[#261C1F] hover:border-[#690719]/35 active:bg-[var(--fill)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tag)] focus-visible:ring-offset-2 flex items-center gap-3.5 text-left transition-colors cursor-pointer shadow-[0_2px_8px_rgba(0,0,0,0.02)]"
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
                disabled={validatingMedia}
                className="w-full min-h-[56px] px-4 py-2.5 rounded-[20px] bg-[#FFFFFF] dark:bg-[#171012] border border-[#EFE6E5] dark:border-[#261C1F] hover:border-[#690719]/35 active:bg-[var(--fill)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tag)] focus-visible:ring-offset-2 flex items-center gap-3.5 text-left transition-colors cursor-pointer shadow-[0_2px_8px_rgba(0,0,0,0.02)]"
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
                disabled={validatingMedia}
                className="w-full min-h-[56px] px-4 py-2.5 rounded-[20px] bg-[#F7ECEA] dark:bg-[#1E1316] border border-[#EBD6D8] dark:border-[#342026] hover:border-[#690719]/45 active:bg-[var(--fill)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tag)] focus-visible:ring-offset-2 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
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
                      clearSelectedMedia();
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
                      {selectedSlides.length
                        ? `${selectedSlides.length + 1} photos${selectedSound ? " and sound" : ""}`
                        : selectedMediaLabel || "Selected from your library"}
                    </p>
                    {selectedSlides.length ? (
                      <div className="mt-1.5 flex gap-1.5">
                        {[selectedMedia, ...selectedSlides].map((src) => (
                          <SafeImage
                            key={src}
                            src={src}
                            alt="Collage photo"
                            className="h-9 w-9 rounded-[8px] object-cover"
                          />
                        ))}
                      </div>
                    ) : null}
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
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden bg-black text-white">
            <header className="h-[58px] shrink-0 flex items-center justify-between px-4 sm:px-6">
              <button
                type="button"
                onClick={close}
                aria-label="Close post composer"
                className="w-9 h-9 -ml-2 rounded-full flex items-center justify-center text-white hover:bg-white/10 cursor-pointer"
              >
                <X size={21} />
              </button>
              <button
                type="button"
                onClick={() => setDraftsOpen(true)}
                className="px-2 py-2 text-[13px] font-medium text-white/90 hover:text-white cursor-pointer"
              >
                Drafts
              </button>
            </header>

            <form onSubmit={handlePublish} className="flex-1 min-h-0 flex flex-col">
              <div className="flex items-start gap-3 px-4 sm:px-6 pt-2">
                <SafeImage
                  src={profile.avatarUrl}
                  alt={profile.displayName || "Your profile"}
                  className="w-9 h-9 rounded-full object-cover shrink-0 bg-white/10"
                  fallbackLabel={(profile.displayName || "U").slice(0, 1).toUpperCase()}
                />
                <div className="flex-1 min-w-0">
                  <textarea
                    autoFocus
                    rows={1}
                    required
                    value={caption}
                    onChange={(e) => setCaption(e.target.value)}
                    placeholder="What's happening?"
                    aria-label="Write your post"
                    className="w-full min-h-[42px] max-h-[42dvh] bg-transparent text-[16px] leading-6 text-white placeholder:text-white/45 outline-none resize-none"
                    onInput={(e) => {
                      const target = e.currentTarget;
                      target.style.height = "42px";
                      target.style.height = Math.min(target.scrollHeight, window.innerHeight * 0.42) + "px";
                    }}
                  />
                  {selectedMedia ? (
                    <div className="relative mt-3 max-w-[320px] overflow-hidden rounded-[14px] border border-white/15">
                      {selectedIsVideo ? (
                        <div className="aspect-video bg-white/10 flex items-center justify-center gap-2 text-white/80 text-sm">
                          <Video size={18} /> Video attached
                        </div>
                      ) : (
                        <SafeImage src={selectedMedia} alt={selectedMediaLabel || "Attached media"} className="w-full max-h-[300px] object-contain bg-white/5" />
                      )}
                      <button type="button" onClick={clearSelectedMedia} aria-label="Remove attachment" className="absolute top-2 right-2 w-7 h-7 rounded-full bg-black/70 text-white flex items-center justify-center cursor-pointer">
                        <X size={15} />
                      </button>
                    </div>
                  ) : null}
                  {selectedFormat ? (
                    <p className="mt-2 text-[11px] text-white/45">{selectedFormat.title}</p>
                  ) : null}
                </div>
              </div>

              <div className="mt-auto border-t border-white/10 px-3 sm:px-6 py-3 flex items-center gap-2">
                <button type="button" onClick={() => setUploadSheetOpen(true)} aria-label="Add photo or video" title="Add photo or video" className="w-8 h-8 rounded-lg flex items-center justify-center text-white/90 hover:bg-white/10 cursor-pointer">
                  <ImageIcon size={19} />
                </button>
                <button type="button" onClick={() => setUploadSheetOpen(true)} aria-label="Add GIF from gallery" title="Add GIF from gallery" className="w-8 h-8 rounded-lg flex items-center justify-center text-white/90 hover:bg-white/10 cursor-pointer text-[10px] font-bold border border-white/50">
                  GIF
                </button>
                <button type="button" onClick={() => setCaption((v) => v + (v && !v.endsWith(" ") ? " " : "") + "😊")} aria-label="Add emoji" title="Add emoji" className="w-8 h-8 rounded-lg flex items-center justify-center text-white/90 hover:bg-white/10 cursor-pointer">
                  <Smile size={19} />
                </button>
                <button type="button" onClick={() => setFormatsMenuOpen((v) => !v)} aria-label="More post options" title="More options" className="w-8 h-8 rounded-lg flex items-center justify-center text-white/90 hover:bg-white/10 cursor-pointer">
                  <MoreHorizontal size={20} />
                </button>
                <span className="mx-1 h-5 w-px bg-white/20" />
                <button type="button" onClick={() => setAudienceScope((v) => v === "everyone" ? "creators" : "everyone")} aria-label={audienceScope === "everyone" ? "Audience: everyone" : "Audience: creators"} title={audienceScope === "everyone" ? "Everyone can see this" : "Creators only"} className="w-8 h-8 rounded-lg flex items-center justify-center text-white/75 hover:bg-white/10 cursor-pointer">
                  {audienceScope === "everyone" ? <Globe2 size={17} /> : <Lock size={17} />}
                </button>
                <div className="flex-1" />
                <button type="submit" disabled={!caption.trim()} className="min-w-[76px] h-[34px] px-4 rounded-full bg-white text-black text-[13px] font-semibold disabled:opacity-40 disabled:cursor-not-allowed hover:bg-white/90 cursor-pointer">
                  Post
                </button>
              </div>

              {formatsMenuOpen ? (
                <div className="mx-4 mb-3 p-3 rounded-[14px] border border-white/15 bg-[#171717] space-y-2">
                  <p className="text-[11px] font-semibold text-white/55 uppercase tracking-wide">Post context</p>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      value={productQuery}
                      onChange={(e) => {
                        const next = e.target.value;
                        setProductQuery(next);
                        void findCatalogProducts(next).then(setCatalogHits).catch(() => setCatalogHits([]));
                      }}
                      placeholder="Search product"
                      aria-label="Search product"
                      className="min-h-[38px] px-2 rounded-lg bg-white/10 text-white text-xs border border-white/10 placeholder:text-white/40"
                    />
                    <select value={productId} onChange={(e) => setProductId(e.target.value)} aria-label="Tag product" className="min-h-[38px] px-2 rounded-lg bg-white/10 text-white text-xs border border-white/10">
                      <option value="" className="text-black">Product</option>
                      {catalogHits.map((p) => <option key={p.id} value={p.id} className="text-black">{p.label}</option>)}
                      {CATALOG_PRODUCTS.map((p) => <option key={p.id} value={p.id} className="text-black">{p.brand} · {p.name}</option>)}
                    </select>
                    <select value={circleId} onChange={(e) => setCircleId(e.target.value)} aria-label="Link Circle" className="min-h-[38px] px-2 rounded-lg bg-white/10 text-white text-xs border border-white/10">
                      <option value="" className="text-black">Circle</option>
                      {circles.map((circle) => <option key={circle.id} value={circle.id} className="text-black">{circle.name}</option>)}
                    </select>
                    <select value={routineId} onChange={(e) => setRoutineId(e.target.value)} aria-label="Link Routine" className="min-h-[38px] px-2 rounded-lg bg-white/10 text-white text-xs border border-white/10">
                      <option value="" className="text-black">Routine</option>
                      {routines.map((routine) => <option key={routine.id} value={routine.id} className="text-black">{routine.title}</option>)}
                    </select>
                    <select value={journeyId} onChange={(e) => setJourneyId(e.target.value)} aria-label="Link Journey" className="min-h-[38px] px-2 rounded-lg bg-white/10 text-white text-xs border border-white/10">
                      <option value="" className="text-black">Journey</option>
                      {journeys.map((journey) => <option key={journey.id} value={journey.id} className="text-black">{journey.title}</option>)}
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input value={skinType} onChange={(e) => setSkinType(e.target.value)} placeholder="Skin type" className="min-h-[36px] px-2 rounded-lg bg-white/10 text-white text-xs border border-white/10 placeholder:text-white/40" />
                    <input value={timeline} onChange={(e) => setTimeline(e.target.value)} placeholder="Timeline" className="min-h-[36px] px-2 rounded-lg bg-white/10 text-white text-xs border border-white/10 placeholder:text-white/40" />
                  </div>
                </div>
              ) : null}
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
          <div
            className="absolute inset-0 z-40 bg-black/48 backdrop-blur-[1.5px] flex items-end justify-center"
            onClick={() => setCameraOpen(false)}
            onTouchStart={(event) => {
              cameraTouchStartYRef.current = event.touches[0]?.clientY ?? null;
            }}
            onTouchEnd={(event) => {
              const start = cameraTouchStartYRef.current;
              const end = event.changedTouches[0]?.clientY;
              cameraTouchStartYRef.current = null;
              if (start !== null && end !== undefined && end - start > 60) setCameraOpen(false);
            }}
          >
            <div
              ref={cameraSheetRef}
              role="dialog"
              aria-modal="true"
              aria-label="Camera"
              onClick={(event) => event.stopPropagation()}
              className="w-full rounded-t-[24px] bg-[#FFF8F7] dark:bg-[#171012] border-t border-[#EFE2E1] dark:border-[#2D2024] px-5 pt-3 pb-6 shadow-2xl unmask-sheet-slide-up"
            >
              <div className="w-10 h-1 rounded-full bg-[#D8CACA] dark:bg-[#3A2B30] mx-auto mb-4" />
              <div className="mb-4 text-center">
                <h3 className="font-editorial text-[24px] font-bold text-[#2A040B] dark:text-[#F5F3F2]">Camera</h3>
              </div>
              <div className="space-y-1.5">
                <button
                  type="button"
                  data-camera-option
                  onClick={() => {
                    cameraPhotoInputRef.current?.click();
                    setCameraOpen(false);
                  }}
                  className="w-full min-h-[56px] px-3 rounded-[16px] flex items-center gap-3 text-left hover:bg-[#F7ECEA] dark:hover:bg-[#241A1D] active:bg-[#F7ECEA] dark:active:bg-[#241A1D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tag)] focus-visible:ring-offset-2"
                >
                  <span className="w-10 h-10 rounded-[12px] bg-[#FAF2F2] dark:bg-[#231418] text-[#4A0410] dark:text-[#E78796] flex items-center justify-center shrink-0"><Camera size={20} /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15px] font-bold text-[#1B090C] dark:text-[#F5F3F2]">Take a photo</span>
                    <span className="block text-[12px] text-[#6B5B5E] dark:text-[#A8A1A2]">Use your camera</span>
                  </span>
                  <ChevronRight size={18} className="text-[#4A0410] dark:text-[#D1687A] shrink-0" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    cameraVideoInputRef.current?.click();
                    setCameraOpen(false);
                  }}
                  className="w-full min-h-[56px] px-3 rounded-[16px] flex items-center gap-3 text-left hover:bg-[#F7ECEA] dark:hover:bg-[#241A1D] active:bg-[#F7ECEA] dark:active:bg-[#241A1D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tag)] focus-visible:ring-offset-2"
                >
                  <span className="w-10 h-10 rounded-[12px] bg-[#FAF2F2] dark:bg-[#231418] text-[#4A0410] dark:text-[#E78796] flex items-center justify-center shrink-0"><Video size={20} /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15px] font-bold text-[#1B090C] dark:text-[#F5F3F2]">Record a video</span>
                    <span className="block text-[12px] text-[#6B5B5E] dark:text-[#A8A1A2]">Use your camera</span>
                  </span>
                  <ChevronRight size={18} className="text-[#4A0410] dark:text-[#D1687A] shrink-0" />
                </button>
                <p className="camera-desktop-helper px-3 pt-1 text-center text-[12px] text-[#6B5B5E] dark:text-[#A8A1A2]">Your device will ask you to choose a file.</p>
                <button
                  type="button"
                  onClick={() => setCameraOpen(false)}
                  className="w-full min-h-[56px] mt-1 rounded-[16px] text-[15px] font-semibold text-[#690719] dark:text-[#D1687A] hover:bg-[#F7ECEA] dark:hover:bg-[#241A1D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tag)] focus-visible:ring-offset-2"
                >
                  Cancel
                </button>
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

        {discardConfirmOpen ? (
          <ConfirmSheet
            title="Discard this Moment?"
            body="Your selected media or caption has not been saved."
            onClose={() => setDiscardConfirmOpen(false)}
          >
            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => setDiscardConfirmOpen(false)}
                className="flex-1 min-h-[44px] rounded-full border border-[#EAE0DF] dark:border-[#2C2023] text-[14px] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tag)] focus-visible:ring-offset-2"
              >
                Keep editing
              </button>
              <button
                type="button"
                onClick={discardAndClose}
                className="flex-1 min-h-[44px] rounded-full bg-[#8B1E2B] text-white text-[14px] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tag)] focus-visible:ring-offset-2"
              >
                Discard
              </button>
            </div>
          </ConfirmSheet>
        ) : null}
      </div>
    </div>
  );
}
