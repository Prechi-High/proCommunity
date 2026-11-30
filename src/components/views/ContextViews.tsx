import { useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Bookmark,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Droplet,
  Heart,
  Layers,
  MessageCircle,
  MoreHorizontal,
  PackagePlus,
  PenLine,
  Play,
  Plus,
  Search,
  Send,
  Share2,
  Sparkles,
  Star,
  Store,
  Target,
  Users,
  X,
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
  RitualCard,
  RitualSessionCard,
  SafeImage,
  formatCompactCount,
} from "@/components/ui/Primitives";
import { AFFILIATE_PRODUCTS, BEAUTY_DOMAINS, CATALOG_PRODUCTS } from "@/data/mockData";
import { CreatorProfileExperience } from "@/pages/ProfilePage";
import { useUnmaskStore } from "@/store/useUnmaskStore";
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

  const product = CATALOG_PRODUCTS.find((p) => p.id === id);
  const experiences = useUnmaskStore((s) => s.experiences);
  const questions = useUnmaskStore((s) => s.questions);
  const journeys = useUnmaskStore((s) => s.journeys);
  const moments = useUnmaskStore((s) => s.moments);
  const rituals = useUnmaskStore((s) => s.rituals);
  const shelf = useUnmaskStore((s) => s.shelf);
  const savedProducts = useUnmaskStore((s) => s.savedProducts);

  const toggleSaveProduct = useUnmaskStore((s) => s.toggleSaveProduct);
  const openAddShelfModal = useUnmaskStore((s) => s.openAddShelfModal);
  const openAskModal = useUnmaskStore((s) => s.openAskModal);
  const navigateContext = useUnmaskStore((s) => s.navigateContext);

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
  const productRituals = rituals.filter((r) =>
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

          {productRituals.length > 0 ? (
            <div className="md:col-span-2 space-y-3">
              <h3 className="text-[16px] font-semibold text-[#111111] dark:text-[#F5F3F2]">
                Rituals including this product
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {productRituals.map((r) => (
                  <RitualCard
                    key={r.id}
                    ritual={r}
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

      {tab === "questions" ? (
        <div className="space-y-4">
          {productQuestions.length === 0 ? (
            <EmptyState
              title="No questions asked yet"
              reason="Ask people who actually used this product about texture, layering, or skin compatibility."
              actionLabel="Ask a Question"
              onAction={() => openAskModal(product.id)}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {productQuestions.map((q) => (
                <QuestionCard key={q.id} question={q} />
              ))}
            </div>
          )}
        </div>
      ) : null}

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

/* 2. QUESTION DETAIL (Flow 2: Question -> Answers -> Journey -> Evidence) */
function QuestionDetailView({ id }: { id: string }) {
  const [viewMode, setViewMode] = useState<"question" | "answers">("question");
  const [answerFilter, setAnswerFilter] = useState<"all" | "journey" | "brand">("all");
  const [composerOpen, setComposerOpen] = useState(false);
  const [replyText, setReplyText] = useState("");
  const [duration, setDuration] = useState("6 weeks");
  const [attachedJourneyId, setAttachedJourneyId] = useState<string>("");
  const [questionLiked, setQuestionLiked] = useState(false);
  const [questionSaved, setQuestionSaved] = useState(false);
  const [helpedDecide, setHelpedDecide] = useState(false);
  const [evidenceSaved, setEvidenceSaved] = useState(false);
  const [copiedNotice, setCopiedNotice] = useState(false);

  const questions = useUnmaskStore((s) => s.questions);
  const journeys = useUnmaskStore((s) => s.journeys);
  const creators = useUnmaskStore((s) => s.creators);
  const profile = useUnmaskStore((s) => s.profile);
  const helpfulAnswers = useUnmaskStore((s) => s.helpfulAnswers);
  const addAnswer = useUnmaskStore((s) => s.addAnswer);
  const toggleHelpfulAnswer = useUnmaskStore((s) => s.toggleHelpfulAnswer);
  const navigateContext = useUnmaskStore((s) => s.navigateContext);
  const popContext = useUnmaskStore((s) => s.popContext);

  const question = questions.find((q) => q.id === id);
  if (!question) {
    return (
      <div className="space-y-6">
        <ContextHeader title="Question not found" />
      </div>
    );
  }

  const product = CATALOG_PRODUCTS.find((p) => p.id === question.productId);
  const myJourneys = journeys.filter((j) => j.authorId === profile.id);
  const totalAnswerCount = Math.max(question.answersCountLabel ?? 0, question.answers.length);
  const withJourneyAnswers = question.answers.filter((a) => !!a.attachedJourneyId);
  const brandAnswers = question.answers.filter((a) => a.isBrand);

  const withJourneyDisplayCount = withJourneyAnswers.length === 1 && totalAnswerCount >= 40 ? 12 : withJourneyAnswers.length;
  const brandDisplayCount = brandAnswers.length;

  const filteredAnswers = question.answers.filter((ans) => {
    if (answerFilter === "journey") return !!ans.attachedJourneyId;
    if (answerFilter === "brand") return !!ans.isBrand;
    return true;
  });

  const featuredEvidenceAnswer = question.answers.find((a) => !!a.attachedJourneyId);
  const featuredJourney = featuredEvidenceAnswer?.attachedJourneyId
    ? journeys.find((j) => j.id === featuredEvidenceAnswer.attachedJourneyId)
    : undefined;

  const authorAvatar =
    question.authorAvatar ||
    creators.find((c) => c.name === question.author)?.avatar ||
    profile.avatarUrl;

  const avatarStack = [
    creators[0]?.avatar,
    creators[1]?.avatar,
    creators[2]?.avatar,
  ].filter(Boolean) as string[];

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
    setViewMode("answers");
  };

  const handleShare = () => {
    if (navigator.clipboard) {
      void navigator.clipboard.writeText(window.location.href);
    }
    setCopiedNotice(true);
    setTimeout(() => setCopiedNotice(false), 1800);
  };

  /* SCREEN 03: ANSWERS VIEW */
  if (viewMode === "answers") {
    return (
      <div className="space-y-4 max-w-2xl mx-auto pb-8">
        {/* Centered Header */}
        <header className="flex items-center justify-between gap-3 py-1">
          <button
            type="button"
            onClick={() => setViewMode("question")}
            aria-label="Back to question"
            className="w-10 h-10 -ml-1 rounded-full flex items-center justify-center text-[#111111] dark:text-[#F5F3F2] hover:bg-[#F5F0EE] dark:hover:bg-[#1B1316] cursor-pointer"
          >
            <ArrowLeft size={20} />
          </button>
          <h1 className="text-[18px] font-bold tracking-tight text-[#111111] dark:text-[#F5F3F2] tabular-nums">
            Answers ({totalAnswerCount})
          </h1>
          <button
            type="button"
            onClick={handleShare}
            aria-label="More options"
            className="w-10 h-10 -mr-1 rounded-full flex items-center justify-center text-[#111111] dark:text-[#F5F3F2] hover:bg-[#F5F0EE] dark:hover:bg-[#1B1316] cursor-pointer"
          >
            <MoreHorizontal size={20} />
          </button>
        </header>

        {/* Filter Pills */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          <button
            type="button"
            onClick={() => setAnswerFilter("all")}
            className={`min-h-[36px] px-4 rounded-full text-[13px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${
              answerFilter === "all"
                ? "bg-[#690719] dark:bg-[#7A0B20] text-white"
                : "bg-[#FFFFFF] dark:bg-[#1B1316] text-[#111111] dark:text-[#F5F3F2] border border-[#E8E2E0] dark:border-[#2C2023]"
            }`}
          >
            All
          </button>
          <button
            type="button"
            onClick={() => setAnswerFilter("journey")}
            className={`min-h-[36px] px-4 rounded-full text-[13px] font-semibold whitespace-nowrap cursor-pointer tabular-nums transition-colors ${
              answerFilter === "journey"
                ? "bg-[#690719] dark:bg-[#7A0B20] text-white"
                : "bg-[#FFFFFF] dark:bg-[#1B1316] text-[#111111] dark:text-[#F5F3F2] border border-[#E8E2E0] dark:border-[#2C2023]"
            }`}
          >
            With Journey ({withJourneyDisplayCount})
          </button>
          <button
            type="button"
            onClick={() => setAnswerFilter("brand")}
            className={`min-h-[36px] px-4 rounded-full text-[13px] font-semibold whitespace-nowrap cursor-pointer tabular-nums transition-colors ${
              answerFilter === "brand"
                ? "bg-[#690719] dark:bg-[#7A0B20] text-white"
                : "bg-[#FFFFFF] dark:bg-[#1B1316] text-[#111111] dark:text-[#F5F3F2] border border-[#E8E2E0] dark:border-[#2C2023]"
            }`}
          >
            Brand ({brandDisplayCount})
          </button>
        </div>

        {/* Answer Cards */}
        <div className="space-y-3">
          {filteredAnswers.map((ans) => {
            const voted = !!helpfulAnswers[ans.id];
            const ansAvatar =
              ans.authorAvatar ||
              creators.find((c) => c.name === ans.author)?.avatar;
            const skinPill =
              ans.authorSkinType ||
              (ans.context && !ans.isBrand ? ans.context : undefined);

            return (
              <article
                key={ans.id}
                className="rounded-[20px] bg-[#FFFFFF] dark:bg-[#120C0E] border border-[#EDE8E6] dark:border-[#261C1F] p-4 space-y-3 shadow-[0_2px_10px_rgba(0,0,0,0.02)] dark:shadow-none"
              >
                <div className="flex items-start gap-3">
                  {ans.isBrand ? (
                    <div className="w-10 h-10 rounded-full bg-[#690719] dark:bg-[#7A0B20] text-white font-bold text-[16px] flex items-center justify-center shrink-0">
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

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[14px] font-bold text-[#111111] dark:text-[#F5F3F2]">
                        {ans.author}
                      </span>
                      {ans.isBrand ? (
                        <BadgeCheck
                          size={15}
                          className="text-[#690719] dark:text-[#D1687A] shrink-0"
                        />
                      ) : skinPill ? (
                        <span className="px-2.5 py-0.5 rounded-full bg-[#F8EFF1] dark:bg-[#231418] text-[#690719] dark:text-[#D1687A] text-[11px] font-medium">
                          {skinPill}
                        </span>
                      ) : null}
                    </div>
                    <p className="text-[12px] text-[#6B6B6B] dark:text-[#A8A1A2] mt-0.5">
                      {ans.isBrand
                        ? ans.createdAt
                        : ans.duration
                        ? `${ans.duration} of use`
                        : ans.createdAt}
                    </p>
                  </div>
                </div>

                <p className="text-[14px] leading-relaxed text-[#222222] dark:text-[#E7E2E0]">
                  {ans.body}
                </p>

                <div className="flex items-center justify-between gap-2 pt-1 flex-wrap">
                  <div className="flex items-center gap-4">
                    <button
                      type="button"
                      onClick={() => toggleHelpfulAnswer(ans.id, question.id)}
                      className={`inline-flex items-center gap-1.5 text-[13px] font-semibold cursor-pointer tabular-nums ${
                        voted
                          ? "text-[#690719] dark:text-[#D1687A]"
                          : "text-[#333333] dark:text-[#C5BFC0]"
                      }`}
                    >
                      <Heart
                        size={17}
                        className={
                          voted
                            ? "fill-[#690719] text-[#690719] dark:fill-[#D1687A] dark:text-[#D1687A]"
                            : "text-[#690719] dark:text-[#D1687A]"
                        }
                      />
                      <span>{ans.helpfulCount}</span>
                    </button>

                    <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#333333] dark:text-[#C5BFC0] tabular-nums">
                      <MessageCircle size={17} />
                      <span>{ans.commentsCount ?? 0}</span>
                    </span>
                  </div>

                  {ans.attachedJourneyId ? (
                    <button
                      type="button"
                      onClick={() =>
                        navigateContext({ type: "journey", id: ans.attachedJourneyId! })
                      }
                      className="min-h-[34px] px-3 py-1 rounded-full bg-[#FAF6F5] dark:bg-[#1B1316] border border-[#EAE2E0] dark:border-[#2C2023] text-[12px] font-semibold text-[#111111] dark:text-[#F5F3F2] inline-flex items-center gap-1.5 hover:border-[#690719]/40 cursor-pointer"
                    >
                      <Layers size={13} className="text-[#690719] dark:text-[#D1687A]" />
                      <span>Journey attached</span>
                      <ChevronRight size={14} className="text-[#6B6B6B] dark:text-[#A8A1A2]" />
                    </button>
                  ) : null}
                </div>
              </article>
            );
          })}
        </div>

        {/* Inline Answer Composer Drawer */}
        {composerOpen ? (
          <section className="rounded-[20px] bg-[#FFFFFF] dark:bg-[#120C0E] border border-[#E8E2E0] dark:border-[#261C1F] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-[14px] font-bold text-[#111111] dark:text-[#F5F3F2]">
                Add your lived experience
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
                {["7 days", "2 weeks", "4 weeks", "6 weeks", "3+ months"].map((d) => (
                  <option key={d} value={d}>
                    Used {d}
                  </option>
                ))}
              </select>
              {myJourneys.length > 0 ? (
                <select
                  value={attachedJourneyId}
                  onChange={(e) => setAttachedJourneyId(e.target.value)}
                  className="min-h-[36px] px-3 rounded-[10px] bg-[#FAF6F5] dark:bg-[#1B1316] border border-[#E8E2E0] dark:border-[#261C1F] text-[12px] font-medium max-w-[220px] dark:text-[#F5F3F2]"
                >
                  <option value="">Attach Journey (optional)</option>
                  {myJourneys.map((j) => (
                    <option key={j.id} value={j.id}>
                      {j.title}
                    </option>
                  ))}
                </select>
              ) : null}
            </div>
            <textarea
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
            onClick={() => setComposerOpen(true)}
            className="w-full min-h-[48px] rounded-full bg-[#690719] dark:bg-[#7A0B20] dark:hover:bg-[#8F122A] text-white text-[15px] font-semibold inline-flex items-center justify-center gap-2 shadow-sm cursor-pointer"
          >
            <PenLine size={17} />
            <span>Answer</span>
          </button>
        )}
      </div>
    );
  }

  /* SCREENS 02 & 05: QUESTION + FEATURED EVIDENCE */
  return (
    <div className="space-y-4 max-w-2xl mx-auto pb-8">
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
        <h1 className="text-[18px] font-bold tracking-tight text-[#111111] dark:text-[#F5F3F2]">
          Question
        </h1>
        <button
          type="button"
          onClick={handleShare}
          aria-label="More options"
          className="w-10 h-10 -mr-1 rounded-full flex items-center justify-center text-[#111111] dark:text-[#F5F3F2] hover:bg-[#F5F0EE] dark:hover:bg-[#1B1316] cursor-pointer"
        >
          <MoreHorizontal size={20} />
        </button>
      </header>

      {/* Author Row */}
      <div className="flex items-center gap-3">
        <SafeImage
          src={authorAvatar}
          alt={question.author}
          className="w-11 h-11 rounded-full object-cover shrink-0"
        />
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[14px] font-bold text-[#111111] dark:text-[#F5F3F2]">
              {question.author}
            </span>
            {question.skinType ? (
              <span className="px-2.5 py-0.5 rounded-full bg-[#F8EFF1] dark:bg-[#231418] text-[#690719] dark:text-[#D1687A] text-[11px] font-medium">
                {question.skinType} Skin
              </span>
            ) : null}
          </div>
          <p className="text-[12px] text-[#6B6B6B] dark:text-[#A8A1A2]">
            {question.createdAt}
          </p>
        </div>
      </div>

      {/* Question Headline */}
      <h2 className="text-[22px] sm:text-[24px] font-bold leading-snug tracking-tight text-[#111111] dark:text-[#F5F3F2]">
        {question.title}
      </h2>

      {/* Attached Product Card */}
      {question.productId && question.productName ? (
        <button
          type="button"
          onClick={() =>
            navigateContext({ type: "product", id: question.productId! })
          }
          className="w-full rounded-[16px] bg-[#FFFFFF] dark:bg-[#120C0E] border border-[#EDE8E6] dark:border-[#261C1F] p-3 flex items-center gap-3 text-left cursor-pointer hover:border-[#690719]/40 dark:hover:border-[#3A2B30] shadow-[0_2px_8px_rgba(0,0,0,0.02)] dark:shadow-none"
        >
          {question.productImage ? (
            <div className="w-12 h-12 rounded-[10px] overflow-hidden bg-[#F9F8F7] dark:bg-[#1B1316] shrink-0">
              <SafeImage
                src={question.productImage}
                alt={question.productName}
                className="w-full h-full object-cover"
              />
            </div>
          ) : null}
          <div className="flex-1 min-w-0">
            <p className="text-[14px] font-bold text-[#111111] dark:text-[#F5F3F2] truncate">
              {question.productName}
            </p>
            <p className="text-[12px] text-[#6B6B6B] dark:text-[#A8A1A2] truncate">
              {question.productSubtitle ||
                product?.keyIngredients.slice(0, 2).join(" + ") ||
                question.productBrand}
            </p>
          </div>
          <ChevronRight size={18} className="text-[#6B6B6B] dark:text-[#A8A1A2] shrink-0" />
        </button>
      ) : null}

      {/* Answers Count + Avatar Stack Row (opens Screen 03) */}
      <button
        type="button"
        onClick={() => setViewMode("answers")}
        className="w-full flex items-center justify-between py-1 cursor-pointer group"
      >
        <span className="text-[16px] font-bold text-[#111111] dark:text-[#F5F3F2] group-hover:text-[#690719] dark:group-hover:text-[#D1687A] tabular-nums">
          {totalAnswerCount} answers
        </span>
        <div className="flex items-center -space-x-2">
          {avatarStack.map((src, idx) => (
            <SafeImage
              key={idx}
              src={src}
              alt="Community contributor"
              className="w-7 h-7 rounded-full object-cover ring-2 ring-white dark:ring-[#0A0607]"
            />
          ))}
          {totalAnswerCount > 3 ? (
            <span className="w-7 h-7 rounded-full bg-[#F5ECEE] dark:bg-[#231418] text-[#690719] dark:text-[#D1687A] text-[10px] font-bold flex items-center justify-center ring-2 ring-white dark:ring-[#0A0607] tabular-nums">
              +{totalAnswerCount - 3}
            </span>
          ) : null}
        </div>
      </button>

      {/* Question Body & Context Pills (Screen 02) */}
      {question.body ? (
        <p className="text-[14px] leading-relaxed text-[#222222] dark:text-[#E4DFDD]">
          {question.body}
        </p>
      ) : null}

      <div className="flex flex-wrap gap-2">
        {(question.tags && question.tags.length > 0
          ? question.tags
          : [question.skinType ? `${question.skinType} Skin` : null, question.category].filter(Boolean) as string[]
        ).map((tag) => (
          <span
            key={tag}
            className="px-3 py-1 rounded-full bg-[#F8EFF1] dark:bg-[#231418] text-[#690719] dark:text-[#D1687A] text-[12px] font-medium"
          >
            {tag}
          </span>
        ))}
      </div>

      {/* Question Engagement Bar */}
      <div className="flex items-center justify-between pt-2 pb-1 border-b border-[#EDE8E6] dark:border-[#261C1F]">
        <div className="flex items-center gap-5">
          <button
            type="button"
            onClick={() => setQuestionLiked((v) => !v)}
            className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#111111] dark:text-[#F5F3F2] cursor-pointer tabular-nums pb-2"
          >
            <Heart
              size={18}
              className={
                questionLiked
                  ? "fill-[#690719] text-[#690719] dark:fill-[#D1687A] dark:text-[#D1687A]"
                  : "text-[#690719] dark:text-[#D1687A]"
              }
            />
            <span>{question.helpful + (questionLiked ? 1 : 0)}</span>
          </button>

          <button
            type="button"
            onClick={() => setViewMode("answers")}
            className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#111111] dark:text-[#F5F3F2] cursor-pointer tabular-nums pb-2"
          >
            <MessageCircle size={18} />
            <span>{totalAnswerCount}</span>
          </button>
        </div>

        <div className="flex items-center gap-3 pb-2">
          <button
            type="button"
            onClick={() => setQuestionSaved((v) => !v)}
            aria-label="Bookmark question"
            className="text-[#690719] dark:text-[#D1687A] cursor-pointer"
          >
            <Bookmark
              size={18}
              className={questionSaved ? "fill-[#690719] dark:fill-[#D1687A]" : ""}
            />
          </button>
          <button
            type="button"
            onClick={handleShare}
            aria-label="Share question"
            className="text-[#111111] dark:text-[#F5F3F2] cursor-pointer"
          >
            <Share2 size={18} />
          </button>
          {copiedNotice ? (
            <span className="text-[11px] font-semibold text-[#690719] dark:text-[#D1687A]">
              Copied
            </span>
          ) : null}
        </div>
      </div>

      {/* SCREEN 05: EVIDENCE-BACKED FEATURED ANSWER */}
      {featuredEvidenceAnswer && featuredJourney ? (
        <section className="space-y-3 pt-1">
          <div className="rounded-[20px] bg-[#FFFFFF] dark:bg-[#120C0E] border border-[#EDE8E6] dark:border-[#261C1F] p-4 space-y-3 shadow-[0_2px_10px_rgba(0,0,0,0.02)] dark:shadow-none">
            <div className="flex items-start gap-3">
              <SafeImage
                src={featuredEvidenceAnswer.authorAvatar || featuredJourney.image}
                alt={featuredEvidenceAnswer.author}
                className="w-10 h-10 rounded-full object-cover shrink-0"
              />
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[14px] font-bold text-[#111111] dark:text-[#F5F3F2]">
                    {featuredEvidenceAnswer.author}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#F8EFF1] dark:bg-[#231418] text-[#690719] dark:text-[#D1687A] text-[11px] font-medium">
                    {featuredEvidenceAnswer.authorSkinType ||
                      `${featuredJourney.skinType} Skin`}
                  </span>
                </div>
                <p className="text-[12px] text-[#6B6B6B] dark:text-[#A8A1A2]">
                  {featuredEvidenceAnswer.duration || "6 weeks"} of use
                </p>
              </div>
            </div>

            <p className="text-[14px] leading-relaxed text-[#222222] dark:text-[#E7E2E0]">
              {featuredEvidenceAnswer.body}
            </p>

            {/* 3-Frame Milestone Strip + Journey Summary Tile */}
            <div className="grid grid-cols-4 gap-2 pt-1">
              {featuredJourney.milestones.slice(0, 3).map((m, idx) => (
                <button
                  key={`${m.label}-${idx}`}
                  type="button"
                  onClick={() =>
                    navigateContext({ type: "journey", id: featuredJourney.id })
                  }
                  className="relative aspect-[4/5] rounded-[12px] overflow-hidden bg-[#F9F8F7] dark:bg-[#1B1316] group cursor-pointer"
                >
                  <SafeImage
                    src={m.photo || featuredJourney.image}
                    alt={m.label}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                  />
                  <div className="absolute inset-0 bg-black/15 flex items-center justify-center">
                    <span className="w-7 h-7 rounded-full bg-white/85 text-[#111111] flex items-center justify-center shadow">
                      <Play size={12} className="fill-current ml-0.5" />
                    </span>
                  </div>
                  <span className="absolute bottom-1.5 inset-x-1.5 py-0.5 rounded-full bg-white/85 dark:bg-[#120C0E]/85 text-[10px] font-semibold text-[#111111] dark:text-[#F5F3F2] text-center truncate">
                    {m.label}
                  </span>
                </button>
              ))}

              <button
                type="button"
                onClick={() =>
                  navigateContext({ type: "journey", id: featuredJourney.id })
                }
                className="aspect-[4/5] rounded-[12px] bg-[#FAF4F5] dark:bg-[#1B1114] border border-[#E8DCDF] dark:border-[#321F24] p-2 flex flex-col justify-between text-left hover:border-[#690719]/50 cursor-pointer"
              >
                <div className="flex items-center justify-between text-[#690719] dark:text-[#D1687A]">
                  <Layers size={15} />
                  <ChevronRight size={14} />
                </div>
                <div>
                  <p className="text-[12px] font-bold text-[#111111] dark:text-[#F5F3F2] leading-tight">
                    Journey
                  </p>
                  <p className="text-[10px] text-[#6B6B6B] dark:text-[#A8A1A2] mt-0.5">
                    ({featuredJourney.usageDuration})
                  </p>
                </div>
              </button>
            </div>
          </div>

          {/* Evidence Engagement + "This helped me decide" */}
          <div className="flex items-center gap-5 px-1">
            <button
              type="button"
              onClick={() =>
                toggleHelpfulAnswer(featuredEvidenceAnswer.id, question.id)
              }
              className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#111111] dark:text-[#F5F3F2] cursor-pointer tabular-nums"
            >
              <Heart
                size={17}
                className={
                  helpfulAnswers[featuredEvidenceAnswer.id]
                    ? "fill-[#690719] text-[#690719] dark:fill-[#D1687A] dark:text-[#D1687A]"
                    : "text-[#690719] dark:text-[#D1687A]"
                }
              />
              <span>{featuredEvidenceAnswer.helpfulCount}</span>
            </button>

            <button
              type="button"
              onClick={() => setViewMode("answers")}
              className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#111111] dark:text-[#F5F3F2] cursor-pointer tabular-nums"
            >
              <MessageCircle size={17} />
              <span>{featuredEvidenceAnswer.commentsCount ?? 18}</span>
            </button>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setHelpedDecide((v) => !v)}
              className={`flex-1 min-h-[44px] px-4 rounded-full text-[13px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                helpedDecide
                  ? "bg-[#690719] dark:bg-[#7A0B20] text-white"
                  : "bg-[#F8ECEE] dark:bg-[#231418] text-[#690719] dark:text-[#D1687A]"
              }`}
            >
              <CheckCircle2 size={16} />
              <span>
                {helpedDecide ? "Marked as helpful" : "This helped me decide"}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setEvidenceSaved((v) => !v)}
              aria-label="Save answer"
              className="w-11 h-11 rounded-[14px] bg-[#FFFFFF] dark:bg-[#1B1316] border border-[#EDE8E6] dark:border-[#2C2023] flex items-center justify-center text-[#690719] dark:text-[#D1687A] cursor-pointer shrink-0"
            >
              <Bookmark
                size={18}
                className={evidenceSaved ? "fill-[#690719] dark:fill-[#D1687A]" : ""}
              />
            </button>
          </div>
        </section>
      ) : null}

      {/* Answer CTA / Composer */}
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
              {["7 days", "2 weeks", "4 weeks", "6 weeks", "3+ months"].map((d) => (
                <option key={d} value={d}>
                  Used {d}
                </option>
              ))}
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
            rows={3}
            value={replyText}
            onChange={(e) => setReplyText(e.target.value)}
            placeholder="What actually happened when you used it?"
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
          onClick={() => setComposerOpen(true)}
          className="w-full min-h-[48px] rounded-full bg-[#690719] dark:bg-[#7A0B20] dark:hover:bg-[#8F122A] text-white text-[15px] font-semibold inline-flex items-center justify-center gap-2 shadow-sm cursor-pointer"
        >
          <PenLine size={17} />
          <span>Answer</span>
        </button>
      )}
    </div>
  );
}

/* 3. JOURNEY DETAIL (Flow 2 Screen 04: Visual Progress Timeline) */
function JourneyDetailView({ id }: { id: string }) {
  const [expanded, setExpanded] = useState(false);
  const [label, setLabel] = useState("Week 8");
  const [status, setStatus] = useState("Progress check-in");
  const [note, setNote] = useState("");

  const journeys = useUnmaskStore((s) => s.journeys);
  const creators = useUnmaskStore((s) => s.creators);
  const profile = useUnmaskStore((s) => s.profile);
  const addJourneyMilestone = useUnmaskStore((s) => s.addJourneyMilestone);
  const toggleJourneyVisibility = useUnmaskStore((s) => s.toggleJourneyVisibility);
  const navigateContext = useUnmaskStore((s) => s.navigateContext);
  const popContext = useUnmaskStore((s) => s.popContext);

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
  const product = CATALOG_PRODUCTS.find((p) => p.id === journey.productId);
  const secondaryThumb =
    journey.secondaryImage ||
    CATALOG_PRODUCTS.find((p) => p.id !== journey.productId)?.heroImageUrl;

  return (
    <div className="space-y-4 max-w-2xl mx-auto pb-8">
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
            onClick={() => toggleJourneyVisibility(journey.id)}
            className="px-2.5 py-1 rounded-full bg-[#F5ECEE] dark:bg-[#1B1316] text-[11px] font-semibold text-[#690719] dark:text-[#D1687A] cursor-pointer"
          >
            {journey.visibility === "public" ? "Public" : "Private"}
          </button>
        ) : (
          <button
            type="button"
            aria-label="More options"
            className="w-10 h-10 -mr-1 rounded-full flex items-center justify-center text-[#111111] dark:text-[#F5F3F2] hover:bg-[#F5F0EE] dark:hover:bg-[#1B1316] cursor-pointer"
          >
            <MoreHorizontal size={20} />
          </button>
        )}
      </header>

      {/* Dark Wine / Obsidian Hero Banner */}
      <div className="relative rounded-[22px] overflow-hidden bg-gradient-to-r from-[#2D0810] via-[#4A0D19] to-[#1A050A] min-h-[146px] flex items-center justify-between">
        <div className="relative z-10 p-5 max-w-[64%] space-y-2">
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
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#4A0D19] via-[#4A0D19]/30 to-transparent" />
        </div>
      </div>

      {/* Author Row */}
      <div className="flex items-center gap-3 pt-1">
        <SafeImage
          src={authorAvatar}
          alt={journey.authorName}
          className="w-11 h-11 rounded-full object-cover shrink-0"
        />
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[14px] font-bold text-[#111111] dark:text-[#F5F3F2]">
              {journey.authorName}
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-[#F8EFF1] dark:bg-[#231418] text-[#690719] dark:text-[#D1687A] text-[11px] font-medium">
              {journey.skinType} Skin
            </span>
          </div>
          <p className="text-[12px] text-[#6B6B6B] dark:text-[#A8A1A2]">
            {journey.usageDuration} Journey
          </p>
        </div>
      </div>

      {/* Connected Visual Timeline */}
      <section className="relative pl-6 space-y-3.5">
        {/* Vertical rail */}
        <div
          aria-hidden="true"
          className="absolute left-[9px] top-6 bottom-6 w-[2px] bg-[#E8E2E0] dark:bg-[#2E2024]"
        />

        {journey.milestones.map((m, idx) => {
          const isCurrent =
            m.isCurrent || idx === journey.milestones.length - 1;
          return (
            <div key={`${m.label}-${idx}`} className="relative flex items-center">
              {/* Node */}
              <span
                className={`absolute -left-6 w-4 h-4 rounded-full border-2 ${
                  isCurrent
                    ? "bg-[#690719] dark:bg-[#9E1630] border-[#FAF6F5] dark:border-[#0A0607] ring-2 ring-[#690719]/25"
                    : "bg-[#690719] dark:bg-[#7A0B20] border-[#FAF6F5] dark:border-[#0A0607]"
                }`}
              />

              <div
                className={`w-full rounded-[16px] p-2.5 flex items-center gap-3 transition-colors ${
                  isCurrent
                    ? "bg-[#FCF6F7] dark:bg-[#190C10] border border-[#8E3546] dark:border-[#7A0B20]"
                    : "bg-[#FFFFFF] dark:bg-[#120C0E] border border-[#EDE8E6] dark:border-[#261C1F]"
                }`}
              >
                <div className="w-[82px] h-[64px] rounded-[10px] overflow-hidden bg-[#F9F8F7] dark:bg-[#1B1316] shrink-0">
                  <SafeImage
                    src={m.photo || journey.image}
                    alt={m.label}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[14px] font-bold text-[#111111] dark:text-[#F5F3F2]">
                      {m.label}
                    </span>
                    {isCurrent ? (
                      <span className="text-[12px] font-semibold text-[#690719] dark:text-[#D1687A]">
                        (Current)
                      </span>
                    ) : null}
                  </div>
                  <p className="text-[12px] leading-snug text-[#444444] dark:text-[#C5BFC0]">
                    {m.note}
                  </p>
                </div>
              </div>
            </div>
          );
        })}
      </section>

      {/* Products in this Journey Card */}
      <button
        type="button"
        onClick={() => navigateContext({ type: "product", id: journey.productId })}
        className="w-full rounded-[18px] bg-[#FFFFFF] dark:bg-[#120C0E] border border-[#EDE8E6] dark:border-[#261C1F] p-3 flex items-center gap-3 text-left cursor-pointer hover:border-[#690719]/40"
      >
        <div className="flex items-center -space-x-2 shrink-0">
          <div className="w-11 h-11 rounded-[10px] overflow-hidden bg-[#F9F8F7] dark:bg-[#1B1316] ring-2 ring-white dark:ring-[#120C0E]">
            <SafeImage
              src={product?.heroImageUrl || journey.image}
              alt={journey.productName}
              className="w-full h-full object-cover"
            />
          </div>
          {secondaryThumb ? (
            <div className="w-11 h-11 rounded-[10px] overflow-hidden bg-[#F9F8F7] dark:bg-[#1B1316] ring-2 ring-white dark:ring-[#120C0E]">
              <SafeImage
                src={secondaryThumb}
                alt="Routine pairing"
                className="w-full h-full object-cover"
              />
            </div>
          ) : null}
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-[13px] font-bold text-[#111111] dark:text-[#F5F3F2]">
            Products in this Journey
          </p>
          <p className="text-[12px] text-[#6B6B6B] dark:text-[#A8A1A2] truncate">
            {journey.productsLabel || `${journey.productName}`}
          </p>
        </div>
        <ChevronRight size={18} className="text-[#6B6B6B] dark:text-[#A8A1A2] shrink-0" />
      </button>

      {/* Expandable Full Details & Owner Log */}
      {expanded ? (
        <section className="rounded-[20px] bg-[#FFFFFF] dark:bg-[#120C0E] border border-[#EDE8E6] dark:border-[#261C1F] p-4 space-y-4">
          <div className="space-y-1">
            <h3 className="text-[14px] font-bold text-[#111111] dark:text-[#F5F3F2]">
              Full Routine Context
            </h3>
            <p className="text-[13px] leading-relaxed text-[#444444] dark:text-[#C5BFC0]">
              {journey.note} · Frequency: {journey.frequency} · {journey.brand}{" "}
              {journey.productName}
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
                  addJourneyMilestone(journey.id, label, note.trim(), status);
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

      {/* Bottom Burgundy CTA */}
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="w-full min-h-[48px] rounded-full bg-[#690719] dark:bg-[#7A0B20] dark:hover:bg-[#8F122A] text-white text-[15px] font-semibold inline-flex items-center justify-center gap-2 shadow-sm cursor-pointer"
      >
        <span>{expanded ? "Hide Full Journey" : "View Full Journey"}</span>
        <ArrowRight size={17} />
      </button>
    </div>
  );
}

/* 4. MOMENT DETAIL (Flow 4 Screen 01: Glowing Experience Trigger & 3-Dot Quick Actions) */
function MomentDetailView({ id }: { id: string }) {
  const [feedScope, setFeedScope] = useState<"foryou" | "circles">("foryou");
  const [activeId, setActiveId] = useState(id);
  const [experienceOpen, setExperienceOpen] = useState(false);
  const [quickActionsOpen, setQuickActionsOpen] = useState(false);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [commentDraft, setCommentDraft] = useState("");

  const moments = useUnmaskStore((s) => s.moments);
  const journeys = useUnmaskStore((s) => s.journeys);
  const creators = useUnmaskStore((s) => s.creators);
  const shelf = useUnmaskStore((s) => s.shelf);
  const likedMoments = useUnmaskStore((s) => s.likedMoments);
  const joinedCircles = useUnmaskStore((s) => s.joinedCircles);
  const toggleLikeMoment = useUnmaskStore((s) => s.toggleLikeMoment);
  const addMomentComment = useUnmaskStore((s) => s.addMomentComment);
  const toggleJoinCircle = useUnmaskStore((s) => s.toggleJoinCircle);
  const openAddShelfModal = useUnmaskStore((s) => s.openAddShelfModal);
  const navigateContext = useUnmaskStore((s) => s.navigateContext);
  const popContext = useUnmaskStore((s) => s.popContext);
  const setRoute = useUnmaskStore((s) => s.setRoute);

  const visiblePool =
    feedScope === "circles"
      ? moments.filter((m) => !!m.circleId)
      : moments;

  const activeMoment =
    visiblePool.find((m) => m.id === activeId) ||
    moments.find((m) => m.id === activeId) ||
    visiblePool[0] ||
    moments[0];

  if (!activeMoment) return <ContextHeader title="Moment not found" />;

  const currentIdx = visiblePool.findIndex((m) => m.id === activeMoment.id);
  const creator = creators.find((c) => c.id === activeMoment.creatorId);
  const linkedProduct =
    CATALOG_PRODUCTS.find((p) => p.id === activeMoment.productId) ||
    CATALOG_PRODUCTS.find((p) => p.id === "prod-nova-barrier") ||
    CATALOG_PRODUCTS[0];
  const linkedJourneyId =
    activeMoment.journeyId ||
    journeys.find((j) => j.authorId === activeMoment.creatorId)?.id ||
    "j-tara-brightening";
  const linkedCircleId = activeMoment.circleId || "circle-glow";
  const circleJoined = !!joinedCircles[linkedCircleId];
  const onShelf = linkedProduct
    ? shelf.some((s) => s.productId === linkedProduct.id)
    : false;
  const liked = !!likedMoments[activeMoment.id];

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
    setActiveId(visiblePool[nextIdx].id);
    setExperienceOpen(false);
    setQuickActionsOpen(false);
    setCommentsOpen(false);
  };

  const sendComment = () => {
    if (!commentDraft.trim()) return;
    addMomentComment(activeMoment.id, commentDraft);
    setCommentDraft("");
  };

  return (
    <div className="max-w-[440px] mx-auto pb-4">
      <div className="relative rounded-[28px] overflow-hidden bg-[#12070A] text-white min-h-[660px] sm:min-h-[710px] flex flex-col justify-between shadow-2xl border border-[#261C1F]">
        {/* Full-bleed Media Backdrop */}
        <SafeImage
          src={activeMoment.media}
          alt={activeMoment.caption}
          className="absolute inset-0 w-full h-full object-cover"
        />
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
                    setFeedScope(scopeKey);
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

        {/* Subtle Side Moment Stepper Arrows when multiple moments exist */}
        {visiblePool.length > 1 ? (
          <div className="relative z-20 flex items-center justify-between px-2.5 my-auto pointer-events-none">
            <button
              type="button"
              onClick={() => stepMoment(-1)}
              aria-label="Previous moment"
              className="pointer-events-auto w-8 h-8 rounded-full bg-black/25 hover:bg-black/50 backdrop-blur-sm flex items-center justify-center text-white/80 hover:text-white cursor-pointer transition-colors"
            >
              <ChevronLeft size={16} />
            </button>
            <button
              type="button"
              onClick={() => stepMoment(1)}
              aria-label="Next moment"
              className="pointer-events-auto w-8 h-8 rounded-full bg-black/25 hover:bg-black/50 backdrop-blur-sm flex items-center justify-center text-white/80 hover:text-white cursor-pointer transition-colors"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        ) : null}

        {/* Bottom Overlay Content + Right Vertical Menu Rail */}
        <div className="relative z-20 px-4 pb-4 pt-3 space-y-2.5">
          {/* Floating Experience Overview Box — ONLY shown when the shiny glowing icon is clicked */}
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
                onClick={() => navigateContext({ type: "journey", id: linkedJourneyId })}
                className="w-full min-h-[38px] px-4 rounded-full bg-gradient-to-r from-[#690719] to-[#8C1129] hover:from-[#7A0B20] hover:to-[#9F1630] text-white text-[12.5px] font-semibold inline-flex items-center justify-center gap-1.5 shadow-sm cursor-pointer"
              >
                <span>View Full Journey</span>
                <ArrowRight size={14} />
              </button>
            </div>
          ) : null}

          {/* Inline Comment Drawer (when comment icon is clicked) */}
          {commentsOpen ? (
            <div className="mr-12 rounded-[18px] bg-[#120C0E]/90 backdrop-blur-md border border-white/15 p-3 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-semibold text-white">
                  Comments ({activeMoment.thread.length})
                </span>
                <button
                  type="button"
                  onClick={() => setCommentsOpen(false)}
                  aria-label="Close comments"
                  className="text-white/75 hover:text-white cursor-pointer"
                >
                  <X size={15} />
                </button>
              </div>
              <div className="max-h-28 overflow-y-auto space-y-1.5 text-[12px]">
                {activeMoment.thread.length === 0 ? (
                  <p className="text-white/65">No comments yet. Ask about routine order or texture.</p>
                ) : (
                  activeMoment.thread.map((c) => (
                    <p key={c.id} className="text-white/90 leading-snug">
                      <strong className="font-semibold text-white">{c.name}: </strong>
                      <span>{c.text}</span>
                    </p>
                  ))
                )}
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={commentDraft}
                  onChange={(e) => setCommentDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") sendComment();
                  }}
                  placeholder="Add a comment..."
                  className="flex-1 min-h-[36px] px-3 rounded-full bg-white/15 text-[12px] text-white placeholder:text-white/60 outline-none"
                />
                <button
                  type="button"
                  disabled={!commentDraft.trim()}
                  onClick={sendComment}
                  aria-label="Post comment"
                  className="w-9 h-9 rounded-full bg-[#7A0B20] hover:bg-[#8F122A] text-white flex items-center justify-center cursor-pointer disabled:opacity-45"
                >
                  <Send size={14} />
                </button>
              </div>
            </div>
          ) : null}

          {/* Main Lower Split: Creator Info + Pills (Left) & Vertical Action Menu (Right) */}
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
                      className="text-[14px] font-bold text-white hover:underline cursor-pointer truncate"
                    >
                      {activeMoment.name}
                    </button>
                    {activeMoment.verified ? (
                      <BadgeCheck
                        size={14}
                        className="text-white fill-[#690719] shrink-0"
                      />
                    ) : null}
                    <span className="text-[11px] font-medium text-white/80">
                      · Creator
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

              {/* Stacked Product & Journey Links */}
              <div className="flex flex-col items-start gap-2">
                {linkedProduct ? (
                  <button
                    type="button"
                    onClick={() =>
                      navigateContext({ type: "product", id: linkedProduct.id })
                    }
                    className="max-w-full rounded-full bg-white/95 dark:bg-[#160D10]/95 text-[#111111] dark:text-[#F5F3F2] border border-white/40 dark:border-[#2C2023] pl-1.5 pr-3 py-1 inline-flex items-center gap-2 shadow-sm hover:scale-[1.01] transition-transform cursor-pointer"
                  >
                    <SafeImage
                      src={linkedProduct.heroImageUrl}
                      alt={linkedProduct.name}
                      className="w-6 h-6 rounded-full object-cover shrink-0 bg-[#F9F8F7]"
                    />
                    <span className="text-[12px] font-semibold truncate max-w-[190px]">
                      {linkedProduct.name}
                    </span>
                    <ChevronRight size={14} className="text-[#6B6B6B] dark:text-[#A8A1A2] shrink-0" />
                  </button>
                ) : null}

                <button
                  type="button"
                  onClick={() =>
                    navigateContext({ type: "journey", id: linkedJourneyId })
                  }
                  className="max-w-full rounded-full bg-black/55 hover:bg-black/70 backdrop-blur-md text-white border border-white/25 px-3 py-1.5 inline-flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <Layers size={13} className="text-[#F0A0B0] shrink-0" />
                  <span className="text-[12px] font-medium truncate max-w-[190px]">
                    {journeyPillLabel}
                  </span>
                  <ChevronRight size={14} className="text-white/75 shrink-0" />
                </button>
              </div>
            </div>

            {/* Right-Hand Vertical Menu Rail */}
            <div className="flex flex-col items-center gap-4 shrink-0 pb-0.5">
              {/* 1. Shiny Glowing Experience Icon */}
              <button
                type="button"
                onClick={() => {
                  setExperienceOpen((v) => !v);
                  setCommentsOpen(false);
                }}
                aria-label="View creator experience overview"
                aria-expanded={experienceOpen}
                className="relative w-11 h-11 rounded-full flex items-center justify-center cursor-pointer group"
              >
                {/* Luminous glowing outer halo */}
                <span
                  aria-hidden="true"
                  className="unmask-shine-halo absolute inset-0 rounded-full bg-gradient-to-tr from-[#690719] via-[#C82348] to-[#FF8EA4] blur-[7px]"
                />
                {/* Crisp metallic/burgundy orb surface */}
                <span
                  className={`relative w-11 h-11 rounded-full flex items-center justify-center border transition-transform duration-150 group-hover:scale-105 ${
                    experienceOpen
                      ? "bg-[#9E1630] border-white text-white shadow-[0_0_18px_rgba(255,130,160,0.95)]"
                      : "bg-gradient-to-br from-[#9E1630] via-[#690719] to-[#430410] border-white/85 text-white shadow-[0_0_16px_rgba(232,90,122,0.85)]"
                  }`}
                >
                  <Sparkles size={20} className="unmask-shine-glint fill-white/30" />
                </span>
              </button>

              {/* 2. Heart (Like) */}
              <button
                type="button"
                onClick={() => toggleLikeMoment(activeMoment.id)}
                aria-label="Like moment"
                className="flex flex-col items-center gap-0.5 cursor-pointer"
              >
                <Heart
                  size={24}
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
                  setCommentsOpen((v) => !v);
                  setExperienceOpen(false);
                }}
                aria-label="Toggle comments"
                className="flex flex-col items-center gap-0.5 cursor-pointer"
              >
                <MessageCircle size={23} className="text-white" />
                <span className="text-[11px] font-semibold tabular-nums text-white">
                  {formatCompactCount(activeMoment.comments)}
                </span>
              </button>

              {/* 4. Bottom Three-Dot Menu — ONLY trigger that reveals Join Circle / Try Ritual / Add to Shelf */}
              <button
                type="button"
                onClick={() => setQuickActionsOpen((v) => !v)}
                aria-label="Toggle quick actions"
                aria-expanded={quickActionsOpen}
                className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                  quickActionsOpen
                    ? "bg-white text-[#111111]"
                    : "bg-black/30 hover:bg-black/50 text-white border border-white/20"
                }`}
              >
                <MoreHorizontal size={20} />
              </button>
            </div>
          </div>

          {/* 3 Bottom Quick Action Buttons — ONLY shown when the 3-dot button on the vertical rail is clicked */}
          {quickActionsOpen ? (
            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-white/15">
              <button
                type="button"
                onClick={() => toggleJoinCircle(linkedCircleId)}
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

              <button
                type="button"
                onClick={() => setRoute("ritual")}
                className="min-h-[38px] px-2 rounded-full bg-black/55 hover:bg-black/75 text-white border border-white/25 text-[11.5px] font-semibold inline-flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer transition-colors"
              >
                <Layers size={13} />
                <span className="truncate">Try Ritual</span>
              </button>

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
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

/* 5. CIRCLE DETAIL */
function CircleDetailView({ id }: { id: string }) {
  const circles = useUnmaskStore((s) => s.circles);
  const joinedCircles = useUnmaskStore((s) => s.joinedCircles);
  const toggleJoinCircle = useUnmaskStore((s) => s.toggleJoinCircle);
  const moments = useUnmaskStore((s) => s.moments);
  const questions = useUnmaskStore((s) => s.questions);
  const rituals = useUnmaskStore((s) => s.rituals);
  const ritualSessions = useUnmaskStore((s) => s.ritualSessions);
  const joinedSessions = useUnmaskStore((s) => s.joinedSessions);
  const joinRitualSession = useUnmaskStore((s) => s.joinRitualSession);
  const navigateContext = useUnmaskStore((s) => s.navigateContext);

  const circle = circles.find((c) => c.id === id);
  if (!circle) return <ContextHeader title="Circle not found" />;

  const joined = !!joinedCircles[circle.id];
  const circleMoments = moments.filter((m) => m.circleId === circle.id);
  const circleQuestions = questions.filter((q) => q.circleId === circle.id);
  const circleSessions = ritualSessions.filter((s) => s.circleId === circle.id);
  const sharedRitual = rituals.find((r) => r.id === circle.sharedRitualId);

  return (
    <div className="space-y-6">
      <ContextHeader
        title={circle.name}
        kicker={`Circle · ${circle.topic}`}
        rightSlot={
          <button
            type="button"
            onClick={() => toggleJoinCircle(circle.id)}
            className={`min-h-[40px] px-4 py-2 rounded-[10px] text-[13px] font-semibold cursor-pointer ${
              joined
                ? "bg-[#F9F8F7] dark:bg-[#1B1316] dark:hover:bg-[#241A1D] border border-[#E8E7E5] dark:border-[#2C2023] dark:text-[#F5F3F2]"
                : "bg-[#690719] dark:bg-[#7A0B20] dark:hover:bg-[#8F122A] text-white dark:text-[#F5F3F2]"
            }`}
          >
            {joined ? "Joined Circle" : "Join Circle"}
          </button>
        }
      />

      <div className="rounded-[20px] bg-[#F9F8F7] dark:bg-[#120C0E] border border-[#E8E7E5] dark:border-[#261C1F] p-5 space-y-3">
        <div className="flex items-center gap-3">
          <SafeImage
            src={circle.creatorAvatar}
            alt={circle.creatorName}
            className="w-12 h-12 rounded-full object-cover"
          />
          <div>
            <button
              type="button"
              onClick={() => navigateContext({ type: "creator", id: circle.creatorId })}
              className="text-[14px] font-semibold text-[#690719] dark:text-[#D1687A] hover:underline cursor-pointer"
            >
              Hosted by {circle.creatorName}
            </button>
            <p className="text-[12px] text-[#6B6B6B] dark:text-[#A8A1A2] tabular-nums">
              {formatCompactCount(circle.memberCount)} members · {circle.activeNowCount} active today
            </p>
          </div>
        </div>
        <p className="text-[15px] leading-relaxed">{circle.description}</p>
      </div>

      {circleSessions.length > 0 ? (
        <section className="space-y-3">
          <h3 className="text-[18px] font-semibold">Ritual Sessions</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {circleSessions.map((s) => (
              <RitualSessionCard
                key={s.id}
                session={s}
                joined={!!joinedSessions[s.id]}
                onJoin={() => joinRitualSession(s.id)}
              />
            ))}
          </div>
        </section>
      ) : null}

      {sharedRitual ? (
        <section className="space-y-3">
          <h3 className="text-[18px] font-semibold">Shared Circle Ritual</h3>
          <RitualCard
            ritual={sharedRitual}
            onSelect={() =>
              sharedRitual.journeyId &&
              navigateContext({ type: "journey", id: sharedRitual.journeyId })
            }
          />
        </section>
      ) : null}

      {circleMoments.length > 0 ? (
        <section className="space-y-3">
          <h3 className="text-[18px] font-semibold">Circle Moments</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {circleMoments.map((m) => (
              <MomentCard key={m.id} moment={m} />
            ))}
          </div>
        </section>
      ) : null}

      {circleQuestions.length > 0 ? (
        <section className="space-y-3">
          <h3 className="text-[18px] font-semibold">Questions in this Circle</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {circleQuestions.map((q) => (
              <QuestionCard key={q.id} question={q} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}

/* 6. CREATOR PROFILE */
function CreatorProfileView({ id }: { id: string }) {
  const creators = useUnmaskStore((s) => s.creators);
  const popContext = useUnmaskStore((s) => s.popContext);

  const creator = creators.find((c) => c.id === id);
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
  const rituals = useUnmaskStore((s) => s.rituals);
  const journeys = useUnmaskStore((s) => s.journeys);
  const navigateContext = useUnmaskStore((s) => s.navigateContext);
  const openMomentComposer = useUnmaskStore((s) => s.openMomentComposer);

  const myMoments = moments.filter((m) => m.isYours || m.creatorId === profile.id);
  const myRituals = rituals.filter((r) => r.creatorId === profile.id);
  const myJourneys = journeys.filter((j) => j.authorId === profile.id);

  const metrics = [
    { label: "People reached", value: "14,200" },
    { label: "Engaged people", value: "2,640" },
    { label: "Ritual participants", value: "87" },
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

      {/* Audience Insights (strictly inside Creator Studio, never on Home) */}
      <section className="space-y-3">
        <h2 className="text-[18px] font-semibold">Audience insights</h2>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {metrics.map((m) => (
            <div
              key={m.label}
              className="rounded-[16px] bg-[#F9F8F7] dark:bg-[#120C0E] border border-[#E8E7E5] dark:border-[#261C1F] p-4 space-y-1"
            >
              <p className="text-[12px] text-[#6B6B6B] dark:text-[#A8A1A2]">{m.label}</p>
              <p className="text-[24px] font-semibold tabular-nums text-[#111111] dark:text-[#F5F3F2]">
                {m.value}
              </p>
            </div>
          ))}
        </div>
        <p className="text-[13px] text-[#6B6B6B] dark:text-[#A8A1A2]">
          Most common audience skin context: Combination & oily skin in humid climates · Top product: Sunroom Daily SPF 50
        </p>
      </section>

      {/* Content & Rituals Summary */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-[16px] bg-[#FFFFFF] dark:bg-[#120C0E] border border-[#E8E7E5] dark:border-[#261C1F] p-4 space-y-1">
          <p className="text-[12px] text-[#6B6B6B] dark:text-[#A8A1A2]">Moments</p>
          <p className="text-[20px] font-semibold tabular-nums">{myMoments.length} published</p>
        </div>
        <div className="rounded-[16px] bg-[#FFFFFF] dark:bg-[#120C0E] border border-[#E8E7E5] dark:border-[#261C1F] p-4 space-y-1">
          <p className="text-[12px] text-[#6B6B6B] dark:text-[#A8A1A2]">Rituals</p>
          <p className="text-[20px] font-semibold tabular-nums">{myRituals.length} routines</p>
        </div>
        <div className="rounded-[16px] bg-[#FFFFFF] dark:bg-[#120C0E] border border-[#E8E7E5] dark:border-[#261C1F] p-4 space-y-1">
          <p className="text-[12px] text-[#6B6B6B] dark:text-[#A8A1A2]">Journeys</p>
          <p className="text-[20px] font-semibold tabular-nums">{myJourneys.length} timelines</p>
        </div>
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
            Attach verified products to your Moments and Rituals where commerce context is helpful.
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

  const toggleDomain = (domain: (typeof BEAUTY_DOMAINS)[number]) => {
    const exists = settings.contentDomains.includes(domain);
    const next = exists
      ? settings.contentDomains.filter((d) => d !== domain)
      : [...settings.contentDomains, domain];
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
              title: "Circle & Ritual Session updates",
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
            const active = settings.contentDomains.includes(domain);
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
    </div>
  );
}

export function ContextViewRenderer({ view }: { view: ContextView }) {
  switch (view.type) {
    case "product":
      return <ProductDetailView id={view.id} />;
    case "question":
      return <QuestionDetailView id={view.id} />;
    case "journey":
      return <JourneyDetailView id={view.id} />;
    case "moment":
      return <MomentDetailView key={view.id} id={view.id} />;
    case "circle":
      return <CircleDetailView id={view.id} />;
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
