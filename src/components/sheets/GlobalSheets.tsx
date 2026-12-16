import { useEffect, useRef, useState, type ChangeEvent } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Heart,
  HelpCircle,
  Layers,
  MoreHorizontal,
  PackagePlus,
  Pause,
  Play,
  Plus,
  Search,
  Send,
  Share2,
  Sparkles,
  TrendingUp,
  Users,
  X,
} from "lucide-react";
import { MomentSelectionFlow } from "@/components/sheets/MomentSelectionFlow";
import { MessagesSheet } from "@/components/sheets/MessagesSheet";
import {
  BottomSheet,
  SafeImage,
  UnmaskProgress,
  formatCompactCount,
} from "@/components/ui/Primitives";
import { BEAUTY_DOMAINS, CATALOG_PRODUCTS, SAMPLE_MOMENT_MEDIA } from "@/data/runtimeData";
import { searchProducts } from "@/services/catalogService";
import { listRoutineCategories } from "@/services/routineService";
import { useUnmaskStore } from "@/store/useUnmaskStore";
import type { BeautyDomain, Product, Ritual, ShelfItem } from "@/types/unmask";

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
      detail: "Enter the Moment Studio to choose a format or upload media.",
      Icon: Camera,
      onSelect: () => openMomentComposer(),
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
      title: "Create Routine",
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
            className="w-full min-h-[60px] p-3.5 rounded-[16px] bg-[#F9F8F7] dark:bg-[#1B1316] border border-[#E8E7E5] dark:border-[#261C1F] hover:border-[#690719]/45 dark:hover:border-[#3A2B30] dark:hover:bg-[#241A1D] flex items-center gap-3.5 text-left transition-colors cursor-pointer"
          >
            <span className="w-10 h-10 rounded-[12px] bg-[#FFFFFF] dark:bg-[#241A1D] border border-[#E8E7E5] dark:border-[#2C2023] flex items-center justify-center text-[#690719] dark:text-[#D1687A] shrink-0">
              <Icon size={18} />
            </span>
            <div className="flex-1 min-w-0">
              <p className="text-[15px] font-semibold text-[#111111] dark:text-[#F5F3F2]">
                {title}
              </p>
              <p className="text-[12px] text-[#6B6B6B] dark:text-[#A8A1A2] leading-snug">
                {detail}
              </p>
            </div>
            <ChevronRight size={16} className="text-[#6B6B6B] dark:text-[#A8A1A2] shrink-0" />
          </button>
        ))}
      </div>
    </BottomSheet>
  );
}

/* 2. Moment / Experience Composer Flow (Flow 9: MomentSelectionFlow.tsx) */

/* 3. Ask Question Sheet (Flow 8 Screens 01-03: Ask -> Add Context -> Preview & Publish) */
const DEFAULT_SKIN_CONCERN_TAGS = [
  "Combination Skin",
  "Texture",
  "Oily Skin",
  "Dry Skin",
  "Sensitive",
  "Acne-prone",
  "Hyperpigmentation",
];

function AskQuestionSheet() {
  const open = useUnmaskStore((s) => s.askModalOpen);
  const initialProductId = useUnmaskStore((s) => s.askModalProductId);
  const initialCircleId = useUnmaskStore((s) => s.askModalCircleId);
  const close = useUnmaskStore((s) => s.closeAskModal);
  const addQuestion = useUnmaskStore((s) => s.addQuestion);
  const profile = useUnmaskStore((s) => s.profile);
  const customProducts = useUnmaskStore((s) => s.customProducts);
  const rituals = useUnmaskStore((s) => s.rituals);
  const journeys = useUnmaskStore((s) => s.journeys);

  const [step, setStep] = useState<"ask" | "context" | "preview">("ask");
  const [questionText, setQuestionText] = useState("");
  const [extraBody, setExtraBody] = useState("");
  const [showExtraBody, setShowExtraBody] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const [productId, setProductId] = useState(initialProductId || "");
  const [productPickerOpen, setProductPickerOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<Product[]>(CATALOG_PRODUCTS);
  const [searching, setSearching] = useState(false);

  const [selectedTags, setSelectedTags] = useState<string[]>([
    "Combination Skin",
    "Texture",
  ]);
  const [customTagInputOpen, setCustomTagInputOpen] = useState(false);
  const [customTagValue, setCustomTagValue] = useState("");

  const [ritualId, setRitualId] = useState("");
  const [journeyId, setJourneyId] = useState("");

  const questionInputRef = useRef<HTMLTextAreaElement | null>(null);
  const productSearchInputRef = useRef<HTMLInputElement | null>(null);
  const skinSectionRef = useRef<HTMLDivElement | null>(null);
  const ritualSectionRef = useRef<HTMLDivElement | null>(null);
  const journeySectionRef = useRef<HTMLDivElement | null>(null);

  const allProducts = [...CATALOG_PRODUCTS, ...customProducts];
  const myJourneys = journeys.filter((j) => j.authorId === profile.id);
  const availableJourneys = myJourneys.length > 0 ? myJourneys : journeys.slice(0, 3);

  useEffect(() => {
    if (!open) return;
    const defaultSkin = profile.skinType
      ? `${profile.skinType.replace(/ skin$/i, "")} Skin`
      : "Combination Skin";
    setStep("ask");
    setQuestionText("");
    setExtraBody("");
    setShowExtraBody(false);
    setMenuOpen(false);
    setProductId(initialProductId || "");
    setProductPickerOpen(false);
    setSearchQuery("");
    setSelectedTags(defaultSkin === "Combination Skin" ? ["Combination Skin", "Texture"] : [defaultSkin]);
    setCustomTagInputOpen(false);
    setCustomTagValue("");
    setRitualId("");
    setJourneyId("");
    const timer = window.setTimeout(() => questionInputRef.current?.focus(), 80);
    return () => window.clearTimeout(timer);
  }, [open, initialProductId, profile.skinType]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, close]);

  useEffect(() => {
    let active = true;
    const term = searchQuery.trim();
    if (!term) {
      setSearchResults([...CATALOG_PRODUCTS, ...customProducts]);
      setSearching(false);
      return;
    }
    setSearching(true);
    void searchProducts(term).then((items) => {
      if (active) {
        setSearchResults(items);
        setSearching(false);
      }
    });
    return () => {
      active = false;
    };
  }, [searchQuery, customProducts]);

  if (!open) return null;

  const selectedProduct = allProducts.find((p) => p.id === productId);
  const selectedRitual = rituals.find((r) => r.id === ritualId);
  const selectedJourney = journeys.find((j) => j.id === journeyId);

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag],
    );
  };

  const handleAddCustomTag = () => {
    const clean = customTagValue.trim();
    if (!clean) return;
    if (!selectedTags.includes(clean)) {
      setSelectedTags((prev) => [...prev, clean]);
    }
    setCustomTagValue("");
    setCustomTagInputOpen(false);
  };

  const jumpToContext = (focus: "product" | "skin" | "ritual" | "journey") => {
    setStep("context");
    if (focus === "product" && !productId) {
      setProductPickerOpen(true);
    }
    window.setTimeout(() => {
      if (focus === "product") productSearchInputRef.current?.focus();
      if (focus === "skin") skinSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      if (focus === "ritual") ritualSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      if (focus === "journey") journeySectionRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 80);
  };

  const handlePublish = () => {
    const headline = questionText.trim();
    if (!headline) return;
    const primarySkin =
      selectedTags.find((t) => /skin|sensitive|oily|dry|combination/i.test(t)) ||
      profile.skinType ||
      "Combination";
    const cleanedSkin = primarySkin.replace(/ skin$/i, "");
    const category: BeautyDomain = selectedProduct?.domain ?? "Skincare";

    addQuestion({
      title: headline,
      body: extraBody.trim(),
      productId: selectedProduct?.id,
      ritualId: selectedRitual?.id,
      ritualTitle: selectedRitual?.title,
      journeyId: selectedJourney?.id,
      journeyTitle: selectedJourney?.title,
      circleId: initialCircleId,
      skinType: cleanedSkin,
      tags:
        selectedTags.length > 0
          ? [
              ...selectedTags,
              ...(selectedRitual ? [selectedRitual.title] : []),
            ]
          : undefined,
      duration: selectedJourney ? selectedJourney.usageDuration : "Considering",
      routine: selectedRitual ? `${selectedRitual.title} Routine` : "Daily routine",
      category,
    });
  };

  const availableTagChips = Array.from(
    new Set([...DEFAULT_SKIN_CONCERN_TAGS, ...selectedTags]),
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Ask a Question"
      onClick={close}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[460px] max-h-[92vh] overflow-y-auto rounded-t-[28px] sm:rounded-[26px] bg-[#FFFFFF] dark:bg-[#120C0E] text-[#111111] dark:text-[#F5F3F2] border border-[#E8E7E5] dark:border-[#261C1F] shadow-2xl"
      >
        {/* SCREEN 01: ASK A QUESTION (Hero Portrait + Question Box + 4 Context Tiles) */}
        {step === "ask" ? (
          <div>
            {/* Full-Bleed Wine Portrait Hero */}
            <div className="relative h-[230px] sm:h-[246px] overflow-hidden bg-[#2D0810]">
              <SafeImage
                src={SAMPLE_MOMENT_MEDIA[0]}
                alt="Unmask community member"
                className="w-full h-full object-cover object-top"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-b from-black/35 via-[#2D0810]/35 to-[#160408]/95"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-r from-[#2D0810]/85 via-[#2D0810]/30 to-transparent"
              />

              <button
                type="button"
                onClick={close}
                aria-label="Close"
                className="absolute top-3.5 left-3.5 w-10 h-10 rounded-full bg-black/25 hover:bg-black/45 text-white flex items-center justify-center cursor-pointer transition-colors"
              >
                <X size={20} />
              </button>

              <div className="absolute bottom-8 left-5 right-5">
                <h2 className="text-[26px] sm:text-[28px] font-bold tracking-tight text-white leading-tight">
                  Ask a Question
                </h2>
                <p className="text-[13.5px] text-white/85 mt-1 leading-snug max-w-[260px]">
                  Get real answers from people who actually use it.
                </p>
              </div>
            </div>

            {/* Rounded Bottom Content Area */}
            <div className="-mt-5 relative z-10 rounded-t-[24px] bg-[#FFFFFF] dark:bg-[#120C0E] px-5 pt-4 pb-6 space-y-4">
              <div className="flex items-center gap-2.5">
                <SafeImage
                  src={profile.avatarUrl}
                  alt={profile.displayName}
                  className="w-10 h-10 rounded-full object-cover ring-2 ring-white dark:ring-[#120C0E] shrink-0"
                />
                <div className="min-w-0">
                  <p className="text-[13.5px] font-semibold text-[#111111] dark:text-[#F5F3F2] truncate">
                    {profile.displayName}
                  </p>
                  <p className="text-[11.5px] text-[#8C2B3D] dark:text-[#D1687A] truncate">
                    {selectedTags.slice(0, 2).join(" · ") || `${profile.skinType} Skin`}
                  </p>
                </div>
              </div>

              {/* Question Textarea Card */}
              <div className="rounded-[16px] bg-[#FBF9F9] dark:bg-[#1B1316] border border-[#EAE2E4] dark:border-[#2C2023] focus-within:border-[#690719] dark:focus-within:border-[#8F122A] p-3.5 transition-colors">
                <textarea
                  ref={questionInputRef}
                  rows={3}
                  maxLength={280}
                  value={questionText}
                  onChange={(e) => setQuestionText(e.target.value)}
                  placeholder="Has anyone used this with combination skin and texture?"
                  className="w-full bg-transparent text-[15px] leading-snug text-[#111111] dark:text-[#F5F3F2] placeholder:text-[#8E8587] dark:placeholder:text-[#787072] outline-none resize-none"
                />
                <div className="flex items-center justify-end mt-1">
                  <span className="text-[11.5px] text-[#7A7173] dark:text-[#A8A1A2] tabular-nums">
                    {questionText.length} / 280
                  </span>
                </div>
              </div>

              {/* 4 Context Quick-Attach Tiles */}
              <div className="grid grid-cols-4 gap-2">
                <button
                  type="button"
                  onClick={() => jumpToContext("product")}
                  className={`rounded-[14px] px-1.5 py-2.5 flex flex-col items-center justify-center gap-1.5 min-h-[72px] border cursor-pointer transition-colors relative ${
                    selectedProduct
                      ? "bg-[#F8EFF1] dark:bg-[#231418] border-[#690719] dark:border-[#D1687A]"
                      : "bg-[#FAF6F6] dark:bg-[#1B1316] border-[#EDE3E5] dark:border-[#2C2023] hover:border-[#690719]/40"
                  }`}
                >
                  <div className="w-8 h-8 rounded-[10px] bg-white dark:bg-[#120C0E] border border-[#EFE6E7] dark:border-[#2C2023] flex items-center justify-center overflow-hidden">
                    {selectedProduct ? (
                      <SafeImage
                        src={selectedProduct.heroImageUrl}
                        alt={selectedProduct.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <PackagePlus
                        size={17}
                        className="text-[#690719] dark:text-[#D1687A]"
                      />
                    )}
                  </div>
                  <span className="text-[11px] font-semibold text-[#2A1B1D] dark:text-[#F5F3F2] truncate max-w-full">
                    Product
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => jumpToContext("skin")}
                  className={`rounded-[14px] px-1.5 py-2.5 flex flex-col items-center justify-center gap-1.5 min-h-[72px] border cursor-pointer transition-colors ${
                    selectedTags.length > 0
                      ? "bg-[#F8EFF1] dark:bg-[#231418] border-[#690719] dark:border-[#D1687A]"
                      : "bg-[#FAF6F6] dark:bg-[#1B1316] border-[#EDE3E5] dark:border-[#2C2023] hover:border-[#690719]/40"
                  }`}
                >
                  <div className="w-8 h-8 rounded-[10px] bg-white dark:bg-[#120C0E] border border-[#EFE6E7] dark:border-[#2C2023] flex items-center justify-center">
                    <Layers
                      size={17}
                      className="text-[#690719] dark:text-[#D1687A]"
                    />
                  </div>
                  <span className="text-[11px] font-semibold text-[#2A1B1D] dark:text-[#F5F3F2] truncate max-w-full">
                    Skin Type
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => jumpToContext("ritual")}
                  className={`rounded-[14px] px-1.5 py-2.5 flex flex-col items-center justify-center gap-1.5 min-h-[72px] border cursor-pointer transition-colors ${
                    selectedRitual
                      ? "bg-[#F8EFF1] dark:bg-[#231418] border-[#690719] dark:border-[#D1687A]"
                      : "bg-[#FAF6F6] dark:bg-[#1B1316] border-[#EDE3E5] dark:border-[#2C2023] hover:border-[#690719]/40"
                  }`}
                >
                  <div className="w-8 h-8 rounded-[10px] bg-white dark:bg-[#120C0E] border border-[#EFE6E7] dark:border-[#2C2023] flex items-center justify-center">
                    <Calendar
                      size={17}
                      className="text-[#690719] dark:text-[#D1687A]"
                    />
                  </div>
                  <span className="text-[11px] font-semibold text-[#2A1B1D] dark:text-[#F5F3F2] truncate max-w-full">
                    Routine
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => jumpToContext("journey")}
                  className={`rounded-[14px] px-1.5 py-2.5 flex flex-col items-center justify-center gap-1.5 min-h-[72px] border cursor-pointer transition-colors ${
                    selectedJourney
                      ? "bg-[#F8EFF1] dark:bg-[#231418] border-[#690719] dark:border-[#D1687A]"
                      : "bg-[#FAF6F6] dark:bg-[#1B1316] border-[#EDE3E5] dark:border-[#2C2023] hover:border-[#690719]/40"
                  }`}
                >
                  <div className="w-8 h-8 rounded-[10px] bg-white dark:bg-[#120C0E] border border-[#EFE6E7] dark:border-[#2C2023] flex items-center justify-center">
                    <TrendingUp
                      size={17}
                      className="text-[#690719] dark:text-[#D1687A]"
                    />
                  </div>
                  <span className="text-[11px] font-semibold text-[#2A1B1D] dark:text-[#F5F3F2] truncate max-w-full">
                    Journey
                  </span>
                </button>
              </div>

              {/* Primary CTA: Continue -> */}
              <button
                type="button"
                disabled={questionText.trim().length < 2}
                onClick={() => setStep("context")}
                className="w-full min-h-[48px] rounded-full bg-gradient-to-r from-[#8C0D24] via-[#690719] to-[#460410] dark:from-[#8F122A] dark:to-[#690719] text-white text-[15px] font-semibold inline-flex items-center justify-center gap-2 shadow-sm cursor-pointer hover:opacity-95 disabled:opacity-45 disabled:cursor-not-allowed transition-opacity"
              >
                <span>Continue</span>
                <ArrowRight size={17} />
              </button>
            </div>
          </div>
        ) : null}

        {/* SCREEN 02: ADD CONTEXT */}
        {step === "context" ? (
          <div>
            <header className="relative flex items-center justify-between px-4 pt-3.5 pb-3 border-b border-[#F2ECEB] dark:border-[#241A1D]">
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  setStep("ask");
                }}
                aria-label="Back to question"
                className="min-w-[44px] min-h-[44px] -ml-1 rounded-full flex items-center justify-center text-[#111111] dark:text-[#F5F3F2] hover:bg-[#F7F2F2] dark:hover:bg-[#1B1316] cursor-pointer"
              >
                <ArrowLeft size={20} />
              </button>
              <h2 className="text-[17px] font-bold tracking-tight">Add Context</h2>
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                aria-label="Context options"
                className="min-w-[44px] min-h-[44px] -mr-1 rounded-full flex items-center justify-center text-[#690719] dark:text-[#D1687A] hover:bg-[#F7F2F2] dark:hover:bg-[#1B1316] cursor-pointer"
              >
                <MoreHorizontal size={20} />
              </button>

              {menuOpen ? (
                <div className="absolute right-4 top-14 z-20 w-48 rounded-[14px] bg-white dark:bg-[#1B1316] border border-[#E8E2E0] dark:border-[#2C2023] shadow-xl py-1.5 text-[13px]">
                  <button
                    type="button"
                    onClick={() => {
                      setShowExtraBody((v) => !v);
                      setMenuOpen(false);
                    }}
                    className="w-full px-3.5 py-2 text-left hover:bg-[#FAF6F5] dark:hover:bg-[#241A1D] cursor-pointer"
                  >
                    {showExtraBody ? "Hide extra details" : "Add extra details"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setProductId("");
                      setRitualId("");
                      setJourneyId("");
                      setSelectedTags([]);
                      setExtraBody("");
                      setMenuOpen(false);
                    }}
                    className="w-full px-3.5 py-2 text-left text-[#8C2B3D] dark:text-[#D1687A] hover:bg-[#FAF6F5] dark:hover:bg-[#241A1D] cursor-pointer"
                  >
                    Clear all context
                  </button>
                </div>
              ) : null}
            </header>

            <div className="p-5 space-y-5">
              <p className="text-[14px] text-[#3A3536] dark:text-[#B8B0B2] leading-snug">
                Add a bit more detail so the right people can answer.
              </p>

              {/* Product Section */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[13.5px] font-bold text-[#111111] dark:text-[#F5F3F2]">
                    Product
                  </span>
                  {selectedProduct && !productPickerOpen ? (
                    <button
                      type="button"
                      onClick={() => setProductPickerOpen(true)}
                      className="text-[12px] font-semibold text-[#690719] dark:text-[#D1687A] hover:underline cursor-pointer"
                    >
                      Change
                    </button>
                  ) : null}
                </div>

                {selectedProduct && !productPickerOpen ? (
                  <div className="rounded-[16px] bg-[#FDFBFA] dark:bg-[#1B1316] border border-[#EDE4E5] dark:border-[#2C2023] p-3 flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setProductPickerOpen(true)}
                      className="flex-1 min-w-0 flex items-center gap-3 text-left cursor-pointer"
                    >
                      <div className="w-12 h-12 rounded-[10px] bg-white dark:bg-[#120C0E] border border-[#EFE8E6] dark:border-[#261C1F] overflow-hidden shrink-0">
                        <SafeImage
                          src={selectedProduct.heroImageUrl}
                          alt={selectedProduct.name}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-[14px] font-bold text-[#111111] dark:text-[#F5F3F2] truncate">
                          {selectedProduct.name}
                        </p>
                        <p className="text-[12px] text-[#6B6B6B] dark:text-[#A8A1A2] truncate">
                          {selectedProduct.subtitle ||
                            selectedProduct.keyIngredients.slice(0, 2).join(" + ")}
                        </p>
                      </div>
                    </button>
                    <button
                      type="button"
                      aria-label="Remove product"
                      onClick={() => {
                        setProductId("");
                        setProductPickerOpen(true);
                      }}
                      className="min-w-[36px] min-h-[36px] rounded-full flex items-center justify-center text-[#690719] dark:text-[#D1687A] hover:bg-[#F8EFF1] dark:hover:bg-[#231418] cursor-pointer shrink-0"
                    >
                      <X size={17} />
                    </button>
                  </div>
                ) : (
                  <div className="rounded-[16px] bg-[#FAF7F7] dark:bg-[#1B1316] border border-[#EDE4E5] dark:border-[#2C2023] p-3 space-y-2.5">
                    <div className="h-[40px] px-3 rounded-full bg-white dark:bg-[#120C0E] border border-[#E8DFDF] dark:border-[#2C2023] flex items-center gap-2">
                      <Search
                        size={15}
                        className="text-[#690719] dark:text-[#A8A1A2] shrink-0"
                      />
                      <input
                        ref={productSearchInputRef}
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search products, ingredients, brands..."
                        className="flex-1 bg-transparent text-[13.5px] outline-none min-w-0 dark:text-[#F5F3F2]"
                      />
                      {searchQuery ? (
                        <button
                          type="button"
                          onClick={() => setSearchQuery("")}
                          aria-label="Clear product search"
                          className="text-[#6B6B6B] dark:text-[#A8A1A2] cursor-pointer"
                        >
                          <X size={14} />
                        </button>
                      ) : null}
                    </div>

                    <div className="max-h-[176px] overflow-y-auto space-y-1.5 pr-0.5">
                      {searching ? (
                        <UnmaskProgress
                          items={[
                            { text: "Checking your product name", source: "Unmask catalog", icon: "search" },
                            { text: "Looking for the official product", source: "Live Google/Serper search", icon: "web" },
                            { text: "Getting the best matching variation", source: "Serper product search", icon: "web" },
                          ]}
                        />
                      ) : searchResults.length === 0 ? (
                        <p className="text-[12px] text-[#6B6B6B] dark:text-[#A8A1A2] py-2 text-center">
                          No matching products found.
                        </p>
                      ) : (
                        searchResults.slice(0, 8).map((prod) => (
                          <button
                            key={prod.id}
                            type="button"
                            onClick={() => {
                              setProductId(prod.id);
                              setProductPickerOpen(false);
                              setSearchQuery("");
                            }}
                            className={`w-full rounded-[12px] p-2 flex items-center gap-2.5 text-left transition-colors cursor-pointer ${
                              prod.id === productId
                                ? "bg-[#F8EFF1] dark:bg-[#231418] border border-[#690719]/40"
                                : "bg-white dark:bg-[#120C0E] border border-[#EFEAE9] dark:border-[#261C1F] hover:border-[#690719]/35"
                            }`}
                          >
                            <div className="w-9 h-9 rounded-[8px] overflow-hidden bg-[#F7F3F2] shrink-0">
                              <SafeImage
                                src={prod.heroImageUrl}
                                alt={prod.name}
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="text-[13px] font-semibold truncate">
                                {prod.name}
                              </p>
                              <p className="text-[11px] text-[#6B6B6B] dark:text-[#A8A1A2] truncate">
                                {prod.brand} · {prod.category}
                              </p>
                            </div>
                            <ChevronRight size={15} className="text-[#8C2B3D] shrink-0" />
                          </button>
                        ))
                      )}
                    </div>

                    {selectedProduct ? (
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={() => setProductPickerOpen(false)}
                          className="text-[12px] font-semibold text-[#690719] dark:text-[#D1687A] cursor-pointer"
                        >
                          Done
                        </button>
                      </div>
                    ) : null}
                  </div>
                )}
              </div>

              {/* Your Skin Type Section */}
              <div ref={skinSectionRef} className="space-y-2">
                <span className="block text-[13.5px] font-bold text-[#111111] dark:text-[#F5F3F2]">
                  Your Skin Type
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  {availableTagChips.map((chip) => {
                    const active = selectedTags.includes(chip);
                    return (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => toggleTag(chip)}
                        className={`min-h-[36px] px-3.5 py-1 rounded-full text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                          active
                            ? "bg-[#690719] dark:bg-[#7A0B20] text-white"
                            : "bg-[#F8EFF1] dark:bg-[#1E1417] text-[#3A2A2D] dark:text-[#C5BFC0] border border-[#ECE1E3] dark:border-[#2C2023]"
                        }`}
                      >
                        <span>{chip}</span>
                        {active ? <Check size={13} /> : null}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    aria-label="Add custom skin tag"
                    onClick={() => setCustomTagInputOpen((v) => !v)}
                    className="w-9 h-9 rounded-full bg-[#F8EFF1] dark:bg-[#1E1417] border border-[#ECE1E3] dark:border-[#2C2023] text-[#690719] dark:text-[#D1687A] flex items-center justify-center cursor-pointer"
                  >
                    <Plus size={16} />
                  </button>
                </div>
                {customTagInputOpen ? (
                  <div className="flex items-center gap-2 pt-1">
                    <input
                      type="text"
                      value={customTagValue}
                      onChange={(e) => setCustomTagValue(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleAddCustomTag();
                        }
                      }}
                      placeholder="e.g. Fungal acne, Rosacea..."
                      className="flex-1 min-h-[38px] px-3 rounded-full bg-[#FAF7F7] dark:bg-[#1B1316] border border-[#E8DFDF] dark:border-[#2C2023] text-[13px] outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleAddCustomTag}
                      className="min-h-[38px] px-4 rounded-full bg-[#690719] dark:bg-[#7A0B20] text-white text-[12.5px] font-semibold cursor-pointer"
                    >
                      Add
                    </button>
                  </div>
                ) : null}
              </div>

              {/* Your Routine (optional) */}
              <div ref={ritualSectionRef} className="space-y-2">
                <span className="block text-[13.5px] font-bold text-[#111111] dark:text-[#F5F3F2]">
                  Your Routine{" "}
                  <span className="font-normal text-[#6B6B6B] dark:text-[#A8A1A2]">
                    (optional)
                  </span>
                </span>

                {selectedRitual ? (
                  <div className="rounded-[16px] bg-[#FDFBFA] dark:bg-[#1B1316] border border-[#EDE4E5] dark:border-[#2C2023] p-2.5 flex items-center gap-3">
                    <div className="w-16 h-11 rounded-[10px] overflow-hidden bg-[#F3ECEB] shrink-0">
                      <SafeImage
                        src={selectedRitual.coverImage}
                        alt={selectedRitual.title}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-[13.5px] font-bold text-[#111111] dark:text-[#F5F3F2] truncate">
                        {selectedRitual.title}
                      </p>
                      <p className="text-[11.5px] text-[#6B6B6B] dark:text-[#A8A1A2] truncate">
                        {selectedRitual.steps.slice(0, 3).map((s) => s.actionTitle).join(" · ")}
                      </p>
                    </div>
                    <button
                      type="button"
                      aria-label="Remove ritual"
                      onClick={() => setRitualId("")}
                      className="min-w-[36px] min-h-[36px] rounded-full flex items-center justify-center text-[#690719] dark:text-[#D1687A] hover:bg-[#F8EFF1] dark:hover:bg-[#231418] cursor-pointer shrink-0"
                    >
                      <X size={17} />
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {rituals.map((rit: Ritual) => (
                      <button
                        key={rit.id}
                        type="button"
                        onClick={() => setRitualId(rit.id)}
                        className="min-h-[38px] px-3 py-1.5 rounded-[12px] bg-[#FAF6F6] dark:bg-[#1B1316] border border-[#EDE3E5] dark:border-[#2C2023] hover:border-[#690719]/45 text-[12.5px] font-medium text-[#2A1B1D] dark:text-[#E7E2E0] inline-flex items-center gap-2 cursor-pointer"
                      >
                        <Calendar
                          size={14}
                          className="text-[#690719] dark:text-[#D1687A] shrink-0"
                        />
                        <span>{rit.title}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Your Journey (optional) */}
              <div ref={journeySectionRef} className="space-y-2">
                <span className="block text-[13.5px] font-bold text-[#111111] dark:text-[#F5F3F2]">
                  Your Journey{" "}
                  <span className="font-normal text-[#6B6B6B] dark:text-[#A8A1A2]">
                    (optional)
                  </span>
                </span>

                {selectedJourney ? (
                  <div className="rounded-[16px] bg-[#FDFBFA] dark:bg-[#1B1316] border border-[#EDE4E5] dark:border-[#2C2023] p-2.5 flex items-center gap-3">
                    <div className="grid grid-cols-2 gap-[1px] w-16 h-11 rounded-[10px] overflow-hidden bg-[#EAE2E0] shrink-0">
                      <SafeImage
                        src={
                          selectedJourney.milestones[0]?.photo ||
                          selectedJourney.image
                        }
                        alt={selectedJourney.title}
                        className="w-full h-full object-cover"
                      />
                      <SafeImage
                        src={
                          selectedJourney.milestones[
                            selectedJourney.milestones.length - 1
                          ]?.photo ||
                          selectedJourney.secondaryImage ||
                          selectedJourney.image
                        }
                        alt={selectedJourney.title}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-[13.5px] font-bold text-[#111111] dark:text-[#F5F3F2] truncate">
                        {selectedJourney.title}
                      </p>
                      <p className="text-[11.5px] text-[#6B6B6B] dark:text-[#A8A1A2] truncate">
                        {selectedJourney.usageDuration}
                      </p>
                    </div>
                    <button
                      type="button"
                      aria-label="Remove journey"
                      onClick={() => setJourneyId("")}
                      className="min-w-[36px] min-h-[36px] rounded-full flex items-center justify-center text-[#690719] dark:text-[#D1687A] hover:bg-[#F8EFF1] dark:hover:bg-[#231418] cursor-pointer shrink-0"
                    >
                      <X size={17} />
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {availableJourneys.map((j) => (
                      <button
                        key={j.id}
                        type="button"
                        onClick={() => setJourneyId(j.id)}
                        className="min-h-[38px] px-3 py-1.5 rounded-[12px] bg-[#FAF6F6] dark:bg-[#1B1316] border border-[#EDE3E5] dark:border-[#2C2023] hover:border-[#690719]/45 text-[12.5px] font-medium text-[#2A1B1D] dark:text-[#E7E2E0] inline-flex items-center gap-2 cursor-pointer"
                      >
                        <TrendingUp
                          size={14}
                          className="text-[#690719] dark:text-[#D1687A] shrink-0"
                        />
                        <span className="truncate max-w-[200px]">{j.title}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Optional Supporting Context Note */}
              {showExtraBody ? (
                <div className="space-y-1.5">
                  <label className="block text-[12.5px] font-semibold text-[#6B6B6B] dark:text-[#A8A1A2]">
                    More detail (optional)
                  </label>
                  <textarea
                    rows={2}
                    value={extraBody}
                    onChange={(e) => setExtraBody(e.target.value)}
                    placeholder="Share what you're layering with it or how long you've used it..."
                    className="w-full rounded-[14px] p-3 text-[13.5px] bg-[#FAF7F7] dark:bg-[#1B1316] border border-[#EDE4E5] dark:border-[#2C2023] outline-none resize-none dark:text-[#F5F3F2]"
                  />
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowExtraBody(true)}
                  className="text-[12.5px] font-semibold text-[#690719] dark:text-[#D1687A] hover:underline cursor-pointer"
                >
                  + Add extra note (optional)
                </button>
              )}

              {/* Primary CTA: Preview Question -> */}
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  setStep("preview");
                }}
                className="w-full min-h-[48px] rounded-full bg-gradient-to-r from-[#8C0D24] via-[#690719] to-[#460410] dark:from-[#8F122A] dark:to-[#690719] text-white text-[15px] font-semibold inline-flex items-center justify-center gap-2 shadow-sm cursor-pointer hover:opacity-95"
              >
                <span>Preview Question</span>
                <ArrowRight size={17} />
              </button>
            </div>
          </div>
        ) : null}

        {/* SCREEN 03: PREVIEW & PUBLISH */}
        {step === "preview" ? (
          <div>
            <header className="flex items-center justify-between px-4 pt-3.5 pb-3 border-b border-[#F2ECEB] dark:border-[#241A1D]">
              <button
                type="button"
                onClick={() => setStep("context")}
                aria-label="Back to context"
                className="min-w-[44px] min-h-[44px] -ml-1 rounded-full flex items-center justify-center text-[#111111] dark:text-[#F5F3F2] hover:bg-[#F7F2F2] dark:hover:bg-[#1B1316] cursor-pointer"
              >
                <ArrowLeft size={20} />
              </button>
              <h2 className="text-[17px] font-bold tracking-tight">Preview</h2>
              <button
                type="button"
                onClick={() => setStep("ask")}
                aria-label="Edit question"
                className="min-w-[44px] min-h-[44px] -mr-1 rounded-full flex items-center justify-center text-[#690719] dark:text-[#D1687A] hover:bg-[#F7F2F2] dark:hover:bg-[#1B1316] cursor-pointer"
              >
                <MoreHorizontal size={20} />
              </button>
            </header>

            <div className="p-5 space-y-4">
              {/* Live Question Preview Card */}
              <article className="rounded-[20px] bg-[#FFFFFF] dark:bg-[#161012] border border-[#EDE4E5] dark:border-[#2C2023] p-4 space-y-3.5 shadow-[0_2px_12px_rgba(0,0,0,0.03)] dark:shadow-none">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <SafeImage
                      src={profile.avatarUrl}
                      alt={profile.displayName}
                      className="w-10 h-10 rounded-full object-cover shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-[14px] font-bold text-[#111111] dark:text-[#F5F3F2] truncate">
                        {profile.displayName}
                      </p>
                      <p className="text-[12px] font-medium text-[#8C2B3D] dark:text-[#D1687A] truncate">
                        {selectedTags.slice(0, 2).join(" · ") ||
                          `${profile.skinType} Skin`}
                      </p>
                    </div>
                  </div>
                  <span className="w-8 h-8 rounded-[10px] bg-[#F8EFF1] dark:bg-[#231418] text-[#690719] dark:text-[#D1687A] flex items-center justify-center shrink-0">
                    <HelpCircle size={17} />
                  </span>
                </div>

                <h3 className="text-[18px] font-bold leading-snug tracking-tight text-[#111111] dark:text-[#F5F3F2]">
                  {questionText.trim()}
                </h3>

                {extraBody.trim() ? (
                  <p className="text-[13.5px] leading-relaxed text-[#3A3435] dark:text-[#C5BFC0]">
                    {extraBody.trim()}
                  </p>
                ) : null}

                {selectedProduct ? (
                  <div className="rounded-[14px] bg-[#FBF9F9] dark:bg-[#1E1518] border border-[#EDE4E5] dark:border-[#2C2023] px-3 py-2 flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-[8px] overflow-hidden bg-white dark:bg-[#120C0E] shrink-0">
                      <SafeImage
                        src={selectedProduct.heroImageUrl}
                        alt={selectedProduct.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <span className="text-[13px] font-semibold text-[#111111] dark:text-[#F5F3F2] truncate flex-1">
                      {selectedProduct.name}
                    </span>
                    <ChevronRight
                      size={16}
                      className="text-[#8C2B3D] dark:text-[#D1687A] shrink-0"
                    />
                  </div>
                ) : null}

                {selectedTags.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {selectedTags.map((tag) => (
                      <span
                        key={tag}
                        className="px-2.5 py-1 rounded-full bg-[#F8EFF1] dark:bg-[#231418] text-[#690719] dark:text-[#D1687A] text-[12px] font-medium inline-flex items-center gap-1"
                      >
                        <span>{tag}</span>
                        <Check size={12} />
                      </span>
                    ))}
                  </div>
                ) : null}

                {selectedRitual ? (
                  <div className="rounded-[12px] bg-[#FBF8F8] dark:bg-[#1E1518] border border-[#EFE7E8] dark:border-[#2C2023] px-3 py-2 flex items-center gap-2 text-[12.5px] font-medium text-[#2A1F21] dark:text-[#E7E2E0]">
                    <Calendar
                      size={15}
                      className="text-[#690719] dark:text-[#D1687A] shrink-0"
                    />
                    <span className="truncate">{selectedRitual.title} Routine</span>
                  </div>
                ) : null}

                {selectedJourney ? (
                  <div className="rounded-[12px] bg-[#FBF8F8] dark:bg-[#1E1518] border border-[#EFE7E8] dark:border-[#2C2023] px-3 py-2 flex items-center gap-2 text-[12.5px] font-medium text-[#2A1F21] dark:text-[#E7E2E0]">
                    <TrendingUp
                      size={15}
                      className="text-[#690719] dark:text-[#D1687A] shrink-0"
                    />
                    <span className="truncate">
                      {selectedJourney.title} ({selectedJourney.usageDuration})
                    </span>
                  </div>
                ) : null}
              </article>

              {/* Blush Callout Info Banner */}
              <div className="rounded-[16px] bg-[#F9EFF1] dark:bg-[#211216] border border-[#F0DFE2] dark:border-[#361C23] p-3.5 flex items-start gap-3">
                <Users
                  size={18}
                  className="text-[#690719] dark:text-[#D1687A] shrink-0 mt-0.5"
                />
                <div className="min-w-0">
                  <p className="text-[13.5px] font-bold text-[#5A0817] dark:text-[#F2BDC7]">
                    People with experience can answer
                  </p>
                  <p className="text-[12px] text-[#6E3D47] dark:text-[#D4A7B0] leading-snug mt-0.5">
                    Your context helps surface answers from users, creators and brands
                    who&apos;ve actually used this.
                  </p>
                </div>
              </div>

              {/* Publish Question CTA */}
              <button
                type="button"
                onClick={handlePublish}
                className="w-full min-h-[48px] rounded-full bg-gradient-to-r from-[#8C0D24] via-[#690719] to-[#460410] dark:from-[#8F122A] dark:to-[#690719] text-white text-[15px] font-semibold inline-flex items-center justify-center gap-2 shadow-sm cursor-pointer hover:opacity-95"
              >
                <Send size={16} />
                <span>Publish Question</span>
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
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
          <label className="block text-[12px] font-medium text-[#6B6B6B] dark:text-[#A8A1A2]">
            Product
          </label>
          <select
            value={productId}
            onChange={(e) => setProductId(e.target.value)}
            className="w-full min-h-[44px] px-3 rounded-[10px] bg-[#F9F8F7] dark:bg-[#1B1316] border border-[#E8E7E5] dark:border-[#261C1F] text-[13px] dark:text-[#F5F3F2]"
          >
            {CATALOG_PRODUCTS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.brand} · {p.name}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label className="block text-[12px] font-medium text-[#6B6B6B] dark:text-[#A8A1A2]">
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
                    ? "bg-[#690719] dark:bg-[#7A0B20] dark:hover:bg-[#8F122A] text-white dark:text-[#F5F3F2]"
                    : "bg-[#F9F8F7] dark:bg-[#1B1316] border border-[#E8E7E5] dark:border-[#261C1F] text-[#6B6B6B] dark:text-[#A8A1A2]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Show Your Shelf Verification */}
        <div className="rounded-[16px] bg-[#F9F8F7] dark:bg-[#1B1316] border border-[#E8E7E5] dark:border-[#261C1F] p-3.5 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-[14px] font-semibold">Show Your Shelf verification</p>
              <p className="text-[12px] text-[#6B6B6B] dark:text-[#A8A1A2]">
                Confirm physical ownership to boost trust on your notes.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setVerifiedShelf((v) => !v)}
              aria-label="Toggle Show Your Shelf verification"
              className={`w-11 h-6 rounded-full flex items-center px-0.5 cursor-pointer shrink-0 transition-colors ${
                verifiedShelf
                  ? "bg-[#690719] dark:bg-[#7A0B20] justify-end"
                  : "bg-[#E8E7E5] dark:bg-[#120C0E] dark:border dark:border-[#2C2023] justify-start"
              }`}
            >
              <span className="w-5 h-5 rounded-full bg-white dark:bg-[#F5F3F2]" />
            </button>
          </div>

          <div className="flex items-center gap-3">
            <label className="min-h-[38px] px-3 rounded-[10px] border border-[#E8E7E5] dark:border-[#2C2023] bg-[#FFFFFF] dark:bg-[#241A1D] inline-flex items-center gap-1.5 text-[12px] font-semibold cursor-pointer">
              <Camera size={14} className="text-[#690719] dark:text-[#D1687A]" />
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
                className="w-10 h-10 rounded-[8px] object-cover border border-[#E8E7E5] dark:border-[#261C1F]"
              />
            ) : null}
          </div>
        </div>

        <input
          type="text"
          value={usageContext}
          onChange={(e) => setUsageContext(e.target.value)}
          placeholder="Usage context (e.g. Morning after serum)"
          className="w-full min-h-[42px] px-3 rounded-[10px] bg-[#F9F8F7] dark:bg-[#1B1316] border border-[#E8E7E5] dark:border-[#261C1F] text-[13px] dark:text-[#F5F3F2]"
        />

        <textarea
          rows={2}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Personal note on texture, finish, or repurchase verdict..."
          className="w-full px-3 py-2 rounded-[10px] bg-[#F9F8F7] dark:bg-[#1B1316] border border-[#E8E7E5] dark:border-[#261C1F] text-[13px] dark:text-[#F5F3F2]"
        />

        <button
          type="submit"
          className="w-full min-h-[46px] rounded-[12px] bg-[#690719] dark:bg-[#7A0B20] dark:hover:bg-[#8F122A] text-white dark:text-[#F5F3F2] text-[14px] font-semibold cursor-pointer hover:opacity-95"
        >
          Save to Shelf
        </button>
      </form>
    </BottomSheet>
  );
}

/* 5. Create Routine Sheet */
function CreateRitualSheet() {
  const open = useUnmaskStore((s) => s.createRitualModalOpen);
  const setOpen = useUnmaskStore((s) => s.setCreateRitualModalOpen);
  const createRitual = useUnmaskStore((s) => s.createRitual);
  const shelf = useUnmaskStore((s) => s.shelf);

  const [title,setTitle]=useState("");
  const [timeOfDay,setTimeOfDay]=useState<"Morning"|"Evening"|"Reset">("Morning");
  const [routineType,setRoutineType]=useState<"time_based"|"ongoing">("ongoing");
  const [duration,setDuration]=useState("30");
  const [selectedIds,setSelectedIds]=useState<string[]>([]);
  const [frequency,setFrequency]=useState<Record<string,"daily"|"interval"|"weekly"|"twice_daily"|"anytime">>({});
  const [intervals,setIntervals]=useState<Record<string,string>>({});
  const [categories,setCategories]=useState<Array<{id:string;name:string;description:string}>>([]);
  const [categoryChoice,setCategoryChoice]=useState<Record<string,string>>({});
  const [categoryHelp,setCategoryHelp]=useState<string|null>(null);
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState("");

  useEffect(()=>{ if(open){ setSelectedIds([]); setTitle(""); setDuration("30"); setError(""); void listRoutineCategories().then(setCategories).catch(()=>setCategories([])); } },[open]);

  const toggle=(id:string)=>{
    setSelectedIds(v=>v.includes(id)?v.filter(x=>x!==id):[...v,id]);
  };

  const handleSubmit=async(e:React.FormEvent)=>{
    e.preventDefault(); setError("");
    if(!shelf.length){ setError("Add at least one product to your Shelf before creating a routine."); return; }
    if(!selectedIds.length){ setError("Select at least one Shelf product."); return; }
    const chosen=shelf.filter(s=>selectedIds.includes(s.id));
    const products=chosen.map((item)=>({
      shelfItemId:item.id,
      categoryId:item.categoryId || categoryChoice[item.id] || "",
      frequencyType:frequency[item.id]||"daily",
      intervalDays:frequency[item.id]==="interval"?Math.max(2,Number(intervals[item.id]||2)):undefined,
    }));
    if(products.some(p=>!p.categoryId)){ setError("Choose a category for each product that could not be identified automatically."); return; }
    try{
      setSaving(true);
      const startAt=new Date().toISOString();
      await createRitual({
        title:title.trim()||`${timeOfDay} Practice`,
        subtitle:`${selectedIds.length}-product routine`,
        timeOfDay,
        shelfProducts:products,
        routineType,
        startAt,
        plannedEndAt:routineType==="time_based"?new Date(Date.now()+Number(duration)*86400000).toISOString():null,
        visibility:"private",
      });
      setSaving(false);
      setOpen(false);
    }catch(err){ setSaving(false); setError(err instanceof Error?err.message:"Could not create routine."); }
  };

  return (
    <div className={`fixed inset-0 z-50 ${open?"flex":"hidden"} items-end sm:items-center justify-center bg-black/55 p-0 sm:p-4`} role="dialog" aria-modal="true" aria-label="Create Routine">
      <div className="w-full max-w-[520px] max-h-[92vh] overflow-y-auto rounded-t-[28px] sm:rounded-[26px] bg-white dark:bg-[#120C0E] border border-[#E8E7E5] dark:border-[#261C1F] shadow-2xl">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#EEE6E5] dark:border-[#261C1F]">
          <div><h2 className="text-[18px] font-bold">Create Routine</h2><p className="text-[12px] text-[#6B6B6B] dark:text-[#A8A1A2]">Build it from your Shelf, not from a generic checklist.</p></div>
          <button type="button" onClick={()=>setOpen(false)} className="w-10 h-10 rounded-full hover:bg-[#F7F1F1] dark:hover:bg-[#1B1316] flex items-center justify-center"><X size={18}/></button>
        </div>
        <form onSubmit={handleSubmit} className="p-5 space-y-5">
          {!shelf.length ? (
            <div className="rounded-[16px] bg-[#FFF5F5] dark:bg-[#211216] border border-[#E9CACE] p-4">
              <p className="text-[14px] font-semibold">Your Shelf is empty</p>
              <p className="text-[12px] mt-1 text-[#6B6B6B] dark:text-[#A8A1A2]">Add a product first. Routine creation is intentionally blocked until you have a real Shelf product.</p>
            </div>
          ) : null}
          <input value={title} onChange={e=>setTitle(e.target.value)} placeholder="Routine name (e.g. Morning Barrier Care)" className="w-full min-h-[44px] px-3.5 rounded-[12px] bg-[#F9F8F7] dark:bg-[#1B1316] border border-[#E8E7E5] dark:border-[#261C1F] text-[14px] dark:text-[#F5F3F2]"/>
          <div className="grid grid-cols-3 gap-2">
            {(["Morning","Evening","Reset"] as const).map(t=><button key={t} type="button" onClick={()=>setTimeOfDay(t)} className={`min-h-[42px] rounded-[11px] text-[13px] font-semibold ${timeOfDay===t?"bg-[#690719] text-white":"bg-[#F9F8F7] dark:bg-[#1B1316] border border-[#E8E7E5]"}`}>{t}</button>)}
          </div>
          <div className="grid grid-cols-2 gap-2">
            {([["ongoing","Ongoing"],["time_based","Time-Based"]] as const).map(([id,label])=><button key={id} type="button" onClick={()=>setRoutineType(id)} className={`min-h-[42px] rounded-[11px] text-[13px] font-semibold ${routineType===id?"bg-[#690719] text-white":"bg-[#F9F8F7] dark:bg-[#1B1316] border border-[#E8E7E5]"}`}>{label}</button>)}
          </div>
          {routineType==="time_based" ? <div><label className="text-[12px] font-semibold">Duration (days)</label><input type="number" min="1" max="3650" value={duration} onChange={e=>setDuration(e.target.value)} className="mt-1 w-full min-h-[42px] px-3 rounded-[11px] bg-[#F9F8F7] dark:bg-[#1B1316] border border-[#E8E7E5]"/></div>:null}
          <div className="space-y-2">
            <p className="text-[12px] font-semibold text-[#6B6B6B] dark:text-[#A8A1A2]">Choose Shelf products</p>
            {shelf.map(item=>{
              const selected=selectedIds.includes(item.id); const freq=frequency[item.id]||"daily"; const category=item.categoryId?categories.find(c=>c.id===item.categoryId):undefined;
              return <div key={item.id} className={`rounded-[14px] border p-3 ${selected?"border-[#690719] bg-[#FAF4F4] dark:bg-[#1E1417]":"border-[#E8E7E5] dark:border-[#2C2023]"}`}>
                <button type="button" onClick={()=>toggle(item.id)} className="w-full flex items-center gap-3 text-left">
                  <SafeImage src={item.image} alt={item.productName} className="w-12 h-12 rounded-[9px] object-cover bg-[#F5F0F0]"/>
                  <div className="min-w-0 flex-1"><p className="text-[14px] font-semibold truncate">{item.productName}</p><p className="text-[12px] text-[#6B6B6B] dark:text-[#A8A1A2]">{item.brand}</p></div>
                  <span className={`w-6 h-6 rounded-full border flex items-center justify-center text-[11px] ${selected?"bg-[#690719] text-white border-[#690719]":""}`}>{selected?selectedIds.indexOf(item.id)+1:""}</span>
                </button>
                {selected ? <div className="mt-3 grid grid-cols-2 gap-2">
                  <select value={category?.id||categoryChoice[item.id]||""} onChange={e=>setCategoryChoice(v=>({...v,[item.id]:e.target.value}))} className="min-h-[40px] px-2 rounded-[10px] bg-white dark:bg-[#120C0E] border border-[#E8E7E5] text-[12px]">
                    <option value="">{item.categoryId?"Category identified":"Choose category"}</option>
                    {categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                  <select value={freq} onChange={e=>setFrequency(v=>({...v,[item.id]:e.target.value as any}))} className="min-h-[40px] px-2 rounded-[10px] bg-white dark:bg-[#120C0E] border border-[#E8E7E5] text-[12px]">
                    <option value="daily">Daily</option><option value="interval">Every N days</option><option value="weekly">Weekly</option><option value="twice_daily">Twice daily</option><option value="anytime">Anytime</option>
                  </select>
                  {freq==="interval" ? <input type="number" min="2" max="365" value={intervals[item.id]||"2"} onChange={e=>setIntervals(v=>({...v,[item.id]:e.target.value}))} className="col-span-2 min-h-[40px] px-2 rounded-[10px] bg-white dark:bg-[#120C0E] border border-[#E8E7E5] text-[12px]" placeholder="Every how many days?"/>:null}
                  {!item.categoryId ? <button type="button" onClick={()=>setCategoryHelp(category?.id??item.id)} className="col-span-2 text-left text-[11px] text-[#690719]">Category uncertain? Choose the closest match. Each option explains its role.</button>:null}
                </div>:null}
              </div>
            })}
          </div>
          {error ? <p className="text-[12px] text-[#9A2438]">{error}</p>:null}
          <button type="submit" disabled={saving||!shelf.length} className="w-full min-h-[48px] rounded-[13px] bg-[#690719] text-white font-semibold disabled:opacity-45">{saving?"Creating…":"Review & start routine"}</button>
        </form>
        {categoryHelp ? <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/40 p-4" onClick={()=>setCategoryHelp(null)}><div className="w-full max-w-[420px] rounded-[20px] bg-white dark:bg-[#120C0E] p-5" onClick={e=>e.stopPropagation()}><h3 className="font-bold">Choose a category</h3><div className="mt-3 space-y-2">{categories.map(c=><button key={c.id} type="button" onClick={()=>setCategoryHelp(null)} className="w-full text-left rounded-[12px] border border-[#E8E7E5] p-3"><p className="text-[13px] font-semibold">{c.name}</p><p className="text-[11px] text-[#6B6B6B]">{c.description}</p></button>)}</div></div></div>:null}
      </div>
    </div>
  );
}

/* 6. Fullscreen Story Viewer */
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
      className="fixed inset-0 z-50 bg-[#050304] text-white flex items-center justify-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`${active.name} story`}
    >
      <div className="relative w-full h-full sm:max-w-[430px] sm:max-h-[820px] sm:aspect-[9/16] sm:rounded-[28px] overflow-hidden bg-[#0A0607] shadow-2xl flex flex-col justify-between">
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
                  className="min-h-[40px] px-3.5 py-2 rounded-[12px] bg-[#7A0B20] text-[#F5F3F2] text-[12px] font-semibold truncate max-w-[210px] cursor-pointer hover:bg-[#8F122A]"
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
                  className={liked ? "fill-[#D1687A] text-[#D1687A]" : "text-white"}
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
      <MomentSelectionFlow />
      <AskQuestionSheet />
      <AddShelfSheet />
      <CreateRitualSheet />
      <StoryViewer />
      <MessagesSheet />
    </>
  );
}
