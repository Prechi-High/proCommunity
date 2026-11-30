import { useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Bookmark,
  Check,
  CheckCircle2,
  Copy,
  MessageCircle,
  PackagePlus,
  Send,
  Share2,
  Star,
  Store,
  ThumbsUp,
} from "lucide-react";
import {
  BrandMuseBadge,
  CircleCard,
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
    <div className="flex items-center justify-between gap-3 pb-4 border-b border-[#E8E7E5] dark:border-[#65101B]">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={popContext}
          aria-label="Go back"
          className="min-w-[44px] min-h-[44px] -ml-2 rounded-full flex items-center justify-center text-[#111111] dark:text-[#F7F5F4] hover:bg-[#F9F8F7] dark:hover:bg-[#51010F] cursor-pointer shrink-0"
        >
          <ArrowLeft size={20} />
        </button>
        <div className="min-w-0">
          {kicker ? (
            <p className="text-[12px] font-semibold text-[#690719] dark:text-[#E78796] truncate">
              {kicker}
            </p>
          ) : null}
          <h1 className="text-[20px] sm:text-[22px] font-semibold tracking-tight text-[#111111] dark:text-[#F7F5F4] truncate">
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
            className="min-w-[44px] min-h-[44px] rounded-[10px] border border-[#E8E7E5] dark:border-[#65101B] flex items-center justify-center cursor-pointer"
          >
            <Bookmark
              size={18}
              className={
                saved
                  ? "fill-[#690719] text-[#690719] dark:fill-[#E78796] dark:text-[#E78796]"
                  : "text-[#6B6B6B] dark:text-[#AAA4A5]"
              }
            />
          </button>
        }
      />

      {/* Product Identity Split */}
      <div className="grid grid-cols-1 md:grid-cols-[280px_minmax(0,1fr)] gap-6 items-start">
        <div className="aspect-square rounded-[20px] overflow-hidden bg-[#F9F8F7] dark:bg-[#51010F] border border-[#E8E7E5] dark:border-[#65101B]">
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
              className="text-[13px] font-semibold text-[#690719] dark:text-[#E78796] hover:underline cursor-pointer"
            >
              {product.brand} · View Brand Profile
            </button>
            <h2 className="text-[24px] sm:text-[28px] font-semibold leading-tight text-[#111111] dark:text-[#F7F5F4]">
              {product.name}
            </h2>
            <p className="text-[15px] leading-relaxed text-[#6B6B6B] dark:text-[#AAA4A5]">
              {product.description}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-[13px] text-[#111111] dark:text-[#F7F5F4] tabular-nums">
            <span className="inline-flex items-center gap-1 font-semibold">
              <Star size={14} className="fill-[#690719] text-[#690719] dark:fill-[#E78796] dark:text-[#E78796]" />
              {product.rating.toFixed(1)} ({product.ratingCount.toLocaleString()})
            </span>
            <span className="text-[#6B6B6B] dark:text-[#AAA4A5]">
              {product.activeUsersCount} actively using
            </span>
            <span className="text-[#6B6B6B] dark:text-[#AAA4A5]">
              {productJourneys.length} Journeys · {productQuestions.length} Questions
            </span>
          </div>

          <div className="flex flex-wrap gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => openAddShelfModal(product.id)}
              className="min-h-[44px] px-5 py-2.5 rounded-[12px] bg-[#690719] dark:bg-[#C65767] text-white dark:text-[#40010B] text-[14px] font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <PackagePlus size={17} />
              <span>{onShelf ? "Update on Shelf" : "Add to Shelf"}</span>
            </button>

            <button
              type="button"
              onClick={() => openAskModal(product.id)}
              className="min-h-[44px] px-4 py-2.5 rounded-[12px] bg-[#F9F8F7] dark:bg-[#51010F] border border-[#E8E7E5] dark:border-[#65101B] text-[14px] font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <MessageCircle size={17} />
              <span>Ask Community</span>
            </button>
          </div>
        </div>
      </div>

      {/* Product Sub-Tabs */}
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar border-b border-[#E8E7E5] dark:border-[#65101B] pb-3">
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
                ? "bg-[#690719] dark:bg-[#C65767] text-white dark:text-[#40010B]"
                : "bg-[#F9F8F7] dark:bg-[#51010F] text-[#6B6B6B] dark:text-[#AAA4A5]"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "know" ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="rounded-[20px] bg-[#F9F8F7] dark:bg-[#51010F] border border-[#E8E7E5] dark:border-[#65101B] p-5 space-y-3">
            <h3 className="text-[14px] font-semibold text-[#111111] dark:text-[#F7F5F4]">
              Observed community evidence
            </h3>
            <ul className="space-y-2.5">
              {product.claimsSummary.map((c) => (
                <li key={c} className="flex items-start gap-2.5 text-[14px] leading-relaxed">
                  <CheckCircle2
                    size={16}
                    className="text-[#690719] dark:text-[#E78796] shrink-0 mt-0.5"
                  />
                  <span>{c}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-[20px] bg-[#F9F8F7] dark:bg-[#51010F] border border-[#E8E7E5] dark:border-[#65101B] p-5 space-y-3">
            <h3 className="text-[14px] font-semibold text-[#111111] dark:text-[#F7F5F4]">
              What to watch for
            </h3>
            <ul className="space-y-2.5">
              {product.watchFor.map((w) => (
                <li key={w} className="flex items-start gap-2.5 text-[14px] leading-relaxed">
                  <AlertTriangle
                    size={16}
                    className="text-[#801126] dark:text-[#E78796] shrink-0 mt-0.5"
                  />
                  <span>{w}</span>
                </li>
              ))}
            </ul>
            <div className="pt-3 border-t border-[#E8E7E5] dark:border-[#65101B]">
              <p className="text-[12px] font-semibold text-[#6B6B6B] dark:text-[#AAA4A5] mb-1">
                Key ingredients
              </p>
              <p className="text-[14px] text-[#111111] dark:text-[#F7F5F4]">
                {product.keyIngredients.join(" · ")}
              </p>
            </div>
          </div>

          {productRituals.length > 0 ? (
            <div className="md:col-span-2 space-y-3">
              <h3 className="text-[16px] font-semibold text-[#111111] dark:text-[#F7F5F4]">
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
                    className="rounded-[18px] bg-[#F9F8F7] dark:bg-[#51010F] border border-[#E8E7E5] dark:border-[#65101B] p-4 space-y-2"
                  >
                    <p className="text-[12px] text-[#6B6B6B] dark:text-[#AAA4A5]">
                      {exp.author} · {exp.skinType} skin · {exp.duration} · {exp.frequency}
                    </p>
                    <h4 className="text-[16px] font-semibold">{exp.title}</h4>
                    <p className="text-[14px] leading-relaxed text-[#111111]/85 dark:text-[#F7F5F4]/85">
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
          <p className="text-[13px] text-[#6B6B6B] dark:text-[#AAA4A5]">
            Unmask separates lived community evidence from retail listings. Verify batch codes and cap seals on arrival.
          </p>
          {product.whereToBuy.map((store) => (
            <div
              key={store.store}
              className="rounded-[16px] bg-[#F9F8F7] dark:bg-[#51010F] border border-[#E8E7E5] dark:border-[#65101B] p-4 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3">
                <Store size={18} className="text-[#690719] dark:text-[#E78796]" />
                <div>
                  <p className="text-[15px] font-semibold">{store.store}</p>
                  <p className="text-[12px] text-[#6B6B6B] dark:text-[#AAA4A5]">
                    {store.note}
                  </p>
                </div>
              </div>
              <span className="text-[12px] font-medium text-[#690719] dark:text-[#E78796]">
                Authorized
              </span>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/* 2. QUESTION DETAIL (Question -> Experience -> Evidence -> Confidence) */
function QuestionDetailView({ id }: { id: string }) {
  const [replyText, setReplyText] = useState("");
  const [duration, setDuration] = useState("4 weeks");
  const [attachedJourneyId, setAttachedJourneyId] = useState<string>("");
  const [sortHelpful, setSortHelpful] = useState(true);

  const questions = useUnmaskStore((s) => s.questions);
  const journeys = useUnmaskStore((s) => s.journeys);
  const profile = useUnmaskStore((s) => s.profile);
  const helpfulAnswers = useUnmaskStore((s) => s.helpfulAnswers);
  const addAnswer = useUnmaskStore((s) => s.addAnswer);
  const toggleHelpfulAnswer = useUnmaskStore((s) => s.toggleHelpfulAnswer);
  const navigateContext = useUnmaskStore((s) => s.navigateContext);

  const question = questions.find((q) => q.id === id);
  if (!question) {
    return (
      <div className="space-y-6">
        <ContextHeader title="Question not found" />
      </div>
    );
  }

  const myJourneys = journeys.filter((j) => j.authorId === profile.id);
  const sortedAnswers = [...question.answers].sort((a, b) =>
    sortHelpful ? b.helpfulCount - a.helpfulCount : 0,
  );

  const handleSend = () => {
    if (replyText.trim().length < 2) return;
    addAnswer({
      questionId: question.id,
      body: replyText,
      duration,
      context: `${profile.skinType} skin`,
      attachedJourneyId: attachedJourneyId || undefined,
    });
    setReplyText("");
    setAttachedJourneyId("");
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <ContextHeader title="Question" kicker={question.category} />

      <section className="space-y-3">
        <h2 className="text-[24px] sm:text-[28px] font-semibold leading-snug text-[#111111] dark:text-[#F7F5F4]">
          {question.title}
        </h2>
        <p className="text-[15px] leading-relaxed text-[#111111]/85 dark:text-[#F7F5F4]/85">
          {question.body}
        </p>
        <p className="text-[13px] text-[#6B6B6B] dark:text-[#AAA4A5]">
          Asked by {question.author} · {question.createdAt}
          {question.skinType ? ` · ${question.skinType} skin` : ""}
          {question.context ? ` · ${question.context}` : ""}
        </p>

        {question.productId && question.productName ? (
          <button
            type="button"
            onClick={() =>
              navigateContext({ type: "product", id: question.productId! })
            }
            className="w-full rounded-[16px] bg-[#F9F8F7] dark:bg-[#51010F] border border-[#E8E7E5] dark:border-[#65101B] p-3.5 flex items-center gap-3.5 text-left cursor-pointer hover:border-[#690719]/40"
          >
            {question.productImage ? (
              <SafeImage
                src={question.productImage}
                alt={question.productName}
                className="w-14 h-14 rounded-[10px] object-cover shrink-0"
              />
            ) : null}
            <div className="flex-1 min-w-0">
              <p className="text-[15px] font-semibold truncate">{question.productName}</p>
              <p className="text-[12px] text-[#6B6B6B] dark:text-[#AAA4A5]">
                {question.productBrand}
              </p>
            </div>
            <span className="text-[13px] font-semibold text-[#690719] dark:text-[#E78796] whitespace-nowrap">
              View product
            </span>
          </button>
        ) : null}
      </section>

      {/* Answer with Journey Evidence Composer */}
      <section className="rounded-[20px] bg-[#F9F8F7] dark:bg-[#51010F] border border-[#E8E7E5] dark:border-[#65101B] p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-[15px] font-semibold">Share lived experience</h3>
          <div className="flex items-center gap-2 flex-wrap">
            <select
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
              className="min-h-[36px] px-3 rounded-[8px] bg-[#FFFFFF] dark:bg-[#40010B] border border-[#E8E7E5] dark:border-[#65101B] text-[12px] font-medium"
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
                className="min-h-[36px] px-3 rounded-[8px] bg-[#FFFFFF] dark:bg-[#40010B] border border-[#E8E7E5] dark:border-[#65101B] text-[12px] font-medium max-w-[220px]"
              >
                <option value="">Attach Journey evidence (optional)</option>
                {myJourneys.map((j) => (
                  <option key={j.id} value={j.id}>
                    Journey: {j.title}
                  </option>
                ))}
              </select>
            ) : null}
          </div>
        </div>

        <textarea
          rows={3}
          value={replyText}
          onChange={(e) => setReplyText(e.target.value)}
          placeholder="What actually happened when you used it?"
          className="w-full rounded-[12px] p-3 text-[14px] bg-[#FFFFFF] dark:bg-[#40010B] border border-[#E8E7E5] dark:border-[#65101B] outline-none resize-none"
        />

        <div className="flex justify-end">
          <button
            type="button"
            disabled={replyText.trim().length < 2}
            onClick={handleSend}
            className="min-h-[44px] px-5 py-2 rounded-[10px] bg-[#690719] dark:bg-[#C65767] text-white dark:text-[#40010B] text-[13px] font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-45"
          >
            <Send size={15} />
            <span>Post answer</span>
          </button>
        </div>
      </section>

      {/* Answers */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-[18px] font-semibold tabular-nums">
            Answers ({sortedAnswers.length})
          </h3>
          <button
            type="button"
            onClick={() => setSortHelpful((v) => !v)}
            className="min-h-[36px] px-3 py-1.5 rounded-[8px] bg-[#F9F8F7] dark:bg-[#51010F] text-[12px] font-medium cursor-pointer"
          >
            {sortHelpful ? "Sorted: Most helpful" : "Sorted: Newest"}
          </button>
        </div>

        <div className="space-y-3">
          {sortedAnswers.map((ans) => {
            const voted = !!helpfulAnswers[ans.id];
            return (
              <article
                key={ans.id}
                className="rounded-[18px] bg-[#FFFFFF] dark:bg-[#51010F] border border-[#E8E7E5] dark:border-[#65101B] p-4 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[14px] font-semibold">{ans.author}</span>
                      {ans.isBrand ? <OfficialBrandIndicator /> : null}
                    </div>
                    <p className="text-[12px] text-[#6B6B6B] dark:text-[#AAA4A5]">
                      {[ans.duration, ans.context, ans.createdAt]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => toggleHelpfulAnswer(ans.id, question.id)}
                    className={`min-h-[38px] px-3 py-1.5 rounded-[10px] text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer tabular-nums ${
                      voted
                        ? "bg-[#690719] dark:bg-[#C65767] text-white dark:text-[#40010B]"
                        : "bg-[#F9F8F7] dark:bg-[#5E0716] text-[#111111] dark:text-[#F7F5F4]"
                    }`}
                  >
                    <ThumbsUp size={13} />
                    <span>Helpful ({ans.helpfulCount})</span>
                  </button>
                </div>

                <p className="text-[15px] leading-relaxed text-[#111111]/90 dark:text-[#F7F5F4]/90">
                  {ans.body}
                </p>

                {ans.attachedJourneyId ? (
                  <button
                    type="button"
                    onClick={() =>
                      navigateContext({ type: "journey", id: ans.attachedJourneyId! })
                    }
                    className="min-h-[38px] px-3 py-1.5 rounded-[10px] bg-[#F9F8F7] dark:bg-[#5E0716] border border-[#E8E7E5] dark:border-[#65101B] text-[12px] font-semibold text-[#690719] dark:text-[#E78796] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <span>Inspect Journey evidence: {ans.attachedJourneyTitle}</span>
                  </button>
                ) : null}
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}

/* 3. JOURNEY DETAIL */
function JourneyDetailView({ id }: { id: string }) {
  const [label, setLabel] = useState("Week 8");
  const [status, setStatus] = useState("Progress check-in");
  const [note, setNote] = useState("");

  const journeys = useUnmaskStore((s) => s.journeys);
  const profile = useUnmaskStore((s) => s.profile);
  const addJourneyMilestone = useUnmaskStore((s) => s.addJourneyMilestone);
  const toggleJourneyVisibility = useUnmaskStore((s) => s.toggleJourneyVisibility);
  const navigateContext = useUnmaskStore((s) => s.navigateContext);

  const journey = journeys.find((j) => j.id === id);
  if (!journey) {
    return <ContextHeader title="Journey not found" />;
  }

  const isOwner = journey.authorId === profile.id;

  return (
    <div className="space-y-6 max-w-3xl">
      <ContextHeader title={journey.title} kicker={`Journey · ${journey.usageDuration}`} />

      <div className="rounded-[20px] bg-[#F9F8F7] dark:bg-[#51010F] border border-[#E8E7E5] dark:border-[#65101B] p-5 flex flex-col sm:flex-row sm:items-center gap-4">
        <SafeImage
          src={journey.image}
          alt={journey.productName}
          className="w-20 h-20 rounded-[14px] object-cover shrink-0"
        />
        <div className="flex-1 min-w-0 space-y-1">
          <button
            type="button"
            onClick={() => navigateContext({ type: "product", id: journey.productId })}
            className="text-[13px] font-semibold text-[#690719] dark:text-[#E78796] hover:underline cursor-pointer"
          >
            {journey.brand} — {journey.productName}
          </button>
          <p className="text-[14px] text-[#111111] dark:text-[#F7F5F4]">{journey.note}</p>
          <p className="text-[12px] text-[#6B6B6B] dark:text-[#AAA4A5]">
            By {journey.authorName} · {journey.skinType} skin · {journey.frequency} ·{" "}
            {journey.visibility === "public" ? "Public evidence" : "Private"}
          </p>
        </div>

        {isOwner ? (
          <button
            type="button"
            onClick={() => toggleJourneyVisibility(journey.id)}
            className="min-h-[40px] px-3.5 py-2 rounded-[10px] bg-[#FFFFFF] dark:bg-[#40010B] border border-[#E8E7E5] dark:border-[#65101B] text-[12px] font-semibold whitespace-nowrap cursor-pointer"
          >
            {journey.visibility === "public" ? "Make private" : "Share publicly"}
          </button>
        ) : null}
      </div>

      {/* Timeline */}
      <section className="rounded-[20px] bg-[#FFFFFF] dark:bg-[#51010F] border border-[#E8E7E5] dark:border-[#65101B] p-5 space-y-4">
        <h3 className="text-[16px] font-semibold">Timeline evidence</h3>
        <JourneyTimeline milestones={journey.milestones} />

        {isOwner ? (
          <div className="pt-4 border-t border-[#E8E7E5] dark:border-[#65101B] space-y-3">
            <h4 className="text-[14px] font-semibold">Log new update</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="Week 8"
                className="min-h-[42px] px-3 rounded-[10px] bg-[#F9F8F7] dark:bg-[#40010B] border border-[#E8E7E5] dark:border-[#65101B] text-[13px]"
              />
              <input
                type="text"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                placeholder="Status (e.g. Settling)"
                className="min-h-[42px] px-3 rounded-[10px] bg-[#F9F8F7] dark:bg-[#40010B] border border-[#E8E7E5] dark:border-[#65101B] text-[13px]"
              />
            </div>
            <textarea
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="What changed since your last check-in?"
              className="w-full rounded-[10px] p-3 bg-[#F9F8F7] dark:bg-[#40010B] border border-[#E8E7E5] dark:border-[#65101B] text-[14px] resize-none outline-none"
            />
            <button
              type="button"
              disabled={!note.trim()}
              onClick={() => {
                addJourneyMilestone(journey.id, label, note.trim(), status);
                setNote("");
              }}
              className="min-h-[44px] px-5 py-2 rounded-[10px] bg-[#690719] dark:bg-[#C65767] text-white dark:text-[#40010B] text-[13px] font-semibold cursor-pointer disabled:opacity-45"
            >
              Add timeline entry
            </button>
          </div>
        ) : null}
      </section>
    </div>
  );
}

/* 4. MOMENT DETAIL */
function MomentDetailView({ id }: { id: string }) {
  const [commentDraft, setCommentDraft] = useState("");
  const moments = useUnmaskStore((s) => s.moments);
  const addMomentComment = useUnmaskStore((s) => s.addMomentComment);

  const moment = moments.find((m) => m.id === id);
  if (!moment) return <ContextHeader title="Moment not found" />;

  const send = () => {
    if (!commentDraft.trim()) return;
    addMomentComment(moment.id, commentDraft);
    setCommentDraft("");
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <ContextHeader title={`${moment.name}'s Moment`} kicker={moment.momentBeat} />

      <MomentCard moment={moment} />

      <section className="rounded-[20px] bg-[#FFFFFF] dark:bg-[#51010F] border border-[#E8E7E5] dark:border-[#65101B] p-5 space-y-4">
        <h3 className="text-[16px] font-semibold tabular-nums">
          Conversation ({moment.thread.length})
        </h3>

        <div className="space-y-3">
          {moment.thread.length === 0 ? (
            <p className="text-[14px] text-[#6B6B6B] dark:text-[#AAA4A5]">
              No replies yet. Start the product conversation below.
            </p>
          ) : (
            moment.thread.map((c) => (
              <div
                key={c.id}
                className="rounded-[14px] bg-[#F9F8F7] dark:bg-[#5E0716] p-3.5 space-y-1"
              >
                <div className="flex items-center justify-between text-[12px]">
                  <span className="font-semibold">{c.name}</span>
                  <span className="text-[#6B6B6B] dark:text-[#AAA4A5]">{c.createdAt}</span>
                </div>
                <p className="text-[14px] leading-relaxed">{c.text}</p>
              </div>
            ))
          )}
        </div>

        <div className="flex items-center gap-2 pt-2 border-t border-[#E8E7E5] dark:border-[#65101B]">
          <input
            type="text"
            value={commentDraft}
            onChange={(e) => setCommentDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") send();
            }}
            placeholder="Ask about skin context or share yours..."
            className="flex-1 min-h-[44px] px-4 rounded-[12px] bg-[#F9F8F7] dark:bg-[#40010B] border border-[#E8E7E5] dark:border-[#65101B] text-[14px] outline-none"
          />
          <button
            type="button"
            disabled={!commentDraft.trim()}
            onClick={send}
            className="min-h-[44px] min-w-[44px] rounded-[12px] bg-[#690719] dark:bg-[#C65767] text-white dark:text-[#40010B] flex items-center justify-center cursor-pointer disabled:opacity-45"
          >
            <Send size={16} />
          </button>
        </div>
      </section>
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
                ? "bg-[#F9F8F7] dark:bg-[#51010F] border border-[#E8E7E5] dark:border-[#65101B]"
                : "bg-[#690719] dark:bg-[#C65767] text-white dark:text-[#40010B]"
            }`}
          >
            {joined ? "Joined Circle" : "Join Circle"}
          </button>
        }
      />

      <div className="rounded-[20px] bg-[#F9F8F7] dark:bg-[#51010F] border border-[#E8E7E5] dark:border-[#65101B] p-5 space-y-3">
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
              className="text-[14px] font-semibold text-[#690719] dark:text-[#E78796] hover:underline cursor-pointer"
            >
              Hosted by {circle.creatorName}
            </button>
            <p className="text-[12px] text-[#6B6B6B] dark:text-[#AAA4A5] tabular-nums">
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
  const followedCreators = useUnmaskStore((s) => s.followedCreators);
  const toggleFollowCreator = useUnmaskStore((s) => s.toggleFollowCreator);
  const moments = useUnmaskStore((s) => s.moments);
  const rituals = useUnmaskStore((s) => s.rituals);
  const journeys = useUnmaskStore((s) => s.journeys);
  const circles = useUnmaskStore((s) => s.circles);
  const joinedCircles = useUnmaskStore((s) => s.joinedCircles);
  const toggleJoinCircle = useUnmaskStore((s) => s.toggleJoinCircle);
  const navigateContext = useUnmaskStore((s) => s.navigateContext);

  const creator = creators.find((c) => c.id === id);
  if (!creator) return <ContextHeader title="Creator not found" />;

  const following = !!followedCreators[creator.id];
  const creatorMoments = moments.filter((m) => m.creatorId === creator.id);
  const creatorRituals = rituals.filter((r) => r.creatorId === creator.id);
  const creatorJourneys = journeys.filter((j) => j.authorId === creator.id);
  const creatorCircles = circles.filter((c) => creator.circleIds.includes(c.id));

  return (
    <div className="space-y-6">
      <ContextHeader
        title={creator.name}
        kicker={`@${creator.handle}`}
        rightSlot={
          <button
            type="button"
            onClick={() => toggleFollowCreator(creator.id)}
            className={`min-h-[40px] px-4 py-2 rounded-[10px] text-[13px] font-semibold cursor-pointer ${
              following
                ? "bg-[#F9F8F7] dark:bg-[#51010F] border border-[#E8E7E5] dark:border-[#65101B]"
                : "bg-[#690719] dark:bg-[#C65767] text-white dark:text-[#40010B]"
            }`}
          >
            {following ? "Following" : "Follow"}
          </button>
        }
      />

      <div className="rounded-[20px] bg-[#F9F8F7] dark:bg-[#51010F] border border-[#E8E7E5] dark:border-[#65101B] p-5 space-y-3">
        <div className="flex items-center gap-4">
          <SafeImage
            src={creator.avatar}
            alt={creator.name}
            className="w-18 h-18 rounded-full object-cover shrink-0 border-2 border-[#690719] dark:border-[#E78796]"
          />
          <div className="space-y-1">
            <h2 className="text-[20px] font-semibold">{creator.name}</h2>
            <p className="text-[13px] text-[#6B6B6B] dark:text-[#AAA4A5]">
              {creator.skinContext} · {creator.location}
            </p>
            {/* Brand Muse ONLY appears when relationship exists (§14) */}
            {creator.brandMusePartner ? (
              <BrandMuseBadge
                brandName={creator.brandMusePartner.brandName}
                roleTitle={creator.brandMusePartner.roleTitle}
                onClick={() =>
                  navigateContext({
                    type: "brand",
                    id: creator.brandMusePartner!.brandId,
                  })
                }
              />
            ) : null}
          </div>
        </div>
        <p className="text-[15px] leading-relaxed">{creator.headline}</p>
      </div>

      {creatorCircles.length > 0 ? (
        <section className="space-y-3">
          <h3 className="text-[18px] font-semibold">Circles</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {creatorCircles.map((circle) => (
              <CircleCard
                key={circle.id}
                circle={circle}
                joined={!!joinedCircles[circle.id]}
                onOpen={() => navigateContext({ type: "circle", id: circle.id })}
                onToggleJoin={() => toggleJoinCircle(circle.id)}
              />
            ))}
          </div>
        </section>
      ) : null}

      {creatorJourneys.length > 0 ? (
        <section className="space-y-3">
          <h3 className="text-[18px] font-semibold">Published Journeys</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {creatorJourneys.map((j) => (
              <JourneyCard
                key={j.id}
                journey={j}
                onSelect={() => navigateContext({ type: "journey", id: j.id })}
              />
            ))}
          </div>
        </section>
      ) : null}

      {creatorRituals.length > 0 ? (
        <section className="space-y-3">
          <h3 className="text-[18px] font-semibold">Rituals</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {creatorRituals.map((r) => (
              <RitualCard
                key={r.id}
                ritual={r}
                onSelect={() =>
                  r.journeyId && navigateContext({ type: "journey", id: r.journeyId })
                }
              />
            ))}
          </div>
        </section>
      ) : null}

      {creatorMoments.length > 0 ? (
        <section className="space-y-3">
          <h3 className="text-[18px] font-semibold">Moments</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {creatorMoments.map((m) => (
              <MomentCard key={m.id} moment={m} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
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
            className="min-h-[40px] px-4 py-2 rounded-[10px] bg-[#690719] dark:bg-[#C65767] text-white dark:text-[#40010B] text-[13px] font-semibold cursor-pointer"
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
              className="rounded-[16px] bg-[#F9F8F7] dark:bg-[#51010F] border border-[#E8E7E5] dark:border-[#65101B] p-4 space-y-1"
            >
              <p className="text-[12px] text-[#6B6B6B] dark:text-[#AAA4A5]">{m.label}</p>
              <p className="text-[24px] font-semibold tabular-nums text-[#111111] dark:text-[#F7F5F4]">
                {m.value}
              </p>
            </div>
          ))}
        </div>
        <p className="text-[13px] text-[#6B6B6B] dark:text-[#AAA4A5]">
          Most common audience skin context: Combination & oily skin in humid climates · Top product: Sunroom Daily SPF 50
        </p>
      </section>

      {/* Content & Rituals Summary */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-[16px] bg-[#FFFFFF] dark:bg-[#51010F] border border-[#E8E7E5] dark:border-[#65101B] p-4 space-y-1">
          <p className="text-[12px] text-[#6B6B6B] dark:text-[#AAA4A5]">Moments</p>
          <p className="text-[20px] font-semibold tabular-nums">{myMoments.length} published</p>
        </div>
        <div className="rounded-[16px] bg-[#FFFFFF] dark:bg-[#51010F] border border-[#E8E7E5] dark:border-[#65101B] p-4 space-y-1">
          <p className="text-[12px] text-[#6B6B6B] dark:text-[#AAA4A5]">Rituals</p>
          <p className="text-[20px] font-semibold tabular-nums">{myRituals.length} routines</p>
        </div>
        <div className="rounded-[16px] bg-[#FFFFFF] dark:bg-[#51010F] border border-[#E8E7E5] dark:border-[#65101B] p-4 space-y-1">
          <p className="text-[12px] text-[#6B6B6B] dark:text-[#AAA4A5]">Journeys</p>
          <p className="text-[20px] font-semibold tabular-nums">{myJourneys.length} timelines</p>
        </div>
      </section>

      {/* Brand Relationships & Onboarding Link */}
      <section className="rounded-[20px] bg-[#F9F8F7] dark:bg-[#51010F] border border-[#E8E7E5] dark:border-[#65101B] p-5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <h2 className="text-[16px] font-semibold">Brand relationships & onboarding</h2>
            <p className="text-[13px] text-[#6B6B6B] dark:text-[#AAA4A5]">
              Send a claim link to invite a brand to answer community questions officially.
            </p>
          </div>
          <button
            type="button"
            onClick={handleCopyInvite}
            className="min-h-[42px] px-4 py-2 rounded-[10px] bg-[#FFFFFF] dark:bg-[#40010B] border border-[#E8E7E5] dark:border-[#65101B] text-[13px] font-semibold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
          >
            {copiedInvite ? <Check size={15} /> : <Copy size={15} />}
            <span>{copiedInvite ? "Invite link copied" : "Copy brand claim link"}</span>
          </button>
        </div>

        {profile.brandMusePartner ? (
          <div className="pt-3 border-t border-[#E8E7E5] dark:border-[#65101B] flex items-center justify-between">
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
          <p className="text-[13px] text-[#6B6B6B] dark:text-[#AAA4A5]">
            Attach verified products to your Moments and Rituals where commerce context is helpful.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {AFFILIATE_PRODUCTS.map((aff) => (
            <div
              key={aff.id}
              onClick={() => navigateContext({ type: "product", id: aff.productId })}
              className="rounded-[18px] bg-[#FFFFFF] dark:bg-[#51010F] border border-[#E8E7E5] dark:border-[#65101B] p-4 flex items-center gap-3.5 cursor-pointer hover:border-[#690719]/35"
            >
              <SafeImage
                src={aff.image}
                alt={aff.productName}
                className="w-16 h-16 rounded-[12px] object-cover shrink-0"
              />
              <div className="flex-1 min-w-0 space-y-0.5">
                <p className="text-[15px] font-semibold truncate">{aff.productName}</p>
                <p className="text-[12px] text-[#690719] dark:text-[#E78796] font-medium">
                  {aff.commissionLabel} · {aff.sellerContext}
                </p>
                <p className="text-[12px] text-[#6B6B6B] dark:text-[#AAA4A5] tabular-nums">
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
              className="min-h-[40px] px-3.5 py-2 rounded-[10px] border border-[#E8E7E5] dark:border-[#65101B] text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Share2 size={14} />
              <span>{sharedClaim ? "Claim link copied" : "Invite brand to claim"}</span>
            </button>
          ) : null
        }
      />

      <div className="rounded-[20px] bg-[#F9F8F7] dark:bg-[#51010F] border border-[#E8E7E5] dark:border-[#65101B] p-5 space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h2 className="text-[22px] font-semibold">{brand.name}</h2>
          {brand.claimed ? <OfficialBrandIndicator label="Claimed & Accountable" /> : null}
        </div>
        <p className="text-[15px] leading-relaxed">{brand.tagline}</p>
        <p className="text-[13px] text-[#6B6B6B] dark:text-[#AAA4A5] tabular-nums">
          {brand.questionsAnsweredCount} community questions answered · {brand.responseRateLabel}
        </p>
        <p className="text-[14px] text-[#111111]/85 dark:text-[#F7F5F4]/85 pt-2 border-t border-[#E8E7E5] dark:border-[#65101B]">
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
                className="rounded-[18px] bg-[#FFFFFF] dark:bg-[#51010F] border border-[#E8E7E5] dark:border-[#65101B] p-4 flex items-center gap-3 cursor-pointer"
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
      <section className="rounded-[20px] bg-[#FFFFFF] dark:bg-[#51010F] border border-[#E8E7E5] dark:border-[#65101B] p-5 space-y-3">
        <h2 className="text-[16px] font-semibold">Appearance</h2>
        <p className="text-[13px] text-[#6B6B6B] dark:text-[#AAA4A5]">
          Light is default. Dark mode shifts to near-black burgundy.
        </p>
        <div className="inline-flex p-1 rounded-[12px] bg-[#F9F8F7] dark:bg-[#40010B] border border-[#E8E7E5] dark:border-[#65101B]">
          {(
            [
              ["light", "Light"],
              ["dark", "Burgundy Dark"],
            ] as const
          ).map(([mode, label]) => (
            <button
              key={mode}
              type="button"
              onClick={() => setThemeMode(mode)}
              className={`min-h-[40px] px-4 py-2 rounded-[9px] text-[13px] font-semibold cursor-pointer ${
                themeMode === mode
                  ? "bg-[#690719] dark:bg-[#C65767] text-white dark:text-[#40010B]"
                  : "text-[#6B6B6B] dark:text-[#AAA4A5]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </section>

      {/* Notifications & Privacy & Accessibility */}
      <section className="rounded-[20px] bg-[#FFFFFF] dark:bg-[#51010F] border border-[#E8E7E5] dark:border-[#65101B] divide-y divide-[#E8E7E5] dark:divide-[#65101B]">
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
              <p className="text-[13px] text-[#6B6B6B] dark:text-[#AAA4A5]">{row.detail}</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={row.value}
              onClick={() => updateSettings({ [row.key]: !row.value })}
              className={`min-w-[52px] h-8 px-1 rounded-full flex items-center cursor-pointer transition-colors ${
                row.value
                  ? "bg-[#690719] dark:bg-[#C65767] justify-end"
                  : "bg-[#E8E7E5] dark:bg-[#40010B] justify-start"
              }`}
            >
              <span className="w-6 h-6 rounded-full bg-white dark:bg-[#F7F5F4]" />
            </button>
          </div>
        ))}

        <div className="p-4 flex items-center justify-between gap-4">
          <div>
            <p className="text-[15px] font-semibold">Creator Studio mode</p>
            <p className="text-[13px] text-[#6B6B6B] dark:text-[#AAA4A5]">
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
                ? "bg-[#690719] dark:bg-[#C65767] justify-end"
                : "bg-[#E8E7E5] dark:bg-[#40010B] justify-start"
            }`}
          >
            <span className="w-6 h-6 rounded-full bg-white dark:bg-[#F7F5F4]" />
          </button>
        </div>
      </section>

      {/* Content Preferences */}
      <section className="rounded-[20px] bg-[#FFFFFF] dark:bg-[#51010F] border border-[#E8E7E5] dark:border-[#65101B] p-5 space-y-3">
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
                    ? "bg-[#690719] dark:bg-[#C65767] text-white dark:text-[#40010B]"
                    : "bg-[#F9F8F7] dark:bg-[#40010B] border border-[#E8E7E5] dark:border-[#65101B] text-[#6B6B6B] dark:text-[#AAA4A5]"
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
      return <MomentDetailView id={view.id} />;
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
