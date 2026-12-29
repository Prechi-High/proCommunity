import { useEffect, useRef, useState } from "react";
import {
  JourneyCurrentRoutineCard,
  JourneyOwnerActions,
  JourneyProgressCard,
  JourneyRoutineHistory,
  useJourneyDetailData,
} from "@/components/journey/JourneyDetailExtras";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Bell,
  BellRing,
  Bookmark,
  BookOpen,
  Calendar,
  Camera,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Crown,
  Droplet,
  Flag,
  Heart,
  HelpCircle,
  Layers,
  Lock,
  Maximize2,
  MessageCircle,
  Minimize2,
  MoreHorizontal,
  PackagePlus,
  Pause,
  PenLine,
  Pin,
  Play,
  Plus,
  Quote,
  Radio,
  Search,
  Send,
  Share2,
  Sparkles,
  Star,
  Store,
  Target,
  TrendingUp,
  Users,
  X,
  Zap,
} from "lucide-react";
import {
  BrandMuseBadge,
  EmptyState,
  JourneyCard,
  JourneyTimeline,
  MomentCard,
  OfficialBrandIndicator,
  ProductCard,
  QuestionCard,
  RoutineCard,
  RoutineSessionCard,
  SafeImage,
  formatCompactCount,
} from "@/components/ui/Primitives";
import { CommunityPostDetail } from "@/components/posts/CommunityPostViews";
import { ProductCommunityLists } from "@/components/posts/ProductCommunityLists";
import { CircleHome } from "@/components/circles/CircleHome";
import { CircleLiveHub } from "@/components/circles/CircleLiveHub";
import { useCircleLiveData } from "@/hooks/useCircleLiveData";
import { RitualStepCard } from "@/components/motion";
import { isUuidId } from "@/lib/circleCompat";
import * as circleService from "@/services/circleService";
import { loadCircleLinkedRoutinePreview } from "@/services/routineService";
import { VideoCommentSheet } from "@/components/sheets/VideoCommentSheet";
import { MomentMediaStage } from "@/components/moments/MomentMediaStage";
import { loadMomentById } from "@/services/communityDataService";
import { loadPublicProfileCard } from "@/services/momentEngagementService";
import { AFFILIATE_PRODUCTS, BEAUTY_DOMAINS, CATALOG_PRODUCTS, SAMPLE_MOMENT_MEDIA } from "@/data/runtimeData";
import { getProductById } from "@/services/catalogService";
import type { CreatorProfile, Product } from "@/types/unmask";
import { CreatorProfileExperience } from "@/pages/ProfilePage";
import { useModerationStore } from "@/store/useModerationStore";
import { useNavigationStore } from "@/store/useNavigationStore";
import { useUnmaskStore } from "@/store/useUnmaskStore";
import {
  getTotalCommentsCount,
  useVideoCommentsStore,
} from "@/store/useVideoCommentsStore";
import type { ContextView } from "@/types/unmask";

function ContextHeader({
  title,
  kicker,
  rightSlot,
}: {
  title: string;
  kicker?: string;
  rightSlot?: React.ReactNode;
}) {
  const popContext = useUnmaskStore((s) => s.popContext);

  return (
    <div className="flex items-center justify-between gap-3 pb-4 border-b border-[#E8E7E5] dark:border-[#261C1F]">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={popContext}
          aria-label="Go back"
          className="min-w-[44px] min-h-[44px] -ml-2 rounded-full flex items-center justify-center text-[#111111] dark:text-[#F5F3F2] hover:bg-[#F9F8F7] dark:hover:bg-[#1B1316] cursor-pointer shrink-0"
        >
          <ArrowLeft size={20} />
        </button>
        <div className="min-w-0">
          {kicker ? (
            <p className="text-[12px] font-semibold text-[#690719] dark:text-[#D1687A] truncate">
              {kicker}
            </p>
          ) : null}
          <h1 className="text-[20px] sm:text-[22px] font-semibold tracking-tight text-[#111111] dark:text-[#F5F3F2] truncate">
            {title}
          </h1>
        </div>
      </div>
      {rightSlot ? <div className="shrink-0">{rightSlot}</div> : null}
    </div>
  );
}

/* 1. PRODUCT DETAIL */
function ProductDetailView({ id }: { id: string }) {
  const [tab, setTab] = useState<"know" | "evidence" | "questions" | "buy">("know");
  const catalogProduct = CATALOG_PRODUCTS.find((p) => p.id === id) as Product | undefined;
  const [remoteProduct, setRemoteProduct] = useState<Product | null>(null);
  const [productLoading, setProductLoading] = useState(!catalogProduct);

  useEffect(() => {
    if (catalogProduct) {
      setRemoteProduct(null);
      setProductLoading(false);
      return;
    }
    let active = true;
    setProductLoading(true);
    void getProductById(id)
      .then((row) => {
        if (active) setRemoteProduct(row);
      })
      .finally(() => {
        if (active) setProductLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id, catalogProduct]);

  const product = catalogProduct || remoteProduct;
  const experiences = useUnmaskStore((s) => s.experiences);
  const questions = useUnmaskStore((s) => s.questions);
  const journeys = useUnmaskStore((s) => s.journeys);
  const moments = useUnmaskStore((s) => s.moments);
  const routines = useUnmaskStore((s) => s.routines);
  const shelf = useUnmaskStore((s) => s.shelf);
  const savedProducts = useUnmaskStore((s) => s.savedProducts);

  const toggleSaveProduct = useUnmaskStore((s) => s.toggleSaveProduct);
  const openAddShelfModal = useUnmaskStore((s) => s.openAddShelfModal);
  const openAskModal = useUnmaskStore((s) => s.openAskModal);
  const navigateContext = useUnmaskStore((s) => s.navigateContext);

  if (productLoading) {
    return <p className="text-[14px] text-[#6B6B6B]">Loading product…</p>;
  }

  if (!product) {
    return (
      <div className="space-y-6">
        <ContextHeader title="Product not found" />
        <EmptyState
          title="Product unavailable"
          reason="This product could not be located in the current catalog."
          actionLabel="Return"
          onAction={() => useUnmaskStore.getState().popContext()}
        />
      </div>
    );
  }

  const productExperiences = experiences.filter((e) => e.productId === product.id);
  const productQuestions = questions.filter((q) => q.productId === product.id);
  const productJourneys = journeys.filter((j) => j.productId === product.id);
  const productMoments = moments.filter((m) => m.productId === product.id);
  const productRoutines = routines.filter((r) =>
    r.steps.some((st) => st.productId === product.id),
  );
  const onShelf = shelf.some((s) => s.productId === product.id);
  const saved = savedProducts.includes(product.id);

  return (
    <div className="space-y-6">
      <ContextHeader
        title={product.name}
        kicker={`${product.brand} · ${product.category}`}
        rightSlot={
          <button
            type="button"
            onClick={() => toggleSaveProduct(product.id)}
            aria-label="Save product"
            className="min-w-[44px] min-h-[44px] rounded-[10px] border border-[#E8E7E5] dark:border-[#2C2023] dark:bg-[#1B1316] dark:hover:bg-[#241A1D] flex items-center justify-center cursor-pointer"
          >
            <Bookmark
              size={18}
              className={
                saved
                  ? "fill-[#690719] text-[#690719] dark:fill-[#D1687A] dark:text-[#D1687A]"
                  : "text-[#6B6B6B] dark:text-[#A8A1A2]"
              }
            />
          </button>
        }
      />

      {/* Product Identity Split */}
      <div className="grid grid-cols-1 md:grid-cols-[280px_minmax(0,1fr)] gap-6 items-start">
        <div className="aspect-square rounded-[20px] overflow-hidden bg-[#F9F8F7] dark:bg-[#120C0E] border border-[#E8E7E5] dark:border-[#261C1F]">
          <SafeImage
            src={product.heroImageUrl}
            alt={product.name}
            className="w-full h-full object-cover"
          />
        </div>

        <div className="space-y-4">
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => navigateContext({ type: "brand", id: product.brandId })}
              className="text-[13px] font-semibold text-[#690719] dark:text-[#D1687A] hover:underline cursor-pointer"
            >
              {product.brand} · View Brand Profile
            </button>
            <h2 className="text-[24px] sm:text-[28px] font-semibold leading-tight text-[#111111] dark:text-[#F5F3F2]">
              {product.name}
            </h2>
            <p className="text-[15px] leading-relaxed text-[#6B6B6B] dark:text-[#A8A1A2]">
              {product.description}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-[13px] text-[#111111] dark:text-[#F5F3F2] tabular-nums">
            <span className="inline-flex items-center gap-1 font-semibold">
              <Star size={14} className="fill-[#690719] text-[#690719] dark:fill-[#D1687A] dark:text-[#D1687A]" />
              {product.rating.toFixed(1)} ({product.ratingCount.toLocaleString()})
            </span>
            <span className="text-[#6B6B6B] dark:text-[#A8A1A2]">
              {product.activeUsersCount} actively using
            </span>
            <span className="text-[#6B6B6B] dark:text-[#A8A1A2]">
              {productJourneys.length} Journeys · {productQuestions.length} Questions
            </span>
          </div>

          <div className="flex flex-wrap gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => openAddShelfModal(product.id)}
              className="min-h-[44px] px-5 py-2.5 rounded-[12px] bg-[#690719] dark:bg-[#7A0B20] dark:hover:bg-[#8F122A] text-white dark:text-[#F5F3F2] text-[14px] font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <PackagePlus size={17} />
              <span>{onShelf ? "Update on Shelf" : "Add to Shelf"}</span>
            </button>

            <button
              type="button"
              onClick={() => openAskModal(product.id)}
              className="min-h-[44px] px-4 py-2.5 rounded-[12px] bg-[#F9F8F7] dark:bg-[#1B1316] dark:hover:bg-[#241A1D] border border-[#E8E7E5] dark:border-[#2C2023] text-[14px] font-semibold dark:text-[#F5F3F2] inline-flex items-center gap-2 cursor-pointer"
            >
              <MessageCircle size={17} />
              <span>Ask Community</span>
            </button>
          </div>
        </div>
      </div>

      {/* Product Sub-Tabs */}
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar border-b border-[#E8E7E5] dark:border-[#261C1F] pb-3">
        {(
          [
            ["know", "What it is"],
            ["evidence", `Evidence & Journeys (${productJourneys.length + productMoments.length})`],
            ["questions", `Questions (${productQuestions.length})`],
            ["buy", "Where to buy"],
          ] as const
        ).map(([idKey, label]) => (
          <button
            key={idKey}
            type="button"
            onClick={() => setTab(idKey)}
            className={`min-h-[40px] px-4 py-2 rounded-[10px] text-[13px] font-semibold whitespace-nowrap cursor-pointer tabular-nums ${
              tab === idKey
                ? "bg-[#690719] dark:bg-[#7A0B20] text-white dark:text-[#F5F3F2]"
                : "bg-[#F9F8F7] dark:bg-[#1B1316] text-[#6B6B6B] dark:text-[#A8A1A2]"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "know" ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="rounded-[20px] bg-[#F9F8F7] dark:bg-[#120C0E] border border-[#E8E7E5] dark:border-[#261C1F] p-5 space-y-3">
            <h3 className="text-[14px] font-semibold text-[#111111] dark:text-[#F5F3F2]">
              Observed community evidence
            </h3>
            <ul className="space-y-2.5">
              {product.claimsSummary.map((c) => (
                <li key={c} className="flex items-start gap-2.5 text-[14px] leading-relaxed">
                  <CheckCircle2
                    size={16}
                    className="text-[#690719] dark:text-[#D1687A] shrink-0 mt-0.5"
                  />
                  <span>{c}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-[20px] bg-[#F9F8F7] dark:bg-[#120C0E] border border-[#E8E7E5] dark:border-[#261C1F] p-5 space-y-3">
            <h3 className="text-[14px] font-semibold text-[#111111] dark:text-[#F5F3F2]">
              What to watch for
            </h3>
            <ul className="space-y-2.5">
              {product.watchFor.map((w) => (
                <li key={w} className="flex items-start gap-2.5 text-[14px] leading-relaxed">
                  <AlertTriangle
                    size={16}
                    className="text-[#801126] dark:text-[#D1687A] shrink-0 mt-0.5"
                  />
                  <span>{w}</span>
                </li>
              ))}
            </ul>
            <div className="pt-3 border-t border-[#E8E7E5] dark:border-[#261C1F]">
              <p className="text-[12px] font-semibold text-[#6B6B6B] dark:text-[#A8A1A2] mb-1">
                Key ingredients
              </p>
              <p className="text-[14px] text-[#111111] dark:text-[#F5F3F2]">
                {product.keyIngredients.join(" · ")}
              </p>
            </div>
          </div>

          {productRoutines.length > 0 ? (
            <div className="md:col-span-2 space-y-3">
              <h3 className="text-[16px] font-semibold text-[#111111] dark:text-[#F5F3F2]">
                Routines including this product
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {productRoutines.map((r) => (
                  <RoutineCard
                    key={r.id}
                    routine={r}
                    onSelect={() =>
                      r.journeyId
                        ? navigateContext({ type: "journey", id: r.journeyId })
                        : navigateContext({ type: "creator", id: r.creatorId })
                    }
                  />
                ))}
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      {tab === "evidence" ? (
        <div className="space-y-6">
          {productJourneys.length > 0 ? (
            <div className="space-y-3">
              <h3 className="text-[16px] font-semibold">Visual Journeys</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {productJourneys.map((j) => (
                  <JourneyCard
                    key={j.id}
                    journey={j}
                    onSelect={() => navigateContext({ type: "journey", id: j.id })}
                  />
                ))}
              </div>
            </div>
          ) : null}

          {productExperiences.length > 0 ? (
            <div className="space-y-3">
              <h3 className="text-[16px] font-semibold">Lived Experiences</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {productExperiences.map((exp) => (
                  <div
                    key={exp.id}
                    className="rounded-[18px] bg-[#F9F8F7] dark:bg-[#120C0E] border border-[#E8E7E5] dark:border-[#261C1F] p-4 space-y-2"
                  >
                    <p className="text-[12px] text-[#6B6B6B] dark:text-[#A8A1A2]">
                      {exp.author} · {exp.skinType} skin · {exp.duration} · {exp.frequency}
                    </p>
                    <h4 className="text-[16px] font-semibold">{exp.title}</h4>
                    <p className="text-[14px] leading-relaxed text-[#111111]/85 dark:text-[#F5F3F2]/85">
                      {exp.body}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          {productMoments.length > 0 ? (
            <div className="space-y-3">
              <h3 className="text-[16px] font-semibold">Moments featuring this product</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {productMoments.map((m) => (
                  <MomentCard key={m.id} moment={m} />
                ))}
              </div>
            </div>
          ) : null}

          {productJourneys.length === 0 &&
          productExperiences.length === 0 &&
          productMoments.length === 0 ? (
            <EmptyState
              title="No timeline evidence logged yet"
              reason="Add this product to your Shelf and start a Day 1 Journey to document what happens."
              actionLabel="Add to Shelf"
              onAction={() => openAddShelfModal(product.id)}
            />
          ) : null}
        </div>
      ) : null}

      {tab === "questions" ? <ProductCommunityLists productId={product.id} kind="all" /> : null}

      {tab === "buy" ? (
        <div className="space-y-3 max-w-2xl">
          <p className="text-[13px] text-[#6B6B6B] dark:text-[#A8A1A2]">
            Unmask separates lived community evidence from retail listings. Verify batch codes and cap seals on arrival.
          </p>
          {product.whereToBuy.map((store) => (
            <div
              key={store.store}
              className="rounded-[16px] bg-[#F9F8F7] dark:bg-[#120C0E] border border-[#E8E7E5] dark:border-[#261C1F] p-4 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3">
                <Store size={18} className="text-[#690719] dark:text-[#D1687A]" />
                <div>
                  <p className="text-[15px] font-semibold">{store.store}</p>
                  <p className="text-[12px] text-[#6B6B6B] dark:text-[#A8A1A2]">
                    {store.note}
                  </p>
                </div>
              </div>
              <span className="text-[12px] font-medium text-[#690719] dark:text-[#D1687A]">
                Authorized
              </span>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/* 2. QUESTION DETAIL (Flow 8 Screen 04: Receive Answers & Embedded Journey Evidence) */
function QuestionDetailView({ id }: { id: string }) {
  const [answerFilter, setAnswerFilter] = useState<
    "all" | "users" | "creators" | "brand"
  >("all");
  const [composerOpen, setComposerOpen] = useState(false);
  const [replyText, setReplyText] = useState("");
  const [duration, setDuration] = useState("6 weeks");
  const [attachedJourneyId, setAttachedJourneyId] = useState<string>("");
  const [questionLiked, setQuestionLiked] = useState(false);
  const [questionSaved, setQuestionSaved] = useState(false);
  const [copiedNotice, setCopiedNotice] = useState(false);
  const [answerMenuId, setAnswerMenuId] = useState<string | null>(null);

  const composerTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  const questions = useUnmaskStore((s) => s.questions);
  const journeys = useUnmaskStore((s) => s.journeys);
  const creators = useUnmaskStore((s) => s.creators);
  const profile = useUnmaskStore((s) => s.profile);
  const helpfulAnswers = useUnmaskStore((s) => s.helpfulAnswers);
  const addAnswer = useUnmaskStore((s) => s.addAnswer);
  const toggleHelpfulAnswer = useUnmaskStore((s) => s.toggleHelpfulAnswer);
  const navigateContext = useUnmaskStore((s) => s.navigateContext);
  const setRoute = useUnmaskStore((s) => s.setRoute);
  const popContext = useUnmaskStore((s) => s.popContext);
  const openReportSheet = useModerationStore((s) => s.openReportSheet);

  const question = questions.find((q) => q.id === id);
  if (!question) {
    return (
      <div className="space-y-6">
        <ContextHeader title="Question not found" />
      </div>
    );
  }

  const myJourneys = journeys.filter((j) => j.authorId === profile.id);
  const totalAnswerCount = Math.max(
    question.answersCountLabel ?? 0,
    question.answers.length,
  );

  const userAnswers = question.answers.filter(
    (a) => !a.isBrand && !a.isCreator,
  );
  const creatorAnswers = question.answers.filter(
    (a) => !!a.isCreator && !a.isBrand,
  );
  const brandAnswers = question.answers.filter((a) => !!a.isBrand);

  const filteredAnswers = question.answers.filter((ans) => {
    if (answerFilter === "users") return !ans.isBrand && !ans.isCreator;
    if (answerFilter === "creators") return !!ans.isCreator && !ans.isBrand;
    if (answerFilter === "brand") return !!ans.isBrand;
    return true;
  });

  const authorAvatar =
    question.authorAvatar ||
    creators.find((c) => c.name === question.author)?.avatar ||
    profile.avatarUrl;

  const skinSubtitle =
    question.tags && question.tags.length > 0
      ? question.tags.slice(0, 2).join(" · ")
      : question.skinType
      ? `${question.skinType} Skin`
      : "Community question";

  const contextTags =
    question.tags && question.tags.length > 0
      ? question.tags
      : ([
          question.skinType ? `${question.skinType} Skin` : null,
          question.routineTitle || null,
          question.category,
        ].filter(Boolean) as string[]);

  const handleSend = () => {
    if (replyText.trim().length < 2) return;
    addAnswer({
      questionId: question.id,
      body: replyText,
      duration,
      context: `${profile.skinType} Skin`,
      attachedJourneyId: attachedJourneyId || undefined,
    });
    setReplyText("");
    setAttachedJourneyId("");
    setComposerOpen(false);
    setAnswerFilter("all");
  };

  const handleReplyToAnswer = (authorName: string) => {
    setComposerOpen(true);
    setReplyText((prev) =>
      prev.startsWith(`@${authorName}`) ? prev : `@${authorName} ${prev}`,
    );
    window.setTimeout(() => {
      composerTextareaRef.current?.focus();
    }, 60);
  };

  const handleShare = () => {
    if (navigator.clipboard) {
      void navigator.clipboard.writeText(window.location.href);
    }
    setCopiedNotice(true);
    window.setTimeout(() => setCopiedNotice(false), 1800);
  };

  return (
    <div className="space-y-4 max-w-2xl mx-auto pb-24">
      {/* Header Bar */}
      <header className="flex items-center justify-between gap-3 py-1">
        <button
          type="button"
          onClick={popContext}
          aria-label="Go back"
          className="w-10 h-10 -ml-1 rounded-full flex items-center justify-center text-[#111111] dark:text-[#F5F3F2] hover:bg-[#F5F0EE] dark:hover:bg-[#1B1316] cursor-pointer"
        >
          <ArrowLeft size={20} />
        </button>
        <h2 className="text-[17px] font-bold text-[#111111] dark:text-[#F5F3F2]">Question</h2>
        <div className="flex items-center gap-2">
          {copiedNotice ? (
            <span className="text-[11.5px] font-semibold text-[#690719] dark:text-[#D1687A]">
              Link copied
            </span>
          ) : null}
          <button
            type="button"
            onClick={handleShare}
            aria-label="Share or copy question link"
            className="w-10 h-10 -mr-1 rounded-full flex items-center justify-center text-[#690719] dark:text-[#D1687A] hover:bg-[#F5F0EE] dark:hover:bg-[#1B1316] cursor-pointer"
          >
            <MoreHorizontal size={20} />
          </button>
        </div>
      </header>

      {/* Question Summary Card / Header */}
      <section className="space-y-3.5 bg-white dark:bg-[#161012] border border-[#E8E7E5] dark:border-[#2C2023] rounded-[24px] p-5 shadow-sm">
        {/* Author Row */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <SafeImage
              src={authorAvatar}
              alt={question.author}
              className="w-12 h-12 rounded-full object-cover shrink-0"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-[15px] font-bold text-[#111111] dark:text-[#F5F3F2] truncate">
                  {question.author}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-[#8C0D24]/15 text-[#8C0D24] dark:text-[#D1687A] text-[11px] font-semibold inline-flex items-center gap-1">
                  <HelpCircle size={11} />
                  <span>Question</span>
                </span>
              </div>
              <p className="text-[12px] font-medium text-[#7A7173] dark:text-[#A8A1A2] truncate">
                @{question.author.toLowerCase().replace(/[^a-z0-9]/g, "")} · {question.createdAt}
              </p>
            </div>
          </div>
        </div>

        {/* Question Headline with Inline Tags (Fix 2) */}
        <h1 className="text-[19px] sm:text-[21px] font-bold leading-snug tracking-tight text-[#111111] dark:text-[#F5F3F2]">
          {question.title} {" "}
          {question.productId ? <span className="font-bold text-[#8C0D24] dark:text-[#D1687A]">@carowhite</span> : null}
          {" "}
          <span className="font-bold text-[#8C0D24] dark:text-[#D1687A]">@myroutines</span>
        </h1>

        {/* Tag Chips & Cards (Fix 3: One rule for chips and cards, min-h-[44px]) */}
        <div className="space-y-2.5 pt-1">
          {question.productId && question.productName ? (
            <button
              type="button"
              onClick={() => navigateContext({ type: "product", id: question.productId! })}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-[14px] bg-[#F8EFF1] dark:bg-[#231418] border border-[#F0DFE2] dark:border-[#361C23] text-[#8C0D24] dark:text-[#D1687A] text-[13px] font-bold inline-flex items-center justify-between hover:opacity-90 cursor-pointer"
            >
              {question.productImage ? (
                <div className="flex items-center gap-2.5 min-w-0">
                  <SafeImage
                    src={question.productImage}
                    alt={question.productName}
                    className="w-6 h-6 rounded-full object-cover shrink-0"
                  />
                  <span className="truncate">{question.productName} (@carowhite)</span>
                </div>
              ) : null}
              <ChevronRight size={16} className="shrink-0" />
            </button>
          ) : null}

          <div className="flex flex-wrap items-center gap-2">
            {question.skinType ? (
              <span className="min-h-[44px] px-3.5 py-2 rounded-full bg-[#F8EFF1] dark:bg-[#231418] border border-[#F0DFE2] dark:border-[#361C23] text-[#8C0D24] dark:text-[#D1687A] text-[12.5px] font-bold inline-flex items-center gap-1.5">
                <Layers size={14} />
                <span>{question.skinType} Skin</span>
              </span>
            ) : null}

            <span className="min-h-[44px] px-3.5 py-2 rounded-full bg-[#F8EFF1] dark:bg-[#231418] border border-[#F0DFE2] dark:border-[#361C23] text-[#8C0D24] dark:text-[#D1687A] text-[12.5px] font-bold inline-flex items-center gap-1.5">
              <Calendar size={14} />
              <span>Used 21 days</span>
            </span>
          </div>
        </div>

        {/* Attached Routine Card (Fix 1: @myroutines, Fix 3: card with chevron, Fix 4: 6 products text) */}
        <div
          onClick={() => setRoute("routine")}
          className="rounded-[18px] min-h-[44px] bg-gradient-to-r from-[#2B0911] via-[#350C16] to-[#25070E] border border-[#690719]/40 p-4 text-white space-y-3 cursor-pointer hover:border-[#8C0D24] transition-colors shadow-md"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-[12px] overflow-hidden bg-white/10 shrink-0">
                <SafeImage
                  src={question.productImage || SAMPLE_MOMENT_MEDIA[0]}
                  alt="Routine thumbnail"
                  className="w-full h-full object-cover"
                />
              </div>
              <div>
                <p className="text-[14px] font-bold text-white flex items-center gap-1.5">
                  <Sparkles size={14} className="text-[#D1687A]" />
                  <span>@myroutines</span>
                </p>
                <p className="text-[12px] text-white/75">
                  5 steps · Morning + Evening
                </p>
              </div>
            </div>
            <ChevronRight size={18} className="text-white/60" />
          </div>

          <div className="flex items-center justify-between pt-1">
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
              {CATALOG_PRODUCTS.slice(0, 4).map((p, i) => (
                <div key={i} className="w-9 h-9 rounded-[10px] bg-white/10 overflow-hidden shrink-0 border border-white/15">
                  <SafeImage src={p.heroImageUrl} alt={p.name} className="w-full h-full object-cover" />
                </div>
              ))}
            </div>
            <span className="text-[12px] font-bold text-white/90 shrink-0">6 products</span>
          </div>
        </div>

        {/* Attached Journey Card (@myjourneys style, Fix 4: text-[12px]) */}
        <div
          onClick={() => question.journeyId && navigateContext({ type: "journey", id: question.journeyId })}
          className="rounded-[18px] min-h-[44px] bg-gradient-to-r from-[#2B0911] via-[#350C16] to-[#25070E] border border-[#690719]/40 p-4 text-white space-y-3 cursor-pointer hover:border-[#8C0D24] transition-colors shadow-md"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <TrendingUp size={16} className="text-[#D1687A]" />
              <span className="text-[13.5px] font-bold text-white">
                @myjourneys · Week 2 of 6
              </span>
            </div>
            <ChevronRight size={18} className="text-white/60" />
          </div>

          <div className="pt-2 pb-1">
            <div className="flex items-center justify-between relative px-2">
              <div className="absolute left-4 right-4 top-1/2 -translate-y-1/2 h-[2px] bg-white/20 z-0" />
              {["W1", "W2", "W3", "W4", "W5", "W6"].map((wk, idx) => {
                const completed = idx < 2;
                return (
                  <div key={wk} className="flex flex-col items-center gap-1.5 z-10">
                    <div
                      className={`w-7 h-7 rounded-full flex items-center justify-center text-[12px] font-bold ${
                        completed
                          ? "bg-[#8C0D24] text-white ring-2 ring-[#D1687A]/50"
                          : "bg-[#1A0A0E] border border-white/30 text-white/80"
                      }`}
                    >
                      {completed ? "✓" : wk}
                    </div>
                    <span className="text-[12px] font-semibold text-white/90">{wk}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Timestamp & Action Bar (Fix 5: Remove duplicate text counts, show icons with counts) */}
        <div className="pt-2 text-[12px] text-[#7A7173] dark:text-[#A8A1A2] border-t border-[#F2ECEB] dark:border-[#2C2023]">
          Feb 21, 2026 · 10:24 AM
        </div>

        <div className="flex items-center justify-around pt-1 text-[#8C2B3D] dark:text-[#D1687A] border-t border-[#F2ECEB] dark:border-[#2C2023] pt-3">
          <button type="button" className="min-h-[44px] px-3 flex items-center gap-1.5 hover:bg-[#F8EFF1] dark:hover:bg-[#231418] rounded-full cursor-pointer">
            <MessageCircle size={18} />
            <span className="text-[13px] font-semibold tabular-nums">24</span>
          </button>
          <button type="button" className="min-h-[44px] px-3 flex items-center gap-1.5 hover:bg-[#F8EFF1] dark:hover:bg-[#231418] rounded-full cursor-pointer">
            <Share2 size={18} />
            <span className="text-[13px] font-semibold tabular-nums">8</span>
          </button>
          <button type="button" onClick={() => setQuestionLiked((v) => !v)} className="min-h-[44px] px-3 flex items-center gap-1.5 hover:bg-[#F8EFF1] dark:hover:bg-[#231418] rounded-full cursor-pointer">
            <Heart size={18} className={questionLiked ? "fill-[#690719] dark:fill-[#D1687A]" : ""} />
            <span className="text-[13px] font-semibold tabular-nums">56</span>
          </button>
          <button type="button" onClick={handleShare} className="min-h-[44px] px-3 flex items-center hover:bg-[#F8EFF1] dark:hover:bg-[#231418] rounded-full cursor-pointer">
            <Share2 size={18} />
          </button>
        </div>
      </section>

      {/* Filter Pills: All | Users | Creators | Brand */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5">
        <button
          type="button"
          onClick={() => setAnswerFilter("all")}
          className={`min-h-[36px] px-4 rounded-full text-[13px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
            answerFilter === "all"
              ? "bg-[#690719] dark:bg-[#7A0B20] text-white"
              : "bg-[#FFFFFF] dark:bg-[#1B1316] text-[#111111] dark:text-[#F5F3F2] border border-[#E8E2E0] dark:border-[#2C2023]"
          }`}
        >
          All
        </button>
        <button
          type="button"
          onClick={() => setAnswerFilter("users")}
          className={`min-h-[36px] px-4 rounded-full text-[13px] font-semibold whitespace-nowrap shrink-0 cursor-pointer tabular-nums transition-colors ${
            answerFilter === "users"
              ? "bg-[#690719] dark:bg-[#7A0B20] text-white"
              : "bg-[#FFFFFF] dark:bg-[#1B1316] text-[#111111] dark:text-[#F5F3F2] border border-[#E8E2E0] dark:border-[#2C2023]"
          }`}
        >
          Users ({userAnswers.length})
        </button>
        <button
          type="button"
          onClick={() => setAnswerFilter("creators")}
          className={`min-h-[36px] px-4 rounded-full text-[13px] font-semibold whitespace-nowrap shrink-0 cursor-pointer tabular-nums transition-colors ${
            answerFilter === "creators"
              ? "bg-[#690719] dark:bg-[#7A0B20] text-white"
              : "bg-[#FFFFFF] dark:bg-[#1B1316] text-[#111111] dark:text-[#F5F3F2] border border-[#E8E2E0] dark:border-[#2C2023]"
          }`}
        >
          Creators ({creatorAnswers.length})
        </button>
        <button
          type="button"
          onClick={() => setAnswerFilter("brand")}
          className={`min-h-[36px] px-4 rounded-full text-[13px] font-semibold whitespace-nowrap shrink-0 cursor-pointer tabular-nums transition-colors ${
            answerFilter === "brand"
              ? "bg-[#690719] dark:bg-[#7A0B20] text-white"
              : "bg-[#FFFFFF] dark:bg-[#1B1316] text-[#111111] dark:text-[#F5F3F2] border border-[#E8E2E0] dark:border-[#2C2023]"
          }`}
        >
          Brand ({brandAnswers.length})
        </button>
      </div>

      {/* Answers Feed */}
      <div className="space-y-3.5">
        {filteredAnswers.length === 0 ? (
          <div className="rounded-[18px] bg-[#FAF7F7] dark:bg-[#161012] border border-[#EDE4E5] dark:border-[#261C1F] p-5 text-center space-y-2">
            <p className="text-[14px] font-semibold text-[#111111] dark:text-[#F5F3F2]">
              No answers in this filter yet
            </p>
            <p className="text-[12.5px] text-[#6B6B6B] dark:text-[#A8A1A2]">
              Share your experience using this product or switch filters to see all replies.
            </p>
          </div>
        ) : (
          filteredAnswers.map((ans) => {
            const voted = !!helpfulAnswers[ans.id];
            const ansAvatar =
              ans.authorAvatar ||
              creators.find((c) => c.name === ans.author)?.avatar;
            const linkedJourney = ans.attachedJourneyId
              ? journeys.find((j) => j.id === ans.attachedJourneyId)
              : undefined;
            const hasJourney = !!ans.attachedJourneyId;

            const durationLabel = ans.duration
              ? ans.duration.startsWith("Used")
                ? ans.duration
                : `Used ${ans.duration}`
              : null;

            return (
              <article
                key={ans.id}
                className={
                  hasJourney
                    ? "rounded-[18px] bg-[#FFFFFF] dark:bg-[#140D10] border border-[#D49AA5] dark:border-[#7A0B20] p-3.5 space-y-2.5 shadow-[0_2px_10px_rgba(105,7,25,0.05)] dark:shadow-none"
                    : "pb-3.5 border-b border-[#EFEAEA] dark:border-[#261C1F] space-y-2"
                }
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-3 min-w-0">
                    {ans.isBrand ? (
                      <div className="w-10 h-10 rounded-full bg-[#690719] dark:bg-[#7A0B20] text-white font-bold text-[15px] flex items-center justify-center shrink-0">
                        {ans.author.charAt(0)}
                      </div>
                    ) : ansAvatar ? (
                      <SafeImage
                        src={ansAvatar}
                        alt={ans.author}
                        className="w-10 h-10 rounded-full object-cover shrink-0"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-full bg-[#F5ECEE] dark:bg-[#231519] text-[#690719] dark:text-[#D1687A] font-bold text-[14px] flex items-center justify-center shrink-0">
                        {ans.author.charAt(0)}
                      </div>
                    )}

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-[14px] font-bold text-[#111111] dark:text-[#F5F3F2]">
                          {ans.author}
                        </span>
                        {ans.isCreator || ans.isBrand ? (
                          <BadgeCheck
                            size={14}
                            className="text-[#690719] dark:text-[#D1687A] shrink-0"
                          />
                        ) : null}
                        {durationLabel ? (
                          <span className="px-2.5 py-0.5 rounded-full bg-[#F8EFF1] dark:bg-[#231418] border border-[#F0DFE2] dark:border-[#361C23] text-[#8C0D24] dark:text-[#D1687A] text-[11px] font-bold">
                            {durationLabel}
                          </span>
                        ) : null}
                      </div>

                      <p className="text-[13.5px] leading-relaxed text-[#222222] dark:text-[#E7E2E0]">
                        {ans.body}
                      </p>

                      {!hasJourney ? (
                        <div className="flex items-center gap-4 pt-1">
                          <button
                            type="button"
                            onClick={() =>
                              toggleHelpfulAnswer(ans.id, question.id)
                            }
                            className={`inline-flex items-center gap-1.5 text-[12.5px] font-semibold cursor-pointer tabular-nums ${
                              voted
                                ? "text-[#690719] dark:text-[#D1687A]"
                                : "text-[#4A4143] dark:text-[#C5BFC0]"
                            }`}
                          >
                            <Heart
                              size={15}
                              className={
                                voted
                                  ? "fill-[#690719] text-[#690719] dark:fill-[#D1687A] dark:text-[#D1687A]"
                                  : "text-[#8C2B3D] dark:text-[#D1687A]"
                              }
                            />
                            <span>{ans.helpfulCount}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleReplyToAnswer(ans.author)}
                            className="text-[12.5px] font-medium text-[#5A5253] dark:text-[#A8A1A2] hover:text-[#690719] dark:hover:text-[#D1687A] cursor-pointer"
                          >
                            Reply
                          </button>
                        </div>
                      ) : null}
                    </div>
                  </div>

                  <div className="relative shrink-0">
                    <button
                      type="button"
                      aria-label="Answer options"
                      onClick={() =>
                        setAnswerMenuId((prev) =>
                          prev === ans.id ? null : ans.id,
                        )
                      }
                      className="w-8 h-8 rounded-full flex items-center justify-center text-[#5A5253] dark:text-[#A8A1A2] hover:bg-[#F7F2F2] dark:hover:bg-[#1B1316] cursor-pointer"
                    >
                      <MoreHorizontal size={17} />
                    </button>

                    {answerMenuId === ans.id ? (
                      <div className="absolute right-0 top-8 z-20 w-36 rounded-[12px] bg-white dark:bg-[#1B1316] border border-[#E8E2E0] dark:border-[#2C2023] shadow-lg py-1 text-[12.5px]">
                        <button
                          type="button"
                          onClick={() => {
                            handleReplyToAnswer(ans.author);
                            setAnswerMenuId(null);
                          }}
                          className="w-full px-3 py-1.5 text-left hover:bg-[#FAF6F5] dark:hover:bg-[#241A1D] cursor-pointer"
                        >
                          Reply
                        </button>
                        {ans.authorId !== profile.id ? (
                          <button
                            type="button"
                            onClick={() => {
                              openReportSheet({
                                targetId: ans.id,
                                targetType: "comment",
                                creatorId: ans.authorId || ans.author,
                                creatorName: ans.author,
                                creatorHandle: `@${ans.author.toLowerCase().replace(/[^a-z0-9]/g, "")}`,
                                creatorAvatar: ansAvatar,
                                contentPreview: ans.body.slice(0, 100),
                                fullContent: ans.body,
                                contextLabel: question.title,
                              });
                              setAnswerMenuId(null);
                            }}
                            className="w-full px-3 py-1.5 text-left text-[#8C2B3D] dark:text-[#D1687A] hover:bg-[#FAF6F5] dark:hover:bg-[#241A1D] cursor-pointer inline-flex items-center gap-1.5"
                          >
                            <Flag size={12} />
                            <span>Report</span>
                          </button>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                </div>

                {/* Embedded Journey Evidence Card (navigates to Screen 05) */}
                {hasJourney && ans.attachedJourneyId ? (
                  <div className="space-y-2.5 pt-0.5">
                    <button
                      type="button"
                      onClick={() =>
                        navigateContext({
                          type: "journey",
                          id: ans.attachedJourneyId!,
                        })
                      }
                      className="w-full rounded-[14px] bg-[#FAF6F5] dark:bg-[#1B1316] border border-[#EDE4E5] dark:border-[#2C2023] p-2.5 flex items-center gap-3 text-left hover:border-[#690719]/45 transition-colors cursor-pointer"
                    >
                      <div className="grid grid-cols-2 gap-[1px] w-[78px] h-[52px] rounded-[10px] overflow-hidden bg-[#EAE2E0] shrink-0">
                        <SafeImage
                          src={
                            linkedJourney?.milestones[0]?.photo ||
                            linkedJourney?.image ||
                            question.productImage ||
                            ""
                          }
                          alt={
                            ans.attachedJourneyTitle ||
                            linkedJourney?.title ||
                            "Journey week 1"
                          }
                          className="w-full h-full object-cover"
                        />
                        <SafeImage
                          src={
                            linkedJourney?.milestones[
                              (linkedJourney?.milestones.length ?? 1) - 1
                            ]?.photo ||
                            linkedJourney?.secondaryImage ||
                            linkedJourney?.image ||
                            question.productImage ||
                            ""
                          }
                          alt={
                            ans.attachedJourneyTitle ||
                            linkedJourney?.title ||
                            "Journey result"
                          }
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-[13px] font-bold text-[#111111] dark:text-[#F5F3F2] truncate">
                          {ans.attachedJourneyTitle ||
                            linkedJourney?.title ||
                            "My 6-Week Journey"}
                        </p>
                        <p className="text-[11.5px] text-[#6B6B6B] dark:text-[#A8A1A2] truncate">
                          {linkedJourney?.productName ||
                            question.productName ||
                            "View progress & evidence"}
                        </p>
                      </div>
                      <ChevronRight
                        size={16}
                        className="text-[#8C2B3D] dark:text-[#D1687A] shrink-0"
                      />
                    </button>

                    <div className="flex items-center gap-4 px-1">
                      <button
                        type="button"
                        onClick={() => toggleHelpfulAnswer(ans.id, question.id)}
                        className={`inline-flex items-center gap-1.5 text-[12.5px] font-semibold cursor-pointer tabular-nums ${
                          voted
                            ? "text-[#690719] dark:text-[#D1687A]"
                            : "text-[#4A4143] dark:text-[#C5BFC0]"
                        }`}
                      >
                        <Heart
                          size={15}
                          className={
                            voted
                              ? "fill-[#690719] text-[#690719] dark:fill-[#D1687A] dark:text-[#D1687A]"
                              : "text-[#8C2B3D] dark:text-[#D1687A]"
                          }
                        />
                        <span>{ans.helpfulCount}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleReplyToAnswer(ans.author)}
                        className="text-[12.5px] font-medium text-[#5A5253] dark:text-[#A8A1A2] hover:text-[#690719] dark:hover:text-[#D1687A] cursor-pointer"
                      >
                        Reply
                      </button>
                    </div>
                  </div>
                ) : null}
              </article>
            );
          })
        )}
      </div>

      {/* Inline Answer Composer / CTA */}
      {composerOpen ? (
        <section className="rounded-[20px] bg-[#FFFFFF] dark:bg-[#120C0E] border border-[#E8E2E0] dark:border-[#261C1F] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-[14px] font-bold text-[#111111] dark:text-[#F5F3F2]">
              Share your experience
            </h3>
            <button
              type="button"
              onClick={() => setComposerOpen(false)}
              className="text-[12px] font-medium text-[#6B6B6B] dark:text-[#A8A1A2] cursor-pointer"
            >
              Cancel
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            <select
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
              className="min-h-[36px] px-3 rounded-[10px] bg-[#FAF6F5] dark:bg-[#1B1316] border border-[#E8E2E0] dark:border-[#261C1F] text-[12px] font-medium dark:text-[#F5F3F2]"
            >
              {["7 days", "2 weeks", "3 weeks", "4 weeks", "6 weeks", "3+ months"].map(
                (d) => (
                  <option key={d} value={d}>
                    Used for {d}
                  </option>
                ),
              )}
            </select>
            {myJourneys.length > 0 ? (
              <select
                value={attachedJourneyId}
                onChange={(e) => setAttachedJourneyId(e.target.value)}
                className="min-h-[36px] px-3 rounded-[10px] bg-[#FAF6F5] dark:bg-[#1B1316] border border-[#E8E2E0] dark:border-[#261C1F] text-[12px] font-medium max-w-[220px] dark:text-[#F5F3F2]"
              >
                <option value="">Attach Journey evidence (optional)</option>
                {myJourneys.map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.title}
                  </option>
                ))}
              </select>
            ) : null}
          </div>
          <textarea
            ref={composerTextareaRef}
            rows={3}
            value={replyText}
            onChange={(e) => setReplyText(e.target.value)}
            placeholder="What happened when you used this product?"
            className="w-full rounded-[12px] p-3 text-[14px] bg-[#FAF6F5] dark:bg-[#1B1316] border border-[#E8E2E0] dark:border-[#261C1F] dark:text-[#F5F3F2] outline-none resize-none"
          />
          <button
            type="button"
            disabled={replyText.trim().length < 2}
            onClick={handleSend}
            className="w-full min-h-[44px] rounded-full bg-[#690719] dark:bg-[#7A0B20] text-white text-[14px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-45"
          >
            <Send size={15} />
            <span>Post Answer</span>
          </button>
        </section>
      ) : (
        <button
          type="button"
          onClick={() => {
            setComposerOpen(true);
            window.setTimeout(() => composerTextareaRef.current?.focus(), 60);
          }}
          className="w-full min-h-[48px] rounded-full bg-[#690719] dark:bg-[#7A0B20] dark:hover:bg-[#8F122A] text-white text-[15px] font-semibold inline-flex items-center justify-center gap-2 shadow-sm cursor-pointer"
        >
          <PenLine size={17} />
          <span>Answer</span>
        </button>
      )}
    </div>
  );
}

/* 3. JOURNEY DETAIL (Flow 8 Screen 05: View Evidence — Progress, Routine, Products, Notes) */
function JourneyDetailView({ id }: { id: string }) {
  const [activeTab, setActiveTab] = useState<
    "progress" | "routine" | "products" | "notes"
  >("progress");
  const [label, setLabel] = useState("Week 8");
  const [status, setStatus] = useState("Progress check-in");
  const [note, setNote] = useState("");
  const [liked, setLiked] = useState(false);
  const [saved, setSaved] = useState(false);
  const [copiedNotice, setCopiedNotice] = useState(false);

  const journeys = useUnmaskStore((s) => s.journeys);
  const creators = useUnmaskStore((s) => s.creators);
  const routines = useUnmaskStore((s) => s.routines);
  const profile = useUnmaskStore((s) => s.profile);
  const addJourneyMilestone = useUnmaskStore((s) => s.addJourneyMilestone);
  const endJourneyOnServer = useUnmaskStore((s) => s.endJourneyOnServer);
  const setPendingJourneyAttachId = useUnmaskStore((s) => s.setPendingJourneyAttachId);
  const setCreateRoutineModalOpen = useUnmaskStore((s) => s.setCreateRoutineModalOpen);
  const toggleJourneyVisibility = useUnmaskStore((s) => s.toggleJourneyVisibility);
  const navigateContext = useUnmaskStore((s) => s.navigateContext);
  const setRoute = useUnmaskStore((s) => s.setRoute);
  const popContext = useUnmaskStore((s) => s.popContext);

  const { history: routineHistory, currentRoutineId } = useJourneyDetailData(id);

  const journey = journeys.find((j) => j.id === id);
  if (!journey) {
    return <ContextHeader title="Journey not found" />;
  }

  const isOwner = journey.authorId === profile.id;
  const authorAvatar =
    journey.authorAvatar ||
    creators.find((c) => c.id === journey.authorId || c.name === journey.authorName)
      ?.avatar ||
    journey.image;
  const heroPortrait = journey.heroImage || authorAvatar;
  const linkedRoutine = routines.find(
    (r) => r.id === (currentRoutineId ?? journey.routineId),
  );

  const journeyProducts = [
    CATALOG_PRODUCTS.find((p) => p.id === journey.productId),
    ...(linkedRoutine
      ? linkedRoutine.steps
          .map((s) => CATALOG_PRODUCTS.find((p) => p.id === s.productId))
          .filter(Boolean)
      : []),
  ].filter(
    (p, idx, arr): p is NonNullable<typeof p> =>
      !!p && arr.findIndex((other) => other?.id === p.id) === idx,
  );

  const baseLikes = journey.id === "j-tara-brightening" ? 146 : 64;

  const handleShare = () => {
    if (navigator.clipboard) {
      void navigator.clipboard.writeText(window.location.href);
    }
    setCopiedNotice(true);
    window.setTimeout(() => setCopiedNotice(false), 1800);
  };

  return (
    <div className="space-y-4 max-w-2xl mx-auto pb-10">
      {/* Centered Header */}
      <header className="flex items-center justify-between gap-3 py-1">
        <button
          type="button"
          onClick={popContext}
          aria-label="Go back"
          className="w-10 h-10 -ml-1 rounded-full flex items-center justify-center text-[#111111] dark:text-[#F5F3F2] hover:bg-[#F5F0EE] dark:hover:bg-[#1B1316] cursor-pointer"
        >
          <ArrowLeft size={20} />
        </button>
        <h1 className="text-[18px] font-bold tracking-tight text-[#111111] dark:text-[#F5F3F2] truncate">
          {journey.authorName}&apos;s Journey
        </h1>
        {isOwner ? (
          <button
            type="button"
            onClick={() => void toggleJourneyVisibility(journey.id)}
            className="px-2.5 py-1 rounded-full bg-[#F5ECEE] dark:bg-[#1B1316] text-[11px] font-semibold text-[#690719] dark:text-[#D1687A] cursor-pointer"
          >
            {journey.visibility === "public" ? "Public" : "Private"}
          </button>
        ) : (
          <button
            type="button"
            onClick={handleShare}
            aria-label="Share journey"
            className="w-10 h-10 -mr-1 rounded-full flex items-center justify-center text-[#690719] dark:text-[#D1687A] hover:bg-[#F5F0EE] dark:hover:bg-[#1B1316] cursor-pointer"
          >
            <MoreHorizontal size={20} />
          </button>
        )}
      </header>

      {/* Dark Wine Hero Banner */}
      <div className="relative rounded-[22px] overflow-hidden bg-gradient-to-r from-[#2D0810] via-[#4A0D19] to-[#1A050A] min-h-[146px] flex items-center justify-between">
        <div className="relative z-10 p-5 max-w-[60%] space-y-2">
          <h2 className="text-[20px] sm:text-[22px] font-bold leading-tight text-white">
            {journey.title}
          </h2>
          <p className="text-[12px] sm:text-[13px] text-white/80 leading-snug">
            {journey.subtitle || `Using ${journey.productName}`}
          </p>
        </div>
        <div className="w-[46%] h-[146px] sm:h-[164px] shrink-0 relative">
          <SafeImage
            src={heroPortrait}
            alt={journey.title}
            className="w-full h-full object-cover object-top"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#4A0D19] via-[#4A0D19]/30 to-transparent" />
        </div>
      </div>

      <JourneyProgressCard journey={journey} />

      {isOwner ? (
        <JourneyOwnerActions
          journey={journey}
          onAddRoutine={() => {
            setPendingJourneyAttachId(journey.id);
            setCreateRoutineModalOpen(true);
          }}
          onEnd={() => {
            void endJourneyOnServer(journey.id, "user_ended");
          }}
        />
      ) : null}

      <JourneyCurrentRoutineCard
        routineTitle={linkedRoutine?.title ?? null}
        onTrack={() => setRoute("routine")}
      />

      <section className="space-y-2">
        <h3 className="text-[14px] font-bold text-[#111111] dark:text-[#F5F3F2]">Routine history</h3>
        <JourneyRoutineHistory
          history={routineHistory}
          currentRoutineId={currentRoutineId}
          onOpenRoutine={(routineId) => {
            setRoute("routine");
            void routineId;
          }}
        />
      </section>

      {/* Author & Duration Metadata Row */}
      <div className="flex items-center justify-between gap-3 pt-1">
        <div className="flex items-center gap-3 min-w-0">
          <SafeImage
            src={authorAvatar}
            alt={journey.authorName}
            className="w-11 h-11 rounded-full object-cover shrink-0"
          />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-[14px] font-bold text-[#111111] dark:text-[#F5F3F2] truncate">
                {journey.authorName}
              </span>
              <BadgeCheck
                size={14}
                className="text-[#690719] dark:text-[#D1687A] shrink-0"
              />
            </div>
            <span className="inline-block mt-0.5 px-2.5 py-0.5 rounded-full bg-[#F8EFF1] dark:bg-[#231418] text-[#8C2B3D] dark:text-[#D1687A] text-[11px] font-medium">
              {journey.skinType}
            </span>
          </div>
        </div>

        <div className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#111111] dark:text-[#F5F3F2] shrink-0">
          <Calendar
            size={15}
            className="text-[#690719] dark:text-[#D1687A]"
          />
          <span>{journey.usageDuration}</span>
        </div>
      </div>

      {/* 4-Tab Switcher: Progress | Routine | Products | Notes */}
      <div className="grid grid-cols-4 gap-1.5">
        {(
          [
            { id: "progress", label: "Progress" },
            { id: "routine", label: "Routine" },
            { id: "products", label: "Products" },
            { id: "notes", label: "Notes" },
          ] as const
        ).map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-[36px] px-2 rounded-full text-[13px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                active
                  ? "bg-[#690719] dark:bg-[#7A0B20] text-white"
                  : "bg-[#FAF6F5] dark:bg-[#1B1316] border border-[#EDE4E5] dark:border-[#2C2023] text-[#3A3435] dark:text-[#A8A1A2]"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: PROGRESS (3-Column Milestone Visual Grid + Journey Summary Quote) */}
      {activeTab === "progress" ? (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-2.5">
            {journey.milestones.slice(0, 3).map((m, idx) => (
              <div key={`${m.label}-${idx}`} className="space-y-1.5">
                <div className="aspect-square rounded-[14px] overflow-hidden bg-[#F9F8F7] dark:bg-[#1B1316] border border-[#EDE4E5] dark:border-[#261C1F]">
                  <SafeImage
                    src={m.photo || journey.image}
                    alt={m.label}
                    className="w-full h-full object-cover"
                  />
                </div>
                <p className="text-[13px] font-bold text-[#111111] dark:text-[#F5F3F2] leading-tight">
                  {m.label}
                </p>
                <p className="text-[11.5px] leading-snug text-[#5A5253] dark:text-[#A8A1A2]">
                  {m.note}
                </p>
              </div>
            ))}
          </div>

          <section className="rounded-[18px] bg-[#FAF6F5] dark:bg-[#161012] border border-[#EDE4E5] dark:border-[#2C2023] p-4 flex items-start gap-3">
            <Quote
              size={20}
              className="text-[#8C2B3D] dark:text-[#D1687A] shrink-0 mt-0.5"
            />
            <div className="min-w-0">
              <h3 className="text-[14px] font-bold text-[#111111] dark:text-[#F5F3F2]">
                Journey Summary
              </h3>
              <p className="text-[13px] leading-relaxed text-[#3A3435] dark:text-[#D5CFD0] mt-1">
                &ldquo;{journey.summaryQuote || journey.note}&rdquo;
              </p>
            </div>
          </section>
        </div>
      ) : null}

      {/* TAB 2: ROUTINE */}
      {activeTab === "routine" ? (
        <div className="space-y-3">
          {linkedRoutine ? (
            <>
              <button
                type="button"
                onClick={() => setRoute("routine")}
                className="w-full rounded-[18px] bg-[#FFFFFF] dark:bg-[#120C0E] border border-[#EDE4E5] dark:border-[#261C1F] p-3.5 flex items-center gap-3 text-left cursor-pointer hover:border-[#690719]/45"
              >
                <div className="w-14 h-14 rounded-[12px] overflow-hidden bg-[#F9F8F7] shrink-0">
                  <SafeImage
                    src={linkedRoutine.coverImage}
                    alt={linkedRoutine.title}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[14px] font-bold text-[#111111] dark:text-[#F5F3F2] truncate">
                    {linkedRoutine.title} Routine
                  </p>
                  <p className="text-[12px] text-[#6B6B6B] dark:text-[#A8A1A2] truncate">
                    {linkedRoutine.subtitle} · {journey.frequency}
                  </p>
                </div>
                <ChevronRight
                  size={17}
                  className="text-[#8C2B3D] dark:text-[#D1687A] shrink-0"
                />
              </button>

              <div className="space-y-2">
                {linkedRoutine.steps.map((step) => (
                  <button
                    key={step.id}
                    type="button"
                    onClick={() =>
                      navigateContext({ type: "product", id: step.productId })
                    }
                    className="w-full rounded-[16px] bg-[#FAF6F5] dark:bg-[#161012] border border-[#EDE4E5] dark:border-[#261C1F] p-3 flex items-center gap-3 text-left cursor-pointer hover:border-[#690719]/40"
                  >
                    <span className="w-7 h-7 rounded-full bg-[#690719] dark:bg-[#7A0B20] text-white text-[12px] font-bold flex items-center justify-center shrink-0 tabular-nums">
                      {step.order}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[13.5px] font-bold text-[#111111] dark:text-[#F5F3F2]">
                        {step.actionTitle} · {step.productName}
                      </p>
                      <p className="text-[12px] text-[#6B6B6B] dark:text-[#A8A1A2] truncate">
                        {step.durationCue}
                      </p>
                    </div>
                    <ChevronRight
                      size={16}
                      className="text-[#6B6B6B] dark:text-[#A8A1A2] shrink-0"
                    />
                  </button>
                ))}
              </div>
            </>
          ) : (
            <section className="rounded-[18px] bg-[#FAF6F5] dark:bg-[#161012] border border-[#EDE4E5] dark:border-[#261C1F] p-4 space-y-1.5">
              <p className="text-[14px] font-bold text-[#111111] dark:text-[#F5F3F2]">
                Routine Cadence · {journey.frequency}
              </p>
              <p className="text-[13px] leading-relaxed text-[#4A4143] dark:text-[#C5BFC0]">
                {journey.note}
              </p>
            </section>
          )}
        </div>
      ) : null}

      {/* TAB 3: PRODUCTS */}
      {activeTab === "products" ? (
        <div className="space-y-2.5">
          {journeyProducts.map((prod) => (
            <button
              key={prod.id}
              type="button"
              onClick={() => navigateContext({ type: "product", id: prod.id })}
              className="w-full rounded-[18px] bg-[#FFFFFF] dark:bg-[#120C0E] border border-[#EDE4E5] dark:border-[#261C1F] p-3 flex items-center gap-3 text-left cursor-pointer hover:border-[#690719]/45"
            >
              <div className="w-12 h-12 rounded-[10px] overflow-hidden bg-[#F9F8F7] dark:bg-[#1B1316] shrink-0">
                <SafeImage
                  src={prod.heroImageUrl}
                  alt={prod.name}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[14px] font-bold text-[#111111] dark:text-[#F5F3F2] truncate">
                  {prod.name}
                </p>
                <p className="text-[12px] text-[#6B6B6B] dark:text-[#A8A1A2] truncate">
                  {prod.brand} ·{" "}
                  {prod.subtitle || prod.keyIngredients.slice(0, 2).join(" + ")}
                </p>
              </div>
              <ChevronRight
                size={17}
                className="text-[#8C2B3D] dark:text-[#D1687A] shrink-0"
              />
            </button>
          ))}
        </div>
      ) : null}

      {/* TAB 4: NOTES (Full Milestone Timeline + Owner Log Update) */}
      {activeTab === "notes" ? (
        <section className="rounded-[20px] bg-[#FFFFFF] dark:bg-[#120C0E] border border-[#EDE8E6] dark:border-[#261C1F] p-4 space-y-4">
          <div className="space-y-1">
            <h3 className="text-[14px] font-bold text-[#111111] dark:text-[#F5F3F2]">
              Full Timeline Notes
            </h3>
            <p className="text-[13px] leading-relaxed text-[#444444] dark:text-[#C5BFC0]">
              {journey.note} · Frequency: {journey.frequency}
            </p>
          </div>
          <JourneyTimeline milestones={journey.milestones} />

          {isOwner ? (
            <div className="pt-4 border-t border-[#E8E7E5] dark:border-[#261C1F] space-y-3">
              <h4 className="text-[14px] font-semibold">Log new update</h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder="Week 8"
                  className="min-h-[42px] px-3 rounded-[10px] bg-[#F9F8F7] dark:bg-[#1B1316] border border-[#E8E7E5] dark:border-[#261C1F] text-[13px] dark:text-[#F5F3F2]"
                />
                <input
                  type="text"
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  placeholder="Status (e.g. Settling)"
                  className="min-h-[42px] px-3 rounded-[10px] bg-[#F9F8F7] dark:bg-[#1B1316] border border-[#E8E7E5] dark:border-[#261C1F] text-[13px] dark:text-[#F5F3F2]"
                />
              </div>
              <textarea
                rows={2}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="What changed since your last check-in?"
                className="w-full rounded-[10px] p-3 bg-[#F9F8F7] dark:bg-[#1B1316] border border-[#E8E7E5] dark:border-[#261C1F] text-[14px] dark:text-[#F5F3F2] resize-none outline-none"
              />
              <button
                type="button"
                disabled={!note.trim()}
                onClick={() => {
                  void addJourneyMilestone(journey.id, label, note.trim(), status);
                  setNote("");
                }}
                className="min-h-[44px] px-5 py-2 rounded-full bg-[#690719] dark:bg-[#7A0B20] dark:hover:bg-[#8F122A] text-white dark:text-[#F5F3F2] text-[13px] font-semibold cursor-pointer disabled:opacity-45"
              >
                Add timeline entry
              </button>
            </div>
          ) : null}
        </section>
      ) : null}

      {/* Engagement Row: Heart + Bookmark + Share */}
      <div className="flex items-center justify-between pt-1">
        <button
          type="button"
          onClick={() => setLiked((v) => !v)}
          className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-[#111111] dark:text-[#F5F3F2] cursor-pointer tabular-nums"
        >
          <Heart
            size={18}
            className={
              liked
                ? "fill-[#690719] text-[#690719] dark:fill-[#D1687A] dark:text-[#D1687A]"
                : "text-[#8C2B3D] dark:text-[#D1687A]"
            }
          />
          <span>{baseLikes + (liked ? 1 : 0)}</span>
        </button>

        <div className="flex items-center gap-4">
          {copiedNotice ? (
            <span className="text-[11.5px] font-semibold text-[#690719] dark:text-[#D1687A]">
              Copied
            </span>
          ) : null}
          <button
            type="button"
            onClick={() => setSaved((v) => !v)}
            aria-label="Save journey"
            className="text-[#8C2B3D] dark:text-[#D1687A] cursor-pointer"
          >
            <Bookmark
              size={18}
              className={saved ? "fill-[#690719] dark:fill-[#D1687A]" : ""}
            />
          </button>
          <button
            type="button"
            onClick={handleShare}
            aria-label="Share journey"
            className="text-[#8C2B3D] dark:text-[#D1687A] cursor-pointer"
          >
            <Share2 size={18} />
          </button>
        </div>
      </div>

      {/* Bottom Action: Back to Question */}
      <button
        type="button"
        onClick={popContext}
        className="w-full min-h-[46px] rounded-full bg-[#FFFFFF] dark:bg-[#161012] border border-[#E5DCDD] dark:border-[#2C2023] text-[#111111] dark:text-[#F5F3F2] text-[14px] font-semibold inline-flex items-center justify-center gap-2 hover:bg-[#FAF6F5] dark:hover:bg-[#1B1316] cursor-pointer transition-colors"
      >
        <ArrowLeft size={16} />
        <span>Back to Question</span>
      </button>
    </div>
  );
}

/* 4. MOMENT DETAIL (Flow 4 Screen 01: Glowing Experience Trigger & 3-Dot Quick Actions) */
// Moment playback lives in MomentMediaStage so videos keep their sound.

function MomentDetailView({ id }: { id: string }) {
  const [experienceOpen, setExperienceOpen] = useState(false);
  const [quickActionsOpen, setQuickActionsOpen] = useState(false);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const initializedForIdRef = useRef<string | null>(null);

  const moments = useUnmaskStore((s) => s.moments);
  const profile = useUnmaskStore((s) => s.profile);
  const journeys = useUnmaskStore((s) => s.journeys);
  const creators = useUnmaskStore((s) => s.creators);
  const routineSessions = useUnmaskStore((s) => s.routineSessions);
  const shelf = useUnmaskStore((s) => s.shelf);
  const likedMoments = useUnmaskStore((s) => s.likedMoments);
  const joinedCircles = useUnmaskStore((s) => s.joinedCircles);
  const followedCreators = useUnmaskStore((s) => s.followedCreators);
  const toggleLikeMoment = useUnmaskStore((s) => s.toggleLikeMoment);
  const toggleSaveMoment = useUnmaskStore((s) => s.toggleSaveMoment);
  const toggleRepostMoment = useUnmaskStore((s) => s.toggleRepostMoment);
  const savedMoments = useUnmaskStore((s) => s.savedMoments);
  const repostedMoments = useUnmaskStore((s) => s.repostedMoments);
  const toggleJoinCircle = useUnmaskStore((s) => s.toggleJoinCircle);
  const joinCircle = useUnmaskStore((s) => s.joinCircle);
  const toggleFollowCreator = useUnmaskStore((s) => s.toggleFollowCreator);
  const openAddShelfModal = useUnmaskStore((s) => s.openAddShelfModal);
  const navigateContext = useUnmaskStore((s) => s.navigateContext);
  const popContext = useUnmaskStore((s) => s.popContext);
  const setRoute = useUnmaskStore((s) => s.setRoute);
  const commentsByVideo = useVideoCommentsStore((s) => s.commentsByVideo);
  const openReportSheet = useModerationStore((s) => s.openReportSheet);
  const removedContentIds = useModerationStore((s) => s.removedContentIds);

  const activeVideoId = useNavigationStore((s) => s.activeVideoId);
  const feedScope = useNavigationStore((s) => s.feedScope);
  const isVideoPlaying = useNavigationStore((s) => s.isVideoPlaying);
  const profileStack = useNavigationStore((s) => s.profileStack);
  const navActiveTab = useNavigationStore((s) => s.activeTab);
  const tabContextStacks = useNavigationStore((s) => s.tabContextStacks);
  const setActiveVideo = useNavigationStore((s) => s.setActiveVideo);
  const setFeedScrollPosition = useNavigationStore((s) => s.setFeedScrollPosition);
  const setVideoPosition = useNavigationStore((s) => s.setVideoPosition);
  const setVideoPlaying = useNavigationStore((s) => s.setVideoPlaying);

  useEffect(() => {
    if (initializedForIdRef.current !== id) {
      initializedForIdRef.current = id;
      setActiveVideo(id);
      setVideoPlaying(true);
    }
  }, [id, setActiveVideo, setVideoPlaying]);

  useEffect(() => {
    void useVideoCommentsStore.getState().loadComments(id);
  }, [id]);

  useEffect(() => {
    if (moments.some((moment) => moment.id === id)) return;
    void loadMomentById(id, profile.id).then((moment) => {
      if (!moment) return;
      useUnmaskStore.setState((state) => ({
        moments: [moment, ...state.moments.filter((item) => item.id !== moment.id)],
      }));
    });
  }, [id, moments, profile.id]);

  const activeId = activeVideoId || id;

  const rawPool =
    feedScope === "circles"
      ? moments.filter((m) => !!m.circleId)
      : moments;
  const visiblePool = rawPool.filter((m) => !removedContentIds[m.id]);

  const activeMoment =
    visiblePool.find((m) => m.id === activeId) ||
    moments.find((m) => m.id === activeId) ||
    visiblePool[0] ||
    moments[0];

  const isFeedTopmostVisible =
    profileStack.length === 0 &&
    tabContextStacks[navActiveTab][tabContextStacks[navActiveTab].length - 1]
      ?.type === "moment";

  const shouldPlayNow = isVideoPlaying && isFeedTopmostVisible;

  // Keep native <video> element (when present) and playback position synced in Zustand
  useEffect(() => {
    if (!activeMoment) return;
    const savedSec = useNavigationStore.getState().videoPositions[activeMoment.id] ?? 0;
    const videoEl = videoRef.current;

    if (videoEl) {
      if (Math.abs(videoEl.currentTime - savedSec) > 0.5 && savedSec > 0) {
        videoEl.currentTime = savedSec;
      }
      if (shouldPlayNow) {
        void videoEl.play().catch(() => {});
      } else {
        videoEl.pause();
        setVideoPosition(activeMoment.id, videoEl.currentTime);
      }
    }

    if (!shouldPlayNow) return;

    const timer = window.setInterval(() => {
      const el = videoRef.current;
      if (el) {
        setVideoPosition(activeMoment.id, el.currentTime);
      } else {
        const prev = useNavigationStore.getState().videoPositions[activeMoment.id] ?? 0;
        setVideoPosition(activeMoment.id, prev + 1);
      }
    }, 1000);

    return () => {
      window.clearInterval(timer);
      if (videoEl) {
        setVideoPosition(activeMoment.id, videoEl.currentTime);
      }
    };
  }, [activeMoment, shouldPlayNow, setVideoPosition]);

  if (!activeMoment) return <ContextHeader title="Moment not found" />;
  if (removedContentIds[activeMoment.id]) {
    return (
      <div className="max-w-[440px] mx-auto space-y-4">
        <ContextHeader title="Video unavailable" />
        <EmptyState
          title="This video has been removed"
          reason="It is no longer available in the Unmask community feed."
          actionLabel="Go back"
          onAction={popContext}
        />
      </div>
    );
  }

  const isOwnMoment = Boolean(
    activeMoment.isYours || activeMoment.creatorId === profile.id,
  );
  const currentIdx = visiblePool.findIndex((m) => m.id === activeMoment.id);
  const creator = creators.find((c) => c.id === activeMoment.creatorId);
  const linkedProduct = CATALOG_PRODUCTS.find((p) => p.id === activeMoment.productId);
  const linkedJourneyId = activeMoment.journeyId || "";
  const linkedCircleId = activeMoment.circleId || "";
  const linkedSessionId =
    activeMoment.sessionId ||
    routineSessions.find((rs) => rs.circleId === linkedCircleId)?.id ||
    routineSessions[0]?.id ||
    "sess-sunday-reset";
  const circleJoined = !!joinedCircles[linkedCircleId];
  const creatorFollowed = !!followedCreators[activeMoment.creatorId];
  const onShelf = linkedProduct
    ? shelf.some((s) => s.productId === linkedProduct.id)
    : false;
  const liked = !!likedMoments[activeMoment.id];
  const saved = !!savedMoments[activeMoment.id];
  const reposted = !!repostedMoments[activeMoment.id];
  const momentVideoComments = commentsByVideo[activeMoment.id] ?? [];
  const totalCommentCount = Math.max(
    activeMoment.comments ?? 0,
    getTotalCommentsCount(momentVideoComments),
  );

  const handleShareMoment = () => {
    const url = `${window.location.origin}/moment/${activeMoment.id}`;
    if (navigator.share) {
      void navigator
        .share({
          title: `${activeMoment.name} on Unmask`,
          text: activeMoment.caption,
          url,
        })
        .catch(() => {});
    } else if (navigator.clipboard) {
      void navigator.clipboard.writeText(url).catch(() => {});
    }
    setShareCopied(true);
    window.setTimeout(() => setShareCopied(false), 1800);
  };

  const skinTypeLabel = activeMoment.skinType || "Combination";
  const concernLabel =
    activeMoment.concern ||
    (creator?.skinContext.includes("·")
      ? creator.skinContext.split("·")[1]?.trim()
      : undefined) ||
    "Texture, Dullness";
  const durationLabel = activeMoment.usageDuration || activeMoment.timeline || "6 weeks";
  const resultLabel = activeMoment.result || "Smoother, Brighter";
  const journeyPillLabel = durationLabel.toLowerCase().includes("week")
    ? `My ${durationLabel.replace(/s$/i, "")} Journey`
    : `My ${durationLabel} Journey`;

  const stepMoment = (dir: -1 | 1) => {
    if (visiblePool.length <= 1) return;
    const baseIdx = currentIdx >= 0 ? currentIdx : 0;
    const nextIdx = (baseIdx + dir + visiblePool.length) % visiblePool.length;
    const nextId = visiblePool[nextIdx].id;
    setActiveVideo(nextId);
    setFeedScrollPosition(nextIdx);
    setVideoPlaying(true);
    setExperienceOpen(false);
    setQuickActionsOpen(false);
    setCommentsOpen(false);
  };

  return (
    <div className="max-w-[440px] mx-auto pb-4">
      <div className="relative rounded-[28px] overflow-hidden bg-[#12070A] text-white min-h-[660px] sm:min-h-[710px] flex flex-col justify-between shadow-2xl border border-[#261C1F]">
        {/* Full-bleed Media Backdrop */}
        <MomentMediaStage moment={activeMoment} videoRef={videoRef} playing={shouldPlayNow} />
        {/* Contrast Scrims (Top & Bottom) */}
        <div className="absolute inset-0 bg-gradient-to-b from-black/55 via-black/5 to-black/88 pointer-events-none" />

        {/* Top Bar: Back, For You / Circles Tabs, Search */}
        <header className="relative z-20 flex items-center justify-between px-4 pt-4">
          <button
            type="button"
            onClick={popContext}
            aria-label="Go back"
            className="w-10 h-10 -ml-1 rounded-full bg-black/25 hover:bg-black/45 backdrop-blur-sm flex items-center justify-center text-white cursor-pointer transition-colors"
          >
            <ArrowLeft size={19} />
          </button>

          <div className="flex items-center gap-5">
            {(
              [
                ["foryou", "For You"],
                ["circles", "Circles"],
              ] as const
            ).map(([scopeKey, label]) => {
              const active = feedScope === scopeKey;
              return (
                <button
                  key={scopeKey}
                  type="button"
                  onClick={() => {
                    setActiveVideo(activeMoment.id, scopeKey);
                    setExperienceOpen(false);
                    setQuickActionsOpen(false);
                  }}
                  className={`relative py-1.5 text-[14px] font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                    active ? "text-white" : "text-white/65 hover:text-white/90"
                  }`}
                >
                  {label}
                  {active ? (
                    <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-8 h-[2.5px] rounded-full bg-white" />
                  ) : null}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setRoute("discover")}
            aria-label="Search products and moments"
            className="w-10 h-10 -mr-1 rounded-full bg-black/25 hover:bg-black/45 backdrop-blur-sm flex items-center justify-center text-white cursor-pointer transition-colors"
          >
            <Search size={18} />
          </button>
        </header>

        {/* Subtle Play / Pause Center Control + Prev/Next */}
        <div className="relative z-20 flex items-center justify-between px-2.5 my-auto">
          {visiblePool.length > 1 ? (
            <button
              type="button"
              onClick={() => stepMoment(-1)}
              aria-label="Previous moment"
              className="w-8 h-8 rounded-full bg-black/25 hover:bg-black/50 backdrop-blur-sm flex items-center justify-center text-white/80 hover:text-white cursor-pointer transition-colors"
            >
              <ChevronLeft size={16} />
            </button>
          ) : (
            <span />
          )}

          <button
            type="button"
            onClick={() => setVideoPlaying(!isVideoPlaying)}
            aria-label={isVideoPlaying ? "Pause moment" : "Play moment"}
            className={`w-14 h-14 rounded-full flex items-center justify-center backdrop-blur-md border border-white/40 transition-all cursor-pointer ${
              isVideoPlaying
                ? "bg-black/20 hover:bg-black/40 text-white/90"
                : "bg-white/30 hover:bg-white/45 text-white scale-105"
            }`}
          >
            {isVideoPlaying ? (
              <Play size={22} className="fill-white/90 ml-0.5 opacity-85" />
            ) : (
              <Play size={24} className="fill-white ml-0.5" />
            )}
          </button>

          {visiblePool.length > 1 ? (
            <button
              type="button"
              onClick={() => stepMoment(1)}
              aria-label="Next moment"
              className="w-8 h-8 rounded-full bg-black/25 hover:bg-black/50 backdrop-blur-sm flex items-center justify-center text-white/80 hover:text-white cursor-pointer transition-colors"
            >
              <ChevronRight size={16} />
            </button>
          ) : (
            <span />
          )}
        </div>

        {/* Bottom Overlay Content + Right Vertical Menu Rail (Flow 5 Screen 01: Creator Discovery) */}
        <div className="relative z-20 px-4 pb-4 pt-3 space-y-3">
          {/* Floating Experience Overview Box — shown when the glowing Experience icon is clicked */}
          {experienceOpen ? (
            <div className="mr-12 rounded-[20px] bg-white/95 dark:bg-[#120C0E]/95 backdrop-blur-md text-[#111111] dark:text-[#F5F3F2] border border-white/60 dark:border-[#2C2023] p-3.5 shadow-2xl space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <SafeImage
                    src={activeMoment.face}
                    alt={activeMoment.name}
                    className="w-7 h-7 rounded-full object-cover shrink-0 border border-[#E8DCDF] dark:border-[#2C2023]"
                  />
                  <p className="text-[13.5px] font-bold truncate">
                    {activeMoment.name}&apos;s Experience
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setExperienceOpen(false)}
                  aria-label="Close experience overview"
                  className="w-7 h-7 rounded-full flex items-center justify-center text-[#6B6B6B] dark:text-[#A8A1A2] hover:bg-[#F5ECEE] dark:hover:bg-[#1B1316] cursor-pointer shrink-0"
                >
                  <X size={15} />
                </button>
              </div>

              <div className="divide-y divide-[#EFE7E9] dark:divide-[#261C1F] text-[12px]">
                <div className="py-1.5 flex items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-1.5 text-[#6B6B6B] dark:text-[#A8A1A2]">
                    <Droplet size={12} className="text-[#690719] dark:text-[#D1687A]" />
                    <span>Skin Type</span>
                  </span>
                  <span className="font-semibold text-[#690719] dark:text-[#D1687A] text-right">
                    {skinTypeLabel}
                  </span>
                </div>
                <div className="py-1.5 flex items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-1.5 text-[#6B6B6B] dark:text-[#A8A1A2]">
                    <Target size={12} className="text-[#690719] dark:text-[#D1687A]" />
                    <span>Concern</span>
                  </span>
                  <span className="font-semibold text-[#690719] dark:text-[#D1687A] text-right">
                    {concernLabel}
                  </span>
                </div>
                <div className="py-1.5 flex items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-1.5 text-[#6B6B6B] dark:text-[#A8A1A2]">
                    <Clock size={12} className="text-[#690719] dark:text-[#D1687A]" />
                    <span>Duration</span>
                  </span>
                  <span className="font-semibold text-[#690719] dark:text-[#D1687A] text-right tabular-nums">
                    {durationLabel}
                  </span>
                </div>
                <div className="py-1.5 flex items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-1.5 text-[#6B6B6B] dark:text-[#A8A1A2]">
                    <Sparkles size={12} className="text-[#690719] dark:text-[#D1687A]" />
                    <span>Result</span>
                  </span>
                  <span className="font-semibold text-[#690719] dark:text-[#D1687A] text-right">
                    {resultLabel}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => linkedJourneyId && navigateContext({ type: "journey", id: linkedJourneyId })}
                className="w-full min-h-[38px] px-4 rounded-full bg-gradient-to-r from-[#690719] to-[#8C1129] hover:from-[#7A0B20] hover:to-[#9F1630] text-white text-[12.5px] font-semibold inline-flex items-center justify-center gap-1.5 shadow-sm cursor-pointer"
              >
                <span>{journeyPillLabel}</span>
                <ArrowRight size={14} />
              </button>
            </div>
          ) : null}

          {/* Bottom Split: Creator Info + Product Pill (Left) & Vertical Action Rail (Right) */}
          <div className="flex items-end justify-between gap-3">
            {/* Left Info & Context Stack */}
            <div className="min-w-0 flex-1 space-y-2.5">
              {/* Creator Identity */}
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() =>
                    navigateContext({ type: "creator", id: activeMoment.creatorId })
                  }
                  className="w-10 h-10 rounded-full overflow-hidden border border-white/60 shrink-0 cursor-pointer"
                >
                  <SafeImage
                    src={activeMoment.face}
                    alt={activeMoment.name}
                    className="w-full h-full object-cover"
                  />
                </button>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                      type="button"
                      onClick={() =>
                        navigateContext({ type: "creator", id: activeMoment.creatorId })
                      }
                      className="text-[14.5px] font-bold text-white hover:underline cursor-pointer truncate"
                    >
                      {activeMoment.name}
                    </button>
                    {activeMoment.verified ? (
                      <BadgeCheck
                        size={14}
                        className="text-white fill-[#690719] shrink-0"
                      />
                    ) : null}
                    <span className="px-2 py-0.5 rounded-full bg-white/15 backdrop-blur-sm border border-white/15 text-[10.5px] font-semibold text-white">
                      Creator
                    </span>
                  </div>
                  <p className="text-[11.5px] text-white/80 truncate">
                    {skinTypeLabel} Skin · {concernLabel.split(",")[0]}
                  </p>
                </div>
              </div>

              {/* Caption */}
              <p className="text-[13.5px] leading-snug text-white/95 line-clamp-3">
                {activeMoment.caption}
              </p>

              {/* Product Pill */}
              {linkedProduct ? (
                <button
                  type="button"
                  onClick={() =>
                    navigateContext({ type: "product", id: linkedProduct.id })
                  }
                  className="max-w-full rounded-full bg-white/95 dark:bg-[#160D10]/95 text-[#111111] dark:text-[#F5F3F2] border border-white/40 dark:border-[#2C2023] pl-1.5 pr-3.5 py-1.5 inline-flex items-center gap-2 shadow-sm hover:scale-[1.01] transition-transform cursor-pointer"
                >
                  <SafeImage
                    src={linkedProduct.heroImageUrl}
                    alt={linkedProduct.name}
                    className="w-6 h-6 rounded-full object-cover shrink-0 bg-[#F9F8F7]"
                  />
                  <span className="text-[12.5px] font-semibold truncate max-w-[200px]">
                    {linkedProduct.name}
                  </span>
                  <ChevronRight
                    size={14}
                    className="text-[#6B6B6B] dark:text-[#A8A1A2] shrink-0"
                  />
                </button>
              ) : null}
            </div>

            {/* Right-Hand Vertical Menu Rail */}
            <div className="flex flex-col items-center gap-3.5 shrink-0 pb-0.5">
              {/* 1. Creator Follow Avatar + Red Plus Badge */}
              {!isOwnMoment ? (
                <div className="relative pb-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      navigateContext({ type: "creator", id: activeMoment.creatorId })
                    }
                    aria-label={`View ${activeMoment.name} profile`}
                    className="w-11 h-11 rounded-full overflow-hidden border-2 border-white shadow-md cursor-pointer block"
                  >
                    <SafeImage
                      src={activeMoment.face}
                      alt={activeMoment.name}
                      className="w-full h-full object-cover"
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleFollowCreator(activeMoment.creatorId)}
                    aria-label={creatorFollowed ? "Following creator" : "Follow creator"}
                    className={`absolute -bottom-0.5 left-1/2 -translate-x-1/2 w-5 h-5 rounded-full flex items-center justify-center border border-white text-white cursor-pointer transition-colors ${
                      creatorFollowed ? "bg-[#1B3A26]" : "bg-[#B81D3A]"
                    }`}
                  >
                    {creatorFollowed ? (
                      <Check size={11} strokeWidth={3} />
                    ) : (
                      <Plus size={11} strokeWidth={3} />
                    )}
                  </button>
                </div>
              ) : null}

              {/* 2. Heart (Like) */}
              <button
                type="button"
                onClick={() => toggleLikeMoment(activeMoment.id)}
                aria-label="Like moment"
                className="flex flex-col items-center gap-0.5 cursor-pointer"
              >
                <Heart
                  size={23}
                  className={
                    liked ? "fill-[#E04A68] text-[#E04A68]" : "text-white"
                  }
                />
                <span className="text-[11px] font-semibold tabular-nums text-white">
                  {formatCompactCount(activeMoment.likes)}
                </span>
              </button>

              {/* 3. Comments */}
              <button
                type="button"
                onClick={() => {
                  setCommentsOpen(true);
                  setExperienceOpen(false);
                }}
                aria-label="Open comments"
                aria-expanded={commentsOpen}
                className="flex flex-col items-center gap-0.5 cursor-pointer"
              >
                <MessageCircle size={22} className="text-white" />
                <span className="text-[11px] font-semibold tabular-nums text-white">
                  {formatCompactCount(totalCommentCount)}
                </span>
              </button>

              <button
                type="button"
                onClick={() => toggleSaveMoment(activeMoment.id)}
                aria-label={saved ? "Remove saved moment" : "Save moment"}
                className="flex flex-col items-center gap-0.5 cursor-pointer"
              >
                <Bookmark
                  size={22}
                  className={saved ? "fill-[#FF8EA4] text-[#FF8EA4]" : "text-white"}
                />
                <span className="text-[11px] font-semibold text-white">
                  {saved ? "Saved" : "Save"}
                </span>
              </button>

              <button
                type="button"
                onClick={() => toggleRepostMoment(activeMoment.id)}
                aria-label={reposted ? "Undo repost" : "Repost moment"}
                className="flex flex-col items-center gap-0.5 cursor-pointer"
              >
                <Send size={21} className={reposted ? "text-[#FF8EA4]" : "text-white"} />
                <span className="text-[11px] font-semibold tabular-nums text-white">
                  {reposted ? "Reposted" : formatCompactCount(activeMoment.reposts ?? 0)}
                </span>
              </button>

              {/* 4. Share */}
              <button
                type="button"
                onClick={handleShareMoment}
                aria-label="Share moment"
                className="flex flex-col items-center gap-0.5 cursor-pointer"
              >
                <Share2 size={21} className="text-white" />
                <span className="text-[11px] font-semibold tabular-nums text-white">
                  {shareCopied ? "Copied" : "Share"}
                </span>
              </button>

              {/* 5. Experience Orb + 3-Dot Quick Actions */}
              <div className="flex flex-col items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setExperienceOpen((v) => !v);
                    setCommentsOpen(false);
                  }}
                  aria-label="View creator experience overview"
                  aria-expanded={experienceOpen}
                  className="relative w-10 h-10 rounded-full flex items-center justify-center cursor-pointer group"
                >
                  <span
                    aria-hidden="true"
                    className="unmask-shine-halo absolute inset-0 rounded-full bg-gradient-to-tr from-[#690719] via-[#C82348] to-[#FF8EA4] blur-[6px]"
                  />
                  <span
                    className={`relative w-10 h-10 rounded-full flex items-center justify-center border transition-transform duration-150 group-hover:scale-105 ${
                      experienceOpen
                        ? "bg-[#9E1630] border-white text-white shadow-[0_0_16px_rgba(255,130,160,0.95)]"
                        : "bg-gradient-to-br from-[#9E1630] via-[#690719] to-[#430410] border-white/85 text-white shadow-[0_0_14px_rgba(232,90,122,0.85)]"
                    }`}
                  >
                    <Sparkles size={17} className="unmask-shine-glint fill-white/30" />
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setQuickActionsOpen((v) => !v)}
                  aria-label="Toggle quick actions"
                  aria-expanded={quickActionsOpen}
                  className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                    quickActionsOpen
                      ? "bg-white text-[#111111]"
                      : "bg-black/35 hover:bg-black/55 text-white border border-white/20"
                  }`}
                >
                  <MoreHorizontal size={18} />
                </button>
              </div>
            </div>
          </div>

          {/* Primary Flow 5 Dual CTAs: Join My Circle + Try This Routine */}
          <div className="grid grid-cols-2 gap-2.5 pt-0.5">
            <button
              type="button"
              onClick={() => {
                void useUnmaskStore
                  .getState()
                  .ensureCircleLoaded(linkedCircleId)
                  .then(() => useUnmaskStore.getState().joinCircleOnServer(linkedCircleId))
                  .then(() => navigateContext({ type: "circle", id: linkedCircleId }))
                  .catch(() => {
                    joinCircle(linkedCircleId);
                    navigateContext({ type: "circle", id: linkedCircleId });
                  });
              }}
              className="min-h-[46px] px-3 rounded-full bg-gradient-to-r from-[#8C1129] via-[#690719] to-[#4E0412] hover:from-[#9F1630] hover:to-[#690719] text-white border border-white/20 text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 shadow-lg cursor-pointer transition-all whitespace-nowrap"
            >
              <Users size={15} />
              <span>{circleJoined ? "Enter Circle" : "Join My Circle"}</span>
            </button>

            <button
              type="button"
              onClick={() => navigateContext({ type: "session", id: linkedSessionId })}
              className="min-h-[46px] px-3 rounded-full bg-[#1C1417]/88 hover:bg-[#2A1C21] backdrop-blur-md text-white border border-white/20 text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 shadow-lg cursor-pointer transition-all whitespace-nowrap"
            >
              <Zap size={14} className="text-[#FF8EA4]" />
              <span>Try This Routine</span>
            </button>
          </div>

          {/* 3-Dot Quick Actions Drawer (Add to Shelf, View Journey, Circle Membership, Report) */}
          {quickActionsOpen ? (
            <div
              className={`grid gap-2 pt-2 border-t border-white/15 ${
                isOwnMoment ? "grid-cols-3" : "grid-cols-2 sm:grid-cols-4"
              }`}
            >
              <button
                type="button"
                onClick={() => linkedCircleId && toggleJoinCircle(linkedCircleId)}
                className={`min-h-[38px] px-2 rounded-full text-[11.5px] font-semibold inline-flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer transition-colors ${
                  circleJoined
                    ? "bg-[#7A0B20] text-white border border-white/25"
                    : "bg-black/55 hover:bg-black/75 text-white border border-white/25"
                }`}
              >
                {circleJoined ? <Check size={13} /> : <Users size={13} />}
                <span className="truncate">
                  {circleJoined ? "Joined Circle" : "Join Circle"}
                </span>
              </button>

              {linkedJourneyId ? (
                <button
                  type="button"
                  onClick={() => navigateContext({ type: "journey", id: linkedJourneyId })}
                  className="min-h-[38px] px-2 rounded-full bg-black/55 hover:bg-black/75 text-white border border-white/25 text-[11.5px] font-semibold inline-flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer transition-colors"
                >
                  <TrendingUp size={13} />
                  <span className="truncate">View Journey</span>
                </button>
              ) : null}

              <button
                type="button"
                onClick={() => openAddShelfModal(linkedProduct?.id)}
                className={`min-h-[38px] px-2 rounded-full text-[11.5px] font-semibold inline-flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer transition-colors ${
                  onShelf
                    ? "bg-white text-[#690719]"
                    : "bg-[#690719] hover:bg-[#801126] text-white border border-white/20"
                }`}
              >
                {onShelf ? <Check size={13} /> : <Plus size={13} />}
                <span className="truncate">
                  {onShelf ? "On Shelf" : "Add to Shelf"}
                </span>
              </button>

              {!isOwnMoment ? (
                <button
                  type="button"
                  onClick={() => {
                    setQuickActionsOpen(false);
                    openReportSheet({
                      targetId: activeMoment.id,
                      targetType: "video",
                      creatorId: activeMoment.creatorId,
                      creatorName: activeMoment.name,
                      creatorHandle: creator?.handle
                        ? `@${creator.handle}`
                        : `@${activeMoment.name.toLowerCase().replace(/[^a-z0-9]+/g, "")}`,
                      creatorAvatar: activeMoment.face,
                      contentPreview: activeMoment.caption,
                      fullContent: activeMoment.caption,
                      contextLabel: `${activeMoment.circleName || "Unmask"} · Video`,
                      mediaUrl: activeMoment.media,
                    });
                  }}
                  className="min-h-[38px] px-2 rounded-full bg-black/55 hover:bg-black/75 text-[#F4A0AF] border border-[#D1687A]/40 text-[11.5px] font-semibold inline-flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer transition-colors"
                >
                  <Flag size={13} />
                  <span className="truncate">Report</span>
                </button>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>

      <VideoCommentSheet
        videoId={activeMoment.id}
        currentUserId={profile.id}
        currentUserName={profile.displayName}
        open={commentsOpen}
        onClose={() => setCommentsOpen(false)}
      />
    </div>
  );
}

/* 5. CIRCLE DETAIL (Flow 5 Screens 02 & 03: Enter Circle Landing -> Circle Room) */
function CircleDetailView({ id }: { id: string }) {
  const [stage, setStage] = useState<"landing" | "room">("landing");
  const [activeTab, setActiveTab] = useState<"room" | "routines" | "journeys" | "qa">("room");
  const [roomFilter, setRoomFilter] = useState<"all" | "experiences" | "progress" | "media">("all");
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);
  const [likedPostIds, setLikedPostIds] = useState<Record<string, boolean>>({});
  const [savedPostIds, setSavedPostIds] = useState<Record<string, boolean>>({});
  const [openCommentsPostId, setOpenCommentsPostId] = useState<string | null>(null);
  const [postCommentDrafts, setPostCommentDrafts] = useState<Record<string, string>>({});
  const [customRepliesByPost, setCustomRepliesByPost] = useState<
    Record<string, { id: string; author: string; text: string; timeAgo: string }[]>
  >({});

  const circles = useUnmaskStore((s) => s.circles);
  const profile = useUnmaskStore((s) => s.profile);
  const joinedCircles = useUnmaskStore((s) => s.joinedCircles);
  const toggleJoinCircle = useUnmaskStore((s) => s.toggleJoinCircle);
  const joinCircle = useUnmaskStore((s) => s.joinCircle);
  const joinCircleOnServer = useUnmaskStore((s) => s.joinCircleOnServer);
  const ensureCircleLoaded = useUnmaskStore((s) => s.ensureCircleLoaded);
  const [circleResolve, setCircleResolve] = useState<"idle" | "loading" | "missing">("idle");

  useEffect(() => {
    if (circles.some((c) => c.id === id)) {
      setCircleResolve("idle");
      return;
    }
    if (!isUuidId(id)) {
      setCircleResolve("missing");
      return;
    }
    setCircleResolve("loading");
    void ensureCircleLoaded(id).then((row) => {
      setCircleResolve(row ? "idle" : "missing");
    });
  }, [id, circles, ensureCircleLoaded]);
  const moments = useUnmaskStore((s) => s.moments);
  const questions = useUnmaskStore((s) => s.questions);
  const routines = useUnmaskStore((s) => s.routines);
  const journeys = useUnmaskStore((s) => s.journeys);
  const routineSessions = useUnmaskStore((s) => s.routineSessions);
  const joinedSessions = useUnmaskStore((s) => s.joinedSessions);
  const joinRoutineSession = useUnmaskStore((s) => s.joinRoutineSession);
  const openMomentComposer = useUnmaskStore((s) => s.openMomentComposer);
  const openAskModal = useUnmaskStore((s) => s.openAskModal);
  const navigateContext = useUnmaskStore((s) => s.navigateContext);
  const popContext = useUnmaskStore((s) => s.popContext);
  const openReportSheet = useModerationStore((s) => s.openReportSheet);
  const removedContentIds = useModerationStore((s) => s.removedContentIds);

  const isServerCircle = isUuidId(id);
  const liveData = useCircleLiveData(isServerCircle ? id : undefined);
  const circle = circles.find((c) => c.id === id) ?? liveData.circle ?? null;
  if (
    circleResolve === "loading" ||
    (isServerCircle && liveData.loading && !circle)
  ) {
    return <ContextHeader title="Loading circle…" />;
  }
  if (!circle || circleResolve === "missing") {
    return <ContextHeader title="Circle not found" />;
  }

  useEffect(() => {
    if (!isServerCircle || !liveData.circle) return;
    useUnmaskStore.setState((s) => {
      const exists = s.circles.some((c) => c.id === liveData.circle!.id);
      const nextCircles = exists
        ? s.circles.map((c) => (c.id === liveData.circle!.id ? liveData.circle! : c))
        : [liveData.circle!, ...s.circles];
      const active = liveData.membership?.status === "active";
      return {
        circles: nextCircles,
        joinedCircles: active
          ? { ...s.joinedCircles, [liveData.circle!.id]: true }
          : s.joinedCircles,
      };
    });
  }, [isServerCircle, liveData.circle, liveData.membership?.status]);

  const joined = isServerCircle
    ? liveData.membership?.status === "active" || !!joinedCircles[circle.id]
    : !!joinedCircles[circle.id];
  const membershipPending = isServerCircle && liveData.membership?.status === "pending";
  const circleMoments = moments.filter(
    (m) => m.circleId === circle.id && !removedContentIds[m.id],
  );
  const circleQuestions = questions.filter((q) => q.circleId === circle.id);
  const circleSessions = routineSessions.filter((s) => s.circleId === circle.id);
  const primarySession =
    circleSessions[0] ||
    routineSessions.find((s) => s.routineId === circle.sharedRoutineId) ||
    routineSessions[0];
  const sharedRoutine = routines.find((r) => r.id === circle.sharedRoutineId);
  const circleJourneys = journeys.filter(
    (j) =>
      j.routineId === circle.sharedRoutineId ||
      circle.featuredProductIds.includes(j.productId) ||
      j.authorId === circle.creatorId,
  );

  const announcement = circle.announcement || {
    id: `ann-${circle.id}`,
    text: `${sharedRoutine?.title || circle.name} Routine Session is active! Bring your routine products and check in live inside the Room.`,
    previewThumb: circle.avatarImage || circle.coverImage,
    sessionId: primarySession?.id || "sess-sunday-reset",
    postedAgo: "2h ago",
  };

  // Merge circle-specific rich posts with any newly posted Circle moments
  const roomFeedItems = [
    ...circleMoments.map((m) => ({
      id: m.id,
      authorId: m.creatorId,
      authorName: m.name,
      authorAvatar: m.face,
      timeAgo: m.timeLabel,
      category: (
        m.kind === "experience"
          ? "experiences"
          : m.kind === "grwm"
            ? "media"
            : "progress"
      ) as "experiences" | "progress" | "media",
      caption: m.caption,
      mediaImage: m.media,
      beforeImage: undefined as string | undefined,
      afterImage: undefined as string | undefined,
      beforeLabel: undefined as string | undefined,
      afterLabel: undefined as string | undefined,
      likes: m.likes,
      comments: m.comments,
    })),
    ...(circle.posts ?? []).filter((p) => !removedContentIds[p.id]),
  ];

  const filteredRoomFeed =
    roomFilter === "all"
      ? roomFeedItems
      : roomFeedItems.filter((item) => item.category === roomFilter);

  const memberAvatars = [
    circle.creatorAvatar,
    moments[1]?.face || circle.avatarImage || circle.coverImage,
    moments[2]?.face || circle.creatorAvatar,
    moments[3]?.face || circle.avatarImage || circle.coverImage,
  ];

  const handleShareCircle = () => {
    if (navigator.share) {
      void navigator
        .share({
          title: circle.name,
          text: circle.description,
        })
        .catch(() => {});
    } else if (navigator.clipboard) {
      void navigator.clipboard.writeText(window.location.href).catch(() => {});
    }
    setShareCopied(true);
    window.setTimeout(() => setShareCopied(false), 1800);
  };

  const enterRoom = (initialTab: "room" | "routines" | "journeys" | "qa" = "room") => {
    const open = () => {
      setActiveTab(initialTab);
      setStage("room");
    };
    if (isUuidId(circle.id)) {
      void joinCircleOnServer(circle.id)
        .then(() => open())
        .catch(() => {
          joinCircle(circle.id);
          open();
        });
      return;
    }
    joinCircle(circle.id);
    open();
  };

  // ============================================================================
  // SCREEN 02: ENTER CIRCLE LANDING HERO
  // ============================================================================
  if (stage === "landing") {
    return (
      <div className="max-w-[440px] mx-auto pb-4">
        <div className="relative rounded-[28px] overflow-hidden bg-[#12070A] text-white min-h-[680px] sm:min-h-[710px] flex flex-col justify-between border border-[#2C181D] shadow-2xl">
          {/* Atmospheric Blurred Cover & Luminous Wine Arcs */}
          <SafeImage
            src={circle.coverImage}
            alt={circle.name}
            className="absolute inset-0 w-full h-full object-cover opacity-30 scale-110 blur-[2px]"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#2A0912]/90 via-[#1B070D]/85 to-[#0D0507]/98" />
          <div
            aria-hidden="true"
            className="absolute -top-24 left-1/2 -translate-x-1/2 w-[380px] h-[380px] rounded-full border border-[#E05E7A]/35 shadow-[0_0_80px_rgba(180,35,68,0.45)] pointer-events-none"
          />

          {/* Top Nav */}
          <header className="relative z-20 flex items-center justify-between px-4 pt-4">
            <button
              type="button"
              onClick={popContext}
              aria-label="Go back"
              className="w-10 h-10 rounded-full bg-black/30 hover:bg-black/50 backdrop-blur-sm flex items-center justify-center text-white cursor-pointer transition-colors"
            >
              <ArrowLeft size={19} />
            </button>

            <div className="relative flex items-center gap-2">
              {shareCopied ? (
                <span className="px-2.5 py-1 rounded-full bg-white/15 text-[11px] font-semibold text-white">
                  Link copied
                </span>
              ) : null}
              <button
                type="button"
                onClick={handleShareCircle}
                aria-label="Share circle"
                className="w-10 h-10 rounded-full bg-black/30 hover:bg-black/50 backdrop-blur-sm flex items-center justify-center text-white cursor-pointer transition-colors"
              >
                <Share2 size={18} />
              </button>
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                aria-label="Circle options"
                className="w-10 h-10 rounded-full bg-black/30 hover:bg-black/50 backdrop-blur-sm flex items-center justify-center text-white cursor-pointer transition-colors"
              >
                <MoreHorizontal size={18} />
              </button>

              {menuOpen ? (
                <div className="absolute right-0 top-[calc(100%+6px)] z-30 w-48 rounded-[16px] bg-[#180E11] border border-white/15 shadow-2xl py-1.5 text-[13px]">
                  <button
                    type="button"
                    onClick={() => {
                      toggleJoinCircle(circle.id);
                      setMenuOpen(false);
                    }}
                    className="w-full px-3.5 py-2 text-left text-white hover:bg-white/10 cursor-pointer"
                  >
                    {joined ? "Leave Circle" : "Join Circle"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      navigateContext({ type: "creator", id: circle.creatorId });
                    }}
                    className="w-full px-3.5 py-2 text-left text-white hover:bg-white/10 cursor-pointer"
                  >
                    View {circle.creatorName}&apos;s profile
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      openReportSheet({
                        targetId: circle.id,
                        targetType: "video",
                        creatorId: circle.creatorId,
                        creatorName: circle.creatorName,
                        creatorHandle: `@${circle.creatorName.toLowerCase().replace(/[^a-z0-9]+/g, "")}`,
                        creatorAvatar: circle.creatorAvatar,
                        contentPreview: circle.name,
                        fullContent: circle.description,
                        contextLabel: "Circle",
                      });
                    }}
                    className="w-full px-3.5 py-2 text-left text-[#FF8EA4] hover:bg-white/10 cursor-pointer"
                  >
                    Report Circle
                  </button>
                </div>
              ) : null}
            </div>
          </header>

          {/* Center Circle Identity */}
          <div className="relative z-10 px-6 pt-3 pb-2 flex flex-col items-center text-center space-y-3">
            <div className="relative">
              <div className="w-[96px] h-[96px] rounded-full p-[3px] bg-gradient-to-tr from-[#FF8EA4] via-[#B42140] to-[#580818] shadow-[0_0_32px_rgba(224,74,104,0.45)]">
                <SafeImage
                  src={circle.creatorAvatar}
                  alt={circle.creatorName}
                  className="w-full h-full rounded-full object-cover border-2 border-[#14080B]"
                />
              </div>
              <span
                aria-hidden="true"
                className="absolute -bottom-0.5 right-0.5 w-7 h-7 rounded-full bg-[#8C1129] border-2 border-[#14080B] flex items-center justify-center text-white shadow-md"
              >
                <Crown size={13} className="fill-white/90" />
              </span>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-center gap-1.5">
                <h1 className="text-[24px] font-bold tracking-tight text-white">
                  {circle.name}
                </h1>
                <BadgeCheck size={18} className="fill-white text-[#690719] shrink-0" />
              </div>
              <p className="text-[13.5px] font-medium text-white/80">
                {circle.tagline || "The Routine Room"}
              </p>
            </div>

            <p className="text-[13px] leading-relaxed text-white/75 max-w-[310px]">
              {circle.description}
            </p>

            {/* Member Avatars & Live Pill */}
            <div className="flex flex-col items-center gap-2 pt-0.5">
              <div className="flex items-center gap-2.5">
                <div className="flex items-center -space-x-2">
                  {memberAvatars.map((src, i) => (
                    <SafeImage
                      key={`${circle.id}-av-${i}`}
                      src={src}
                      alt="Circle member"
                      className="w-7 h-7 rounded-full object-cover ring-2 ring-[#16080C]"
                    />
                  ))}
                </div>
                <span className="text-[12.5px] font-semibold text-white/90 tabular-nums">
                  {formatCompactCount(circle.memberCount)} members
                </span>
              </div>

              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/45 border border-white/15 text-[11.5px] font-medium text-white/90">
                <span className="w-2 h-2 rounded-full bg-[#4ADE80] animate-pulse" />
                <span>{circle.isLiveNow === false ? "Active today" : "Live now"}</span>
              </span>
            </div>

            {/* 4 Quick-Nav Circular Icon Tiles */}
            <div className="grid grid-cols-4 gap-3.5 w-full max-w-[320px] pt-2">
              {(
                [
                  { id: "routines", label: "Routines", Icon: Layers },
                  { id: "sessions", label: "Sessions", Icon: Radio },
                  { id: "journeys", label: "Journeys", Icon: TrendingUp },
                  { id: "qa", label: "Q&A", Icon: HelpCircle },
                ] as const
              ).map(({ id: tileId, label, Icon }) => (
                <button
                  key={tileId}
                  type="button"
                  onClick={() =>
                    enterRoom(tileId === "sessions" ? "routines" : tileId)
                  }
                  className="flex flex-col items-center gap-1.5 cursor-pointer group"
                >
                  <span className="w-12 h-12 rounded-full bg-white/10 group-hover:bg-white/20 border border-white/15 flex items-center justify-center text-white transition-colors">
                    <Icon size={18} />
                  </span>
                  <span className="text-[11.5px] font-medium text-white/85">
                    {label}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Bottom Creator Announcement Preview Card + Enter Room CTA */}
          <div className="relative z-10 px-4 pb-5 pt-2 space-y-3">
            {!isServerCircle ? (
            <button
              type="button"
              onClick={() =>
                navigateContext({ type: "session", id: announcement.sessionId })
              }
              className="w-full rounded-[16px] bg-white text-[#111111] p-2.5 flex items-center gap-3 text-left shadow-lg hover:scale-[1.01] transition-transform cursor-pointer"
            >
              <div className="relative w-20 h-14 rounded-[10px] overflow-hidden shrink-0 bg-[#1B0C10]">
                <SafeImage
                  src={announcement.previewThumb}
                  alt="Creator Announcement"
                  className="w-full h-full object-cover"
                />
                <span className="absolute inset-0 bg-black/25 flex items-center justify-center">
                  <Play size={16} className="fill-white text-white" />
                </span>
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[12.5px] font-bold text-[#111111]">
                  Creator Announcement
                </p>
                <p className="text-[11.5px] text-[#4A4445] line-clamp-2 leading-snug">
                  {announcement.text}
                </p>
              </div>
            </button>
            ) : null}

            <div className="flex items-center justify-center gap-1.5" aria-hidden="true">
              <span className="w-1.5 h-1.5 rounded-full bg-white" />
              <span className="w-1.5 h-1.5 rounded-full bg-white/35" />
            </div>

            <button
              type="button"
              onClick={() => enterRoom("room")}
              className="w-full min-h-[50px] px-5 rounded-full bg-gradient-to-r from-[#8C1129] via-[#690719] to-[#4A0410] hover:from-[#9E1630] hover:to-[#5C0616] text-white text-[14.5px] font-semibold inline-flex items-center justify-center gap-2 shadow-xl cursor-pointer transition-all"
            >
              <span>{joined ? "Open Circle Room" : "Enter the Circle Room"}</span>
              <ArrowRight size={16} />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ============================================================================
  // SCREEN 03: CIRCLE ROOM
  // ============================================================================
  return (
    <div className="max-w-[440px] mx-auto pb-4">
      <div className="relative rounded-[28px] overflow-hidden bg-[#10080A] text-white min-h-[690px] flex flex-col border border-[#2C181D] shadow-2xl">
        {/* Top Room Header */}
        <header className="px-4 pt-4 pb-3 bg-gradient-to-b from-[#2A0912] to-[#13080B] border-b border-white/10 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setStage("landing")}
              aria-label="Back to Circle landing"
              className="w-9 h-9 -ml-1 rounded-full hover:bg-white/10 flex items-center justify-center text-white cursor-pointer transition-colors"
            >
              <ArrowLeft size={18} />
            </button>

            <h1 className="text-[16.5px] font-bold tracking-tight text-white truncate">
              {circle.name}
            </h1>

            <button
              type="button"
              onClick={() => setNotificationsEnabled((v) => !v)}
              aria-label={
                notificationsEnabled
                  ? "Mute Circle notifications"
                  : "Enable Circle notifications"
              }
              className={`w-9 h-9 -mr-1 rounded-full flex items-center justify-center cursor-pointer transition-colors ${
                notificationsEnabled
                  ? "text-white hover:bg-white/10"
                  : "text-white/45 hover:bg-white/10"
              }`}
            >
              {notificationsEnabled ? <BellRing size={18} /> : <Bell size={18} />}
            </button>
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="flex items-center -space-x-2">
                {memberAvatars.map((src, i) => (
                  <SafeImage
                    key={`${circle.id}-rm-${i}`}
                    src={src}
                    alt="Member"
                    className="w-6 h-6 rounded-full object-cover ring-2 ring-[#1A090E]"
                  />
                ))}
              </div>
              <span className="text-[12px] font-medium text-white/80 tabular-nums">
                {formatCompactCount(circle.memberCount)} members
              </span>
            </div>

            <button
              type="button"
              onClick={() => {
                if (!isServerCircle) {
                  toggleJoinCircle(circle.id);
                  return;
                }
                if (joined) {
                  void circleService.leaveCircle(circle.id).then(() => {
                    toggleJoinCircle(circle.id);
                    void liveData.refresh();
                  });
                } else if (!membershipPending) {
                  void circleService.joinCircle(circle.id).then((res) => {
                    if (res === "joined") joinCircle(circle.id);
                    void liveData.refresh();
                  });
                }
              }}
              className={`px-3 py-1 rounded-full text-[11px] font-semibold cursor-pointer transition-colors ${
                joined
                  ? "bg-white/12 text-white/85 border border-white/15"
                  : membershipPending
                    ? "bg-white/10 text-white/70 border border-white/15"
                    : "bg-[#7A0B20] text-white"
              }`}
            >
              {joined ? "Joined" : membershipPending ? "Pending" : "Join"}
            </button>
          </div>

          {/* 4-Tab Bar: Room | Routines | Journeys | Q&A */}
          <div className="grid grid-cols-4 gap-1.5 pt-0.5">
            {(
              [
                ["room", "Room"],
                ["routines", "Routines"],
                ["journeys", "Journeys"],
                ["qa", "Q&A"],
              ] as const
            ).map(([tabKey, label]) => {
              const active = activeTab === tabKey;
              return (
                <button
                  key={tabKey}
                  type="button"
                  onClick={() => setActiveTab(tabKey)}
                  className={`min-h-[34px] rounded-full text-[12px] font-semibold cursor-pointer transition-colors ${
                    active
                      ? "bg-[#F5F2F2] text-[#140A0C]"
                      : "bg-white/8 hover:bg-white/14 text-white/80 border border-white/10"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </header>

        {/* Scrollable Room Body */}
        <div className="flex-1 p-4 pb-20 space-y-4 overflow-y-auto">
          {activeTab === "room" ? (
            isServerCircle ? (
              <div className="-mx-1">
                <CircleLiveHub circleId={id} mode="member" />
              </div>
            ) : (
            <>
              {/* Pinned Creator Announcement Card */}
              <div className="rounded-[20px] bg-gradient-to-br from-[#3E0B16] via-[#2A070F] to-[#1A060A] border border-[#8C1129]/45 p-3.5 space-y-2.5 shadow-lg">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <SafeImage
                      src={circle.creatorAvatar}
                      alt={circle.creatorName}
                      className="w-9 h-9 rounded-full object-cover border border-white/30 shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[13px] font-bold text-white truncate">
                          {circle.creatorName}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-white/15 text-[10px] font-semibold text-white">
                          Creator
                        </span>
                      </div>
                      <p className="text-[11px] text-white/65 inline-flex items-center gap-1">
                        <Pin size={10} className="text-[#FF8EA4]" />
                        <span>{announcement.postedAgo}</span>
                      </p>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-black/45 border border-white/10 text-[10.5px] font-semibold text-white/90 shrink-0">
                    Announcement
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  <p className="flex-1 text-[12.5px] leading-relaxed text-white/90">
                    {announcement.text}
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      navigateContext({ type: "session", id: announcement.sessionId })
                    }
                    aria-label="Open Sunday Reset Routine Session"
                    className="relative w-20 h-16 rounded-[12px] overflow-hidden shrink-0 border border-white/20 cursor-pointer group"
                  >
                    <SafeImage
                      src={announcement.previewThumb}
                      alt="Session preview"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                    />
                    <span className="absolute inset-0 bg-black/30 flex items-center justify-center">
                      <Play size={16} className="fill-white text-white" />
                    </span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (primarySession) joinRoutineSession(primarySession.id);
                    navigateContext({ type: "session", id: announcement.sessionId });
                  }}
                  className="w-full min-h-[38px] rounded-full bg-white/12 hover:bg-white/20 border border-white/15 text-[12px] font-semibold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Radio size={13} className="text-[#FF8EA4]" />
                  <span>Join Live Routine Session</span>
                  <ArrowRight size={13} />
                </button>
              </div>

              {/* Sub-Filter Pills: All | Experiences | Progress | Media */}
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
                {(
                  [
                    ["all", "All"],
                    ["experiences", "Experiences"],
                    ["progress", "Progress"],
                    ["media", "Media"],
                  ] as const
                ).map(([filterKey, label]) => {
                  const active = roomFilter === filterKey;
                  return (
                    <button
                      key={filterKey}
                      type="button"
                      onClick={() => setRoomFilter(filterKey)}
                      className={`min-h-[32px] px-3.5 rounded-full text-[12px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                        active
                          ? "bg-[#F5F2F2] text-[#140A0C]"
                          : "bg-white/8 hover:bg-white/14 text-white/75 border border-white/10"
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>

              {/* Community Feed Posts */}
              <div className="space-y-3.5">
                {filteredRoomFeed.length === 0 ? (
                  <div className="rounded-[18px] bg-white/5 border border-white/10 p-6 text-center space-y-2">
                    <p className="text-[14px] font-semibold text-white">
                      No posts in this view yet
                    </p>
                    <p className="text-[12px] text-white/65">
                      Tap + to share your experience or Day 1 check-in with {circle.name}.
                    </p>
                  </div>
                ) : (
                  filteredRoomFeed.map((post) => {
                    const isLiked = !!likedPostIds[post.id];
                    const isSaved = !!savedPostIds[post.id];
                    const replies = customRepliesByPost[post.id] ?? [];
                    const isCommentsOpen = openCommentsPostId === post.id;
                    const isOwnPost = post.authorId === profile.id;

                    return (
                      <article
                        key={post.id}
                        className="rounded-[20px] bg-[#180E11] border border-white/10 p-3.5 space-y-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <SafeImage
                              src={post.authorAvatar}
                              alt={post.authorName}
                              className="w-8 h-8 rounded-full object-cover shrink-0 border border-white/20"
                            />
                            <div className="min-w-0">
                              <p className="text-[13px] font-semibold text-white truncate">
                                {post.authorName}
                              </p>
                              <p className="text-[11px] text-white/55">
                                {post.timeAgo}
                              </p>
                            </div>
                          </div>

                          {!isOwnPost ? (
                            <button
                              type="button"
                              onClick={() =>
                                openReportSheet({
                                  targetId: post.id,
                                  targetType: "video",
                                  creatorId: post.authorId,
                                  creatorName: post.authorName,
                                  creatorHandle: `@${post.authorName.toLowerCase().replace(/[^a-z0-9]+/g, "")}`,
                                  creatorAvatar: post.authorAvatar,
                                  contentPreview: post.caption,
                                  fullContent: post.caption,
                                  contextLabel: `${circle.name} · Circle Post`,
                                  mediaUrl: post.afterImage || post.mediaImage,
                                })
                              }
                              aria-label="Report post"
                              className="w-8 h-8 rounded-full hover:bg-white/10 flex items-center justify-center text-white/60 hover:text-white cursor-pointer"
                            >
                              <MoreHorizontal size={16} />
                            </button>
                          ) : null}
                        </div>

                        <p className="text-[13.5px] leading-snug text-white/90">
                          {post.caption}
                        </p>

                        {/* Side-by-Side Comparison Photos (Day 1 vs Day 8) */}
                        {post.beforeImage && post.afterImage ? (
                          <div className="grid grid-cols-2 gap-2">
                            <div className="relative aspect-[4/4.3] rounded-[14px] overflow-hidden bg-black/30">
                              <SafeImage
                                src={post.beforeImage}
                                alt={post.beforeLabel || "Day 1"}
                                className="w-full h-full object-cover"
                              />
                              <span className="absolute left-2 bottom-2 px-2 py-0.5 rounded-full bg-black/65 backdrop-blur-sm text-[10.5px] font-semibold text-white">
                                {post.beforeLabel || "Day 1"}
                              </span>
                            </div>
                            <div className="relative aspect-[4/4.3] rounded-[14px] overflow-hidden bg-black/30">
                              <SafeImage
                                src={post.afterImage}
                                alt={post.afterLabel || "Day 8"}
                                className="w-full h-full object-cover"
                              />
                              <span className="absolute left-2 bottom-2 px-2 py-0.5 rounded-full bg-black/65 backdrop-blur-sm text-[10.5px] font-semibold text-white">
                                {post.afterLabel || "Day 8"}
                              </span>
                            </div>
                          </div>
                        ) : post.mediaImage ? (
                          <div className="aspect-[16/10] rounded-[14px] overflow-hidden bg-black/30">
                            <SafeImage
                              src={post.mediaImage}
                              alt={post.caption}
                              className="w-full h-full object-cover"
                            />
                          </div>
                        ) : null}

                        {/* Engagement Row */}
                        <div className="flex items-center justify-between pt-1">
                          <div className="flex items-center gap-4">
                            <button
                              type="button"
                              onClick={() =>
                                setLikedPostIds((prev) => ({
                                  ...prev,
                                  [post.id]: !prev[post.id],
                                }))
                              }
                              className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-white/85 cursor-pointer tabular-nums"
                            >
                              <Heart
                                size={16}
                                className={
                                  isLiked
                                    ? "fill-[#E04A68] text-[#E04A68]"
                                    : "text-white/70"
                                }
                              />
                              <span>{post.likes + (isLiked ? 1 : 0)}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                setOpenCommentsPostId((cur) =>
                                  cur === post.id ? null : post.id,
                                )
                              }
                              className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-white/85 cursor-pointer tabular-nums"
                            >
                              <MessageCircle size={16} className="text-white/70" />
                              <span>{post.comments + replies.length}</span>
                            </button>
                          </div>

                          <div className="flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() =>
                                setSavedPostIds((prev) => ({
                                  ...prev,
                                  [post.id]: !prev[post.id],
                                }))
                              }
                              aria-label="Bookmark post"
                              className="text-white/70 hover:text-white cursor-pointer"
                            >
                              <Bookmark
                                size={16}
                                className={
                                  isSaved ? "fill-[#FF8EA4] text-[#FF8EA4]" : ""
                                }
                              />
                            </button>
                            <button
                              type="button"
                              onClick={handleShareCircle}
                              aria-label="Share post"
                              className="text-white/70 hover:text-white cursor-pointer"
                            >
                              <Share2 size={16} />
                            </button>
                          </div>
                        </div>

                        {/* Inline Quick Replies Drawer */}
                        {isCommentsOpen ? (
                          <div className="pt-2.5 border-t border-white/10 space-y-2.5">
                            {replies.map((r) => (
                              <div key={r.id} className="text-[12px] space-y-0.5">
                                <div className="flex items-center justify-between text-white/60">
                                  <span className="font-semibold text-white">
                                    {r.author}
                                  </span>
                                  <span>{r.timeAgo}</span>
                                </div>
                                <p className="text-white/85">{r.text}</p>
                              </div>
                            ))}
                            <form
                              onSubmit={(e) => {
                                e.preventDefault();
                                const draft = (postCommentDrafts[post.id] || "").trim();
                                if (!draft) return;
                                setCustomRepliesByPost((prev) => ({
                                  ...prev,
                                  [post.id]: [
                                    ...(prev[post.id] ?? []),
                                    {
                                      id: `cpr-${Date.now()}`,
                                      author: profile.displayName,
                                      text: draft,
                                      timeAgo: "Now",
                                    },
                                  ],
                                }));
                                setPostCommentDrafts((prev) => ({
                                  ...prev,
                                  [post.id]: "",
                                }));
                              }}
                              className="flex items-center gap-2"
                            >
                              <input
                                type="text"
                                value={postCommentDrafts[post.id] || ""}
                                onChange={(e) =>
                                  setPostCommentDrafts((prev) => ({
                                    ...prev,
                                    [post.id]: e.target.value,
                                  }))
                                }
                                placeholder="Reply in Circle Room..."
                                className="flex-1 min-h-[36px] px-3 rounded-full bg-white/10 border border-white/15 text-[12px] text-white placeholder:text-white/45 outline-none"
                              />
                              <button
                                type="submit"
                                aria-label="Send reply"
                                className="w-9 h-9 rounded-full bg-[#7A0B20] text-white flex items-center justify-center cursor-pointer"
                              >
                                <Send size={13} />
                              </button>
                            </form>
                          </div>
                        ) : null}
                      </article>
                    );
                  })
                )}
              </div>
            </>
            )
          ) : null}

          {activeTab === "routines" ? (
            <div className="space-y-4">
              {isServerCircle ? (
                liveData.activeActivities.filter((a) => a.type === "routine").length === 0 ? (
                  <p className="text-[13px] text-white/70 text-center py-6">
                    No routine activities yet. Creators can add one from Studio.
                  </p>
                ) : (
                  liveData.activeActivities
                    .filter((a) => a.type === "routine" && a.routine_id)
                    .map((act) => (
                      <div
                        key={act.id}
                        className="rounded-[18px] bg-[#FFF9F5] border border-[#E8D4D6] p-3.5 space-y-2 text-[#2A060D]"
                      >
                        <p className="text-[14px] font-bold">{act.title}</p>
                        {act.description ? (
                          <p className="text-[12px] text-[#6B575A]">{act.description}</p>
                        ) : null}
                        <button
                          type="button"
                          onClick={() => {
                            void (async () => {
                              try {
                                await circleService.joinCircleActivity(act.id);
                                const preview = await loadCircleLinkedRoutinePreview(
                                  id,
                                  act.routine_id!,
                                );
                                useUnmaskStore.setState((s) => ({
                                  routines: [
                                    ...s.routines.filter((r) => r.id !== preview.id),
                                    preview,
                                  ],
                                }));
                                navigateContext({ type: "session", id: act.routine_id! });
                              } catch (e) {
                                console.error(e);
                                navigateContext({ type: "session", id: act.routine_id! });
                              }
                            })();
                          }}
                          className="w-full min-h-[40px] rounded-full bg-[#690719] text-white text-[12px] font-semibold"
                        >
                          Start routine
                        </button>
                      </div>
                    ))
                )
              ) : null}
              {!isServerCircle && circleSessions.length > 0 ? (
                <section className="space-y-2.5">
                  <h2 className="text-[14px] font-bold text-white/90">
                    Routine Sessions
                  </h2>
                  {circleSessions.map((s) => (
                    <div
                      key={s.id}
                      className="rounded-[18px] bg-[#180E11] border border-white/10 p-3.5 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#FF8EA4]">
                          <span className="w-2 h-2 rounded-full bg-[#E04A68]" />
                          <span>
                            {s.mode} · {s.timeWindow}
                          </span>
                        </div>
                        <p className="text-[14px] font-bold text-white truncate">
                          {s.title}
                        </p>
                        <p className="text-[11.5px] text-white/65 tabular-nums">
                          Hosted by {s.hostName} · {formatCompactCount(s.participantsCount)} doing this
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          joinRoutineSession(s.id);
                          navigateContext({ type: "session", id: s.id });
                        }}
                        className="min-h-[38px] px-4 rounded-full bg-[#7A0B20] hover:bg-[#931129] text-white text-[12px] font-semibold shrink-0 cursor-pointer"
                      >
                        {joinedSessions[s.id] ? "Resume" : "Join"}
                      </button>
                    </div>
                  ))}
                </section>
              ) : null}

              {!isServerCircle && sharedRoutine ? (
                <section className="rounded-[20px] bg-[#180E11] border border-white/10 p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-[11px] font-semibold text-[#FF8EA4]">
                        Shared Circle Routine · {sharedRoutine.steps.length} steps
                      </p>
                      <h3 className="text-[16px] font-bold text-white">
                        {sharedRoutine.title}
                      </h3>
                      <p className="text-[12px] text-white/65">{sharedRoutine.subtitle}</p>
                    </div>
                  </div>
                  <div className="space-y-2">
                    {sharedRoutine.steps.map((step) => (
                      <div
                        key={step.id}
                        className="flex items-center gap-3 rounded-[12px] bg-white/5 border border-white/10 p-2.5"
                      >
                        <SafeImage
                          src={step.image}
                          alt={step.productName}
                          className="w-10 h-10 rounded-[10px] object-cover shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-[12.5px] font-semibold text-white truncate">
                            {step.order}. {step.actionTitle || step.productName}
                          </p>
                          <p className="text-[11px] text-white/60 truncate">
                            {step.productName} · {step.durationCue || "1 min"}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      navigateContext({
                        type: "session",
                        id: primarySession?.id || "sess-sunday-reset",
                      })
                    }
                    className="w-full min-h-[44px] rounded-full bg-gradient-to-r from-[#8C1129] to-[#690719] text-white text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Play size={14} className="fill-white" />
                    <span>Start Routine Session</span>
                  </button>
                </section>
              ) : null}
            </div>
          ) : null}

          {activeTab === "journeys" ? (
            <div className="space-y-3">
              {circleJourneys.length === 0 ? (
                <div className="rounded-[18px] bg-white/5 border border-white/10 p-6 text-center text-[13px] text-white/70">
                  No Journeys attached to this Circle yet.
                </div>
              ) : (
                circleJourneys.map((j) => (
                  <button
                    key={j.id}
                    type="button"
                    onClick={() => navigateContext({ type: "journey", id: j.id })}
                    className="w-full rounded-[18px] bg-[#180E11] border border-white/10 hover:border-white/25 p-3.5 flex items-center gap-3 text-left cursor-pointer transition-colors"
                  >
                    <SafeImage
                      src={j.image}
                      alt={j.title}
                      className="w-14 h-14 rounded-[12px] object-cover shrink-0"
                    />
                    <div className="flex-1 min-w-0 space-y-0.5">
                      <p className="text-[11px] font-semibold text-[#FF8EA4]">
                        {j.usageDuration} · {j.skinType}
                      </p>
                      <p className="text-[14px] font-bold text-white truncate">
                        {j.title}
                      </p>
                      <p className="text-[12px] text-white/65 truncate">
                        By {j.authorName} · {j.milestones.length} entries
                      </p>
                    </div>
                    <ChevronRight size={16} className="text-white/55 shrink-0" />
                  </button>
                ))
              )}
            </div>
          ) : null}

          {activeTab === "qa" ? (
            <div className="space-y-3">
              <button
                type="button"
                onClick={() =>
                  openAskModal(circle.featuredProductIds[0], circle.id)
                }
                className="w-full min-h-[44px] rounded-full bg-[#7A0B20] hover:bg-[#8F122A] text-white text-[13px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <HelpCircle size={15} />
                <span>Ask in {circle.name}</span>
              </button>

              {circleQuestions.map((q) => (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => navigateContext({ type: "question", id: q.id })}
                  className="w-full rounded-[18px] bg-[#180E11] border border-white/10 hover:border-white/25 p-3.5 text-left space-y-1.5 cursor-pointer transition-colors"
                >
                  <p className="text-[11px] font-semibold text-[#FF8EA4]">
                    {q.productName || q.category} · {q.answers.length} answers
                  </p>
                  <p className="text-[14px] font-bold text-white leading-snug">
                    {q.title}
                  </p>
                  <p className="text-[12px] text-white/65">
                    Asked by {q.author} · {q.createdAt}
                  </p>
                </button>
              ))}
            </div>
          ) : null}
        </div>

        {/* Floating Burgundy + FAB */}
        <button
          type="button"
          onClick={() => openMomentComposer("Skin update", circle.id)}
          aria-label="Post update in Circle"
          className="absolute right-4 bottom-4 z-20 w-12 h-12 rounded-full bg-gradient-to-br from-[#9E1630] to-[#5E0616] text-white border border-white/25 shadow-[0_8px_24px_rgba(105,7,25,0.65)] flex items-center justify-center hover:scale-105 transition-transform cursor-pointer"
        >
          <Plus size={22} />
        </button>
      </div>
    </div>
  );
}

/* 5B. ROUTINE SESSION VIEW (Flow 5 Screens 04 & 05: Live Guided Routine Session -> Session Complete!) */
function RoutineSessionView({ id }: { id: string }) {
  const routineSessions = useUnmaskStore((s) => s.routineSessions);
  const routines = useUnmaskStore((s) => s.routines);
  const journeys = useUnmaskStore((s) => s.journeys);
  const moments = useUnmaskStore((s) => s.moments);
  const circles = useUnmaskStore((s) => s.circles);
  const profile = useUnmaskStore((s) => s.profile);
  const completeRoutineStep = useUnmaskStore((s) => s.completeRoutineStep);
  const skipRoutineStep = useUnmaskStore((s) => s.skipRoutineStep);
  const joinRoutineSession = useUnmaskStore((s) => s.joinRoutineSession);
  const openMomentComposer = useUnmaskStore((s) => s.openMomentComposer);
  const addJourneyMilestone = useUnmaskStore((s) => s.addJourneyMilestone);
  const navigateContext = useUnmaskStore((s) => s.navigateContext);
  const popContext = useUnmaskStore((s) => s.popContext);

  const isUuidSession = isUuidId(id);
  const sessionFromStore = routineSessions.find((s) => s.id === id);
  const routineById = routines.find((r) => r.id === id);
  const session =
    sessionFromStore ??
    (routineById
      ? {
          id: routineById.id,
          title: routineById.title,
          hostName: profile.displayName || "You",
          hostId: profile.id,
          routineId: routineById.id,
          timeWindow: "Now",
          mode: "Routine Session" as const,
          participantsCount: 1,
          productsUsed: [],
          statusLabel: "In progress",
          previewImage: routineById.coverImage,
        }
      : undefined);
  const linkedRoutine =
    routines.find((r) => r.id === session?.routineId) ?? routineById;
  const linkedCircle = session?.circleId
    ? circles.find((c) => c.id === session.circleId)
    : undefined;
  const linkedJourney = linkedRoutine?.journeyId
    ? journeys.find((j) => j.id === linkedRoutine.journeyId)
    : journeys.find((j) => j.authorId === profile.id);

  const steps = linkedRoutine?.steps ?? [];

  const [sessionStage, setSessionStage] = useState<"active" | "complete">("active");
  const [completedStepIds, setCompletedStepIds] = useState<string[]>(() => {
    const preDone = steps.filter((s) => s.completedToday).map((s) => s.id);
    if (preDone.length > 0 && preDone.length < steps.length) return preDone;
    return steps[0] ? [steps[0].id] : [];
  });
  const [isPlaying, setIsPlaying] = useState(true);
  const [progressPct, setProgressPct] = useState(38);
  const [expandedPlayer, setExpandedPlayer] = useState(false);
  const [liveChatOpen, setLiveChatOpen] = useState(false);
  const [liveCommentDraft, setLiveCommentDraft] = useState("");
  const [liveComments, setLiveComments] = useState(
    () =>
      session?.liveComments ?? [
        {
          id: "lc-def-1",
          name: "Kemi R.",
          avatar: moments[1]?.face || linkedCircle?.creatorAvatar || "",
          text: "Waiting 60 seconds after serum made such a difference.",
          timeAgo: "1m ago",
        },
      ],
  );
  const [journeyUpdated, setJourneyUpdated] = useState(false);
  const [journeyEditorOpen, setJourneyEditorOpen] = useState(false);
  const [journeyNote, setJourneyNote] = useState(
    "Completed the Sunday Reset routine — skin feels calm, hydrated, and balanced.",
  );
  const [reminderSet, setReminderSet] = useState(false);

  useEffect(() => {
    if (session?.id) {
      joinRoutineSession(session.id);
    }
  }, [session?.id, joinRoutineSession]);

  useEffect(() => {
    if (!isPlaying || sessionStage !== "active") return;
    const interval = window.setInterval(() => {
      setProgressPct((prev) => (prev >= 96 ? 12 : prev + 3));
    }, 850);
    return () => window.clearInterval(interval);
  }, [isPlaying, sessionStage]);

  if (!session || !linkedRoutine || steps.length === 0) {
    return (
      <div className="max-w-[440px] mx-auto px-4 py-8 space-y-3 text-center">
        <ContextHeader title="Routine session not found" />
        <p className="text-[13px] text-[#6B575A]">
          {isUuidSession
            ? "This routine is not in your library yet, or it has no steps."
            : "Choose a routine from your shelf or a Circle activity with a linked routine."}
        </p>
        <button
          type="button"
          onClick={() => popContext()}
          className="text-[13px] font-semibold text-[#690719]"
        >
          Go back
        </button>
      </div>
    );
  }

  const activeStepIndex = Math.max(
    0,
    steps.findIndex((s) => !completedStepIds.includes(s.id)),
  );
  const activeStep = steps[activeStepIndex] ?? steps[steps.length - 1];
  const doneCount = Math.min(completedStepIds.length, steps.length);

  const ringRadius = 24;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringRatio = steps.length > 0 ? doneCount / steps.length : 0;
  const ringOffset = ringCircumference * (1 - ringRatio);

  const handleMarkStepDone = () => {
    if (!activeStep) {
      setSessionStage("complete");
      return;
    }
    completeRoutineStep(linkedRoutine.id, activeStep.id);
    const nextCompleted = completedStepIds.includes(activeStep.id)
      ? completedStepIds
      : [...completedStepIds, activeStep.id];
    setCompletedStepIds(nextCompleted);
    setProgressPct(18);

    if (nextCompleted.length >= steps.length) {
      setSessionStage("complete");
    }
  };

  const participantAvatars = [
    linkedCircle?.creatorAvatar || moments[0]?.face || "",
    moments[1]?.face || "",
    moments[2]?.face || "",
  ].filter(Boolean);

  const highlights = linkedCircle?.highlights ?? {
    newMoments: 0,
    newQuestions: 0,
    completedRoutine: 0,
  };

  const journeyDay = Math.max(1, linkedRoutine.dayCount || 8);
  const journeyTotal = Math.max(journeyDay, linkedRoutine.totalDays || 30);
  const journeyBarPct = Math.min(100, Math.round((journeyDay / journeyTotal) * 100));

  // ============================================================================
  // SCREEN 05: SESSION COMPLETE — COMMUNITY & PROGRESS
  // ============================================================================
  if (sessionStage === "complete") {
    return (
      <div className="max-w-[440px] mx-auto pb-4">
        <div className="relative rounded-[28px] overflow-hidden bg-gradient-to-b from-[#2A070F] via-[#15080C] to-[#0D0507] text-white min-h-[690px] p-5 flex flex-col justify-between border border-[#3B1720] shadow-2xl">
          {/* Celebration Hero */}
          <div className="pt-4 flex flex-col items-center text-center space-y-3">
            <div className="relative flex items-center justify-center">
              <span
                aria-hidden="true"
                className="w-24 h-24 rounded-full bg-[#E04A68]/25 blur-xl absolute"
              />
              <div className="relative w-16 h-16 rounded-full bg-gradient-to-br from-[#B81D3A] to-[#690719] border-2 border-[#FF8EA4]/70 shadow-[0_0_28px_rgba(224,74,104,0.65)] flex items-center justify-center">
                <Check size={28} strokeWidth={2.8} className="text-white" />
              </div>
            </div>

            <div className="space-y-1.5">
              <h1 className="text-[25px] font-bold tracking-tight text-white">
                Session Complete!
              </h1>
              <p className="text-[13px] text-white/75 max-w-[300px] leading-relaxed">
                You finished the {session.title} with{" "}
                {(session.completedTotalMembers ?? session.participantsCount).toLocaleString()}{" "}
                members. 🎉
              </p>
            </div>
          </div>

          <div className="space-y-4 py-3">
            {/* Your Journey Card */}
            {linkedJourney ? (
              <button
                type="button"
                onClick={() => navigateContext({ type: "journey", id: linkedJourney.id })}
                className="w-full rounded-[18px] bg-[#1F1014]/90 hover:bg-[#27141A] border border-white/10 p-3.5 space-y-2.5 text-left cursor-pointer transition-colors"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <SafeImage
                      src={linkedJourney.milestones[0]?.photo || linkedJourney.image}
                      alt={linkedJourney.title}
                      className="w-11 h-11 rounded-[10px] object-cover shrink-0 border border-white/15"
                    />
                    <div className="min-w-0">
                      <p className="text-[14px] font-bold text-white">
                        Your Journey
                      </p>
                      <p className="text-[11.5px] text-white/65 tabular-nums">
                        Day {journeyDay} of {journeyTotal}
                      </p>
                    </div>
                  </div>
                  <ChevronRight size={17} className="text-white/60 shrink-0" />
                </div>

                <div className="flex items-center gap-2.5">
                  <div className="flex-1 h-2 rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#8C1129] to-[#E05E7A] transition-all duration-300"
                      style={{ width: `${journeyBarPct}%` }}
                    />
                  </div>
                  <span className="text-[11.5px] font-semibold text-white/80 tabular-nums">
                    {journeyBarPct}%
                  </span>
                </div>
              </button>
            ) : null}

            {/* Circle Highlights 3-Column Grid */}
            <div className="space-y-2">
              <h2 className="text-[14px] font-bold text-white">Circle Highlights</h2>
              <div className="grid grid-cols-3 gap-2.5">
                <div className="rounded-[16px] bg-[#1D0F13] border border-white/10 p-3 text-center space-y-1">
                  <span className="w-7 h-7 mx-auto rounded-full bg-[#3A0C16] text-[#FF7892] flex items-center justify-center">
                    <Play size={12} className="fill-current ml-0.5" />
                  </span>
                  <p className="text-[17px] font-bold text-white tabular-nums">
                    +{highlights.newMoments}
                  </p>
                  <p className="text-[10.5px] text-white/65">New Moments</p>
                </div>

                <div className="rounded-[16px] bg-[#1D0F13] border border-white/10 p-3 text-center space-y-1">
                  <span className="w-7 h-7 mx-auto rounded-full bg-white/10 text-white/85 flex items-center justify-center">
                    <MessageCircle size={13} />
                  </span>
                  <p className="text-[17px] font-bold text-white tabular-nums">
                    +{highlights.newQuestions}
                  </p>
                  <p className="text-[10.5px] text-white/65">New Questions</p>
                </div>

                <div className="rounded-[16px] bg-[#1D0F13] border border-white/10 p-3 text-center space-y-1">
                  <span className="w-7 h-7 mx-auto rounded-full bg-white/10 text-white/85 flex items-center justify-center">
                    <Users size={13} />
                  </span>
                  <p className="text-[17px] font-bold text-white tabular-nums">
                    +{highlights.completedRoutine}
                  </p>
                  <p className="text-[10.5px] text-white/65">Did the routine</p>
                </div>
              </div>
            </div>

            {/* Inline Quick Journey Milestone Editor */}
            {journeyEditorOpen && linkedJourney ? (
              <div className="rounded-[16px] bg-[#1F1014] border border-[#8C1129]/45 p-3 space-y-2.5">
                <textarea
                  rows={2}
                  value={journeyNote}
                  onChange={(e) => setJourneyNote(e.target.value)}
                  className="w-full rounded-[10px] bg-black/35 border border-white/15 p-2.5 text-[12.5px] text-white resize-none outline-none"
                />
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setJourneyEditorOpen(false)}
                    className="px-3 py-1.5 rounded-full text-[12px] text-white/70 hover:text-white cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      void addJourneyMilestone(
                        linkedJourney.id,
                        `Day ${journeyDay}`,
                        journeyNote.trim() || "Completed Sunday Reset session.",
                        "Consistent",
                      );
                      setJourneyUpdated(true);
                      setJourneyEditorOpen(false);
                    }}
                    className="px-4 py-1.5 rounded-full bg-[#8C1129] text-white text-[12px] font-semibold cursor-pointer"
                  >
                    Save Check-in
                  </button>
                </div>
              </div>
            ) : null}

            {/* Stacked Action Buttons */}
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() =>
                  openMomentComposer("Skin update", session.circleId || linkedCircle?.id)
                }
                className="w-full min-h-[46px] rounded-full bg-white hover:bg-[#F5F2F2] text-[#14080B] text-[13.5px] font-semibold inline-flex items-center justify-center gap-2 shadow-md cursor-pointer transition-colors"
              >
                <Camera size={16} />
                <span>Share Your Experience</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (journeyUpdated && linkedJourney) {
                    navigateContext({ type: "journey", id: linkedJourney.id });
                  } else {
                    setJourneyEditorOpen((v) => !v);
                  }
                }}
                className="w-full min-h-[46px] rounded-full bg-gradient-to-r from-[#8C1129] to-[#690719] hover:from-[#9E1630] hover:to-[#7A0B20] text-white text-[13.5px] font-semibold inline-flex items-center justify-center gap-2 shadow-md cursor-pointer transition-all"
              >
                {journeyUpdated ? <Check size={16} /> : <BookOpen size={16} />}
                <span>
                  {journeyUpdated
                    ? "Journey Updated · View Timeline"
                    : "Update My Journey"}
                </span>
              </button>

              <button
                type="button"
                onClick={() =>
                  navigateContext({
                    type: "circle",
                    id: session.circleId || linkedCircle?.id || "circle-tara",
                  })
                }
                className="w-full min-h-[46px] rounded-full bg-[#1C1014] hover:bg-[#27161B] border border-white/15 text-white text-[13.5px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <Users size={16} />
                <span>View Circle Activity</span>
              </button>
            </div>
          </div>

          {/* Next Routine Session Bar */}
          <button
            type="button"
            onClick={() => setReminderSet((v) => !v)}
            className="w-full rounded-[14px] bg-[#190D11] hover:bg-[#231217] border border-white/10 px-3.5 py-2.5 flex items-center justify-between gap-2 text-[12px] cursor-pointer transition-colors"
          >
            <span className="inline-flex items-center gap-2 text-white/80 font-medium">
              <Calendar size={14} className="text-[#FF8EA4]" />
              <span>Next Routine Session</span>
            </span>
            <span className="font-semibold text-white">
              {reminderSet
                ? `Reminder set · ${session.nextSessionLabel || "Tomorrow, 7:00 AM"}`
                : session.nextSessionLabel || "Tomorrow, 7:00 AM"}
            </span>
          </button>
        </div>
      </div>
    );
  }

  // ============================================================================
  // SCREEN 04: ROUTINE SESSION (LIVE STEP-BY-STEP PLAYER)
  // ============================================================================
  return (
    <div className="max-w-[440px] mx-auto pb-4">
      <div className="relative rounded-[28px] overflow-hidden bg-gradient-to-b from-[#2A070F] via-[#14080B] to-[#0D0507] text-white min-h-[690px] p-4 flex flex-col justify-between border border-[#3B1720] shadow-2xl space-y-3.5">
        {/* Top Header */}
        <header className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={popContext}
            aria-label="Leave session"
            className="w-9 h-9 -ml-1 rounded-full hover:bg-white/10 flex items-center justify-center text-white cursor-pointer"
          >
            <ArrowLeft size={18} />
          </button>

          <p className="text-[15.5px] font-bold tracking-tight text-white">
            Routine Session
          </p>

          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#3A0914] border border-[#9E1630]/60 text-[11px] font-semibold text-[#FF8EA4]">
            <span className="w-2 h-2 rounded-full bg-[#FF4D6D] animate-pulse" />
            <span>Live</span>
          </span>
        </header>

        {/* Session Meta + SVG Progress Ring */}
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0 space-y-1.5">
            <div className="flex items-center gap-2">
              <div className="flex items-center -space-x-2 shrink-0">
                {participantAvatars.map((src, i) => (
                  <SafeImage
                    key={`sp-${i}`}
                    src={src}
                    alt="Participant"
                    className="w-6 h-6 rounded-full object-cover ring-2 ring-[#22070D]"
                  />
                ))}
              </div>
              <span className="text-[11.5px] font-medium text-white/80 tabular-nums">
                {formatCompactCount(session.participantsCount)} doing this now
              </span>
            </div>

            <h1 className="text-[21px] font-bold leading-tight text-white">
              {session.title}
            </h1>

            <button
              type="button"
              onClick={() => navigateContext({ type: "creator", id: session.hostId })}
              className="inline-flex items-center gap-1.5 text-[12px] text-white/80 hover:text-white cursor-pointer"
            >
              <SafeImage
                src={linkedCircle?.creatorAvatar || participantAvatars[0] || ""}
                alt={session.hostName}
                className="w-5 h-5 rounded-full object-cover"
              />
              <span>Hosted by {session.hostName}</span>
              <BadgeCheck size={13} className="fill-[#8C1129] text-white" />
            </button>
          </div>

          {/* Circular Steps Progress Ring */}
          <div className="relative w-16 h-16 shrink-0 flex items-center justify-center">
            <svg className="w-16 h-16 -rotate-90" viewBox="0 0 60 60">
              <circle
                cx="30"
                cy="30"
                r={ringRadius}
                fill="none"
                stroke="rgba(255,255,255,0.12)"
                strokeWidth="5"
              />
              <circle
                cx="30"
                cy="30"
                r={ringRadius}
                fill="none"
                stroke="#E04A68"
                strokeWidth="5"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringOffset}
                className="transition-all duration-300"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
              <span className="text-[13px] font-bold text-white tabular-nums">
                {doneCount}/{steps.length}
              </span>
              <span className="text-[9.5px] text-white/70 mt-0.5">Steps</span>
            </div>
          </div>
        </div>

        {/* Interactive Step — cinematic vessel player */}
        {activeStep ? (
          <RitualStepCard
            className="rounded-[18px] overflow-hidden border border-white/15"
            stepIndex={activeStepIndex + 1}
            totalSteps={steps.length}
            product={{
              id: activeStep.productId || activeStep.id,
              name: activeStep.productName,
              brand: activeStep.brand,
              imageUrl: activeStep.image,
              remainingPercent: activeStep.remainingPercent ?? 72,
              sectionLabel: activeStep.actionTitle,
            }}
            onComplete={() => handleMarkStepDone()}
            onSkip={() => {
              if (activeStep) skipRoutineStep?.(linkedRoutine.id, activeStep.id);
              handleMarkStepDone();
            }}
          />
        ) : null}

        {/* Legacy preview strip (collapsed) */}
        <div
          className={`relative rounded-[18px] overflow-hidden bg-[#1D0B10] border border-white/15 transition-all ${
            expandedPlayer ? "h-[235px]" : "h-[120px]"
          } ${activeStep ? "opacity-80" : ""}`}
        >
          <SafeImage
            src={activeStep?.image || session.previewImage || linkedRoutine.coverImage || ""}
            alt={activeStep?.productName || session.title}
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />

          {/* Bottom Controls */}
          <div className="absolute inset-x-3 bottom-2.5 flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setIsPlaying((v) => !v)}
              aria-label={isPlaying ? "Pause step guide" : "Play step guide"}
              className="w-8 h-8 rounded-full bg-white/20 hover:bg-white/30 backdrop-blur-sm flex items-center justify-center text-white cursor-pointer shrink-0"
            >
              {isPlaying ? <Pause size={14} /> : <Play size={14} className="fill-white ml-0.5" />}
            </button>

            <div className="flex-1 h-1.5 rounded-full bg-white/25 overflow-hidden">
              <div
                className="h-full rounded-full bg-white transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>

            <button
              type="button"
              onClick={() => setExpandedPlayer((v) => !v)}
              aria-label={expandedPlayer ? "Collapse media" : "Expand media"}
              className="w-8 h-8 rounded-full bg-white/20 hover:bg-white/30 backdrop-blur-sm flex items-center justify-center text-white cursor-pointer shrink-0"
            >
              {expandedPlayer ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
            </button>
          </div>
        </div>

        {/* Interactive Routine Checklist */}
        <div className="space-y-2">
          {steps.map((step, idx) => {
            const isCompleted = completedStepIds.includes(step.id);
            const isActive = !isCompleted && idx === activeStepIndex;
            const label = step.actionTitle || step.productName;

            return (
              <div
                key={step.id}
                className={`rounded-[14px] px-3.5 py-2.5 flex items-center gap-3 transition-all ${
                  isActive
                    ? "bg-gradient-to-r from-[#3D0C17] to-[#23080E] border border-[#D1687A]/70 shadow-[0_0_20px_rgba(209,104,122,0.22)]"
                    : isCompleted
                      ? "bg-[#181012] border border-white/10"
                      : "bg-[#150C0E]/75 border border-white/5 opacity-70"
                }`}
              >
                <span
                  className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                    isCompleted
                      ? "bg-[#1B3A26] text-[#4ADE80]"
                      : isActive
                        ? "bg-[#8C1129] text-white"
                        : "bg-white/8 text-white/55"
                  }`}
                >
                  {isCompleted ? (
                    <Check size={15} strokeWidth={2.6} />
                  ) : isActive ? (
                    <Play size={13} className="fill-white ml-0.5" />
                  ) : (
                    <Lock size={13} />
                  )}
                </span>

                <div className="flex-1 min-w-0">
                  <p className="text-[13.5px] font-semibold text-white truncate">
                    {label}
                  </p>
                  <p className="text-[11px] text-white/65 tabular-nums">
                    {isCompleted
                      ? `Completed · ${step.durationCue || "2 min"}`
                      : isActive
                        ? `Now · ${step.durationCue || "2 min"}`
                        : `Up next · ${step.durationCue || "1 min"}`}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        {/* Optional Live Session Chat Drawer */}
        {liveChatOpen ? (
          <div className="rounded-[16px] bg-[#1C0F13] border border-white/15 p-3 space-y-2.5">
            <div className="space-y-1.5 max-h-[110px] overflow-y-auto">
              {liveComments.map((c) => (
                <div key={c.id} className="flex items-start gap-2 text-[12px]">
                  <SafeImage
                    src={c.avatar}
                    alt={c.name}
                    className="w-5 h-5 rounded-full object-cover shrink-0 mt-0.5"
                  />
                  <div className="min-w-0">
                    <span className="font-semibold text-white mr-1.5">
                      {c.name}
                    </span>
                    <span className="text-white/80">{c.text}</span>
                  </div>
                </div>
              ))}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!liveCommentDraft.trim()) return;
                setLiveComments((prev) => [
                  ...prev,
                  {
                    id: `lc-${Date.now()}`,
                    name: profile.displayName,
                    avatar: profile.avatarUrl,
                    text: liveCommentDraft.trim(),
                    timeAgo: "Now",
                  },
                ]);
                setLiveCommentDraft("");
              }}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                value={liveCommentDraft}
                onChange={(e) => setLiveCommentDraft(e.target.value)}
                placeholder="Drop a live check-in note..."
                className="flex-1 min-h-[34px] px-3 rounded-full bg-black/35 border border-white/15 text-[12px] text-white placeholder:text-white/45 outline-none"
              />
              <button
                type="submit"
                aria-label="Send live note"
                className="w-8 h-8 rounded-full bg-[#8C1129] text-white flex items-center justify-center cursor-pointer"
              >
                <Send size={13} />
              </button>
            </form>
          </div>
        ) : null}

        {/* Bottom Participant Strip + Mark Step as Done CTA */}
        <div className="space-y-2.5 pt-1">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="flex items-center -space-x-2">
                {participantAvatars.map((src, i) => (
                  <SafeImage
                    key={`btm-${i}`}
                    src={src}
                    alt="Member"
                    className="w-6 h-6 rounded-full object-cover ring-2 ring-[#12070A]"
                  />
                ))}
              </div>
              <span className="text-[12px] font-medium text-white/80 tabular-nums">
                {formatCompactCount(session.participantsCount)} with you
              </span>
            </div>

            <button
              type="button"
              onClick={() => setLiveChatOpen((v) => !v)}
              aria-label="Toggle live session chat"
              className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/18 border border-white/15 flex items-center justify-center text-white cursor-pointer transition-colors"
            >
              <MessageCircle size={16} />
            </button>
          </div>

          <button
            type="button"
            onClick={handleMarkStepDone}
            className="w-full min-h-[50px] px-2 rounded-full bg-gradient-to-r from-[#8C1129] via-[#690719] to-[#4A0410] hover:from-[#9E1630] hover:to-[#5C0616] text-white text-[14px] font-semibold flex items-center justify-between shadow-xl cursor-pointer transition-all"
          >
            <span className="w-9 h-9 rounded-full bg-white text-[#690719] flex items-center justify-center shrink-0">
              <ArrowRight size={16} />
            </span>
            <span>
              {doneCount >= steps.length - 1
                ? "Complete Final Step"
                : "Mark Step as Done"}
            </span>
            <span className="w-9" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}

/* 6. CREATOR PROFILE */
function CreatorProfileView({ id }: { id: string }) {
  const creators = useUnmaskStore((s) => s.creators);
  const popContext = useUnmaskStore((s) => s.popContext);
  const [loaded, setLoaded] = useState<CreatorProfile | null>(null);

  useEffect(() => {
    let cancelled = false;
    void loadPublicProfileCard(id).then((card) => {
      if (cancelled || !card) return;
      setLoaded({
        id: card.id,
        name: card.name,
        handle: card.handle,
        avatar: card.avatar,
        headline: card.headline,
        skinContext: "",
        location: "",
        circleIds: [],
        insights: {
          peopleReached: 0,
          engagedPeople: 0,
          routineParticipants: 0,
          journeyInteractions: 0,
          commonSkinContext: "",
        },
      });
    });
    return () => {
      cancelled = true;
    };
  }, [id]);

  const creator = creators.find((c) => c.id === id) ?? loaded;
  if (!creator) return <ContextHeader title="Creator not found" />;

  return (
    <CreatorProfileExperience
      mode="creator"
      creator={creator}
      onBack={popContext}
    />
  );
}

/* 7. CREATOR STUDIO */
function CreatorStudioView() {
  const [copiedInvite, setCopiedInvite] = useState(false);

  const profile = useUnmaskStore((s) => s.profile);
  const moments = useUnmaskStore((s) => s.moments);
  const routines = useUnmaskStore((s) => s.routines);
  const journeys = useUnmaskStore((s) => s.journeys);
  const navigateContext = useUnmaskStore((s) => s.navigateContext);
  const openMomentComposer = useUnmaskStore((s) => s.openMomentComposer);

  const myMoments = moments.filter((m) => m.isYours || m.creatorId === profile.id);
  const myRoutines = routines.filter((r) => r.creatorId === profile.id);
  const myJourneys = journeys.filter((j) => j.authorId === profile.id);

  const metrics = [
    { label: "People reached", value: "14,200" },
    { label: "Engaged people", value: "2,640" },
    { label: "Routine participants", value: "87" },
    { label: "Journey interactions", value: "618" },
  ];

  const handleCopyInvite = () => {
    const link = `${window.location.origin}/?invite-brand=unmask`;
    if (navigator.clipboard) {
      void navigator.clipboard.writeText(link);
    }
    setCopiedInvite(true);
    setTimeout(() => setCopiedInvite(false), 2000);
  };

  return (
    <div className="space-y-8">
      <ContextHeader
        title="Creator Studio"
        kicker="Experience Publisher Workspace"
        rightSlot={
          <button
            type="button"
            onClick={() => openMomentComposer("Morning routine")}
            className="min-h-[40px] px-4 py-2 rounded-[10px] bg-[#690719] dark:bg-[#7A0B20] dark:hover:bg-[#8F122A] text-white dark:text-[#F5F3F2] text-[13px] font-semibold cursor-pointer"
          >
            New Moment
          </button>
        }
      />

      <section className="rounded-[20px] bg-[#F9F8F7] dark:bg-[#120C0E] border border-[#E8E7E5] dark:border-[#261C1F] p-5 space-y-2">
        <h2 className="text-[18px] font-semibold">Audience insights</h2>
        <p className="text-[13px] text-[#6B6B6B] dark:text-[#A8A1A2]">
          Audience analytics are unavailable until the backend returns creator analytics.
        </p>
      </section>

      <section className="rounded-[20px] bg-[#FFFFFF] dark:bg-[#120C0E] border border-[#E8E7E5] dark:border-[#261C1F] p-5">
        <p className="text-[13px] text-[#6B6B6B] dark:text-[#A8A1A2]">
          Creator content and performance data will appear here only when backed by database records.
        </p>
      </section>

      {/* Brand Relationships & Onboarding Link */}
      <section className="rounded-[20px] bg-[#F9F8F7] dark:bg-[#120C0E] border border-[#E8E7E5] dark:border-[#261C1F] p-5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <h2 className="text-[16px] font-semibold">Brand relationships & onboarding</h2>
            <p className="text-[13px] text-[#6B6B6B] dark:text-[#A8A1A2]">
              Send a claim link to invite a brand to answer community questions officially.
            </p>
          </div>
          <button
            type="button"
            onClick={handleCopyInvite}
            className="min-h-[42px] px-4 py-2 rounded-[10px] bg-[#FFFFFF] dark:bg-[#1B1316] dark:hover:bg-[#241A1D] border border-[#E8E7E5] dark:border-[#2C2023] text-[13px] font-semibold dark:text-[#F5F3F2] inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
          >
            {copiedInvite ? <Check size={15} /> : <Copy size={15} />}
            <span>{copiedInvite ? "Invite link copied" : "Copy brand claim link"}</span>
          </button>
        </div>

        {profile.brandMusePartner ? (
          <div className="pt-3 border-t border-[#E8E7E5] dark:border-[#261C1F] flex items-center justify-between">
            <BrandMuseBadge
              brandName={profile.brandMusePartner.brandName}
              roleTitle={profile.brandMusePartner.roleTitle}
              onClick={() =>
                navigateContext({
                  type: "brand",
                  id: profile.brandMusePartner!.brandId,
                })
              }
            />
          </div>
        ) : null}
      </section>

      {/* Contextual Affiliate Products */}
      <section className="space-y-3">
        <div className="space-y-1">
          <h2 className="text-[18px] font-semibold">Affiliate products</h2>
          <p className="text-[13px] text-[#6B6B6B] dark:text-[#A8A1A2]">
            Attach verified products to your Moments and Routines where commerce context is helpful.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {AFFILIATE_PRODUCTS.map((aff) => (
            <div
              key={aff.id}
              onClick={() => navigateContext({ type: "product", id: aff.productId })}
              className="rounded-[18px] bg-[#FFFFFF] dark:bg-[#120C0E] border border-[#E8E7E5] dark:border-[#261C1F] p-4 flex items-center gap-3.5 cursor-pointer hover:border-[#690719]/35 dark:hover:border-[#3A2B30]"
            >
              <SafeImage
                src={aff.image}
                alt={aff.productName}
                className="w-16 h-16 rounded-[12px] object-cover shrink-0"
              />
              <div className="flex-1 min-w-0 space-y-0.5">
                <p className="text-[15px] font-semibold truncate">{aff.productName}</p>
                <p className="text-[12px] text-[#690719] dark:text-[#D1687A] font-medium">
                  {aff.commissionLabel} · {aff.sellerContext}
                </p>
                <p className="text-[12px] text-[#6B6B6B] dark:text-[#A8A1A2] tabular-nums">
                  {aff.conversionsCount} attributed purchases
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

/* 8. BRAND PROFILE */
function BrandProfileView({ id }: { id: string }) {
  const [sharedClaim, setSharedClaim] = useState(false);

  const brands = useUnmaskStore((s) => s.brands);
  const creators = useUnmaskStore((s) => s.creators);
  const moments = useUnmaskStore((s) => s.moments);
  const questions = useUnmaskStore((s) => s.questions);
  const navigateContext = useUnmaskStore((s) => s.navigateContext);

  const brand = brands.find((b) => b.id === id);
  if (!brand) return <ContextHeader title="Brand not found" />;

  const brandProducts = CATALOG_PRODUCTS.filter((p) => brand.productIds.includes(p.id));
  const brandMuses = creators.filter((c) => brand.brandMuseCreatorIds.includes(c.id));
  const brandMoments = moments.filter((m) => m.brandId === brand.id);
  const brandQuestions = questions.filter((q) =>
    brandProducts.some((p) => p.id === q.productId),
  );

  return (
    <div className="space-y-6">
      <ContextHeader
        title={brand.name}
        kicker={brand.claimed ? "Official Brand Profile" : "Community-Tracked Brand"}
        rightSlot={
          !brand.claimed ? (
            <button
              type="button"
              onClick={() => {
                setSharedClaim(true);
                setTimeout(() => setSharedClaim(false), 2000);
              }}
              className="min-h-[40px] px-3.5 py-2 rounded-[10px] border border-[#E8E7E5] dark:border-[#2C2023] dark:bg-[#1B1316] dark:hover:bg-[#241A1D] text-[12px] font-semibold dark:text-[#F5F3F2] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Share2 size={14} />
              <span>{sharedClaim ? "Claim link copied" : "Invite brand to claim"}</span>
            </button>
          ) : null
        }
      />

      <div className="rounded-[20px] bg-[#F9F8F7] dark:bg-[#120C0E] border border-[#E8E7E5] dark:border-[#261C1F] p-5 space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h2 className="text-[22px] font-semibold">{brand.name}</h2>
          {brand.claimed ? <OfficialBrandIndicator label="Claimed & Accountable" /> : null}
        </div>
        <p className="text-[15px] leading-relaxed">{brand.tagline}</p>
        <p className="text-[13px] text-[#6B6B6B] dark:text-[#A8A1A2] tabular-nums">
          {brand.questionsAnsweredCount} community questions answered · {brand.responseRateLabel}
        </p>
        <p className="text-[14px] text-[#111111]/85 dark:text-[#F5F3F2]/85 pt-2 border-t border-[#E8E7E5] dark:border-[#261C1F]">
          {brand.officialNote}
        </p>
      </div>

      {brandMuses.length > 0 ? (
        <section className="space-y-3">
          <h3 className="text-[18px] font-semibold">Brand Muses</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {brandMuses.map((c) => (
              <div
                key={c.id}
                onClick={() => navigateContext({ type: "creator", id: c.id })}
                className="rounded-[18px] bg-[#FFFFFF] dark:bg-[#120C0E] border border-[#E8E7E5] dark:border-[#261C1F] p-4 flex items-center gap-3 cursor-pointer"
              >
                <SafeImage
                  src={c.avatar}
                  alt={c.name}
                  className="w-12 h-12 rounded-full object-cover"
                />
                <div className="min-w-0">
                  <p className="text-[15px] font-semibold">{c.name}</p>
                  <BrandMuseBadge brandName={brand.name} roleTitle="Brand Muse" />
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <section className="space-y-3">
        <h3 className="text-[18px] font-semibold">Products</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {brandProducts.map((p) => (
            <ProductCard
              key={p.id}
              product={p}
              onSelect={() => navigateContext({ type: "product", id: p.id })}
            />
          ))}
        </div>
      </section>

      {brandMoments.length > 0 ? (
        <section className="space-y-3">
          <h3 className="text-[18px] font-semibold">Official Moments</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {brandMoments.map((m) => (
              <MomentCard key={m.id} moment={m} />
            ))}
          </div>
        </section>
      ) : null}

      {brandQuestions.length > 0 ? (
        <section className="space-y-3">
          <h3 className="text-[18px] font-semibold">Questions & Brand Responses</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {brandQuestions.map((q) => (
              <QuestionCard key={q.id} question={q} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}

/* 9. SETTINGS */
function SettingsView() {
  const themeMode = useUnmaskStore((s) => s.themeMode);
  const setThemeMode = useUnmaskStore((s) => s.setThemeMode);
  const settings = useUnmaskStore((s) => s.settings);
  const updateSettings = useUnmaskStore((s) => s.updateSettings);
  const profile = useUnmaskStore((s) => s.profile);
  const updateProfile = useUnmaskStore((s) => s.updateProfile);
  const logoutUser = useUnmaskStore((s) => s.logoutUser);
  const isAuthenticated = useUnmaskStore((s) => s.isAuthenticated);

  const toggleDomain = (domain: string) => {
    const exists = settings.contentDomains.includes(domain as any);
    const next = exists
      ? settings.contentDomains.filter((d) => d !== domain)
      : [...settings.contentDomains, domain as any];
    updateSettings({ contentDomains: next });
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <ContextHeader title="Settings" kicker="Preferences & Account" />

      {/* Theme */}
      <section className="rounded-[20px] bg-[#FFFFFF] dark:bg-[#120C0E] border border-[#E8E7E5] dark:border-[#261C1F] p-5 space-y-3">
        <h2 className="text-[16px] font-semibold">Appearance</h2>
        <p className="text-[13px] text-[#6B6B6B] dark:text-[#A8A1A2]">
          Light is default. Dark mode shifts to obsidian near-black with a subtle Unmask undertone.
        </p>
        <div className="inline-flex p-1 rounded-[12px] bg-[#F9F8F7] dark:bg-[#1B1316] border border-[#E8E7E5] dark:border-[#261C1F]">
          {(
            [
              ["light", "Light"],
              ["dark", "Obsidian Dark"],
            ] as const
          ).map(([mode, label]) => (
            <button
              key={mode}
              type="button"
              onClick={() => setThemeMode(mode)}
              className={`min-h-[40px] px-4 py-2 rounded-[9px] text-[13px] font-semibold cursor-pointer ${
                themeMode === mode
                  ? "bg-[#690719] dark:bg-[#7A0B20] dark:hover:bg-[#8F122A] text-white dark:text-[#F5F3F2]"
                  : "text-[#6B6B6B] dark:text-[#A8A1A2]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </section>

      {/* Notifications & Privacy & Accessibility */}
      <section className="rounded-[20px] bg-[#FFFFFF] dark:bg-[#120C0E] border border-[#E8E7E5] dark:border-[#261C1F] divide-y divide-[#E8E7E5] dark:divide-[#261C1F]">
        {(
          [
            {
              key: "notificationsReplies",
              title: "Question & Journey replies",
              detail: "Notify when someone answers with lived evidence",
              value: settings.notificationsReplies,
            },
            {
              key: "notificationsCircles",
              title: "Circle & Routine Session updates",
              detail: "Surface when Circles you joined start a group routine",
              value: settings.notificationsCircles,
            },
            {
              key: "privateShelfByDefault",
              title: "Keep new Shelf & Journey items private by default",
              detail: "Share publicly only when you choose to publish",
              value: settings.privateShelfByDefault,
            },
            {
              key: "reducedMotion",
              title: "Reduce motion",
              detail: "Minimize interface transitions across screens",
              value: settings.reducedMotion,
            },
          ] as const
        ).map((row) => (
          <div key={row.key} className="p-4 flex items-center justify-between gap-4">
            <div>
              <p className="text-[15px] font-semibold">{row.title}</p>
              <p className="text-[13px] text-[#6B6B6B] dark:text-[#A8A1A2]">{row.detail}</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={row.value}
              onClick={() => updateSettings({ [row.key]: !row.value })}
              className={`min-w-[52px] h-8 px-1 rounded-full flex items-center cursor-pointer transition-colors ${
                row.value
                  ? "bg-[#690719] dark:bg-[#7A0B20] justify-end"
                  : "bg-[#E8E7E5] dark:bg-[#1B1316] dark:border dark:border-[#2C2023] justify-start"
              }`}
            >
              <span className="w-6 h-6 rounded-full bg-white dark:bg-[#F5F3F2]" />
            </button>
          </div>
        ))}

        <div className="p-4 flex items-center justify-between gap-4">
          <div>
            <p className="text-[15px] font-semibold">Creator Studio mode</p>
            <p className="text-[13px] text-[#6B6B6B] dark:text-[#A8A1A2]">
              Enable audience skin insights and affiliate tools on your Profile
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={profile.isCreator}
            onClick={() => updateProfile({ isCreator: !profile.isCreator })}
            className={`min-w-[52px] h-8 px-1 rounded-full flex items-center cursor-pointer transition-colors ${
              profile.isCreator
                ? "bg-[#690719] dark:bg-[#7A0B20] justify-end"
                : "bg-[#E8E7E5] dark:bg-[#1B1316] dark:border dark:border-[#2C2023] justify-start"
            }`}
          >
            <span className="w-6 h-6 rounded-full bg-white dark:bg-[#F5F3F2]" />
          </button>
        </div>
      </section>

      {/* Content Preferences */}
      <section className="rounded-[20px] bg-[#FFFFFF] dark:bg-[#120C0E] border border-[#E8E7E5] dark:border-[#261C1F] p-5 space-y-3">
        <h2 className="text-[16px] font-semibold">Content preferences</h2>
        <div className="flex flex-wrap gap-2">
          {BEAUTY_DOMAINS.map((domain) => {
            const active = settings.contentDomains.includes(domain as any);
            return (
              <button
                key={domain}
                type="button"
                onClick={() => toggleDomain(domain)}
                className={`min-h-[40px] px-4 py-2 rounded-[10px] text-[13px] font-semibold cursor-pointer ${
                  active
                    ? "bg-[#690719] dark:bg-[#7A0B20] dark:hover:bg-[#8F122A] text-white dark:text-[#F5F3F2]"
                    : "bg-[#F9F8F7] dark:bg-[#1B1316] border border-[#E8E7E5] dark:border-[#261C1F] text-[#6B6B6B] dark:text-[#A8A1A2]"
                }`}
              >
                {domain}
              </button>
            );
          })}
        </div>
      </section>

      {isAuthenticated ? (
        <button
          type="button"
          onClick={() => void logoutUser()}
          className="w-full min-h-[48px] rounded-[16px] border border-[#E8E7E5] dark:border-[#261C1F] bg-white dark:bg-[#120C0E] text-[14px] font-semibold text-[#690719] dark:text-[#D1687A] cursor-pointer"
        >
          Log out
        </button>
      ) : null}
    </div>
  );
}

export function ContextViewRenderer({ view }: { view: ContextView }) {
  switch (view.type) {
    case "product":
      return <ProductDetailView id={view.id} />;
    case "question":
      return <CommunityPostDetail id={view.id} />;
    case "post":
      return <CommunityPostDetail id={view.id} />;
    case "journey":
      return <JourneyDetailView id={view.id} />;
    case "moment":
      return <MomentDetailView key={view.id} id={view.id} />;
    case "circle":
      return isUuidId(view.id) ? (
        <CircleHome key={view.id} circleId={view.id} initialPostId={view.postId} />
      ) : (
        <CircleDetailView key={view.id} id={view.id} />
      );
    case "session":
      return <RoutineSessionView key={view.id} id={view.id} />;
    case "creator":
      return <CreatorProfileView id={view.id} />;
    case "brand":
      return <BrandProfileView id={view.id} />;
    case "studio":
      return <CreatorStudioView />;
    case "settings":
      return <SettingsView />;
  }
}
