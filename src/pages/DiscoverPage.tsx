import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  BadgeCheck,
  ChevronRight,
  Clock,
  Droplet,
  Flame,
  Flower2,
  HelpCircle,
  Layers,
  Package,
  Scan,
  Search,
  Sparkles,
  Star,
  Tag,
  TrendingUp,
  Users,
  Wind,
  X,
} from "lucide-react";
import {
  BrandCard,
  CircleCard,
  EmptyState,
  JourneyCard,
  QuestionCard,
  RitualCard,
  SafeImage,
  formatCompactCount,
} from "@/components/ui/Primitives";
import {
  CATALOG_PRODUCTS,
  DISCOVER_HERO_SLIDES,
  DISCOVER_TOPIC_CARDS,
  DISCOVER_TRENDING_CARDS,
} from "@/data/mockData";
import { searchProducts } from "@/services/catalogService";
import { useUnmaskStore } from "@/store/useUnmaskStore";
import type {
  BeautyDomain,
  CreatorProfile,
  Product,
  PulseMoment,
} from "@/types/unmask";

const DISCOVER_TABS = [
  { id: "For You", label: "For You", Icon: Sparkles },
  { id: "Products", label: "Products", Icon: Package },
  { id: "Creators", label: "Creators", Icon: Users },
  { id: "Circles", label: "Circles", Icon: Users },
  { id: "Rituals", label: "Rituals", Icon: Layers },
  { id: "Questions", label: "Questions", Icon: HelpCircle },
  { id: "Journeys", label: "Journeys", Icon: TrendingUp },
  { id: "Brands", label: "Brands", Icon: Tag },
] as const;

type DiscoverTab = (typeof DISCOVER_TABS)[number]["id"];

function TopicIcon({ domain }: { domain: BeautyDomain }) {
  switch (domain) {
    case "Skincare":
      return <Droplet size={18} strokeWidth={1.9} />;
    case "Hair":
      return <Wind size={18} strokeWidth={1.9} />;
    case "Makeup":
      return <Sparkles size={18} strokeWidth={1.9} />;
    case "Body care":
      return <Flower2 size={18} strokeWidth={1.9} />;
    case "Fragrance":
      return <Package size={18} strokeWidth={1.9} />;
  }
}

function DiscoverProductTile({
  product,
  onSelect,
  fullWidth = false,
}: {
  product: Product;
  onSelect: () => void;
  fullWidth?: boolean;
}) {
  const shortName = product.name.replace(product.brand, "").trim() || product.name;
  return (
    <button
      type="button"
      onClick={onSelect}
      className={`${
        fullWidth ? "w-full" : "min-w-[218px] sm:min-w-[232px] shrink-0"
      } rounded-[16px] bg-[#FAF8F8] dark:bg-[#51010F] border border-[#ECE8E8] dark:border-[#65101B] hover:border-[#690719]/40 dark:hover:border-[#E78796]/50 p-2.5 flex items-center gap-3 text-left transition-colors cursor-pointer`}
    >
      <div className="w-[54px] h-[64px] rounded-[12px] bg-white overflow-hidden shrink-0 border border-[#F0ECEC] dark:border-[#65101B] p-1 flex items-center justify-center">
        <SafeImage
          src={product.heroImageUrl}
          alt={product.name}
          fallbackLabel={product.brand}
          className="w-full h-full object-cover rounded-[8px]"
        />
      </div>

      <div className="flex-1 min-w-0 space-y-0.5">
        <p className="text-[12px] font-bold text-[#111111] dark:text-[#F7F5F4] truncate">
          {product.brand}
        </p>
        <p className="text-[11.5px] text-[#4A4445] dark:text-[#DECED1] truncate">
          {shortName}
        </p>
        <p className="text-[11px] font-medium text-[#111111] dark:text-[#F7F5F4] inline-flex items-center gap-1 pt-0.5 tabular-nums">
          <Star
            size={11}
            className="fill-[#690719] text-[#690719] dark:fill-[#E78796] dark:text-[#E78796]"
          />
          <span className="font-semibold">{product.rating.toFixed(1)}</span>
          <span className="text-[#6B6B6B] dark:text-[#AAA4A5]">
            ({formatCompactCount(product.ratingCount).toUpperCase()})
          </span>
        </p>
      </div>
    </button>
  );
}

function DiscoverCreatorTile({
  creator,
  followed,
  onSelect,
  onToggleFollow,
  fullWidth = false,
}: {
  creator: CreatorProfile;
  followed: boolean;
  onSelect: () => void;
  onToggleFollow: () => void;
  fullWidth?: boolean;
}) {
  const shortFocus =
    creator.id === "creator-maya"
      ? "Skincare · Routines"
      : creator.id === "creator-tobi"
        ? "Product Reviews"
        : creator.id === "creator-amara"
          ? "Hair · Beauty"
          : creator.id === "creator-nia"
            ? "Beauty Science"
            : creator.skinContext;

  return (
    <div
      className={`${
        fullWidth ? "w-full" : "min-w-[114px] w-[116px] shrink-0"
      } flex flex-col items-center text-center gap-1.5`}
    >
      <button
        type="button"
        onClick={onSelect}
        className="w-[78px] h-[78px] rounded-full p-[2px] border border-[#690719]/50 dark:border-[#E78796]/60 cursor-pointer group"
      >
        <SafeImage
          src={creator.avatar}
          alt={creator.name}
          className="w-full h-full rounded-full object-cover transition-transform duration-150 group-hover:scale-[1.03]"
        />
      </button>

      <button
        type="button"
        onClick={onSelect}
        className="max-w-full cursor-pointer"
      >
        <span className="inline-flex items-center justify-center gap-1 text-[12.5px] font-semibold text-[#111111] dark:text-[#F7F5F4] max-w-full">
          <span className="truncate">{creator.name}</span>
          <BadgeCheck
            size={12}
            className="text-[#690719] dark:text-[#E78796] shrink-0"
          />
        </span>
        <p className="text-[10.5px] text-[#6B6B6B] dark:text-[#AAA4A5] truncate mt-0.5">
          {shortFocus}
        </p>
      </button>

      <button
        type="button"
        onClick={onToggleFollow}
        className={`min-h-[30px] px-4 py-1 rounded-full text-[11.5px] font-semibold cursor-pointer transition-colors whitespace-nowrap ${
          followed
            ? "bg-[#F7F4F4] dark:bg-[#5E0716] border border-[#E5DCDF] dark:border-[#7E2131] text-[#690719] dark:text-[#E78796]"
            : "bg-gradient-to-r from-[#6D081B] to-[#4A0410] dark:from-[#C65767] dark:to-[#E78796] text-white dark:text-[#40010B]"
        }`}
      >
        {followed ? "Following" : "Follow"}
      </button>
    </div>
  );
}

function DiscoverVisualPostCard({
  title,
  meta,
  image,
  onSelect,
  compact = false,
}: {
  title: string;
  meta: string;
  image: string;
  onSelect: () => void;
  compact?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className={`${
        compact ? "min-w-[146px] w-[148px] shrink-0" : "w-full"
      } aspect-[4/4.3] rounded-[16px] overflow-hidden relative text-left group cursor-pointer bg-[#2E1B1E]`}
    >
      <SafeImage
        src={image}
        alt={title}
        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 p-3 space-y-0.5">
        <p className="text-[13.5px] font-bold leading-tight text-white line-clamp-2">
          {title}
        </p>
        <p className="text-[11px] font-medium text-white/90 inline-flex items-center gap-1 tabular-nums">
          <TrendingUp size={11} />
          <span>{meta}</span>
        </p>
      </div>
    </button>
  );
}

export function DiscoverPage() {
  const [draft, setDraft] = useState("");
  const [activeQuery, setActiveQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [selectedTab, setSelectedTab] = useState<DiscoverTab>("For You");
  const [selectedDomain, setSelectedDomain] = useState<BeautyDomain | "All">("All");
  const [slideIndex, setSlideIndex] = useState(0);
  const [productResults, setProductResults] = useState<Product[]>(CATALOG_PRODUCTS);
  const [loading, setLoading] = useState(false);

  const creatorsRailRef = useRef<HTMLDivElement | null>(null);

  const searchHistory = useUnmaskStore((s) => s.searchHistory);
  const addSearchHistory = useUnmaskStore((s) => s.addSearchHistory);
  const clearSearchHistory = useUnmaskStore((s) => s.clearSearchHistory);

  const creators = useUnmaskStore((s) => s.creators);
  const followedCreators = useUnmaskStore((s) => s.followedCreators);
  const toggleFollowCreator = useUnmaskStore((s) => s.toggleFollowCreator);

  const questions = useUnmaskStore((s) => s.questions);
  const moments = useUnmaskStore((s) => s.moments);
  const rituals = useUnmaskStore((s) => s.rituals);
  const journeys = useUnmaskStore((s) => s.journeys);
  const circles = useUnmaskStore((s) => s.circles);
  const joinedCircles = useUnmaskStore((s) => s.joinedCircles);
  const toggleJoinCircle = useUnmaskStore((s) => s.toggleJoinCircle);
  const brands = useUnmaskStore((s) => s.brands);
  const navigateContext = useUnmaskStore((s) => s.navigateContext);
  const openAddShelfModal = useUnmaskStore((s) => s.openAddShelfModal);

  useEffect(() => {
    let active = true;
    const term = draft.trim() || activeQuery.trim();
    if (!term) {
      setProductResults(CATALOG_PRODUCTS);
      setLoading(false);
      return;
    }
    setLoading(true);
    void searchProducts(term).then((items) => {
      if (active) {
        setProductResults(items);
        setLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, [draft, activeQuery]);

  const runSearch = (query: string) => {
    const clean = query.trim();
    setDraft(clean);
    setActiveQuery(clean);
    if (clean) addSearchHistory(clean);
  };

  const q = (draft || activeQuery).trim().toLowerCase();

  const filteredProducts = useMemo(() => {
    return productResults.filter(
      (p) => selectedDomain === "All" || p.domain === selectedDomain,
    );
  }, [productResults, selectedDomain]);

  const matchedProductIds = useMemo(
    () => new Set(filteredProducts.map((p) => p.id)),
    [filteredProducts],
  );

  // Put Maya, Tobi, Amara, Nia first so "Creators to Discover" matches the curated layout while keeping all creators dynamic
  const orderedCreators = useMemo(() => {
    const preferredOrder = [
      "creator-maya",
      "creator-tobi",
      "creator-amara",
      "creator-nia",
      "creator-zuri",
      "creator-tiana",
      "creator-malik",
      "creator-ada",
    ];
    const rank = new Map(preferredOrder.map((id, idx) => [id, idx]));
    const sorted = [...creators].sort(
      (a, b) => (rank.get(a.id) ?? 99) - (rank.get(b.id) ?? 99),
    );
    if (!q) return sorted;
    return sorted.filter((c) =>
      `${c.name} ${c.handle} ${c.headline} ${c.skinContext}`.toLowerCase().includes(q),
    );
  }, [creators, q]);

  const matchedMoments = useMemo(() => {
    return moments.filter((m) => {
      if (selectedDomain !== "All") {
        const linkedProduct = CATALOG_PRODUCTS.find((p) => p.id === m.productId);
        if (linkedProduct && linkedProduct.domain !== selectedDomain) return false;
      }
      if (!q) return true;
      return (
        `${m.caption} ${m.name} ${m.product || ""} ${m.momentBeat || ""} ${m.circleName || ""}`
          .toLowerCase()
          .includes(q) || (m.productId ? matchedProductIds.has(m.productId) : false)
      );
    });
  }, [moments, q, selectedDomain, matchedProductIds]);

  const matchedQuestions = useMemo(() => {
    return questions.filter((item) => {
      if (selectedDomain !== "All" && item.category !== selectedDomain) return false;
      if (!q) return true;
      return (
        `${item.title} ${item.body} ${item.productName || ""} ${item.productBrand || ""}`
          .toLowerCase()
          .includes(q) ||
        (item.productId ? matchedProductIds.has(item.productId) : false)
      );
    });
  }, [questions, q, selectedDomain, matchedProductIds]);

  const matchedRituals = useMemo(() => {
    if (!q) return rituals;
    return rituals.filter(
      (r) =>
        `${r.title} ${r.subtitle} ${r.creatorName}`.toLowerCase().includes(q) ||
        r.steps.some((st) => matchedProductIds.has(st.productId)),
    );
  }, [rituals, q, matchedProductIds]);

  const matchedJourneys = useMemo(() => {
    if (!q) return journeys;
    return journeys.filter(
      (j) =>
        `${j.title} ${j.productName} ${j.brand} ${j.note}`
          .toLowerCase()
          .includes(q) || matchedProductIds.has(j.productId),
    );
  }, [journeys, q, matchedProductIds]);

  const matchedCircles = useMemo(() => {
    if (!q) return circles;
    return circles.filter(
      (c) =>
        `${c.name} ${c.topic} ${c.description}`.toLowerCase().includes(q) ||
        c.featuredProductIds.some((pid) => matchedProductIds.has(pid)),
    );
  }, [circles, q, matchedProductIds]);

  const matchedBrands = useMemo(() => {
    return brands.filter((b) => {
      if (selectedDomain !== "All" && b.category !== selectedDomain) return false;
      if (!q) return true;
      return `${b.name} ${b.tagline}`.toLowerCase().includes(q);
    });
  }, [brands, q, selectedDomain]);

  // Any newly published Moments automatically flow into Trending cards in exact visual card format
  const dynamicTrendingCards = useMemo(() => {
    const userPosts: {
      id: string;
      title: string;
      postsLabel: string;
      image: string;
      domain: BeautyDomain;
      target: { type: "moment"; id: string };
    }[] = matchedMoments
      .filter((m: PulseMoment) => m.isYours)
      .map((m) => ({
        id: `dyn-${m.id}`,
        title: m.product || m.momentBeat || m.caption,
        postsLabel: `${m.likes} likes · ${m.timeLabel}`,
        image: m.media,
        domain: "Skincare" as BeautyDomain,
        target: { type: "moment", id: m.id },
      }));

    const baseCards = DISCOVER_TRENDING_CARDS.filter(
      (c) =>
        (selectedDomain === "All" || c.domain === selectedDomain) &&
        (!q || c.title.toLowerCase().includes(q)),
    );

    return [...userPosts, ...baseCards];
  }, [matchedMoments, selectedDomain, q]);

  // Ordered Popular Products starting with CeraVe, The Ordinary, La Roche-Posay
  const popularProductsOrdered = useMemo(() => {
    const priority = [
      "prod-cerave-cleanser",
      "prod-ordinary-niacinamide",
      "prod-lrp-toleriane",
      "prod-sunroom-spf",
      "prod-dew-days",
      "prod-soft-start",
    ];
    const rank = new Map(priority.map((id, idx) => [id, idx]));
    return [...filteredProducts].sort(
      (a, b) => (rank.get(a.id) ?? 99) - (rank.get(b.id) ?? 99),
    );
  }, [filteredProducts]);

  const activeSlide =
    DISCOVER_HERO_SLIDES[slideIndex] ?? DISCOVER_HERO_SLIDES[0];

  const isFilteredMode =
    selectedTab !== "For You" || selectedDomain !== "All" || q.length > 0;

  const totalMatches =
    popularProductsOrdered.length +
    orderedCreators.length +
    matchedMoments.length +
    matchedQuestions.length +
    matchedRituals.length +
    matchedJourneys.length +
    matchedCircles.length +
    matchedBrands.length;

  return (
    <div className="space-y-5">
      {/* 1. Editorial Header */}
      <section className="space-y-3.5">
        <div className="space-y-1">
          <h1 className="text-[28px] sm:text-[32px] font-bold tracking-[-0.02em] leading-none text-[#2A060D] dark:text-[#F7F5F4]">
            Discover
          </h1>
          <p className="text-[13.5px] sm:text-[14.5px] text-[#6B6B6B] dark:text-[#AAA4A5]">
            Explore products, people, routines and what’s trending on Unmask.
          </p>
        </div>

        {/* 2. Pill Search Bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            runSearch(draft);
            setSearchFocused(false);
          }}
          className="h-[48px] px-4 rounded-full bg-[#F5F1F1] dark:bg-[#51010F] border border-[#ECE6E7] dark:border-[#65101B] focus-within:border-[#690719] dark:focus-within:border-[#E78796] flex items-center gap-2.5 transition-colors"
        >
          <Search
            size={18}
            strokeWidth={2}
            className="text-[#690719] dark:text-[#E78796] shrink-0"
          />
          <input
            type="text"
            value={draft}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => window.setTimeout(() => setSearchFocused(false), 180)}
            onChange={(e) => {
              setDraft(e.target.value);
              setActiveQuery(e.target.value);
            }}
            placeholder="Search Unmask"
            className="flex-1 bg-transparent text-[14.5px] text-[#111111] dark:text-[#F7F5F4] placeholder:text-[#6B6B6B] dark:placeholder:text-[#AAA4A5] outline-none min-w-0"
          />
          {draft ? (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => {
                setDraft("");
                setActiveQuery("");
              }}
              className="w-8 h-8 rounded-full flex items-center justify-center text-[#6B6B6B] dark:text-[#AAA4A5] hover:text-[#111111] cursor-pointer"
            >
              <X size={16} />
            </button>
          ) : null}
          <button
            type="button"
            aria-label="Scan or verify product on shelf"
            onClick={() => openAddShelfModal()}
            className="w-9 h-9 -mr-1 rounded-full flex items-center justify-center text-[#4A0613] dark:text-[#E78796] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer shrink-0"
          >
            <Scan size={18} strokeWidth={1.9} />
          </button>
        </form>

        {/* Recent Searches on focus when empty */}
        {searchFocused && !q && searchHistory.length > 0 ? (
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
            <span className="text-[11.5px] text-[#6B6B6B] dark:text-[#AAA4A5] shrink-0">
              Recent:
            </span>
            {searchHistory.map((item) => (
              <button
                key={item}
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  runSearch(item);
                }}
                className="min-h-[32px] px-3 py-1 rounded-full bg-[#F7F4F4] dark:bg-[#51010F] border border-[#ECE6E7] dark:border-[#65101B] text-[11.5px] font-medium text-[#111111] dark:text-[#F7F5F4] inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Clock size={11} className="text-[#6B6B6B] dark:text-[#AAA4A5]" />
                <span>{item}</span>
              </button>
            ))}
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                clearSearchHistory();
              }}
              className="text-[11.5px] text-[#690719] dark:text-[#E78796] font-medium px-1.5 cursor-pointer shrink-0"
            >
              Clear
            </button>
          </div>
        ) : null}

        {/* 3. Filter Pills Row */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
          {DISCOVER_TABS.map(({ id, label, Icon }) => {
            const active = selectedTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setSelectedTab(id)}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-full text-[12.5px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  active
                    ? "bg-gradient-to-r from-[#6D081B] to-[#4A0410] dark:from-[#C65767] dark:to-[#E78796] text-white dark:text-[#40010B] shadow-xs"
                    : "bg-[#F7F4F4] dark:bg-[#51010F] border border-[#ECE6E7] dark:border-[#65101B] text-[#2A1B1D] dark:text-[#F7F5F4] hover:border-[#690719]/40"
                }`}
              >
                <Icon size={14} strokeWidth={2} />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        {/* Active Topic / Query Status Bar */}
        {(selectedDomain !== "All" || q) ? (
          <div className="flex items-center justify-between gap-3 pt-0.5 text-[12.5px]">
            <span className="text-[#6B6B6B] dark:text-[#AAA4A5] tabular-nums">
              {loading
                ? `Searching “${draft || activeQuery}”…`
                : [
                    selectedDomain !== "All" ? `Topic: ${selectedDomain}` : null,
                    q ? `${totalMatches} matches for “${draft || activeQuery}”` : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
            </span>
            <button
              type="button"
              onClick={() => {
                setDraft("");
                setActiveQuery("");
                setSelectedDomain("All");
                setSelectedTab("For You");
              }}
              className="font-semibold text-[#690719] dark:text-[#E78796] hover:underline cursor-pointer whitespace-nowrap"
            >
              Reset filters
            </button>
          </div>
        ) : null}
      </section>

      {/* Empty Search Fallback */}
      {q && totalMatches === 0 && !loading ? (
        <EmptyState
          title={`No matches for “${draft || activeQuery}”`}
          reason="Try searching CeraVe, Niacinamide, Sunroom, Maya Cole, or explore by topic below."
          actionLabel="Reset Discover"
          onAction={() => {
            setDraft("");
            setActiveQuery("");
            setSelectedDomain("All");
            setSelectedTab("For You");
          }}
        />
      ) : null}

      {/* DEFAULT "FOR YOU" CURATED + LIVE DISCOVER EXPERIENCE */}
      {!isFilteredMode ? (
        <>
          {/* 4. Hero Spotlight Banner Carousel ("Barrier Care Season") */}
          <section
            aria-label={activeSlide.title}
            className="relative rounded-[22px] overflow-hidden bg-gradient-to-r from-[#5B0816] via-[#4A0512] to-[#3A030D] min-h-[214px] sm:min-h-[246px] flex items-center shadow-sm"
          >
            {/* Curved Geometric Mauve Wing */}
            <svg
              aria-hidden="true"
              viewBox="0 0 300 220"
              className="absolute right-0 top-0 h-full w-[62%] sm:w-[54%] pointer-events-none"
              preserveAspectRatio="none"
            >
              <path
                d="M110,0 C45,65 55,155 10,220 L300,220 L300,0 Z"
                className="fill-[#9E5261]/45"
              />
              <path
                d="M210,0 C175,65 180,155 145,220 L300,220 L300,0 Z"
                className="fill-[#33020B]/70"
              />
            </svg>

            {/* Portrait Blend */}
            <div className="absolute right-[13%] sm:right-[16%] top-0 bottom-0 w-[48%] sm:w-[40%] pointer-events-none">
              <SafeImage
                src={activeSlide.portrait}
                alt={activeSlide.title}
                className="w-full h-full object-cover object-top"
              />
              <div className="absolute inset-y-0 left-0 w-16 bg-gradient-to-r from-[#4E0613] via-[#4E0613]/60 to-transparent" />
              <div className="absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-[#3A030D]/75 to-transparent" />
            </div>

            {/* Left Editorial Content */}
            <div className="relative z-10 p-5 sm:p-7 max-w-[58%] sm:max-w-[50%] space-y-2">
              <p className="text-[10.5px] font-semibold tracking-[0.08em] uppercase text-white/85">
                {activeSlide.kicker}
              </p>
              <h2 className="font-editorial text-[29px] sm:text-[38px] font-bold leading-[1.02] text-white text-balance">
                {activeSlide.title}
              </h2>
              <p className="text-[11.5px] sm:text-[13px] text-white/85 leading-snug max-w-[230px]">
                {activeSlide.subtitle}
              </p>
              <div className="pt-1.5">
                <button
                  type="button"
                  onClick={() => navigateContext(activeSlide.target)}
                  className="min-h-[38px] px-4 py-2 rounded-full bg-white hover:bg-[#FAF5F6] text-[#4A0613] text-[12px] sm:text-[12.5px] font-semibold inline-flex items-center gap-1.5 shadow-sm cursor-pointer whitespace-nowrap transition-colors"
                >
                  <span>{activeSlide.ctaLabel}</span>
                  <ArrowRight size={13} strokeWidth={2.2} />
                </button>
              </div>
            </div>

            {/* Right Floating Product Stack */}
            <div className="relative z-10 ml-auto pr-3 sm:pr-5 flex flex-col gap-2 py-3 shrink-0">
              {activeSlide.thumbs.map((thumb, idx) => (
                <button
                  key={`${activeSlide.id}-th-${idx}`}
                  type="button"
                  aria-label="Inspect featured product"
                  onClick={() =>
                    navigateContext({
                      type: "product",
                      id: activeSlide.thumbProductIds[idx] ?? CATALOG_PRODUCTS[0].id,
                    })
                  }
                  className="w-11 h-11 sm:w-12 sm:h-12 rounded-[11px] bg-white/25 hover:bg-white/40 backdrop-blur-md border border-white/35 p-1 overflow-hidden shadow-sm cursor-pointer transition-transform hover:scale-105"
                >
                  <SafeImage
                    src={thumb}
                    alt="Featured routine product"
                    className="w-full h-full object-cover rounded-[8px] bg-white"
                  />
                </button>
              ))}
            </div>

            {/* Bottom Carousel Dots */}
            <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 z-10 flex items-center gap-1.5">
              {DISCOVER_HERO_SLIDES.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  aria-label={`Slide ${idx + 1}: ${s.title}`}
                  onClick={() => setSlideIndex(idx)}
                  className={`h-1.5 rounded-full transition-all cursor-pointer ${
                    idx === slideIndex ? "w-4 bg-white" : "w-1.5 bg-white/45"
                  }`}
                />
              ))}
            </div>
          </section>

          {/* 5. Trending on Unmask */}
          <section aria-label="Trending on Unmask" className="space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <h2 className="text-[16.5px] font-bold tracking-tight text-[#111111] dark:text-[#F7F5F4]">
                  Trending on Unmask
                </h2>
                <Flame
                  size={16}
                  className="text-[#C81E3A] dark:text-[#E78796] fill-[#C81E3A]/30"
                />
              </div>
              <button
                type="button"
                onClick={() => setSelectedTab("Journeys")}
                className="text-[12.5px] font-semibold text-[#690719] dark:text-[#E78796] inline-flex items-center gap-0.5 cursor-pointer hover:underline"
              >
                <span>See all</span>
                <ChevronRight size={14} />
              </button>
            </div>

            <div className="flex items-stretch gap-2.5 overflow-x-auto no-scrollbar pb-1">
              {dynamicTrendingCards.map((card) => (
                <DiscoverVisualPostCard
                  key={card.id}
                  title={card.title}
                  meta={card.postsLabel}
                  image={card.image}
                  compact
                  onSelect={() => navigateContext(card.target)}
                />
              ))}
            </div>
          </section>

          {/* 6. Popular Products Right Now */}
          <section aria-label="Popular Products Right Now" className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-[16.5px] font-bold tracking-tight text-[#111111] dark:text-[#F7F5F4]">
                Popular Products Right Now
              </h2>
              <button
                type="button"
                onClick={() => setSelectedTab("Products")}
                className="text-[12.5px] font-semibold text-[#690719] dark:text-[#E78796] inline-flex items-center gap-0.5 cursor-pointer hover:underline"
              >
                <span>See all</span>
                <ChevronRight size={14} />
              </button>
            </div>

            <div className="flex items-stretch gap-2.5 overflow-x-auto no-scrollbar pb-1">
              {popularProductsOrdered.map((product) => (
                <DiscoverProductTile
                  key={product.id}
                  product={product}
                  onSelect={() => navigateContext({ type: "product", id: product.id })}
                />
              ))}
            </div>
          </section>

          {/* 7. Creators to Discover */}
          <section aria-label="Creators to Discover" className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-[16.5px] font-bold tracking-tight text-[#111111] dark:text-[#F7F5F4]">
                Creators to Discover
              </h2>
              <button
                type="button"
                onClick={() => setSelectedTab("Creators")}
                className="text-[12.5px] font-semibold text-[#690719] dark:text-[#E78796] inline-flex items-center gap-0.5 cursor-pointer hover:underline"
              >
                <span>See all</span>
                <ChevronRight size={14} />
              </button>
            </div>

            <div className="relative">
              <div
                ref={creatorsRailRef}
                className="flex items-start gap-3 overflow-x-auto no-scrollbar pb-1 pr-8"
              >
                {orderedCreators.map((creator) => (
                  <DiscoverCreatorTile
                    key={creator.id}
                    creator={creator}
                    followed={!!followedCreators[creator.id]}
                    onSelect={() => navigateContext({ type: "creator", id: creator.id })}
                    onToggleFollow={() => toggleFollowCreator(creator.id)}
                  />
                ))}
              </div>
              <button
                type="button"
                aria-label="Scroll creators"
                onClick={() =>
                  creatorsRailRef.current?.scrollBy({ left: 220, behavior: "smooth" })
                }
                className="hidden sm:flex absolute right-0 top-7 w-8 h-8 rounded-full bg-white/95 dark:bg-[#5E0716]/95 border border-[#E8E7E5] dark:border-[#65101B] shadow-sm items-center justify-center text-[#111111] dark:text-[#F7F5F4] cursor-pointer"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </section>

          {/* 8. Explore by Topic */}
          <section aria-label="Explore by Topic" className="space-y-2.5">
            <h2 className="text-[16.5px] font-bold tracking-tight text-[#111111] dark:text-[#F7F5F4]">
              Explore by Topic
            </h2>

            <div className="flex items-stretch gap-2.5 overflow-x-auto no-scrollbar sm:grid sm:grid-cols-5 pb-1">
              {DISCOVER_TOPIC_CARDS.map((topic) => (
                <button
                  key={topic.id}
                  type="button"
                  onClick={() => setSelectedDomain(topic.id)}
                  className="min-w-[112px] sm:min-w-0 aspect-[1/1.02] rounded-[16px] overflow-hidden relative text-left cursor-pointer group bg-[#F5EEEF] dark:bg-[#51010F]"
                >
                  <SafeImage
                    src={topic.image}
                    alt={topic.label}
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#FAF5F5]/95 via-[#FAF5F5]/30 to-transparent dark:from-[#40010B]/90 dark:via-[#40010B]/30" />
                  <div className="absolute inset-x-0 bottom-0 p-2.5 space-y-1 text-[#2A060D] dark:text-[#F7F5F4]">
                    <TopicIcon domain={topic.id} />
                    <p className="text-[12.5px] font-bold leading-none">
                      {topic.label}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </section>

          {/* 9. Dynamic Community Posts Layer (renders all Moments & Questions flowing through Discover in matching format) */}
          <section aria-label="Fresh from the Community" className="space-y-3 pt-2 border-t border-[#E8E7E5] dark:border-[#65101B]">
            <div className="flex items-center justify-between">
              <h2 className="text-[16.5px] font-bold tracking-tight text-[#111111] dark:text-[#F7F5F4]">
                Community Routines & Evidence
              </h2>
              <button
                type="button"
                onClick={() => setSelectedTab("Questions")}
                className="text-[12.5px] font-semibold text-[#690719] dark:text-[#E78796] inline-flex items-center gap-0.5 cursor-pointer hover:underline"
              >
                <span>See Questions</span>
                <ChevronRight size={14} />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {matchedMoments.map((m) => (
                <DiscoverVisualPostCard
                  key={m.id}
                  title={m.product || m.occasion || m.momentBeat || m.name}
                  meta={`${m.name} · ${formatCompactCount(m.likes)}`}
                  image={m.media}
                  onSelect={() => navigateContext({ type: "moment", id: m.id })}
                />
              ))}
            </div>
          </section>
        </>
      ) : (
        /* FILTERED / SEARCH RESULTS MODE (uses the exact Discover card configurations dynamically) */
        <div className="space-y-6">
          {(selectedTab === "For You" || selectedTab === "Products") &&
          popularProductsOrdered.length > 0 ? (
            <section className="space-y-3">
              <div className="flex items-baseline justify-between">
                <h2 className="text-[17px] font-bold text-[#111111] dark:text-[#F7F5F4]">
                  Products
                </h2>
                <span className="text-[12px] text-[#6B6B6B] dark:text-[#AAA4A5] tabular-nums">
                  {popularProductsOrdered.length} items
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {popularProductsOrdered.map((product) => (
                  <DiscoverProductTile
                    key={product.id}
                    product={product}
                    fullWidth
                    onSelect={() => navigateContext({ type: "product", id: product.id })}
                  />
                ))}
              </div>
            </section>
          ) : null}

          {(selectedTab === "For You" || selectedTab === "Creators") &&
          orderedCreators.length > 0 ? (
            <section className="space-y-3 pt-2 border-t border-[#E8E7E5] dark:border-[#65101B]">
              <h2 className="text-[17px] font-bold text-[#111111] dark:text-[#F7F5F4]">
                Creators
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-4">
                {orderedCreators.map((creator) => (
                  <DiscoverCreatorTile
                    key={creator.id}
                    creator={creator}
                    followed={!!followedCreators[creator.id]}
                    fullWidth
                    onSelect={() => navigateContext({ type: "creator", id: creator.id })}
                    onToggleFollow={() => toggleFollowCreator(creator.id)}
                  />
                ))}
              </div>
            </section>
          ) : null}

          {(selectedTab === "For You" || selectedTab === "Circles") &&
          matchedCircles.length > 0 ? (
            <section className="space-y-3 pt-2 border-t border-[#E8E7E5] dark:border-[#65101B]">
              <h2 className="text-[17px] font-bold text-[#111111] dark:text-[#F7F5F4]">
                Circles
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {matchedCircles.map((circle) => (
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

          {(selectedTab === "For You" || selectedTab === "Rituals") &&
          matchedRituals.length > 0 ? (
            <section className="space-y-3 pt-2 border-t border-[#E8E7E5] dark:border-[#65101B]">
              <h2 className="text-[17px] font-bold text-[#111111] dark:text-[#F7F5F4]">
                Rituals
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {matchedRituals.map((ritual) => (
                  <RitualCard
                    key={ritual.id}
                    ritual={ritual}
                    onSelect={() =>
                      ritual.journeyId
                        ? navigateContext({ type: "journey", id: ritual.journeyId })
                        : navigateContext({ type: "creator", id: ritual.creatorId })
                    }
                  />
                ))}
              </div>
            </section>
          ) : null}

          {(selectedTab === "For You" || selectedTab === "Questions") &&
          matchedQuestions.length > 0 ? (
            <section className="space-y-3 pt-2 border-t border-[#E8E7E5] dark:border-[#65101B]">
              <h2 className="text-[17px] font-bold text-[#111111] dark:text-[#F7F5F4]">
                Community Questions
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {matchedQuestions.map((question) => (
                  <QuestionCard key={question.id} question={question} />
                ))}
              </div>
            </section>
          ) : null}

          {(selectedTab === "For You" || selectedTab === "Journeys") &&
          matchedJourneys.length > 0 ? (
            <section className="space-y-3 pt-2 border-t border-[#E8E7E5] dark:border-[#65101B]">
              <h2 className="text-[17px] font-bold text-[#111111] dark:text-[#F7F5F4]">
                Journeys & Community Posts
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {matchedJourneys.map((journey) => (
                  <JourneyCard
                    key={journey.id}
                    journey={journey}
                    onSelect={() => navigateContext({ type: "journey", id: journey.id })}
                  />
                ))}
              </div>
              {matchedMoments.length > 0 ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 pt-2">
                  {matchedMoments.map((m) => (
                    <DiscoverVisualPostCard
                      key={m.id}
                      title={m.product || m.occasion || m.momentBeat || m.name}
                      meta={`${m.name} · ${formatCompactCount(m.likes)}`}
                      image={m.media}
                      onSelect={() => navigateContext({ type: "moment", id: m.id })}
                    />
                  ))}
                </div>
              ) : null}
            </section>
          ) : null}

          {(selectedTab === "For You" || selectedTab === "Brands") &&
          matchedBrands.length > 0 ? (
            <section className="space-y-3 pt-2 border-t border-[#E8E7E5] dark:border-[#65101B]">
              <h2 className="text-[17px] font-bold text-[#111111] dark:text-[#F7F5F4]">
                Brands on Unmask
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {matchedBrands.map((brand) => (
                  <BrandCard
                    key={brand.id}
                    brand={brand}
                    onSelect={() => navigateContext({ type: "brand", id: brand.id })}
                  />
                ))}
              </div>
            </section>
          ) : null}

          {selectedTab === "For You" && matchedMoments.length > 0 ? (
            <section className="space-y-3 pt-2 border-t border-[#E8E7E5] dark:border-[#65101B]">
              <h2 className="text-[17px] font-bold text-[#111111] dark:text-[#F7F5F4]">
                Matching Moments
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                {matchedMoments.map((m) => (
                  <DiscoverVisualPostCard
                    key={m.id}
                    title={m.product || m.occasion || m.momentBeat || m.name}
                    meta={`${m.name} · ${formatCompactCount(m.likes)}`}
                    image={m.media}
                    onSelect={() => navigateContext({ type: "moment", id: m.id })}
                  />
                ))}
              </div>
            </section>
          ) : null}
        </div>
      )}
    </div>
  );
}
