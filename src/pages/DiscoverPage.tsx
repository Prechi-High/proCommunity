import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Bookmark,
  ChevronDown,
  ChevronRight,
  Clock,
  Droplet,
  Flower2,
  Heart,
  HelpCircle,
  MessageCircle,
  MoreHorizontal,
  Package,
  PackagePlus,
  Play,
  Plus,
  Search,
  Share2,
  SlidersHorizontal,
  Sparkles,
  Users,
  Wind,
  X,
} from "lucide-react";
import {
  EmptyState,
  RitualCard,
  SafeImage,
  formatCompactCount,
} from "@/components/ui/Primitives";
import {
  CATALOG_PRODUCTS,
  DISCOVER_TOPIC_CARDS,
} from "@/data/runtimeData";
import imgMomentMorning from "@/assets/images/unmask_moment_morning_1796043601307.jpg";
import { searchProducts } from "@/services/catalogService";
import { useNavigationStore } from "@/store/useNavigationStore";
import { useUnmaskStore } from "@/store/useUnmaskStore";
import { DiscoverSearchBar } from "@/components/discover/DiscoverSearchBar";
import { DiscoverRecentAndTrending } from "@/components/discover/DiscoverRecentAndTrending";
import { DiscoverSearchResults } from "@/components/discover/DiscoverSearchResults";
import type {
  BeautyDomain,
  CommunityExperience,
  CommunityQuestion,
  CreatorProfile,
  Product,
  PulseMoment,
} from "@/types/unmask";

type DiscoverStage = "hub" | "search" | "product";
type HubFilterId = "For you" | "Oily Skin" | "Dark Spots" | "Barrier Care" | "Newest";
type SearchCategoryTab = "All" | "Products" | "Moments" | "Questions" | "Creators";
type ProductSubView = "overview" | "experiences" | "questions" | "rituals" | "moments";
type ExperienceSkinFilter = "All" | "Oily Skin" | "Combination" | "Dry Skin";

const HUB_FILTERS: { id: HubFilterId; label: string; hasSparkle?: boolean }[] = [
  { id: "For you", label: "For you", hasSparkle: true },
  { id: "Oily Skin", label: "Oily Skin" },
  { id: "Dark Spots", label: "Dark Spots" },
  { id: "Barrier Care", label: "Barrier Care" },
  { id: "Newest", label: "Newest" },
];

const SKIN_TYPE_FILTER_OPTIONS = ["All", "Oily", "Combination", "Dry", "Sensitive"] as const;
const CONCERN_FILTER_OPTIONS = [
  "All",
  "Barrier Care",
  "Dark Spots",
  "Oil Control",
  "Acne",
  "Hydration",
  "Texture",
] as const;
const PRICE_FILTER_OPTIONS = ["All", "Under $20", "$20–$30", "$30+"] as const;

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

/* Preserved Creator Tile ("Creators to Discover" from existing Discover design) */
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
        className="w-[78px] h-[78px] rounded-full p-[2px] border border-[#690719]/50 dark:border-[#3A2B30] cursor-pointer group"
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
        <span className="inline-flex items-center justify-center gap-1 text-[12.5px] font-semibold text-[#111111] dark:text-[#F5F3F2] max-w-full">
          <span className="truncate">{creator.name}</span>
          <BadgeCheck
            size={12}
            className="text-[#690719] dark:text-[#D1687A] shrink-0"
          />
        </span>
        <p className="text-[10.5px] text-[#6B6B6B] dark:text-[#A8A1A2] truncate mt-0.5">
          {shortFocus}
        </p>
      </button>

      <button
        type="button"
        onClick={onToggleFollow}
        className={`min-h-[30px] px-4 py-1 rounded-full text-[11.5px] font-semibold cursor-pointer transition-colors whitespace-nowrap ${
          followed
            ? "bg-[#F7F4F4] dark:bg-[#1B1316] border border-[#E5DCDF] dark:border-[#2C2023] text-[#690719] dark:text-[#F5F3F2]"
            : "bg-gradient-to-r from-[#6D081B] to-[#4A0410] dark:from-[#7A0B20] dark:to-[#690719] dark:hover:from-[#8F122A] dark:hover:to-[#7A0B20] text-white dark:text-[#F5F3F2]"
        }`}
      >
        {followed ? "Following" : "Follow"}
      </button>
    </div>
  );
}

/* Video-style Moment Card (3:4 portrait with centered play & bottom-left view count) */
function VideoMomentTile({
  moment,
  onSelect,
  compact = false,
}: {
  moment: PulseMoment;
  onSelect: () => void;
  compact?: boolean;
}) {
  const views = moment.viewsCount ?? Math.max(moment.likes * 12, 4200);
  const viewsLabel = formatCompactCount(views).toUpperCase();

  return (
    <button
      type="button"
      onClick={onSelect}
      className={`${
        compact ? "min-w-[116px] w-[120px] sm:min-w-[138px] sm:w-[142px] shrink-0" : "w-full"
      } aspect-[3/4] rounded-[16px] overflow-hidden relative text-left group cursor-pointer bg-[#191114] border border-black/5 dark:border-[#261C1F]`}
    >
      <SafeImage
        src={moment.media}
        alt={moment.caption}
        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />

      {/* Centered translucent Play icon */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
        <span className="w-9 h-9 rounded-full bg-white/30 dark:bg-black/45 backdrop-blur-sm border border-white/40 dark:border-white/20 flex items-center justify-center text-white shadow-sm transition-transform duration-200 group-hover:scale-110">
          <Play size={15} className="fill-white translate-x-[1px]" />
        </span>
      </div>

      {/* Bottom-left Play triangle + view count */}
      <div className="absolute inset-x-0 bottom-0 p-2.5 flex items-center gap-1 text-white text-[11.5px] font-semibold tabular-nums">
        <Play size={11} className="fill-white shrink-0" />
        <span>{viewsLabel}</span>
      </div>
    </button>
  );
}

/* Trending Tall Product Card for Screen 01 */
function TrendingProductTile({
  product,
  onSelect,
}: {
  product: Product;
  onSelect: () => void;
}) {
  const shortName =
    product.name.replace(product.brand, "").trim() || product.name;

  return (
    <button
      type="button"
      onClick={onSelect}
      className="min-w-[126px] w-[128px] sm:min-w-[146px] sm:w-[148px] shrink-0 text-left group cursor-pointer space-y-2"
    >
      <div className="aspect-[1/1.06] w-full rounded-[16px] bg-[#F4F1EF] dark:bg-[#120C0E] border border-[#ECE8E6] dark:border-[#261C1F] group-hover:border-[#690719]/40 dark:group-hover:border-[#3A2B30] overflow-hidden p-2 flex items-center justify-center transition-colors">
        <SafeImage
          src={product.heroImageUrl}
          alt={product.name}
          fallbackLabel={product.brand}
          className="w-full h-full object-cover rounded-[12px] transition-transform duration-300 group-hover:scale-[1.03]"
        />
      </div>
      <div className="px-0.5 space-y-0.5">
        <p className="text-[13px] font-bold text-[#111111] dark:text-[#F5F3F2] leading-tight truncate">
          {product.brand}
        </p>
        <p className="text-[12px] text-[#4A4445] dark:text-[#A8A1A2] leading-tight line-clamp-2">
          {shortName}
        </p>
      </div>
    </button>
  );
}

/* Search Result Product Row Card for Screen 02 */
function SearchProductRowCard({
  product,
  saved,
  onSelect,
  onToggleSave,
}: {
  product: Product;
  saved: boolean;
  onSelect: () => void;
  onToggleSave: () => void;
}) {
  const usersLabel = `${formatCompactCount(product.activeUsersCount).toUpperCase()} using this`;
  const subtitle =
    product.subtitle || product.keyIngredients.slice(0, 2).join(" + ");

  return (
    <div className="rounded-[18px] bg-[#FAF8F8] dark:bg-[#120C0E] border border-[#ECE8E8] dark:border-[#261C1F] hover:border-[#690719]/35 dark:hover:border-[#3A2B30] p-3 flex items-center gap-3.5 transition-colors">
      <button
        type="button"
        onClick={onSelect}
        className="w-[68px] h-[74px] rounded-[12px] bg-[#F2EEEC] dark:bg-[#1B1316] border border-[#EAE5E3] dark:border-[#261C1F] overflow-hidden shrink-0 cursor-pointer"
      >
        <SafeImage
          src={product.heroImageUrl}
          alt={product.name}
          fallbackLabel={product.brand}
          className="w-full h-full object-cover"
        />
      </button>

      <button
        type="button"
        onClick={onSelect}
        className="flex-1 min-w-0 text-left space-y-1 cursor-pointer"
      >
        <p className="text-[14.5px] font-bold text-[#111111] dark:text-[#F5F3F2] leading-snug truncate">
          {product.name}
        </p>
        <p className="text-[12.5px] text-[#6B6B6B] dark:text-[#A8A1A2] truncate">
          {subtitle}
        </p>
        <p className="text-[12px] font-medium text-[#111111] dark:text-[#F5F3F2] inline-flex items-center gap-1.5 pt-0.5 tabular-nums">
          <Users
            size={13}
            className="text-[#690719] dark:text-[#D1687A] shrink-0"
          />
          <span>{usersLabel}</span>
        </p>
      </button>

      <button
        type="button"
        onClick={onToggleSave}
        aria-label={saved ? "Remove from saved products" : "Save product"}
        className="w-10 h-10 rounded-full flex items-center justify-center hover:bg-black/5 dark:hover:bg-[#1B1316] cursor-pointer shrink-0 transition-colors"
      >
        <Bookmark
          size={19}
          className={
            saved
              ? "fill-[#690719] text-[#690719] dark:fill-[#D1687A] dark:text-[#D1687A]"
              : "text-[#690719] dark:text-[#A8A1A2]"
          }
        />
      </button>
    </div>
  );
}

/* Screen 04 Experience Card */
function DiscoverExperienceCard({
  experience,
  liked,
  saved,
  onToggleLike,
  onToggleSave,
  onOpenAuthor,
  onOpenJourney,
}: {
  experience: CommunityExperience;
  liked: boolean;
  saved: boolean;
  onToggleLike: () => void;
  onToggleSave: () => void;
  onOpenAuthor: () => void;
  onOpenJourney: () => void;
}) {
  const baseLikes = experience.likesCount ?? experience.helpful;
  const displayLikes = baseLikes + (liked ? 1 : 0);
  const displayComments = experience.commentsCount ?? 18;

  return (
    <article className="rounded-[20px] bg-white dark:bg-[#120C0E] border border-[#ECE8E8] dark:border-[#261C1F] p-4 space-y-3.5 shadow-[0_1px_2px_rgba(17,17,17,0.03)]">
      {/* Author Header */}
      <div className="flex items-start justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onOpenAuthor}
            className="w-10 h-10 rounded-full overflow-hidden border border-[#ECE8E8] dark:border-[#261C1F] shrink-0 cursor-pointer"
          >
            <SafeImage
              src={experience.avatar || experience.productImage}
              alt={experience.author}
              className="w-full h-full object-cover"
            />
          </button>

          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={onOpenAuthor}
                className="text-[14px] font-bold text-[#111111] dark:text-[#F5F3F2] hover:underline cursor-pointer truncate"
              >
                {experience.author}
              </button>
              {experience.skinType ? (
                <span className="px-2.5 py-0.5 rounded-full bg-[#F6F1F2] dark:bg-[#1B1316] border border-[#EBE3E5] dark:border-[#261C1F] text-[11px] font-medium text-[#3D2D30] dark:text-[#A8A1A2]">
                  {experience.skinType}
                </span>
              ) : null}
            </div>
            <p className="text-[12px] text-[#6B6B6B] dark:text-[#A8A1A2] mt-0.5">
              {experience.duration || "4 weeks of use"}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenJourney}
          aria-label="View experience journey"
          className="w-8 h-8 rounded-full flex items-center justify-center text-[#6B6B6B] dark:text-[#A8A1A2] hover:bg-[#F7F4F4] dark:hover:bg-[#1B1316] cursor-pointer shrink-0"
        >
          <MoreHorizontal size={17} />
        </button>
      </div>

      {/* Quote Body */}
      <p className="text-[14.5px] leading-[1.48] text-[#111111] dark:text-[#F5F3F2]">
        {experience.body}
      </p>

      {/* Before / After Comparison Photos */}
      {experience.beforePhoto && experience.afterPhoto ? (
        <div className="grid grid-cols-2 gap-2.5">
          <div className="space-y-1.5 text-center">
            <button
              type="button"
              onClick={onOpenJourney}
              className="w-full aspect-[4/3] rounded-[14px] overflow-hidden bg-[#F4F1EF] dark:bg-[#1B1316] border border-[#ECE8E8] dark:border-[#261C1F] cursor-pointer block"
            >
              <SafeImage
                src={experience.beforePhoto}
                alt={experience.beforeLabel || "Week 1"}
                className="w-full h-full object-cover"
              />
            </button>
            <p className="text-[12px] font-medium text-[#2A1B1D] dark:text-[#A8A1A2]">
              {experience.beforeLabel || "Week 1"}
            </p>
          </div>
          <div className="space-y-1.5 text-center">
            <button
              type="button"
              onClick={onOpenJourney}
              className="w-full aspect-[4/3] rounded-[14px] overflow-hidden bg-[#F4F1EF] dark:bg-[#1B1316] border border-[#ECE8E8] dark:border-[#261C1F] cursor-pointer block"
            >
              <SafeImage
                src={experience.afterPhoto}
                alt={experience.afterLabel || "Week 6"}
                className="w-full h-full object-cover"
              />
            </button>
            <p className="text-[12px] font-medium text-[#2A1B1D] dark:text-[#A8A1A2]">
              {experience.afterLabel || "Week 6"}
            </p>
          </div>
        </div>
      ) : null}

      {/* Interactive Footer */}
      <div className="flex items-center justify-between pt-0.5">
        <div className="flex items-center gap-5">
          <button
            type="button"
            onClick={onToggleLike}
            className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#111111] dark:text-[#F5F3F2] cursor-pointer tabular-nums"
          >
            <Heart
              size={18}
              className={
                liked
                  ? "fill-[#690719] text-[#690719] dark:fill-[#D1687A] dark:text-[#D1687A]"
                  : "text-[#690719] dark:text-[#D1687A]"
              }
            />
            <span>{formatCompactCount(displayLikes).toUpperCase()}</span>
          </button>

          <button
            type="button"
            onClick={onOpenJourney}
            className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#111111] dark:text-[#F5F3F2] cursor-pointer tabular-nums"
          >
            <MessageCircle
              size={18}
              className="text-[#690719] dark:text-[#D1687A]"
            />
            <span>{displayComments}</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onToggleSave}
          aria-label={saved ? "Remove bookmark" : "Bookmark experience"}
          className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-[#F7F4F4] dark:hover:bg-[#1B1316] cursor-pointer"
        >
          <Bookmark
            size={18}
            className={
              saved
                ? "fill-[#690719] text-[#690719] dark:fill-[#D1687A] dark:text-[#D1687A]"
                : "text-[#690719] dark:text-[#A8A1A2]"
            }
          />
        </button>
      </div>
    </article>
  );
}

/* Screen 05 Question Card */
function DiscoverQuestionRowCard({
  question,
  productImage,
  onSelect,
}: {
  question: CommunityQuestion;
  productImage?: string;
  onSelect: () => void;
}) {
  const answerCount =
    question.answersCountLabel ?? Math.max(question.answers.length, 1);
  const thumb = question.productImage || productImage;

  return (
    <div
      onClick={onSelect}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect();
        }
      }}
      className="rounded-[20px] bg-white dark:bg-[#120C0E] border border-[#ECE8E8] dark:border-[#261C1F] hover:border-[#690719]/40 dark:hover:border-[#3A2B30] p-4 space-y-3 cursor-pointer transition-colors"
    >
      {/* Top Row: Avatar, Author + Timestamp, Menu */}
      <div className="flex items-start justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-full overflow-hidden border border-[#ECE8E8] dark:border-[#261C1F] shrink-0 bg-[#F4F1EF] dark:bg-[#1B1316]">
            <SafeImage
              src={question.authorAvatar || thumb || imgMomentMorning}
              alt={question.author}
              className="w-full h-full object-cover"
            />
          </div>
          <div className="min-w-0 leading-tight">
            <p className="text-[13.5px] font-bold text-[#111111] dark:text-[#F5F3F2] truncate">
              {question.author}
            </p>
            <p className="text-[11.5px] text-[#6B6B6B] dark:text-[#A8A1A2] mt-0.5">
              {question.createdAt}
            </p>
          </div>
        </div>

        <button
          type="button"
          aria-label="Question options"
          onClick={(e) => {
            e.stopPropagation();
            onSelect();
          }}
          className="w-8 h-8 rounded-full flex items-center justify-center text-[#6B6B6B] dark:text-[#A8A1A2] hover:bg-[#F7F4F4] dark:hover:bg-[#1B1316] shrink-0 cursor-pointer"
        >
          <MoreHorizontal size={17} />
        </button>
      </div>

      {/* Question Headline + Optional Product Thumb */}
      <div className="flex items-start justify-between gap-3">
        <p className="text-[15.5px] font-bold leading-snug text-[#111111] dark:text-[#F5F3F2] flex-1">
          {question.title}
        </p>
        {thumb ? (
          <div className="w-12 h-14 rounded-[10px] bg-[#F4F1EF] dark:bg-[#1B1316] border border-[#ECE8E8] dark:border-[#261C1F] overflow-hidden shrink-0">
            <SafeImage
              src={thumb}
              alt={question.productName || "Product"}
              className="w-full h-full object-cover"
            />
          </div>
        ) : null}
      </div>

      {/* Answers Count */}
      <p className="text-[13px] font-bold text-[#111111] dark:text-[#F5F3F2] tabular-nums">
        {answerCount} {answerCount === 1 ? "answer" : "answers"}
      </p>
    </div>
  );
}

export function DiscoverPage() {
  /* 5-Stage Discover-to-Decision Navigation State */
  const [stage, setStage] = useState<DiscoverStage>("hub");
  const [previousStage, setPreviousStage] = useState<"hub" | "search">("hub");
  const [hubFilter, setHubFilter] = useState<HubFilterId>("For you");

  /* Stage 02 Search State */
  const [query, setQuery] = useState("");
  const [searchTab, setSearchTab] = useState<SearchCategoryTab>("All");
  const [selectedDomain, setSelectedDomain] = useState<BeautyDomain | "All">("All");
  const [skinFilter, setSkinFilter] = useState<string>("All");
  const [concernFilter, setConcernFilter] = useState<string>("All");
  const [priceFilter, setPriceFilter] = useState<string>("All");
  const [activeDropdown, setActiveDropdown] = useState<
    "skin" | "concern" | "price" | null
  >(null);
  const [productResults, setProductResults] = useState<Product[]>(CATALOG_PRODUCTS);
  const [loading, setLoading] = useState(false);

  /* Stage 03 / 04 / 05 Product State */
  const [selectedProductId, setSelectedProductId] = useState<string>(
    CATALOG_PRODUCTS[0].id,
  );
  const [productSubView, setProductSubView] =
    useState<ProductSubView>("overview");
  const [overviewTab, setOverviewTab] = useState<"experiences" | "questions">(
    "experiences",
  );
  const [heroSlideIdx, setHeroSlideIdx] = useState(0);
  const [productMenuOpen, setProductMenuOpen] = useState(false);
  const [expSkinFilter, setExpSkinFilter] = useState<ExperienceSkinFilter>("All");
  const [likedExperiences, setLikedExperiences] = useState<Record<string, boolean>>({});
  const [savedExperiences, setSavedExperiences] = useState<Record<string, boolean>>({});

  const creatorsRailRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const [isSearchFocused, setIsSearchFocused] = useState(false);

  const searchHistory = useUnmaskStore((s) => s.searchHistory);
  const addSearchHistory = useUnmaskStore((s) => s.addSearchHistory);
  const removeSearchHistoryItem = useUnmaskStore((s) => s.removeSearchHistoryItem);
  const clearSearchHistory = useUnmaskStore((s) => s.clearSearchHistory);

  const creators = useUnmaskStore((s) => s.creators);
  const followedCreators = useUnmaskStore((s) => s.followedCreators);
  const toggleFollowCreator = useUnmaskStore((s) => s.toggleFollowCreator);

  const moments = useUnmaskStore((s) => s.moments);
  const questions = useUnmaskStore((s) => s.questions);
  const experiences = useUnmaskStore((s) => s.experiences);
  const rituals = useUnmaskStore((s) => s.rituals);
  const savedProducts = useUnmaskStore((s) => s.savedProducts);
  const customProducts = useUnmaskStore((s) => s.customProducts);

  const toggleSaveProduct = useUnmaskStore((s) => s.toggleSaveProduct);
  const navigateContext = useUnmaskStore((s) => s.navigateContext);
  const openAskModal = useUnmaskStore((s) => s.openAskModal);
  const openMomentComposer = useUnmaskStore((s) => s.openMomentComposer);
  const openAddShelfModal = useUnmaskStore((s) => s.openAddShelfModal);
  const setCreateRitualModalOpen = useUnmaskStore(
    (s) => s.setCreateRitualModalOpen,
  );

  const allCatalogProducts = useMemo(
    () => [...CATALOG_PRODUCTS, ...customProducts],
    [customProducts],
  );

  const setTabLocalSubScreen = useNavigationStore((s) => s.setTabLocalSubScreen);

  useEffect(() => {
    const isPushed = stage !== "hub";
    const depth =
      stage === "product" ? (previousStage === "search" ? 2 : 1) : stage === "search" ? 1 : 0;

    setTabLocalSubScreen("discover", isPushed, {
      depth,
      onBack: () => {
        if (stage === "product") {
          if (productSubView !== "overview") {
            setProductSubView("overview");
          } else {
            setStage(previousStage);
          }
        } else if (stage === "search") {
          setStage("hub");
          setActiveDropdown(null);
        }
      },
    });
  }, [stage, previousStage, productSubView, setTabLocalSubScreen]);

  useEffect(() => {
    let active = true;
    const term = query.trim();
    if (!term) {
      setProductResults(allCatalogProducts);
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
  }, [query, allCatalogProducts]);

  const openSearchStage = (opts?: {
    q?: string;
    tab?: SearchCategoryTab;
    domain?: BeautyDomain | "All";
    concern?: string;
    skin?: string;
    focusInput?: boolean;
  }) => {
    if (opts?.q !== undefined) {
      setQuery(opts.q);
      if (opts.q.trim()) addSearchHistory(opts.q.trim());
    }
    setSearchTab(opts?.tab ?? "All");
    setSelectedDomain(opts?.domain ?? "All");
    setConcernFilter(opts?.concern ?? "All");
    setSkinFilter(opts?.skin ?? "All");
    setPriceFilter("All");
    setActiveDropdown(null);
    setStage("search");
    if (opts?.focusInput) {
      window.setTimeout(() => searchInputRef.current?.focus(), 40);
    }
  };

  const openProductStage = (
    productId: string,
    from: "hub" | "search",
    initialView: ProductSubView = "overview",
  ) => {
    setPreviousStage(from);
    setSelectedProductId(productId);
    setProductSubView(initialView);
    setHeroSlideIdx(0);
    setProductMenuOpen(false);
    setExpSkinFilter("All");
    setStage("product");
  };

  /* Ordered Creators (same preserved order: Maya, Tobi, Amara, Nia first) */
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
    const q = query.trim().toLowerCase();
    if (!q || stage !== "search") return sorted;
    return sorted.filter((c) =>
      `${c.name} ${c.handle} ${c.headline} ${c.skinContext}`
        .toLowerCase()
        .includes(q),
    );
  }, [creators, query, stage]);

  /* Stage 01 Hub Trending Products filtered by hubFilter pill */
  const hubTrendingProducts = useMemo(() => {
    const priority = [
      "prod-nova-barrier",
      "prod-lume-clarifying",
      "prod-vere-balance",
      "prod-ordinary-niacinamide",
      "prod-cerave-cleanser",
      "prod-sunroom-spf",
      "prod-dew-days",
    ];
    const rank = new Map(priority.map((id, idx) => [id, idx]));
    const sorted = [...allCatalogProducts].sort(
      (a, b) => (rank.get(a.id) ?? 99) - (rank.get(b.id) ?? 99),
    );

    if (hubFilter === "For you") return sorted;
    if (hubFilter === "Oily Skin") {
      return sorted.filter((p) =>
        (p.skinTypes ?? []).some((s) => s.toLowerCase().includes("oily")),
      );
    }
    if (hubFilter === "Dark Spots") {
      return sorted.filter((p) =>
        (p.concerns ?? []).some((c) => c.toLowerCase().includes("dark spots")),
      );
    }
    if (hubFilter === "Barrier Care") {
      return sorted.filter((p) =>
        (p.concerns ?? []).some((c) => c.toLowerCase().includes("barrier")),
      );
    }
    return [...sorted].reverse();
  }, [allCatalogProducts, hubFilter]);

  /* Stage 01 Hub Trending Moments */
  const hubTrendingMoments = useMemo(() => {
    if (hubFilter === "For you" || hubFilter === "Newest") return moments;
    if (hubFilter === "Oily Skin") {
      const oily = moments.filter((m) =>
        `${m.skinType || ""} ${m.caption}`.toLowerCase().includes("oily"),
      );
      return oily.length > 0 ? oily : moments;
    }
    if (hubFilter === "Barrier Care") {
      const barrier = moments.filter((m) =>
        `${m.circleName || ""} ${m.caption} ${m.product || ""}`
          .toLowerCase()
          .includes("barrier"),
      );
      return barrier.length > 0 ? barrier : moments;
    }
    return moments;
  }, [moments, hubFilter]);

  /* Stage 02 Search Filtering */
  const qLower = query.trim().toLowerCase();

  const filteredSearchProducts = useMemo(() => {
    return productResults.filter((p) => {
      if (selectedDomain !== "All" && p.domain !== selectedDomain) return false;
      if (
        skinFilter !== "All" &&
        !(p.skinTypes ?? []).some((s) =>
          s.toLowerCase().includes(skinFilter.toLowerCase()),
        )
      ) {
        return false;
      }
      if (
        concernFilter !== "All" &&
        !(p.concerns ?? []).some((c) =>
          c.toLowerCase().includes(concernFilter.toLowerCase()),
        )
      ) {
        return false;
      }
      if (priceFilter !== "All" && p.price !== undefined) {
        if (priceFilter === "Under $20" && p.price >= 20) return false;
        if (priceFilter === "$20–$30" && (p.price < 20 || p.price > 30))
          return false;
        if (priceFilter === "$30+" && p.price <= 30) return false;
      }
      return true;
    });
  }, [productResults, selectedDomain, skinFilter, concernFilter, priceFilter]);

  const matchedProductIds = useMemo(
    () => new Set(filteredSearchProducts.map((p) => p.id)),
    [filteredSearchProducts],
  );

  const filteredSearchMoments = useMemo(() => {
    return moments.filter((m) => {
      if (
        skinFilter !== "All" &&
        !(m.skinType || "").toLowerCase().includes(skinFilter.toLowerCase())
      ) {
        return false;
      }
      if (!qLower) {
        if (selectedDomain === "All") return true;
        const linked = allCatalogProducts.find((p) => p.id === m.productId);
        return !linked || linked.domain === selectedDomain;
      }
      return (
        `${m.caption} ${m.name} ${m.product || ""} ${m.momentBeat || ""} ${m.circleName || ""}`
          .toLowerCase()
          .includes(qLower) ||
        (m.productId ? matchedProductIds.has(m.productId) : false)
      );
    });
  }, [moments, qLower, skinFilter, selectedDomain, allCatalogProducts, matchedProductIds]);

  const filteredSearchQuestions = useMemo(() => {
    return questions.filter((item) => {
      if (selectedDomain !== "All" && item.category !== selectedDomain)
        return false;
      if (
        skinFilter !== "All" &&
        !(item.skinType || "").toLowerCase().includes(skinFilter.toLowerCase())
      ) {
        return false;
      }
      if (!qLower) return true;
      return (
        `${item.title} ${item.body} ${item.productName || ""} ${item.productBrand || ""}`
          .toLowerCase()
          .includes(qLower) ||
        (item.productId ? matchedProductIds.has(item.productId) : false)
      );
    });
  }, [questions, qLower, selectedDomain, skinFilter, matchedProductIds]);

  /* Active Product for Stages 03 / 04 / 05 */
  const activeProduct = useMemo(
    () =>
      allCatalogProducts.find((p) => p.id === selectedProductId) ??
      allCatalogProducts[0],
    [allCatalogProducts, selectedProductId],
  );

  const productGallery = useMemo(() => {
    const base = activeProduct.gallery?.length
      ? activeProduct.gallery
      : [activeProduct.heroImageUrl];
    return base.slice(0, 5);
  }, [activeProduct]);

  const productExperiences = useMemo(() => {
    const direct = experiences.filter((e) => e.productId === activeProduct.id);
    // If a product has fewer logged experiences, show related skincare experiences tagged cleanly or direct ones first
    const pool = direct.length > 0 ? direct : experiences;
    if (expSkinFilter === "All") return pool;
    const key = expSkinFilter.replace(" Skin", "").toLowerCase();
    return pool.filter((e) =>
      (e.skinType || "").toLowerCase().includes(key),
    );
  }, [experiences, activeProduct.id, expSkinFilter]);

  const productQuestions = useMemo(() => {
    const direct = questions.filter((q) => q.productId === activeProduct.id);
    return direct.length > 0 ? direct : questions.slice(0, 3);
  }, [questions, activeProduct.id]);

  const productMoments = useMemo(() => {
    const direct = moments.filter((m) => m.productId === activeProduct.id);
    if (direct.length >= 3) return direct;
    const filler = moments.filter((m) => m.productId !== activeProduct.id);
    return [...direct, ...filler].slice(0, 6);
  }, [moments, activeProduct.id]);

  const productRituals = useMemo(() => {
    const direct = rituals.filter((r) =>
      r.steps.some((s) => s.productId === activeProduct.id),
    );
    return direct.length > 0 ? direct : rituals.slice(0, 2);
  }, [rituals, activeProduct.id]);

  /* ============================================================================
     STAGE 03 / 04 / 05: PRODUCT DETAIL, EXPERIENCES & QUESTIONS FLOW
     ============================================================================ */
  if (stage === "product") {
    const isSaved = savedProducts.includes(activeProduct.id);
    const shortTitle =
      activeProduct.name.replace(activeProduct.brand, "").trim() ||
      activeProduct.name;
    const expTotalCount =
      activeProduct.experiencesCount ?? Math.max(productExperiences.length, 240);
    const qTotalCount =
      activeProduct.questionsCount ?? Math.max(productQuestions.length, 48);

    const renderProductTabPills = () => (
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
        {(
          [
            {
              id: "experiences",
              label: "Experiences",
              active:
                (productSubView === "overview" && overviewTab === "experiences") ||
                productSubView === "experiences",
            },
            {
              id: "questions",
              label: "Questions",
              active:
                (productSubView === "overview" && overviewTab === "questions") ||
                productSubView === "questions",
            },
            {
              id: "rituals",
              label: "Rituals",
              active: productSubView === "rituals",
            },
            {
              id: "moments",
              label: "Moments",
              active: productSubView === "moments",
            },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => {
              if (tab.id === "experiences") {
                if (productSubView === "overview") {
                  if (overviewTab === "experiences") {
                    setProductSubView("experiences");
                  } else {
                    setOverviewTab("experiences");
                  }
                } else {
                  setOverviewTab("experiences");
                  setProductSubView("overview");
                }
              } else if (tab.id === "questions") {
                if (productSubView === "overview") {
                  if (overviewTab === "questions") {
                    setProductSubView("questions");
                  } else {
                    setOverviewTab("questions");
                  }
                } else {
                  setProductSubView("questions");
                }
              } else {
                setProductSubView(tab.id);
              }
            }}
            className={`min-h-[36px] px-4 py-1.5 rounded-full text-[13px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              tab.active
                ? "bg-[#690719] dark:bg-[#7A0B20] text-white dark:text-[#F5F3F2] shadow-xs"
                : "bg-[#F6F3F2] dark:bg-[#1B1316] border border-[#ECE8E6] dark:border-[#261C1F] text-[#2A1B1D] dark:text-[#A8A1A2] hover:text-[#111111] dark:hover:text-[#F5F3F2]"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>
    );

    /* Screen 03 (Flow 1) / Screen 01 (Flow 2): Product (Tabs) Overview */
    if (productSubView === "overview") {
      const featuredQuestion = productQuestions[0];
      const featuredAnswerCount = featuredQuestion
        ? featuredQuestion.answersCountLabel ??
          Math.max(featuredQuestion.answers.length, 1)
        : 0;

      return (
        <div className="space-y-4">
          {/* Studio Hero Showcase */}
          <section className="relative rounded-[22px] overflow-hidden bg-gradient-to-b from-[#FAF7F5] to-[#EFEAE5] dark:from-[#171113] dark:to-[#0F0A0C] border border-[#ECE7E4] dark:border-[#261C1F]">
            {/* Top floating Back + Share + Overflow buttons */}
            <div className="flex items-center justify-between px-3 pt-3 relative z-20">
              <button
                type="button"
                aria-label="Go back"
                onClick={() => setStage(previousStage)}
                className="w-10 h-10 rounded-full bg-white/80 dark:bg-[#1B1316]/90 backdrop-blur-sm border border-black/5 dark:border-[#2C2023] flex items-center justify-center text-[#111111] dark:text-[#F5F3F2] cursor-pointer hover:scale-[1.03] transition-transform"
              >
                <ArrowLeft size={19} />
              </button>

              <div className="relative flex items-center gap-2">
                <button
                  type="button"
                  aria-label="Share product"
                  onClick={() => {
                    if (navigator.share) {
                      void navigator.share({
                        title: `${activeProduct.name} on Unmask`,
                        text: activeProduct.description,
                      });
                    }
                  }}
                  className="w-10 h-10 rounded-full bg-white/80 dark:bg-[#1B1316]/90 backdrop-blur-sm border border-black/5 dark:border-[#2C2023] flex items-center justify-center text-[#111111] dark:text-[#F5F3F2] cursor-pointer"
                >
                  <Share2 size={17} />
                </button>

                <button
                  type="button"
                  aria-label="Product actions"
                  onClick={() => setProductMenuOpen((v) => !v)}
                  className="w-10 h-10 rounded-full bg-white/80 dark:bg-[#1B1316]/90 backdrop-blur-sm border border-black/5 dark:border-[#2C2023] flex items-center justify-center text-[#111111] dark:text-[#F5F3F2] cursor-pointer"
                >
                  <MoreHorizontal size={19} />
                </button>

                {productMenuOpen ? (
                  <div className="absolute right-0 mt-1.5 w-52 rounded-[14px] bg-white dark:bg-[#1B1316] border border-[#E8E7E5] dark:border-[#2C2023] shadow-lg py-1.5 z-30">
                    <button
                      type="button"
                      onClick={() => {
                        setProductMenuOpen(false);
                        openAddShelfModal(activeProduct.id);
                      }}
                      className="w-full px-3.5 py-2.5 text-left text-[13px] font-medium text-[#111111] dark:text-[#F5F3F2] hover:bg-[#F7F4F4] dark:hover:bg-[#241A1D] flex items-center gap-2.5 cursor-pointer"
                    >
                      <PackagePlus size={15} className="text-[#690719] dark:text-[#D1687A]" />
                      <span>Add to My Shelf</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setProductMenuOpen(false);
                        navigateContext({ type: "brand", id: activeProduct.brandId });
                      }}
                      className="w-full px-3.5 py-2.5 text-left text-[13px] font-medium text-[#111111] dark:text-[#F5F3F2] hover:bg-[#F7F4F4] dark:hover:bg-[#241A1D] flex items-center gap-2.5 cursor-pointer"
                    >
                      <BadgeCheck size={15} className="text-[#690719] dark:text-[#D1687A]" />
                      <span>View {activeProduct.brand} Profile</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setProductMenuOpen(false);
                        navigateContext({ type: "product", id: activeProduct.id });
                      }}
                      className="w-full px-3.5 py-2.5 text-left text-[13px] font-medium text-[#111111] dark:text-[#F5F3F2] hover:bg-[#F7F4F4] dark:hover:bg-[#241A1D] flex items-center gap-2.5 cursor-pointer"
                    >
                      <Sparkles size={15} className="text-[#690719] dark:text-[#D1687A]" />
                      <span>Full Ingredients & Claims</span>
                    </button>
                  </div>
                ) : null}
              </div>
            </div>

            {/* Studio Bottle Frame */}
            <div className="px-6 pt-1 pb-4 flex flex-col items-center">
              <div className="w-[210px] sm:w-[240px] aspect-[1/1.02] rounded-[18px] overflow-hidden shadow-xs">
                <SafeImage
                  src={productGallery[heroSlideIdx] ?? activeProduct.heroImageUrl}
                  alt={activeProduct.name}
                  className="w-full h-full object-cover"
                />
              </div>

              {/* 5 Carousel Dots */}
              <div className="flex items-center gap-1.5 pt-3">
                {Array.from({ length: 5 }).map((_, idx) => {
                  const active = idx === heroSlideIdx;
                  return (
                    <button
                      key={`dot-${idx}`}
                      type="button"
                      aria-label={`Product angle ${idx + 1}`}
                      onClick={() => setHeroSlideIdx(idx % productGallery.length)}
                      className={`h-1.5 rounded-full transition-all cursor-pointer ${
                        active
                          ? "w-4 bg-[#690719] dark:bg-[#D1687A]"
                          : "w-1.5 bg-[#C8BFC1] dark:bg-[#3A2B30]"
                      }`}
                    />
                  );
                })}
              </div>
            </div>
          </section>

          {/* Product Identity Row */}
          <section className="space-y-2.5">
            <div>
              <button
                type="button"
                onClick={() =>
                  navigateContext({ type: "brand", id: activeProduct.brandId })
                }
                className="text-[13px] font-bold tracking-[0.04em] uppercase text-[#111111] dark:text-[#D1687A] hover:underline cursor-pointer"
              >
                {activeProduct.brand}
              </button>
              <h1 className="text-[26px] sm:text-[30px] font-bold tracking-tight leading-tight text-[#111111] dark:text-[#F5F3F2]">
                {shortTitle}
              </h1>
              <p className="text-[13.5px] leading-snug text-[#4A4445] dark:text-[#A8A1A2] mt-1 line-clamp-2">
                {activeProduct.description}
              </p>
            </div>

            <div className="flex items-center justify-between pt-0.5">
              <span className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-[#111111] dark:text-[#F5F3F2] tabular-nums">
                <Users
                  size={16}
                  className="text-[#690719] dark:text-[#D1687A]"
                />
                <span>
                  {formatCompactCount(activeProduct.activeUsersCount).toUpperCase()} people are using this
                </span>
              </span>

              <button
                type="button"
                aria-label={isSaved ? "Unsave product" : "Save product"}
                onClick={() => toggleSaveProduct(activeProduct.id)}
                className="w-10 h-10 rounded-full flex items-center justify-center hover:bg-[#F7F4F4] dark:hover:bg-[#1B1316] cursor-pointer"
              >
                <Bookmark
                  size={20}
                  className={
                    isSaved
                      ? "fill-[#690719] text-[#690719] dark:fill-[#D1687A] dark:text-[#D1687A]"
                      : "text-[#690719] dark:text-[#A8A1A2]"
                  }
                />
              </button>
            </div>
          </section>

          {/* 4 Tab Pills */}
          {renderProductTabPills()}

          {overviewTab === "questions" ? (
            /* Flow 2 Screen 01: Questions about this product preview */
            <section className="space-y-3 pt-1">
              <div className="flex items-center justify-between">
                <h2 className="text-[17px] font-bold text-[#111111] dark:text-[#F5F3F2]">
                  Questions about this product
                </h2>
                <button
                  type="button"
                  onClick={() => setProductSubView("questions")}
                  className="text-[13px] font-semibold text-[#690719] dark:text-[#D1687A] inline-flex items-center gap-0.5 cursor-pointer hover:underline"
                >
                  <span>See all</span>
                  <ChevronRight size={14} />
                </button>
              </div>

              {featuredQuestion ? (
                <button
                  type="button"
                  onClick={() =>
                    navigateContext({
                      type: "question",
                      id: featuredQuestion.id,
                    })
                  }
                  className="w-full rounded-[18px] bg-[#FAF8F8] dark:bg-[#120C0E] border border-[#ECE8E8] dark:border-[#261C1F] hover:border-[#690719]/40 dark:hover:border-[#3A2B30] p-3.5 flex items-center gap-3 text-left cursor-pointer transition-colors"
                >
                  <div className="w-10 h-10 rounded-full overflow-hidden border border-[#ECE8E8] dark:border-[#261C1F] shrink-0">
                    <SafeImage
                      src={
                        featuredQuestion.authorAvatar ||
                        activeProduct.heroImageUrl
                      }
                      alt={featuredQuestion.author}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex-1 min-w-0 space-y-0.5">
                    <p className="text-[12px] font-semibold text-[#6B6B6B] dark:text-[#A8A1A2]">
                      {featuredQuestion.author}
                    </p>
                    <p className="text-[14px] font-bold text-[#111111] dark:text-[#F5F3F2] leading-snug line-clamp-2">
                      {featuredQuestion.title}
                    </p>
                    <p className="text-[12px] font-medium text-[#6B6B6B] dark:text-[#A8A1A2] tabular-nums pt-0.5">
                      {featuredAnswerCount}{" "}
                      {featuredAnswerCount === 1 ? "answer" : "answers"}
                    </p>
                  </div>
                  <ChevronRight
                    size={17}
                    className="text-[#690719] dark:text-[#D1687A] shrink-0"
                  />
                </button>
              ) : null}

              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => openAskModal(activeProduct.id)}
                  className="w-full min-h-[48px] px-5 py-3 rounded-full bg-gradient-to-r from-[#6D081B] to-[#4A0410] dark:from-[#7A0B20] dark:to-[#690719] hover:opacity-95 text-white dark:text-[#F5F3F2] text-[14.5px] font-semibold inline-flex items-center justify-center gap-2 shadow-sm cursor-pointer transition-opacity"
                >
                  <HelpCircle size={18} strokeWidth={2.1} />
                  <span>Ask a Question</span>
                </button>
              </div>
            </section>
          ) : (
            /* Flow 1 Screen 03: Real Experiences Preview Section */
            <>
              <section className="space-y-3 pt-1">
                <button
                  type="button"
                  onClick={() => setProductSubView("experiences")}
                  className="w-full flex items-center justify-between text-left group cursor-pointer"
                >
                  <h2 className="text-[17px] font-bold text-[#111111] dark:text-[#F5F3F2] tabular-nums">
                    Real Experiences ({formatCompactCount(expTotalCount).toUpperCase()})
                  </h2>
                  <ChevronRight
                    size={18}
                    className="text-[#690719] dark:text-[#D1687A] transition-transform group-hover:translate-x-0.5"
                  />
                </button>

                <div className="grid grid-cols-3 gap-2.5">
                  {productMoments.slice(0, 3).map((m) => (
                    <VideoMomentTile
                      key={`prev-${m.id}`}
                      moment={m}
                      onSelect={() =>
                        navigateContext({ type: "moment", id: m.id })
                      }
                    />
                  ))}
                </div>
              </section>

              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => openMomentComposer("Skin update")}
                  className="w-full min-h-[48px] px-5 py-3 rounded-full bg-gradient-to-r from-[#6D081B] to-[#4A0410] dark:from-[#7A0B20] dark:to-[#690719] hover:opacity-95 text-white dark:text-[#F5F3F2] text-[14.5px] font-semibold inline-flex items-center justify-center gap-2 shadow-sm cursor-pointer transition-opacity"
                >
                  <Plus size={18} strokeWidth={2.3} />
                  <span>Share Your Experience</span>
                </button>
              </div>
            </>
          )}
        </div>
      );
    }

    /* Screens 04 & 05 (+ Rituals / Moments sub-views) */
    return (
      <div className="space-y-4">
        {/* Sticky-feeling Top Back + 4 Tab Pills Header */}
        <div className="flex items-center gap-2.5 pb-1">
          <button
            type="button"
            aria-label="Back to product overview"
            onClick={() => setProductSubView("overview")}
            className="w-9 h-9 -ml-1 rounded-full flex items-center justify-center text-[#111111] dark:text-[#F5F3F2] hover:bg-[#F7F4F4] dark:hover:bg-[#1B1316] cursor-pointer shrink-0"
          >
            <ArrowLeft size={19} />
          </button>
          <div className="flex-1 min-w-0">{renderProductTabPills()}</div>
        </div>

        {/* SCREEN 04: EXPERIENCES */}
        {productSubView === "experiences" ? (
          <section className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h1 className="text-[22px] sm:text-[24px] font-bold tracking-tight text-[#111111] dark:text-[#F5F3F2] tabular-nums">
                Real Experiences ({formatCompactCount(expTotalCount).toUpperCase()})
              </h1>
              <button
                type="button"
                onClick={() => openMomentComposer("Skin update")}
                className="min-h-[34px] px-3.5 rounded-full bg-[#690719] dark:bg-[#7A0B20] text-white text-[12px] font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
              >
                <Plus size={14} />
                <span>Share</span>
              </button>
            </div>

            {/* Skin-type filter pills */}
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
              {(
                ["All", "Oily Skin", "Combination", "Dry Skin"] as const
              ).map((skinOpt) => {
                const active = expSkinFilter === skinOpt;
                return (
                  <button
                    key={skinOpt}
                    type="button"
                    onClick={() => setExpSkinFilter(skinOpt)}
                    className={`min-h-[34px] px-3.5 py-1.5 rounded-full text-[12.5px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      active
                        ? "bg-[#690719] dark:bg-[#7A0B20] text-white dark:text-[#F5F3F2]"
                        : "bg-[#F6F3F2] dark:bg-[#120C0E] border border-[#ECE8E6] dark:border-[#261C1F] text-[#2A1B1D] dark:text-[#A8A1A2]"
                    }`}
                  >
                    {skinOpt}
                  </button>
                );
              })}
            </div>

            {productExperiences.length === 0 ? (
              <EmptyState
                title={`No ${expSkinFilter} logs yet`}
                reason="Try switching back to All skin types or share your own progress timeline."
                actionLabel="Show All Skin Types"
                onAction={() => setExpSkinFilter("All")}
              />
            ) : (
              <div className="space-y-4">
                {productExperiences.map((exp) => (
                  <DiscoverExperienceCard
                    key={exp.id}
                    experience={exp}
                    liked={!!likedExperiences[exp.id]}
                    saved={!!savedExperiences[exp.id]}
                    onToggleLike={() =>
                      setLikedExperiences((prev) => ({
                        ...prev,
                        [exp.id]: !prev[exp.id],
                      }))
                    }
                    onToggleSave={() =>
                      setSavedExperiences((prev) => ({
                        ...prev,
                        [exp.id]: !prev[exp.id],
                      }))
                    }
                    onOpenAuthor={() =>
                      navigateContext({ type: "creator", id: exp.authorId })
                    }
                    onOpenJourney={() =>
                      exp.journeyId
                        ? navigateContext({ type: "journey", id: exp.journeyId })
                        : navigateContext({ type: "product", id: exp.productId })
                    }
                  />
                ))}
              </div>
            )}
          </section>
        ) : null}

        {/* SCREEN 05: QUESTIONS */}
        {productSubView === "questions" ? (
          <section className="space-y-4">
            <h1 className="text-[22px] sm:text-[24px] font-bold tracking-tight text-[#111111] dark:text-[#F5F3F2] tabular-nums">
              Questions ({qTotalCount})
            </h1>

            <button
              type="button"
              onClick={() => openAskModal(activeProduct.id)}
              className="w-full min-h-[48px] px-5 py-3 rounded-full bg-gradient-to-r from-[#6D081B] to-[#4A0410] dark:from-[#7A0B20] dark:to-[#690719] hover:opacity-95 text-white dark:text-[#F5F3F2] text-[14.5px] font-semibold inline-flex items-center justify-center gap-2 shadow-sm cursor-pointer transition-opacity"
            >
              <HelpCircle size={18} strokeWidth={2.1} />
              <span>Ask a Question</span>
            </button>

            <div className="space-y-3">
              {productQuestions.map((question) => (
                <DiscoverQuestionRowCard
                  key={question.id}
                  question={question}
                  productImage={activeProduct.heroImageUrl}
                  onSelect={() =>
                    navigateContext({ type: "question", id: question.id })
                  }
                />
              ))}
            </div>
          </section>
        ) : null}

        {/* RITUALS SUB-VIEW */}
        {productSubView === "rituals" ? (
          <section className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h1 className="text-[22px] sm:text-[24px] font-bold tracking-tight text-[#111111] dark:text-[#F5F3F2]">
                Rituals with {shortTitle}
              </h1>
              <button
                type="button"
                onClick={() => setCreateRitualModalOpen(true)}
                className="min-h-[36px] px-3.5 rounded-full bg-[#690719] dark:bg-[#7A0B20] text-white text-[12.5px] font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
              >
                <Plus size={14} />
                <span>New Ritual</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {productRituals.map((ritual) => (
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

        {/* MOMENTS SUB-VIEW */}
        {productSubView === "moments" ? (
          <section className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h1 className="text-[22px] sm:text-[24px] font-bold tracking-tight text-[#111111] dark:text-[#F5F3F2] tabular-nums">
                Moments ({productMoments.length})
              </h1>
              <button
                type="button"
                onClick={() => openMomentComposer("Skin update")}
                className="min-h-[36px] px-3.5 rounded-full bg-[#690719] dark:bg-[#7A0B20] text-white text-[12.5px] font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
              >
                <Plus size={14} />
                <span>Share</span>
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              {productMoments.map((m) => (
                <VideoMomentTile
                  key={`prod-mom-${m.id}`}
                  moment={m}
                  onSelect={() => navigateContext({ type: "moment", id: m.id })}
                />
              ))}
            </div>
          </section>
        ) : null}
      </div>
    );
  }

  /* ============================================================================
     STAGE 02: SEARCH RESULTS
     ============================================================================ */
  if (stage === "search") {
    const productsCount = filteredSearchProducts.length;
    const momentsCount = filteredSearchMoments.length;
    const questionsCount = filteredSearchQuestions.length;
    const creatorsCount = orderedCreators.length;
    const allCount = productsCount + momentsCount + questionsCount + creatorsCount;

    const showProducts =
      (searchTab === "All" || searchTab === "Products") && productsCount > 0;
    const showMoments =
      (searchTab === "All" || searchTab === "Moments") && momentsCount > 0;
    const showQuestions =
      (searchTab === "All" || searchTab === "Questions") && questionsCount > 0;
    const showCreators =
      (searchTab === "All" || searchTab === "Creators") && creatorsCount > 0;

    return (
      <div className="space-y-4">
        {/* Top Bar: Back arrow + Search Pill */}
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            aria-label="Back to Discover"
            onClick={() => {
              setStage("hub");
              setActiveDropdown(null);
            }}
            className="w-10 h-10 -ml-1.5 rounded-full flex items-center justify-center text-[#111111] dark:text-[#F5F3F2] hover:bg-[#F7F4F4] dark:hover:bg-[#1B1316] cursor-pointer shrink-0"
          >
            <ArrowLeft size={20} />
          </button>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (query.trim()) addSearchHistory(query.trim());
            }}
            className="flex-1 h-[44px] px-3.5 rounded-full bg-[#F5F1F1] dark:bg-[#120C0E] border border-[#ECE6E7] dark:border-[#261C1F] focus-within:border-[#690719] dark:focus-within:border-[#7A0B20] flex items-center gap-2 transition-colors"
          >
            <Search
              size={17}
              className="text-[#690719] dark:text-[#A8A1A2] shrink-0"
            />
            <input
              ref={searchInputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search products, people, questions..."
              className="flex-1 bg-transparent text-[14px] text-[#111111] dark:text-[#F5F3F2] placeholder:text-[#6B6B6B] dark:placeholder:text-[#787072] outline-none min-w-0"
            />
            {query ? (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setQuery("")}
                className="w-6 h-6 rounded-full bg-[#D8D0D2] dark:bg-[#2C2023] text-white dark:text-[#F5F3F2] flex items-center justify-center cursor-pointer shrink-0"
              >
                <X size={13} />
              </button>
            ) : null}
          </form>
        </div>

        {/* Quick Search Chips when empty */}
        {!query && searchHistory.length > 0 ? (
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
            <span className="text-[11.5px] text-[#6B6B6B] dark:text-[#A8A1A2] shrink-0">
              Recent:
            </span>
            {searchHistory.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setQuery(item)}
                className="min-h-[30px] px-3 py-1 rounded-full bg-[#F7F4F4] dark:bg-[#120C0E] border border-[#ECE6E7] dark:border-[#261C1F] text-[12px] font-medium text-[#111111] dark:text-[#F5F3F2] inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Clock size={11} className="text-[#6B6B6B] dark:text-[#A8A1A2]" />
                <span>{item}</span>
              </button>
            ))}
            <button
              type="button"
              onClick={clearSearchHistory}
              className="text-[11.5px] text-[#690719] dark:text-[#D1687A] font-medium px-1.5 cursor-pointer shrink-0"
            >
              Clear
            </button>
          </div>
        ) : null}

        {/* Category Count Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
          {(
            [
              { id: "All", label: `All (${formatCompactCount(allCount)})` },
              { id: "Products", label: `Products (${productsCount})` },
              { id: "Moments", label: `Moments (${momentsCount})` },
              { id: "Questions", label: `Questions (${questionsCount})` },
              { id: "Creators", label: `Creators (${creatorsCount})` },
            ] as const
          ).map((tab) => {
            const active = searchTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSearchTab(tab.id)}
                className={`min-h-[36px] px-3.5 py-1.5 rounded-full text-[12.5px] font-semibold whitespace-nowrap shrink-0 cursor-pointer tabular-nums transition-colors ${
                  active
                    ? "bg-[#690719] dark:bg-[#7A0B20] text-white dark:text-[#F5F3F2]"
                    : "bg-[#F6F3F2] dark:bg-[#120C0E] border border-[#ECE8E6] dark:border-[#261C1F] text-[#2A1B1D] dark:text-[#A8A1A2]"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Smart Filter Row */}
        <div className="space-y-2">
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
            <button
              type="button"
              aria-label="Reset smart filters"
              onClick={() => {
                setSkinFilter("All");
                setConcernFilter("All");
                setPriceFilter("All");
                setSelectedDomain("All");
                setActiveDropdown(null);
              }}
              className="w-9 h-9 rounded-full bg-[#F6F3F2] dark:bg-[#120C0E] border border-[#ECE8E6] dark:border-[#261C1F] flex items-center justify-center text-[#2A1B1D] dark:text-[#A8A1A2] shrink-0 cursor-pointer"
            >
              <SlidersHorizontal size={15} />
            </button>

            <button
              type="button"
              onClick={() =>
                setActiveDropdown((d) => (d === "skin" ? null : "skin"))
              }
              className={`min-h-[34px] px-3.5 py-1 rounded-full text-[12.5px] font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                skinFilter !== "All" || activeDropdown === "skin"
                  ? "bg-[#690719] dark:bg-[#7A0B20] text-white"
                  : "bg-[#F6F3F2] dark:bg-[#120C0E] border border-[#ECE8E6] dark:border-[#261C1F] text-[#2A1B1D] dark:text-[#A8A1A2]"
              }`}
            >
              <span>{skinFilter === "All" ? "Skin Type" : skinFilter}</span>
              <ChevronDown size={13} />
            </button>

            <button
              type="button"
              onClick={() =>
                setActiveDropdown((d) => (d === "concern" ? null : "concern"))
              }
              className={`min-h-[34px] px-3.5 py-1 rounded-full text-[12.5px] font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                concernFilter !== "All" || activeDropdown === "concern"
                  ? "bg-[#690719] dark:bg-[#7A0B20] text-white"
                  : "bg-[#F6F3F2] dark:bg-[#120C0E] border border-[#ECE8E6] dark:border-[#261C1F] text-[#2A1B1D] dark:text-[#A8A1A2]"
              }`}
            >
              <span>{concernFilter === "All" ? "Concern" : concernFilter}</span>
              <ChevronDown size={13} />
            </button>

            <button
              type="button"
              onClick={() =>
                setActiveDropdown((d) => (d === "price" ? null : "price"))
              }
              className={`min-h-[34px] px-3.5 py-1 rounded-full text-[12.5px] font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                priceFilter !== "All" || activeDropdown === "price"
                  ? "bg-[#690719] dark:bg-[#7A0B20] text-white"
                  : "bg-[#F6F3F2] dark:bg-[#120C0E] border border-[#ECE8E6] dark:border-[#261C1F] text-[#2A1B1D] dark:text-[#A8A1A2]"
              }`}
            >
              <span>{priceFilter === "All" ? "Price" : priceFilter}</span>
              <ChevronDown size={13} />
            </button>

            {selectedDomain !== "All" ? (
              <button
                type="button"
                onClick={() => setSelectedDomain("All")}
                className="min-h-[34px] px-3 py-1 rounded-full bg-[#F6F1F2] dark:bg-[#1B1316] border border-[#E5DCDF] dark:border-[#2C2023] text-[12px] font-semibold text-[#690719] dark:text-[#D1687A] inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>{selectedDomain}</span>
                <X size={12} />
              </button>
            ) : null}
          </div>

          {/* Expandable Filter Option Strip */}
          {activeDropdown ? (
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pt-0.5">
              {activeDropdown === "skin"
                ? SKIN_TYPE_FILTER_OPTIONS.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => {
                        setSkinFilter(opt);
                        setActiveDropdown(null);
                      }}
                      className={`min-h-[30px] px-3 rounded-full text-[12px] font-medium whitespace-nowrap cursor-pointer ${
                        skinFilter === opt
                          ? "bg-[#690719] dark:bg-[#7A0B20] text-white"
                          : "bg-white dark:bg-[#1B1316] border border-[#ECE8E6] dark:border-[#261C1F] text-[#2A1B1D] dark:text-[#A8A1A2]"
                      }`}
                    >
                      {opt}
                    </button>
                  ))
                : activeDropdown === "concern"
                  ? CONCERN_FILTER_OPTIONS.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => {
                          setConcernFilter(opt);
                          setActiveDropdown(null);
                        }}
                        className={`min-h-[30px] px-3 rounded-full text-[12px] font-medium whitespace-nowrap cursor-pointer ${
                          concernFilter === opt
                            ? "bg-[#690719] dark:bg-[#7A0B20] text-white"
                            : "bg-white dark:bg-[#1B1316] border border-[#ECE8E6] dark:border-[#261C1F] text-[#2A1B1D] dark:text-[#A8A1A2]"
                        }`}
                      >
                        {opt}
                      </button>
                    ))
                  : PRICE_FILTER_OPTIONS.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => {
                          setPriceFilter(opt);
                          setActiveDropdown(null);
                        }}
                        className={`min-h-[30px] px-3 rounded-full text-[12px] font-medium whitespace-nowrap cursor-pointer ${
                          priceFilter === opt
                            ? "bg-[#690719] dark:bg-[#7A0B20] text-white"
                            : "bg-white dark:bg-[#1B1316] border border-[#ECE8E6] dark:border-[#261C1F] text-[#2A1B1D] dark:text-[#A8A1A2]"
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
            </div>
          ) : null}
        </div>

        {/* Empty State */}
        {!loading && allCount === 0 ? (
          <EmptyState
            title={`No results for “${query || "current filters"}”`}
            reason="Try searching niacinamide serum, CeraVe, Sunroom SPF, or reset your active filters."
            actionLabel="Reset Search"
            onAction={() => {
              setQuery("");
              setSkinFilter("All");
              setConcernFilter("All");
              setPriceFilter("All");
              setSelectedDomain("All");
              setSearchTab("All");
            }}
          />
        ) : null}

        {/* Products Results List */}
        {showProducts ? (
          <section className="space-y-2.5">
            <h2 className="text-[17px] font-bold text-[#111111] dark:text-[#F5F3F2] tabular-nums">
              Products ({productsCount})
            </h2>
            <div className="space-y-2.5">
              {filteredSearchProducts.map((product) => (
                <SearchProductRowCard
                  key={product.id}
                  product={product}
                  saved={savedProducts.includes(product.id)}
                  onSelect={() => openProductStage(product.id, "search", "overview")}
                  onToggleSave={() => toggleSaveProduct(product.id)}
                />
              ))}
            </div>
          </section>
        ) : null}

        {/* Moments Grid */}
        {showMoments ? (
          <section className="space-y-2.5 pt-1">
            <div className="flex items-center justify-between">
              <h2 className="text-[17px] font-bold text-[#111111] dark:text-[#F5F3F2] tabular-nums">
                Moments ({momentsCount})
              </h2>
              {searchTab === "All" ? (
                <button
                  type="button"
                  onClick={() => setSearchTab("Moments")}
                  className="text-[13px] font-semibold text-[#690719] dark:text-[#D1687A] inline-flex items-center gap-0.5 cursor-pointer hover:underline"
                >
                  <span>See all</span>
                  <ChevronRight size={14} />
                </button>
              ) : null}
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              {(searchTab === "All"
                ? filteredSearchMoments.slice(0, 3)
                : filteredSearchMoments
              ).map((m) => (
                <VideoMomentTile
                  key={`srch-m-${m.id}`}
                  moment={m}
                  onSelect={() => navigateContext({ type: "moment", id: m.id })}
                />
              ))}
            </div>
          </section>
        ) : null}

        {/* Questions Results */}
        {showQuestions ? (
          <section className="space-y-2.5 pt-1">
            <h2 className="text-[17px] font-bold text-[#111111] dark:text-[#F5F3F2] tabular-nums">
              Questions ({questionsCount})
            </h2>
            <div className="space-y-2.5">
              {filteredSearchQuestions.map((question) => (
                <DiscoverQuestionRowCard
                  key={`srch-q-${question.id}`}
                  question={question}
                  onSelect={() =>
                    navigateContext({ type: "question", id: question.id })
                  }
                />
              ))}
            </div>
          </section>
        ) : null}

        {/* Creators Results */}
        {showCreators ? (
          <section className="space-y-3 pt-1">
            <h2 className="text-[17px] font-bold text-[#111111] dark:text-[#F5F3F2] tabular-nums">
              Creators ({creatorsCount})
            </h2>
            <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-5 gap-4">
              {orderedCreators.map((creator) => (
                <DiscoverCreatorTile
                  key={`srch-c-${creator.id}`}
                  creator={creator}
                  followed={!!followedCreators[creator.id]}
                  fullWidth
                  onSelect={() =>
                    navigateContext({ type: "creator", id: creator.id })
                  }
                  onToggleFollow={() => toggleFollowCreator(creator.id)}
                />
              ))}
            </div>
          </section>
        ) : null}
      </div>
    );
  }

  /* ============================================================================
     STAGE 01: DISCOVER HUB (+ PRESERVED "CREATORS TO DISCOVER" & "EXPLORE BY TOPIC")
     ============================================================================ */
  const circles = useUnmaskStore((s) => s.circles);
  const searchMatchedCircles = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return circles;
    return circles.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.topic.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q),
    );
  }, [circles, query]);

  const searchMatchedRituals = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return rituals;
    return rituals.filter(
      (r) =>
        r.title.toLowerCase().includes(q) ||
        r.subtitle.toLowerCase().includes(q),
    );
  }, [rituals, query]);

  return (
    <div className="space-y-5">
      {/* 1. Header + Search Bar */}
      <section className="space-y-3.5">
        <h1 className="text-[28px] sm:text-[32px] font-bold tracking-[-0.02em] leading-none text-[#2A060D] dark:text-[#F5F3F2]">
          Discover
        </h1>

        <DiscoverSearchBar
          query={query}
          onQueryChange={(val) => setQuery(val)}
          isFocused={isSearchFocused}
          onFocusChange={(focused) => setIsSearchFocused(focused)}
          onClear={() => setQuery("")}
          onCancel={() => {
            setIsSearchFocused(false);
            setQuery("");
          }}
          inputRef={searchInputRef}
        />
      </section>

      {isSearchFocused && !query.trim() ? (
        <DiscoverRecentAndTrending
          searchHistory={searchHistory}
          onSelectQuery={(q) => {
            setQuery(q);
            addSearchHistory(q);
          }}
          onRemoveHistoryItem={removeSearchHistoryItem}
          onClearHistory={clearSearchHistory}
          onSelectTrending={(item) => {
            setQuery(item.searchQuery);
            addSearchHistory(item.searchQuery);
          }}
        />
      ) : query.trim() !== "" ? (
        <DiscoverSearchResults
          products={filteredSearchProducts}
          creators={orderedCreators}
          circles={searchMatchedCircles}
          rituals={searchMatchedRituals}
          query={query}
          onSelectProduct={(id) => {
            addSearchHistory(query.trim());
            openProductStage(id, "search", "overview");
          }}
          onSelectCreator={(id) => {
            addSearchHistory(query.trim());
            navigateContext({ type: "creator", id });
          }}
          onSelectCircle={(id) => {
            addSearchHistory(query.trim());
            navigateContext({ type: "circle", id });
          }}
          onSelectRitual={() => {
            addSearchHistory(query.trim());
            useNavigationStore.getState().selectTab("ritual");
          }}
          onResetSearch={() => setQuery("")}
        />
      ) : (
        <>
          {/* Horizontal Filter Pills */}
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
            {HUB_FILTERS.map((item) => {
              const active = hubFilter === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setHubFilter(item.id)}
                  className={`min-h-[36px] px-3.5 py-1.5 rounded-full text-[12.5px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    active
                      ? "bg-gradient-to-r from-[#6D081B] to-[#4A0410] dark:from-[#7A0B20] dark:to-[#690719] text-white dark:text-[#F5F3F2] shadow-xs"
                      : "bg-[#F6F3F2] dark:bg-[#120C0E] border border-[#ECE8E6] dark:border-[#261C1F] text-[#2A1B1D] dark:text-[#A8A1A2] hover:border-[#690719]/40 dark:hover:border-[#3A2B30] dark:hover:text-[#F5F3F2]"
                  }`}
                >
                  {item.hasSparkle ? (
                    <Sparkles size={13} strokeWidth={2.1} />
                  ) : null}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

      {/* 2. Dark Wine / Obsidian Discovery Banner */}
      <section
        aria-label="What people are discovering"
        onClick={() => openSearchStage({ q: "niacinamide serum" })}
        className="relative rounded-[20px] overflow-hidden bg-gradient-to-r from-[#4D0412] via-[#5E0818] to-[#3B030D] dark:from-[#160E10] dark:via-[#120C0E] dark:to-[#0C0708] dark:border dark:border-[#261C1F] min-h-[168px] sm:min-h-[190px] flex items-center cursor-pointer group shadow-sm"
      >
        {/* Right Portrait Blend */}
        <div className="absolute right-0 top-0 bottom-0 w-[56%] sm:w-[46%] pointer-events-none">
          <SafeImage
            src={imgMomentMorning}
            alt="What people are discovering"
            className="w-full h-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.03]"
          />
          <div className="absolute inset-y-0 left-0 w-24 bg-gradient-to-r from-[#580716] via-[#580716]/75 to-transparent dark:from-[#120C0E] dark:via-[#120C0E]/80" />
          <div className="absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-[#3B030D]/55 to-transparent dark:from-[#0C0708]/75" />
        </div>

        {/* Left Copy */}
        <div className="relative z-10 p-5 sm:p-6 max-w-[64%] sm:max-w-[55%] space-y-1.5">
          <h2 className="text-[22px] sm:text-[26px] font-bold leading-[1.12] tracking-tight text-white dark:text-[#F5F3F2]">
            What people
            <br />
            are discovering
          </h2>
          <p className="text-[12.5px] sm:text-[13.5px] text-white/85 dark:text-[#A8A1A2] leading-snug max-w-[230px]">
            Real products, real routines, real results.
          </p>
        </div>

        {/* Bottom-right Circular Arrow CTA */}
        <span className="absolute right-3.5 bottom-3.5 z-10 w-10 h-10 rounded-full bg-white dark:bg-[#7A0B20] text-[#5B0816] dark:text-[#F5F3F2] flex items-center justify-center shadow-md transition-transform duration-200 group-hover:translate-x-0.5">
          <ArrowRight size={18} strokeWidth={2.2} />
        </span>
      </section>

      {/* 3. Trending Products Horizontal Rail */}
      <section aria-label="Trending Products" className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-[17px] font-bold tracking-tight text-[#111111] dark:text-[#F5F3F2]">
            Trending Products
          </h2>
          <button
            type="button"
            onClick={() => openSearchStage({ tab: "Products" })}
            className="text-[12.5px] font-semibold text-[#690719] dark:text-[#D1687A] inline-flex items-center gap-0.5 cursor-pointer hover:underline"
          >
            <span>See all</span>
            <ChevronRight size={14} />
          </button>
        </div>

        <div className="flex items-start gap-3 overflow-x-auto no-scrollbar pb-1">
          {hubTrendingProducts.map((product) => (
            <TrendingProductTile
              key={product.id}
              product={product}
              onSelect={() => openProductStage(product.id, "hub", "overview")}
            />
          ))}
        </div>
      </section>

      {/* 4. Trending Moments Horizontal Rail */}
      <section aria-label="Trending Moments" className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-[17px] font-bold tracking-tight text-[#111111] dark:text-[#F5F3F2]">
            Trending Moments
          </h2>
          <button
            type="button"
            onClick={() => openSearchStage({ tab: "Moments" })}
            className="text-[12.5px] font-semibold text-[#690719] dark:text-[#D1687A] inline-flex items-center gap-0.5 cursor-pointer hover:underline"
          >
            <span>See all</span>
            <ChevronRight size={14} />
          </button>
        </div>

        <div className="flex items-stretch gap-2.5 overflow-x-auto no-scrollbar pb-1">
          {hubTrendingMoments.map((moment) => (
            <VideoMomentTile
              key={moment.id}
              moment={moment}
              compact
              onSelect={() => navigateContext({ type: "moment", id: moment.id })}
            />
          ))}
        </div>
      </section>

      {/* 5. PRESERVED: Creators to Discover */}
      <section aria-label="Creators to Discover" className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-[16.5px] font-bold tracking-tight text-[#111111] dark:text-[#F5F3F2]">
            Creators to Discover
          </h2>
          <button
            type="button"
            onClick={() => openSearchStage({ tab: "Creators" })}
            className="text-[12.5px] font-semibold text-[#690719] dark:text-[#D1687A] inline-flex items-center gap-0.5 cursor-pointer hover:underline"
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
                onSelect={() =>
                  navigateContext({ type: "creator", id: creator.id })
                }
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
            className="hidden sm:flex absolute right-0 top-7 w-8 h-8 rounded-full bg-white/95 dark:bg-[#1B1316]/95 border border-[#E8E7E5] dark:border-[#261C1F] shadow-sm items-center justify-center text-[#111111] dark:text-[#F5F3F2] cursor-pointer"
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </section>

      {/* 6. PRESERVED: Explore by Topic */}
      <section aria-label="Explore by Topic" className="space-y-2.5">
        <h2 className="text-[16.5px] font-bold tracking-tight text-[#111111] dark:text-[#F5F3F2]">
          Explore by Topic
        </h2>

        <div className="flex items-stretch gap-2.5 overflow-x-auto no-scrollbar sm:grid sm:grid-cols-5 pb-1">
          {DISCOVER_TOPIC_CARDS.map((topic) => (
            <button
              key={topic.id}
              type="button"
              onClick={() =>
                openSearchStage({ tab: "All", domain: topic.id })
              }
              className="min-w-[112px] sm:min-w-0 aspect-[1/1.02] rounded-[16px] overflow-hidden relative text-left cursor-pointer group bg-[#F5EEEF] dark:bg-[#120C0E] dark:border dark:border-[#261C1F]"
            >
              <SafeImage
                src={topic.image}
                alt={topic.label}
                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#FAF5F5]/95 via-[#FAF5F5]/30 to-transparent dark:from-[#0A0607]/90 dark:via-[#0A0607]/30" />
              <div className="absolute inset-x-0 bottom-0 p-2.5 space-y-1 text-[#2A060D] dark:text-[#F5F3F2]">
                <TopicIcon domain={topic.id} />
                <p className="text-[12.5px] font-bold leading-none">
                  {topic.label}
                </p>
              </div>
            </button>
          ))}
        </div>
      </section>
        </>
      )}
    </div>
  );
}
