import { useEffect, useRef, useState, useMemo } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  ChevronRight,
  HelpCircle,
  Layers,
  MoreHorizontal,
  PackagePlus,
  Send,
  Sparkles,
  TrendingUp,
  X,
} from "lucide-react";
import { BottomSheet, SafeImage, UnmaskProgress } from "@/components/ui/Primitives";
import { CATALOG_PRODUCTS, SAMPLE_MOMENT_MEDIA } from "@/data/runtimeData";
import { searchProducts } from "@/services/catalogService";
import { createCommunityPost, type PostTag, type PostType } from "@/services/communityPostService";
import { useUnmaskStore } from "@/store/useUnmaskStore";
import type { BeautyDomain, Product, CommunityExperience } from "@/types/unmask";

interface AskAndExperienceFlowProps {
  mode: PostType; // "question" | "experience"
  open: boolean;
  onClose: () => void;
  initialProductId?: string;
  initialCircleId?: string;
}

export function AskAndExperienceFlow({
  mode,
  open,
  onClose,
  initialProductId,
  initialCircleId,
}: AskAndExperienceFlowProps) {
  const profile = useUnmaskStore((s) => s.profile);
  const customProducts = useUnmaskStore((s) => s.customProducts);
  const routines = useUnmaskStore((s) => s.routines);
  const journeys = useUnmaskStore((s) => s.journeys);
  const addQuestion = useUnmaskStore((s) => s.addQuestion);

  const [step, setStep] = useState<"write" | "tagging" | "preview">("write");
  const [bodyText, setBodyText] = useState("");
  const [optInSkinType, setOptInSkinType] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);
  const [warningMessage, setWarningMessage] = useState<string | null>(null);

  // Tagging state (@ menu)
  const [tagMenuOpen, setTagMenuOpen] = useState(false);
  const [tagCategory, setTagCategory] = useState<"products" | "journeys" | "routines" | null>(null);
  const [tagSearchQuery, setTagSearchQuery] = useState("");
  const [productSearchResults, setProductSearchResults] = useState<Product[]>(CATALOG_PRODUCTS);
  const [searchingProducts, setSearchingProducts] = useState(false);

  // Attached items
  const [selectedProductIds, setSelectedProductIds] = useState<string[]>(initialProductId ? [initialProductId] : []);
  const [selectedJourneyIds, setSelectedJourneyIds] = useState<string[]>([]);
  const [selectedRoutineIds, setSelectedRoutineIds] = useState<string[]>([]);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const allProducts = useMemo(() => [...CATALOG_PRODUCTS, ...customProducts], [customProducts]);
  const myJourneys = journeys.filter((j) => j.authorId === profile.id);
  const followedRoutineIds = routines.map((r) => r.id);
  const routineVisibilityMap = routines.reduce((acc, r) => {
    acc[r.id] = r.status === "planned";
    return acc;
  }, {} as Record<string, boolean>);
  for (const j of myJourneys) {
    routineVisibilityMap[`journey:${j.id}`] = j.visibility === "private";
  }

  useEffect(() => {
    if (!open) return;
    setStep("write");
    setBodyText("");
    setOptInSkinType(true);
    setMenuOpen(false);
    setWarningMessage(null);
    setTagMenuOpen(false);
    setTagCategory(null);
    setTagSearchQuery("");
    setSelectedProductIds(initialProductId ? [initialProductId] : []);
    setSelectedJourneyIds([]);
    setSelectedRoutineIds([]);
    const timer = window.setTimeout(() => textareaRef.current?.focus(), 80);
    return () => window.clearTimeout(timer);
  }, [open, initialProductId]);

  useEffect(() => {
    let active = true;
    const term = tagSearchQuery.trim();
    if (!term) {
      setProductSearchResults(allProducts);
      setSearchingProducts(false);
      return;
    }
    setSearchingProducts(true);
    void searchProducts(term)
      .then((items) => {
        if (!active) return;
        setProductSearchResults(items);
        setSearchingProducts(false);
      })
      .catch(() => {
        if (!active) return;
        setProductSearchResults([]);
        setSearchingProducts(false);
      });
    return () => {
      active = false;
    };
  }, [tagSearchQuery, allProducts]);

  if (!open) return null;

  const isQuestion = mode === "question";
  const titleText = isQuestion ? "Ask a Question" : "Share Experience";
  const subtitleText = isQuestion
    ? "Get real answers from people who actually use it."
    : "Document how a product behaves over time.";
  const placeholderText = isQuestion
    ? "Has anyone used this with combination skin and texture?"
    : "After 2 weeks of nightly use, my skin barrier feels noticeably calmer...";

  const handleBodyChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value;
    if (val.length <= 280) {
      setBodyText(val);
      if (val.endsWith("@")) {
        setTagMenuOpen(true);
        setTagCategory("products");
      }
    }
  };

  const handlePublish = () => {
    const tags: PostTag[] = [
      ...selectedProductIds.map((id) => ({ type: "product" as const, targetId: id })),
      ...selectedJourneyIds.map((id) => ({ type: "journey" as const, targetId: id })),
      ...selectedRoutineIds.map((id) => ({ type: "routine" as const, targetId: id })),
    ];

    const validationResult = createCommunityPost({
      type: mode,
      authorId: profile.id || "user_me",
      authorName: profile.displayName || "You",
      authorAvatar: profile.avatarUrl,
      body: bodyText,
      tags,
      skinType: profile.skinType || "Combination",
      optInSkinType,
      followedRoutineIds,
      routineVisibilityMap,
      productCountLimit: 5,
    });

    if (validationResult.error) {
      alert(validationResult.error);
      return;
    }

    if (validationResult.warning) {
      setWarningMessage(validationResult.warning);
    }

    const primaryProduct = allProducts.find((p) => p.id === selectedProductIds[0]);
    const primaryRoutine = routines.find((r) => r.id === selectedRoutineIds[0]);
    const primaryJourney = journeys.find((j) => j.id === selectedJourneyIds[0]);

    if (isQuestion) {
      addQuestion({
        title: bodyText,
        body: bodyText,
        productId: primaryProduct?.id,
        routineId: primaryRoutine?.id,
        routineTitle: primaryRoutine?.title,
        journeyId: primaryJourney?.id,
        journeyTitle: primaryJourney?.title,
        circleId: initialCircleId,
        skinType: optInSkinType ? profile.skinType || "Combination" : "Combination",
        tags: [primaryProduct?.name, primaryRoutine?.title].filter(Boolean) as string[],
        duration: "2 weeks",
        routine: primaryRoutine?.title || "Daily routine",
        category: primaryProduct?.domain || "Skincare",
      });
    } else {
      const newExp: CommunityExperience = {
        id: `exp-${Date.now()}`,
        author: profile.displayName || "You",
        authorId: profile.id || "user_me",
        avatar: profile.avatarUrl,
        title: bodyText.slice(0, 60),
        body: bodyText,
        productId: primaryProduct?.id || "p1",
        productName: primaryProduct?.name || "Product",
        productBrand: primaryProduct?.brand || "Brand",
        productImage: primaryProduct?.heroImageUrl || SAMPLE_MOMENT_MEDIA[0],
        journeyId: primaryJourney?.id,
        skinType: optInSkinType ? profile.skinType || "Combination" : undefined,
        duration: "2 weeks",
        frequency: "Daily",
        helpful: 1,
        createdAt: "Just now",
        category: primaryProduct?.domain || "Skincare",
      };
      useUnmaskStore.setState((s) => ({
        experiences: [newExp, ...s.experiences],
      }));
    }

    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={titleText}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[460px] max-h-[92vh] overflow-y-auto rounded-t-[28px] sm:rounded-[26px] bg-[#FFFFFF] dark:bg-[#120C0E] text-[#111111] dark:text-[#F5F3F2] border border-[#E8E7E5] dark:border-[#261C1F] shadow-2xl"
      >
        {/* HERO HEADER */}
        <div className="relative h-[210px] sm:h-[224px] overflow-hidden bg-[#2D0810]">
          <SafeImage
            src={SAMPLE_MOMENT_MEDIA[1]}
            alt={titleText}
            className="w-full h-full object-cover object-top"
          />
          <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-b from-black/30 via-[#2D0810]/40 to-[#160408]/95" />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="absolute top-3.5 left-3.5 w-10 h-10 rounded-full bg-black/25 hover:bg-black/45 text-white flex items-center justify-center cursor-pointer transition-colors"
          >
            <X size={20} />
          </button>
          <div className="absolute bottom-6 left-5 right-5">
            <h2 className="text-[26px] font-bold text-white tracking-tight">{titleText}</h2>
            <p className="text-[13.5px] text-white/85 mt-1 leading-snug">{subtitleText}</p>
          </div>
        </div>

        {/* CONTENT */}
        <div className="-mt-4 relative z-10 rounded-t-[24px] bg-[#FFFFFF] dark:bg-[#120C0E] px-5 pt-4 pb-6 space-y-4">
          {step === "write" ? (
            <>
              <div className="flex items-center gap-2.5">
                <SafeImage
                  src={profile.avatarUrl}
                  alt={profile.displayName}
                  className="w-10 h-10 rounded-full object-cover ring-2 ring-white dark:ring-[#120C0E] shrink-0"
                />
                <div className="min-w-0">
                  <p className="text-[13.5px] font-semibold truncate">{profile.displayName}</p>
                  <p className="text-[11.5px] text-[#8C2B3D] dark:text-[#D1687A] truncate">
                    {profile.skinType || "Combination"} Skin
                  </p>
                </div>
              </div>

              {/* Textarea */}
              <div className="rounded-[16px] bg-[#FBF9F9] dark:bg-[#1B1316] border border-[#EAE2E4] dark:border-[#2C2023] focus-within:border-[#690719] p-3.5 transition-colors">
                <textarea
                  ref={textareaRef}
                  rows={4}
                  maxLength={280}
                  value={bodyText}
                  onChange={handleBodyChange}
                  placeholder={placeholderText}
                  className="w-full bg-transparent text-[15px] leading-snug text-[#111111] dark:text-[#F5F3F2] placeholder:text-[#8E8587] outline-none resize-none"
                />
                <div className="flex items-center justify-between mt-2 pt-2 border-t border-[#EAE2E4]/40 dark:border-[#2C2023]/40">
                  <button
                    type="button"
                    onClick={() => {
                      setBodyText((prev) => prev + " @");
                      setTagMenuOpen(true);
                      setTagCategory("products");
                    }}
                    className="text-[12px] font-bold text-[#690719] dark:text-[#D1687A] hover:underline cursor-pointer inline-flex items-center gap-1"
                  >
                    <span>@ Tag product, journey, routine</span>
                  </button>
                  <span className="text-[11.5px] text-[#7A7173] tabular-nums">
                    {bodyText.length} / 280
                  </span>
                </div>
              </div>

              {/* Context Chips */}
              <div className="space-y-2">
                <p className="text-[12.5px] font-semibold text-[#6B6B6B] dark:text-[#A8A1A2]">
                  Context Chips (tap to include)
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setTagCategory("products")}
                    className={`p-2.5 rounded-[12px] border text-left flex items-center gap-2 cursor-pointer ${
                      selectedProductIds.length > 0
                        ? "bg-[#F8EFF1] dark:bg-[#231418] border-[#690719]"
                        : "bg-[#FAF6F6] dark:bg-[#1B1316] border-[#EDE3E5]"
                    }`}
                  >
                    <PackagePlus size={16} className="text-[#690719] dark:text-[#D1687A] shrink-0" />
                    <div className="min-w-0 flex-1">
                      <p className="text-[12px] font-bold truncate">Product</p>
                      <p className="text-[10.5px] text-[#6B6B6B] truncate">
                        {selectedProductIds.length ? `${selectedProductIds.length} attached` : "Attach product"}
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setOptInSkinType((v) => !v)}
                    className={`p-2.5 rounded-[12px] border text-left flex items-center gap-2 cursor-pointer ${
                      optInSkinType
                        ? "bg-[#F8EFF1] dark:bg-[#231418] border-[#690719]"
                        : "bg-[#FAF6F6] dark:bg-[#1B1316] border-[#EDE3E5]"
                    }`}
                  >
                    <Layers size={16} className="text-[#690719] dark:text-[#D1687A] shrink-0" />
                    <div className="min-w-0 flex-1">
                      <p className="text-[12px] font-bold truncate">Skin Type</p>
                      <p className="text-[10.5px] text-[#6B6B6B] truncate">
                        {optInSkinType ? `${profile.skinType || "Combination"} (Shared)` : "Hidden"}
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setTagCategory("routines")}
                    className={`p-2.5 rounded-[12px] border text-left flex items-center gap-2 cursor-pointer ${
                      selectedRoutineIds.length > 0
                        ? "bg-[#F8EFF1] dark:bg-[#231418] border-[#690719]"
                        : "bg-[#FAF6F6] dark:bg-[#1B1316] border-[#EDE3E5]"
                    }`}
                  >
                    <Calendar size={16} className="text-[#690719] dark:text-[#D1687A] shrink-0" />
                    <div className="min-w-0 flex-1">
                      <p className="text-[12px] font-bold truncate">Routine</p>
                      <p className="text-[10.5px] text-[#6B6B6B] truncate">
                        {selectedRoutineIds.length ? `${selectedRoutineIds.length} attached` : "Followed routine"}
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setTagCategory("journeys")}
                    className={`p-2.5 rounded-[12px] border text-left flex items-center gap-2 cursor-pointer ${
                      selectedJourneyIds.length > 0
                        ? "bg-[#F8EFF1] dark:bg-[#231418] border-[#690719]"
                        : "bg-[#FAF6F6] dark:bg-[#1B1316] border-[#EDE3E5]"
                    }`}
                  >
                    <TrendingUp size={16} className="text-[#690719] dark:text-[#D1687A] shrink-0" />
                    <div className="min-w-0 flex-1">
                      <p className="text-[12px] font-bold truncate">Journey</p>
                      <p className="text-[10.5px] text-[#6B6B6B] truncate">
                        {selectedJourneyIds.length ? `${selectedJourneyIds.length} attached` : "Published journey"}
                      </p>
                    </div>
                  </button>
                </div>
              </div>

              {/* Tag Selection Drawer */}
              {tagMenuOpen || tagCategory ? (
                <div className="rounded-[16px] bg-[#FAF6F6] dark:bg-[#1B1316] border border-[#E8DCDD] dark:border-[#2C2023] p-3 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setTagCategory("products")}
                        className={`text-[12px] font-bold px-2.5 py-1 rounded-full ${
                          tagCategory === "products"
                            ? "bg-[#690719] text-white"
                            : "bg-white dark:bg-[#120C0E] text-[#6B6B6B]"
                        }`}
                      >
                        Products (max 5)
                      </button>
                      <button
                        type="button"
                        onClick={() => setTagCategory("journeys")}
                        className={`text-[12px] font-bold px-2.5 py-1 rounded-full ${
                          tagCategory === "journeys"
                            ? "bg-[#690719] text-white"
                            : "bg-white dark:bg-[#120C0E] text-[#6B6B6B]"
                        }`}
                      >
                        Journeys
                      </button>
                      <button
                        type="button"
                        onClick={() => setTagCategory("routines")}
                        className={`text-[12px] font-bold px-2.5 py-1 rounded-full ${
                          tagCategory === "routines"
                            ? "bg-[#690719] text-white"
                            : "bg-white dark:bg-[#120C0E] text-[#6B6B6B]"
                        }`}
                      >
                        Routines
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setTagMenuOpen(false);
                        setTagCategory(null);
                      }}
                      aria-label="Close tag menu"
                      className="text-[#6B6B6B] hover:text-[#111111]"
                    >
                      <X size={16} />
                    </button>
                  </div>

                  {tagCategory === "products" ? (
                    <div className="space-y-2">
                      <input
                        type="text"
                        value={tagSearchQuery}
                        onChange={(e) => setTagSearchQuery(e.target.value)}
                        placeholder="Search products by name or handle..."
                        className="w-full h-[36px] px-3 rounded-full bg-white dark:bg-[#120C0E] border border-[#E5D7D9] text-[13px] outline-none"
                      />
                      <div className="max-h-[140px] overflow-y-auto space-y-1">
                        {searchingProducts ? (
                          <p className="text-[11.5px] text-[#6B6B6B] text-center py-2">Searching products...</p>
                        ) : productSearchResults.length === 0 ? (
                          <p className="text-[11.5px] text-[#6B6B6B] text-center py-2">No products match. Try a different name.</p>
                        ) : (
                          productSearchResults.slice(0, 6).map((prod) => {
                            const selected = selectedProductIds.includes(prod.id);
                            return (
                              <button
                                key={prod.id}
                                type="button"
                                onClick={() => {
                                  if (selected) {
                                    setSelectedProductIds((prev) => prev.filter((id) => id !== prod.id));
                                  } else {
                                    if (selectedProductIds.length >= 5) {
                                      alert("You can tag a maximum of 5 products per post.");
                                      return;
                                    }
                                    setSelectedProductIds((prev) => [...prev, prod.id]);
                                    setBodyText((prev) => `${prev} @${prod.name.toLowerCase().replace(/[^a-z0-9]/g, "")}`);
                                  }
                                }}
                                className={`w-full p-2 rounded-[10px] flex items-center justify-between text-left text-[12.5px] cursor-pointer ${
                                  selected ? "bg-[#F8EFF1] border border-[#690719]" : "bg-white dark:bg-[#120C0E]"
                                }`}
                              >
                                <span className="font-semibold truncate">{prod.name} (@{prod.name.toLowerCase().replace(/[^a-z0-9]/g, "")})</span>
                                {selected ? <Check size={14} className="text-[#690719]" /> : null}
                              </button>
                            );
                          })
                        )}
                      </div>
                    </div>
                  ) : null}

                  {tagCategory === "journeys" ? (
                    <div className="max-h-[140px] overflow-y-auto space-y-1">
                      {journeys.length === 0 ? (
                        <p className="text-[11.5px] text-[#6B6B6B] text-center py-2">No published journeys match.</p>
                      ) : (
                        journeys.map((j) => {
                          const selected = selectedJourneyIds.includes(j.id);
                          return (
                            <button
                              key={j.id}
                              type="button"
                              onClick={() => {
                                if (selected) {
                                  setSelectedJourneyIds((prev) => prev.filter((id) => id !== j.id));
                                } else {
                                  setSelectedJourneyIds((prev) => [...prev, j.id]);
                                  setBodyText((prev) => `${prev} @journey`);
                                }
                              }}
                              className={`w-full p-2 rounded-[10px] flex items-center justify-between text-left text-[12.5px] cursor-pointer ${
                                selected ? "bg-[#F8EFF1] border border-[#690719]" : "bg-white dark:bg-[#120C0E]"
                              }`}
                            >
                              <span className="font-semibold truncate">{j.title} (@journey)</span>
                              {selected ? <Check size={14} className="text-[#690719]" /> : null}
                            </button>
                          );
                        })
                      )}
                    </div>
                  ) : null}

                  {tagCategory === "routines" ? (
                    <div className="max-h-[140px] overflow-y-auto space-y-1">
                      {routines.length === 0 ? (
                        <p className="text-[11.5px] text-[#6B6B6B] text-center py-2">No followed routines available.</p>
                      ) : (
                        routines.map((r) => {
                          const selected = selectedRoutineIds.includes(r.id);
                          return (
                            <button
                              key={r.id}
                              type="button"
                              onClick={() => {
                                if (selected) {
                                  setSelectedRoutineIds((prev) => prev.filter((id) => id !== r.id));
                                } else {
                                  setSelectedRoutineIds((prev) => [...prev, r.id]);
                                  setBodyText((prev) => `${prev} @routine`);
                                }
                              }}
                              className={`w-full p-2 rounded-[10px] flex items-center justify-between text-left text-[12.5px] cursor-pointer ${
                                selected ? "bg-[#F8EFF1] border border-[#690719]" : "bg-white dark:bg-[#120C0E]"
                              }`}
                            >
                              <span className="font-semibold truncate">{r.title} (@routine)</span>
                              {selected ? <Check size={14} className="text-[#690719]" /> : null}
                            </button>
                          );
                        })
                      )}
                    </div>
                  ) : null}
                </div>
              ) : null}

              {warningMessage ? (
                <div className="rounded-[12px] bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 p-3 text-[12px] text-amber-800 dark:text-amber-200">
                  {warningMessage}
                </div>
              ) : null}

              <button
                type="button"
                disabled={bodyText.trim().length < 10}
                onClick={() => setStep("preview")}
                className="w-full min-h-[48px] rounded-full bg-gradient-to-r from-[#8C0D24] via-[#690719] to-[#460410] text-white text-[15px] font-semibold inline-flex items-center justify-center gap-2 shadow-sm cursor-pointer hover:opacity-95 disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <span>Preview</span>
                <ArrowRight size={17} />
              </button>
            </>
          ) : (
            <>
              {/* PREVIEW */}
              <div className="space-y-4">
                <article className="rounded-[20px] bg-[#FFFFFF] dark:bg-[#161012] border border-[#EDE4E5] dark:border-[#2C2023] p-4 space-y-3 shadow-sm">
                  <div className="flex items-center gap-2.5">
                    <SafeImage
                      src={profile.avatarUrl}
                      alt={profile.displayName}
                      className="w-10 h-10 rounded-full object-cover"
                    />
                    <div>
                      <p className="text-[14px] font-bold">{profile.displayName}</p>
                      <p className="text-[12px] text-[#8C2B3D] dark:text-[#D1687A]">
                        {optInSkinType ? `${profile.skinType || "Combination"} Skin` : "Anonymous"}
                      </p>
                    </div>
                  </div>

                  <p className="text-[16px] font-semibold leading-relaxed text-[#111111] dark:text-[#F5F3F2]">
                    {bodyText}
                  </p>

                  <div className="flex flex-wrap gap-2 pt-2">
                    {selectedProductIds.map((id) => {
                      const p = allProducts.find((item) => item.id === id);
                      return p ? (
                        <span key={id} className="font-bold text-[13px]" style={{ color: "var(--unmask-core)" }}>
                          @{p.name.toLowerCase().replace(/[^a-z0-9]/g, "")}
                        </span>
                      ) : null;
                    })}
                    {selectedJourneyIds.map((id) => (
                      <span key={id} className="font-bold text-[13px]" style={{ color: "var(--unmask-core)" }}>
                        @journey
                      </span>
                    ))}
                    {selectedRoutineIds.map((id) => (
                      <span key={id} className="font-bold text-[13px]" style={{ color: "var(--unmask-core)" }}>
                        @routine
                      </span>
                    ))}
                  </div>
                </article>

                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={() => setStep("write")}
                    className="flex-1 min-h-[46px] rounded-full border border-[#E8E7E5] text-[14px] font-semibold cursor-pointer"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={handlePublish}
                    className="flex-1 min-h-[46px] rounded-full bg-gradient-to-r from-[#8C0D24] via-[#690719] to-[#460410] text-white text-[14px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer shadow-sm"
                  >
                    <Send size={16} />
                    <span>Publish</span>
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
