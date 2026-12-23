import { useEffect, useRef, useState, type ChangeEvent } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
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
import { AskAndExperienceFlow } from "@/components/sheets/AskAndExperienceFlow";
import { CircleContentComposerSheet } from "@/components/circles/CircleContentComposerSheet";
import { MessagesSheet } from "@/components/sheets/MessagesSheet";
import { JourneyFlowSheets } from "@/components/journey/JourneyFlowSheets";
import {
  BottomSheet,
  SafeImage,
  UnmaskProgress,
  formatCompactCount,
} from "@/components/ui/Primitives";
import { BEAUTY_DOMAINS, CATALOG_PRODUCTS, SAMPLE_MOMENT_MEDIA } from "@/data/runtimeData";
import { searchProducts } from "@/services/catalogService";
import {
  CategoryFallbackCard,
  MagneticShelfItem,
  ReorderableRoutineList,
} from "@/components/motion";
import { listRoutineCategories } from "@/services/routineService";
import { routineDraftError } from "@/services/routineSchedule";
import { useUnmaskStore } from "@/store/useUnmaskStore";
import { AnimatePresence, m } from "motion/react";
import type { BeautyDomain, Product, Routine, ShelfItem } from "@/types/unmask";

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
  const routines = useUnmaskStore((s) => s.routines);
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

  const [routineId, setRoutineId] = useState("");
  const [journeyId, setJourneyId] = useState("");

  const questionInputRef = useRef<HTMLTextAreaElement | null>(null);
  const productSearchInputRef = useRef<HTMLInputElement | null>(null);
  const skinSectionRef = useRef<HTMLDivElement | null>(null);
  const routineSectionRef = useRef<HTMLDivElement | null>(null);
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
    setRoutineId("");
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
      if (!active) return;
      setSearchResults(items);
      setSearching(false);
    }).catch(() => {
      if (!active) return;
      setSearchResults([]);
      setSearching(false);
    });
    return () => {
      active = false;
    };
  }, [searchQuery, customProducts]);

  if (!open) return null;

  const selectedProduct = allProducts.find((p) => p.id === productId);
  const selectedRoutine = routines.find((r) => r.id === routineId);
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

  const jumpToContext = (focus: "product" | "skin" | "routine" | "journey") => {
    setStep("context");
    if (focus === "product" && !productId) {
      setProductPickerOpen(true);
    }
    window.setTimeout(() => {
      if (focus === "product") productSearchInputRef.current?.focus();
      if (focus === "skin") skinSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      if (focus === "routine") routineSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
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
      routineId: selectedRoutine?.id,
      routineTitle: selectedRoutine?.title,
      journeyId: selectedJourney?.id,
      journeyTitle: selectedJourney?.title,
      circleId: initialCircleId,
      skinType: cleanedSkin,
      tags:
        selectedTags.length > 0
          ? [
              ...selectedTags,
              ...(selectedRoutine ? [selectedRoutine.title] : []),
            ]
          : undefined,
      duration: selectedJourney ? selectedJourney.usageDuration : "Considering",
      routine: selectedRoutine ? `${selectedRoutine.title} Routine` : "Daily routine",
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
                  onClick={() => jumpToContext("routine")}
                  className={`rounded-[14px] px-1.5 py-2.5 flex flex-col items-center justify-center gap-1.5 min-h-[72px] border cursor-pointer transition-colors ${
                    selectedRoutine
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
                      setRoutineId("");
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
              <div ref={routineSectionRef} className="space-y-2">
                <span className="block text-[13.5px] font-bold text-[#111111] dark:text-[#F5F3F2]">
                  Your Routine{" "}
                  <span className="font-normal text-[#6B6B6B] dark:text-[#A8A1A2]">
                    (optional)
                  </span>
                </span>

                {selectedRoutine ? (
                  <div className="rounded-[16px] bg-[#FDFBFA] dark:bg-[#1B1316] border border-[#EDE4E5] dark:border-[#2C2023] p-2.5 flex items-center gap-3">
                    <div className="w-16 h-11 rounded-[10px] overflow-hidden bg-[#F3ECEB] shrink-0">
                      <SafeImage
                        src={selectedRoutine.coverImage}
                        alt={selectedRoutine.title}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-[13.5px] font-bold text-[#111111] dark:text-[#F5F3F2] truncate">
                        {selectedRoutine.title}
                      </p>
                      <p className="text-[11.5px] text-[#6B6B6B] dark:text-[#A8A1A2] truncate">
                        {selectedRoutine.steps.slice(0, 3).map((s) => s.actionTitle).join(" · ")}
                      </p>
                    </div>
                    <button
                      type="button"
                      aria-label="Remove routine"
                      onClick={() => setRoutineId("")}
                      className="min-w-[36px] min-h-[36px] rounded-full flex items-center justify-center text-[#690719] dark:text-[#D1687A] hover:bg-[#F8EFF1] dark:hover:bg-[#231418] cursor-pointer shrink-0"
                    >
                      <X size={17} />
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {routines.map((rit: Routine) => (
                      <button
                        key={rit.id}
                        type="button"
                        onClick={() => setRoutineId(rit.id)}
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

                {selectedRoutine ? (
                  <div className="rounded-[12px] bg-[#FBF8F8] dark:bg-[#1E1518] border border-[#EFE7E8] dark:border-[#2C2023] px-3 py-2 flex items-center gap-2 text-[12.5px] font-medium text-[#2A1F21] dark:text-[#E7E2E0]">
                    <Calendar
                      size={15}
                      className="text-[#690719] dark:text-[#D1687A] shrink-0"
                    />
                    <span className="truncate">{selectedRoutine.title} Routine</span>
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

/* 5. Create Routine Sheet */
function CreateRoutineSheet() {
  const open = useUnmaskStore((s) => s.createRoutineModalOpen);
  const setOpen = useUnmaskStore((s) => s.setCreateRoutineModalOpen);
  const openAddShelfModal = useUnmaskStore((s) => s.openAddShelfModal);
  const createRoutine = useUnmaskStore((s) => s.createRoutine);
  const shelf = useUnmaskStore((s) => s.shelf);

  const [title, setTitle] = useState("");
  const [goalType, setGoalType] = useState<"personal" | "circle">("personal");
  const [selectedSections, setSelectedSections] = useState<Array<"morning" | "afternoon" | "night" | "anytime">>(["morning"]);
  const [routineType, setRoutineType] = useState<"time_based" | "ongoing">("ongoing");
  const [visibility, setVisibility] = useState<"private" | "followers" | "circle" | "public">("private");
  const [duration, setDuration] = useState("30");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [productSection, setProductSection] = useState<Record<string, "morning" | "afternoon" | "night" | "anytime">>({});
  const [frequency, setFrequency] = useState<Record<string, "daily" | "interval" | "weekly" | "twice_daily" | "anytime">>({});
  const [intervals, setIntervals] = useState<Record<string, string>>({});
  const [weekdaysMap, setWeekdaysMap] = useState<Record<string, number[]>>({});
  const [categories, setCategories] = useState<Array<{ id: string; name: string; description: string }>>([]);
  const [categoryChoice, setCategoryChoice] = useState<Record<string, string>>({});
  const [categoryHelpItemId, setCategoryHelpItemId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (open) {
      setSelectedIds([]);
      setTitle("");
      setGoalType("personal");
      setSelectedSections(["morning"]);
      setRoutineType("ongoing");
      setVisibility("private");
      setDuration("30");
      setProductSection({});
      setFrequency({});
      setIntervals({});
      setWeekdaysMap({});
      setCategoryChoice({});
      setCategoryHelpItemId(null);
      setSaving(false);
      setError("");
      void listRoutineCategories().then(setCategories).catch(() => setCategories([]));
    }
  }, [open]);

  const toggleSection = (sec: "morning" | "afternoon" | "night" | "anytime") => {
    setSelectedSections((prev) => {
      if (prev.includes(sec)) {
        return prev.length > 1 ? prev.filter((x) => x !== sec) : prev;
      }
      return [...prev, sec];
    });
  };

  const toggleProduct = (id: string) => {
    setSelectedIds((v) => (v.includes(id) ? v.filter((x) => x !== id) : [...v, id]));
  };

  const toggleWeekday = (itemId: string, day: number) => {
    setWeekdaysMap((prev) => {
      const cur = prev[itemId] ?? [0];
      const next = cur.includes(day) ? (cur.length > 1 ? cur.filter((d) => d !== day) : cur) : [...cur, day].sort();
      return { ...prev, [itemId]: next };
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!shelf.length) {
      setError("Add at least one product to your Shelf before creating a routine.");
      return;
    }
    if (!selectedIds.length) {
      setError("Select at least one Shelf product.");
      return;
    }
    const shelfById = new Map(shelf.map((s) => [s.id, s]));
    const products = selectedIds.flatMap((id, idx) => {
      const item = shelfById.get(id);
      if (!item) return [];
      const freq = frequency[id] || "daily";
      const secKey = productSection[id] || selectedSections[0] || "morning";
      return [{
        shelfItemId: item.id,
        categoryId: categoryChoice[item.id] || item.categoryId || "",
        sectionKey: secKey,
        frequencyType: freq,
        intervalDays: freq === "interval" ? Math.max(2, Number(intervals[id] || 2)) : undefined,
        weekdays: freq === "weekly" ? (weekdaysMap[id] ?? [0]) : undefined,
        sortOrder: idx,
      }];
    });
    const draftError = routineDraftError({ shelfCount: shelf.length, products });
    if (draftError) {
      setError(draftError);
      return;
    }

    const sectionDefs = selectedSections.map((sec) => ({
      key: sec,
      name: sec === "morning" ? "Morning" : sec === "afternoon" ? "Afternoon" : sec === "night" ? "Night" : "Anytime",
      sectionType: sec,
      startTime: sec === "morning" ? "06:00" : sec === "afternoon" ? "12:00" : sec === "night" ? "18:00" : undefined,
      endTime: sec === "morning" ? "11:59" : sec === "afternoon" ? "17:59" : sec === "night" ? "23:59" : undefined,
    }));

    const timeOfDay: "Morning" | "Evening" | "Reset" =
      selectedSections[0] === "night" ? "Evening" : selectedSections[0] === "morning" ? "Morning" : "Reset";

    try {
      setSaving(true);
      const startAt = new Date().toISOString();
      await createRoutine({
        title: title.trim() || `${sectionDefs[0]?.name ?? "Daily"} Practice`,
        subtitle: `${selectedIds.length}-product routine`,
        goalType,
        timeOfDay,
        sections: sectionDefs,
        shelfProducts: products,
        routineType,
        startAt,
        plannedEndAt:
          routineType === "time_based"
            ? new Date(Date.now() + Math.max(1, Number(duration || 30)) * 86400000).toISOString()
            : null,
        visibility,
      });
      setSaving(false);
      setOpen(false);
    } catch (err) {
      setSaving(false);
      setError(err instanceof Error ? err.message : "Could not create routine.");
    }
  };

  const selectedVariantIds = new Set(
    selectedIds
      .map((id) => shelf.find((s) => s.id === id)?.variantId)
      .filter((v): v is string => Boolean(v)),
  );

  const categoryOptions = categories.map((c) => ({
    id: c.id,
    label: c.name,
    explanation: c.description || "Use when this product plays that role in your ritual.",
  }));

  const reorderSelected = (next: Array<{ id: string; label: string; subtitle?: string }>) => {
    setSelectedIds(next.map((row) => row.id));
  };

  return (
    <AnimatePresence>
      {open ? (
    <m.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Create Routine"
    >
      <m.div
        initial={{ opacity: 0, y: 28 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 16 }}
        transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
        className="w-full max-w-[540px] max-h-[92vh] overflow-y-auto rounded-t-[28px] sm:rounded-[26px] bg-white dark:bg-[#120C0E] border border-[#E8E7E5] dark:border-[#261C1F] shadow-2xl"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#EEE6E5] dark:border-[#261C1F]">
          <div>
            <h2 className="text-[18px] font-bold">Create Routine</h2>
            <p className="text-[12px] text-[#6B6B6B] dark:text-[#A8A1A2]">Build your morning &amp; evening ritual from real Shelf products.</p>
          </div>
          <button type="button" onClick={() => setOpen(false)} className="w-10 h-10 rounded-full hover:bg-[#F7F1F1] dark:hover:bg-[#1B1316] flex items-center justify-center"><X size={18} /></button>
        </div>
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {!shelf.length ? (
            <div className="rounded-[16px] bg-[#FFF5F5] dark:bg-[#211216] border border-[#E9CACE] dark:border-[#3A2228] p-4 space-y-3">
              <div>
                <p className="text-[14px] font-semibold">Your Shelf is empty</p>
                <p className="text-[12px] mt-1 text-[#6B6B6B] dark:text-[#A8A1A2]">Add or scan at least one product first. Routines are built from real products on your Shelf.</p>
              </div>
              <button
                type="button"
                onClick={() => { setOpen(false); openAddShelfModal(); }}
                className="min-h-[40px] px-4 rounded-full bg-[#690719] text-white text-[13px] font-semibold cursor-pointer"
              >
                Add Product or Scan Shelf
              </button>
            </div>
          ) : null}

          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Routine name (e.g. Morning Barrier Care)"
            className="w-full min-h-[44px] px-3.5 rounded-[12px] bg-[#F9F8F7] dark:bg-[#1B1316] border border-[#E8E7E5] dark:border-[#261C1F] text-[14px] dark:text-[#F5F3F2]"
          />

          <div className="grid grid-cols-2 gap-2">
            {([["personal", "Personal Goal"], ["circle", "Circle Goal"]] as const).map(([id, label]) => (
              <button key={id} type="button" onClick={() => setGoalType(id)} className={`min-h-[40px] rounded-[11px] text-[13px] font-semibold ${goalType === id ? "bg-[#690719] text-white" : "bg-[#F9F8F7] dark:bg-[#1B1316] border border-[#E8E7E5] dark:border-[#261C1F]"}`}>{label}</button>
            ))}
          </div>

          <div>
            <p className="text-[12px] font-semibold text-[#6B6B6B] dark:text-[#A8A1A2] mb-1.5">Daily sections (pick one or more)</p>
            <div className="grid grid-cols-4 gap-2">
              {(["morning", "afternoon", "night", "anytime"] as const).map((sec) => {
                const active = selectedSections.includes(sec);
                return (
                  <button key={sec} type="button" onClick={() => toggleSection(sec)} className={`min-h-[38px] rounded-[10px] text-[12px] font-semibold capitalize ${active ? "bg-[#690719] text-white" : "bg-[#F9F8F7] dark:bg-[#1B1316] border border-[#E8E7E5] dark:border-[#261C1F]"}`}>{sec}</button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {([["ongoing", "Ongoing"], ["time_based", "Time-Based"]] as const).map(([id, label]) => (
              <button key={id} type="button" onClick={() => setRoutineType(id)} className={`min-h-[40px] rounded-[11px] text-[13px] font-semibold ${routineType === id ? "bg-[#690719] text-white" : "bg-[#F9F8F7] dark:bg-[#1B1316] border border-[#E8E7E5] dark:border-[#261C1F]"}`}>{label}</button>
            ))}
          </div>

          {routineType === "time_based" ? (
            <div>
              <label className="text-[12px] font-semibold">Duration (days)</label>
              <input type="number" min="1" max="3650" value={duration} onChange={(e) => setDuration(e.target.value)} className="mt-1 w-full min-h-[40px] px-3 rounded-[11px] bg-[#F9F8F7] dark:bg-[#1B1316] border border-[#E8E7E5] dark:border-[#261C1F]" />
            </div>
          ) : null}

          <div className="space-y-3">
            <p className="text-[12px] font-semibold text-[#6B6B6B] dark:text-[#A8A1A2]">Choose Shelf products</p>
            {selectedIds.length > 1 ? (
              <ReorderableRoutineList
                items={selectedIds.map((id, idx) => {
                  const item = shelf.find((s) => s.id === id);
                  return {
                    id,
                    label: item?.productName ?? `Product ${idx + 1}`,
                    subtitle: item?.brand,
                  };
                })}
                onReorder={reorderSelected}
              />
            ) : null}
            <div className="space-y-2">
            {shelf.map((item) => {
              const orderIdx = selectedIds.indexOf(item.id);
              const selected = orderIdx >= 0;
              const freq = frequency[item.id] || "daily";
              const category = item.categoryId ? categories.find((c) => c.id === item.categoryId) : undefined;
              const chosenCatId = categoryChoice[item.id] || category?.id || "";
              const duplicateBlocked =
                !selected &&
                Boolean(item.variantId) &&
                selectedVariantIds.has(item.variantId!) &&
                selectedIds.length > 0;
              return (
                <div key={item.id} className="space-y-2">
                  <MagneticShelfItem
                    id={item.id}
                    name={item.productName}
                    brand={item.brand}
                    category={category?.name}
                    imageUrl={item.image}
                    selected={selected}
                    duplicateBlocked={duplicateBlocked}
                    onToggle={toggleProduct}
                  />
                  {selected ? (
                    <div className="mt-3 grid grid-cols-2 gap-2">
                      <select value={chosenCatId} onChange={(e) => setCategoryChoice((v) => ({ ...v, [item.id]: e.target.value }))} className="min-h-[38px] px-2 rounded-[10px] bg-white dark:bg-[#120C0E] border border-[#E8E7E5] dark:border-[#261C1F] text-[12px]">
                        <option value="">{item.categoryId ? "Category identified" : "Choose category"}</option>
                        {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                      </select>
                      <select value={freq} onChange={(e) => setFrequency((v) => ({ ...v, [item.id]: e.target.value as any }))} className="min-h-[38px] px-2 rounded-[10px] bg-white dark:bg-[#120C0E] border border-[#E8E7E5] dark:border-[#261C1F] text-[12px]">
                        <option value="daily">Daily</option>
                        <option value="interval">Every N days</option>
                        <option value="weekly">Weekly</option>
                        <option value="twice_daily">Twice daily</option>
                        <option value="anytime">Anytime</option>
                      </select>
                      {selectedSections.length > 1 ? (
                        <select value={productSection[item.id] || selectedSections[0]} onChange={(e) => setProductSection((v) => ({ ...v, [item.id]: e.target.value as any }))} className="col-span-2 min-h-[36px] px-2 rounded-[10px] bg-white dark:bg-[#120C0E] border border-[#E8E7E5] dark:border-[#261C1F] text-[12px] capitalize">
                          {selectedSections.map((sec) => <option key={sec} value={sec}>Section: {sec}</option>)}
                        </select>
                      ) : null}
                      {freq === "interval" ? (
                        <input type="number" min="2" max="365" value={intervals[item.id] || "2"} onChange={(e) => setIntervals((v) => ({ ...v, [item.id]: e.target.value }))} className="col-span-2 min-h-[38px] px-2 rounded-[10px] bg-white dark:bg-[#120C0E] border border-[#E8E7E5] dark:border-[#261C1F] text-[12px]" placeholder="Every how many days?" />
                      ) : null}
                      {freq === "weekly" ? (
                        <div className="col-span-2 flex gap-1">
                          {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((lbl, d) => {
                            const on = (weekdaysMap[item.id] ?? [0]).includes(d);
                            return (
                              <button key={d} type="button" onClick={() => toggleWeekday(item.id, d)} className={`flex-1 min-h-[32px] rounded-[8px] text-[11px] font-semibold ${on ? "bg-[#690719] text-white" : "bg-white dark:bg-[#120C0E] border border-[#E8E7E5]"}`}>{lbl}</button>
                            );
                          })}
                        </div>
                      ) : null}
                      {!chosenCatId && categoryOptions.length ? (
                        <div className="col-span-2">
                          <CategoryFallbackCard
                            productName={item.productName}
                            options={categoryOptions}
                            selectedCategoryId={categoryChoice[item.id]}
                            onSelect={(categoryId) => setCategoryChoice((v) => ({ ...v, [item.id]: categoryId }))}
                          />
                        </div>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              );
            })}
            </div>
          </div>

          <div>
            <p className="text-[12px] font-semibold text-[#6B6B6B] dark:text-[#A8A1A2] mb-1.5">Visibility</p>
            <div className="grid grid-cols-4 gap-2">
              {(["private", "followers", "circle", "public"] as const).map((v) => (
                <button key={v} type="button" onClick={() => setVisibility(v)} className={`min-h-[36px] rounded-[10px] text-[12px] font-semibold capitalize ${visibility === v ? "bg-[#690719] text-white" : "bg-[#F9F8F7] dark:bg-[#1B1316] border border-[#E8E7E5] dark:border-[#261C1F]"}`}>{v}</button>
              ))}
            </div>
          </div>

          {error ? <p className="text-[12px] text-[#9A2438]">{error}</p> : null}
          <button type="submit" disabled={saving || !shelf.length} className="w-full min-h-[48px] rounded-[13px] bg-[#690719] text-white font-semibold disabled:opacity-45 cursor-pointer">
            {saving ? "Creating…" : "Review & start routine"}
          </button>
        </form>
        {categoryHelpItemId ? (
          <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/40 p-4" onClick={() => setCategoryHelpItemId(null)}>
            <div className="w-full max-w-[420px] max-h-[80vh] overflow-y-auto rounded-[20px] bg-white dark:bg-[#120C0E] p-5" onClick={(e) => e.stopPropagation()}>
              <h3 className="font-bold text-[16px]">Choose a category</h3>
              <p className="text-[12px] text-[#6B6B6B] mt-0.5">Tap any category below to assign it to this product.</p>
              <div className="mt-3 space-y-2">
                {categories.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setCategoryChoice((prev) => ({ ...prev, [categoryHelpItemId]: c.id }));
                      setCategoryHelpItemId(null);
                    }}
                    className="w-full text-left rounded-[12px] border border-[#E8E7E5] dark:border-[#261C1F] p-3 hover:border-[#690719] cursor-pointer"
                  >
                    <p className="text-[13px] font-semibold">{c.name}</p>
                    <p className="text-[11px] text-[#6B6B6B] dark:text-[#A8A1A2]">{c.description}</p>
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : null}
      </m.div>
    </m.div>
      ) : null}
    </AnimatePresence>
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

function CircleComposerSheetHost() {
  const open = useUnmaskStore((s) => s.circleComposerOpen);
  const close = useUnmaskStore((s) => s.closeCircleComposer);
  return <CircleContentComposerSheet open={open} onClose={close} />;
}

function AskQuestionFromModal() {
  const open = useUnmaskStore((s) => s.askModalOpen);
  const productId = useUnmaskStore((s) => s.askModalProductId);
  const circleId = useUnmaskStore((s) => s.askModalCircleId);
  const close = useUnmaskStore((s) => s.closeAskModal);
  return (
    <AskAndExperienceFlow
      mode="question"
      open={open}
      onClose={close}
      initialProductId={productId ?? undefined}
      initialCircleId={circleId ?? undefined}
    />
  );
}

export function GlobalSheets() {
  return (
    <>
      <AskQuestionFromModal />
      <CreateRoutineSheet />
      <JourneyFlowSheets />
      <StoryViewer />
      <MessagesSheet />
      <CircleComposerSheetHost />
    </>
  );
}
