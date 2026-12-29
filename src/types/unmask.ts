export type MainRoute = "home" | "discover" | "routine" | "profile";

export type HomeFeedFilter = "all" | "following" | "routines" | "questions" | "circles";

export type ThemeMode = "light" | "dark";

export type ContextView =
  | { type: "product"; id: string }
  | { type: "question"; id: string }
  | { type: "post"; id: string }
  | { type: "journey"; id: string }
  | { type: "moment"; id: string }
  | { type: "circle"; id: string; postId?: string }
  | { type: "session"; id: string }
  | { type: "creator"; id: string }
  | { type: "brand"; id: string }
  | { type: "studio" }
  | { type: "settings" };

export type BeautyDomain = "Skincare" | "Makeup" | "Hair" | "Body care" | "Fragrance";

export interface ProductTag {
  id: string;
  name: string;
  brand: string;
  thumb: string;
}

export interface PulseComment {
  id: string;
  name: string;
  text: string;
  createdAt: string;
}

export interface PulseMoment {
  id: string;
  name: string;
  creatorId: string;
  face: string;
  media: string;
  mediaType?: "image" | "video" | "audio";
  caption: string;
  kind: "moment" | "grwm" | "experience" | "brand_update" | "prompt";
  product?: string;
  productId?: string;
  productTags?: ProductTag[];
  routineId?: string;
  routineTitle?: string;
  journeyId?: string;
  circleId?: string;
  circleName?: string;
  sessionId?: string;
  brandId?: string;
  isOfficialBrand?: boolean;
  momentBeat?: string;
  timeline?: string;
  skinType?: string;
  concern?: string;
  result?: string;
  usageFrequency?: string;
  usageDuration?: string;
  occasion?: string;
  location?: string;
  taggedPeople?: string[];
  slides?: string[];
  soundUrl?: string;
  likes: number;
  comments: number;
  reposts?: number;
  viewsCount?: number;
  thread: PulseComment[];
  verified?: boolean;
  timeLabel: string;
  isYours?: boolean;
  storyLabel?: string;
}

export type MomentFormatId =
  | "my-morning"
  | "grwm"
  | "my-product-story"
  | "my-evening"
  | "currently-using"
  | "quick-experience"
  | "just-post";

export interface MomentDraft {
  id: string;
  title: string;
  formatId: MomentFormatId;
  formatLabel: string;
  media: string;
  caption: string;
  productId?: string;
  routineId?: string;
  circleId?: string;
  updatedAt: string;
}

export interface Product {
  id: string;
  name: string;
  brand: string;
  brandId: string;
  category: string;
  domain: BeautyDomain;
  heroImageUrl: string;
  variantLabel?: string;
  canonicalKey?: string;
  officialUrl?: string;
  source?: string;
  subtitle?: string;
  gallery?: string[];
  skinTypes?: string[];
  concerns?: string[];
  price?: number;
  priceTier?: "$" | "$$" | "$$$";
  description: string;
  rating: number;
  ratingCount: number;
  claimsSummary: string[];
  watchFor: string[];
  keyIngredients: string[];
  whereToBuy: { store: string; note: string }[];
  searchCount?: number;
  activeUsersCount: number;
  experiencesCount?: number;
  questionsCount?: number;
  resolutionScore?: number;
  resolutionDecision?: "AUTO_RESOLVE" | "CONFIRM" | "WEAK_CONFIRM" | "UNRESOLVED" | "CATALOG";
  resolutionRequestId?: string;
  /** Canonical product_variants.id when search/catalog returns a specific size row */
  catalogVariantId?: string;
}

export interface CatalogVariant {
  id: string;
  variantName: string;
  sizeValue: number | null;
  sizeUnit: string | null;
  form: string | null;
}

export interface CommunityAnswer {
  id: string;
  questionId: string;
  author: string;
  authorId: string;
  authorAvatar?: string;
  authorSkinType?: string;
  body: string;
  duration?: string;
  context?: string;
  helpfulCount: number;
  commentsCount?: number;
  isBrand?: boolean;
  isCreator?: boolean;
  brandId?: string;
  attachedJourneyId?: string;
  attachedJourneyTitle?: string;
  journeyDurationLabel?: string;
  createdAt: string;
}

export interface CommunityQuestion {
  id: string;
  author: string;
  authorId: string;
  authorAvatar?: string;
  title: string;
  body: string;
  productId?: string;
  productName?: string;
  productBrand?: string;
  productSubtitle?: string;
  productImage?: string;
  routineId?: string;
  routineTitle?: string;
  journeyId?: string;
  journeyTitle?: string;
  circleId?: string;
  skinType?: string;
  tags?: string[];
  context?: string;
  category: BeautyDomain;
  helpful: number;
  answersCountLabel?: number;
  views: number;
  createdAt: string;
  answers: CommunityAnswer[];
}

export interface CommunityExperience {
  id: string;
  author: string;
  authorId: string;
  avatar?: string;
  title: string;
  body: string;
  productId: string;
  productName: string;
  productBrand: string;
  productImage: string;
  beforePhoto?: string;
  afterPhoto?: string;
  beforeLabel?: string;
  afterLabel?: string;
  journeyId?: string;
  skinType?: string;
  duration?: string;
  frequency?: string;
  helpful: number;
  likesCount?: number;
  commentsCount?: number;
  createdAt: string;
  category: BeautyDomain;
}

export type JourneyTargetType = "weeks" | "date" | "none";
export type JourneyLifecycleStatus = "active" | "ended" | "archived";
export type JourneyLegacyStatus = "currently_using" | "paused" | "finished";
export type CircleRoutinePolicy = "required" | "recommended" | "open";
export type CircleProductPolicy = "fixed" | "approved_alternatives" | "open";

export interface JourneyMilestone {
  id: string;
  label: string;
  note: string;
  date: string;
  status: string;
  photo?: string;
  isCurrent?: boolean;
}

export interface JourneyRoutineLink {
  id: string;
  routineId: string;
  attachedAt: string;
  detachedAt?: string | null;
  sequenceNo: number;
  attachReason?: string | null;
  routineName?: string | null;
}

/** Server-backed journey row (maps to `public.journeys`). */
export interface JourneyRecord {
  id: string;
  userId: string;
  title: string;
  description?: string | null;
  focus?: string[];
  targetType: JourneyTargetType;
  targetValue?: number | null;
  targetEndAt?: string | null;
  status: JourneyLifecycleStatus;
  startedAt: string;
  endedAt?: string | null;
  endReason?: string | null;
  circleId?: string | null;
  circleJourneyId?: string | null;
  visibility: "private" | "public" | "followers" | "circle";
  legacyProductId?: string | null;
  legacyProductName?: string | null;
  legacyBrand?: string | null;
  legacyImage?: string | null;
  currentRoutineId?: string | null;
}

export interface TrackedJourney {
  id: string;
  title: string;
  subtitle?: string;
  authorName: string;
  authorId: string;
  authorAvatar?: string;
  heroImage?: string;
  /** Compatibility — not journey identity in the new model. */
  productId: string;
  productName: string;
  brand: string;
  productsLabel?: string;
  image: string;
  secondaryImage?: string;
  routineId?: string;
  /** Legacy UI statuses; prefer `lifecycleStatus` when loaded from server. */
  status: JourneyLegacyStatus;
  lifecycleStatus?: JourneyLifecycleStatus;
  targetType?: JourneyTargetType;
  targetValue?: number | null;
  targetEndAt?: string | null;
  focus?: string[];
  circleId?: string | null;
  circleJourneyId?: string | null;
  usageDuration: string;
  frequency: string;
  skinType: string;
  visibility: "private" | "public";
  ownershipVerified: boolean;
  note: string;
  summaryQuote?: string;
  milestones: JourneyMilestone[];
}

export interface ShelfItem {
  id: string;
  productId: string;
  /** Canonical product_variants.id — used to block duplicate identity in one routine */
  variantId?: string;
  productName: string;
  brand: string;
  image: string;
  domain: BeautyDomain;
  ownershipState: "owned" | "finished" | "wishlist";
  verifiedShelf: boolean;
  note: string;
  usageContext: string;
  addedAt: string;
  categoryId?: string;
  remainingPercent?: number;
  dailyUsageAmount?: number;
  estimatedFinishAt?: string;
  sizeValue?: number | null;
  sizeUnit?: string | null;
}

export interface RoutineStep {
  id: string;
  order: number;
  productId: string;
  productName: string;
  brand: string;
  image: string;
  instruction: string;
  actionTitle?: string;
  formatLabel?: string;
  durationCue?: string;
  completedToday: boolean;
  frequencyType?: "daily"|"interval"|"weekly"|"twice_daily"|"custom"|"anytime";
  intervalDays?: number;
  weekdays?: number[];
  sectionType?: "morning"|"afternoon"|"night"|"anytime"|"custom";
  startAt?: string;
  remainingPercent?: number;
  skippedToday?: boolean;
  dueNow?: boolean;
  sessionState?: "due" | "completed" | "skipped" | "missed" | "not_due";
  shelfItemId?: string;
  variantId?: string;
  containerId?: string | null;
  containerNumber?: number;
  estimatedFinishAt?: string | null;
  sizeValue?: number | null;
  sizeUnit?: string | null;
  model3dUrl?: string | null;
  model3dThumbnailUrl?: string | null;
}

export interface Routine {
  id: string;
  title: string;
  subtitle: string;
  timeOfDay: "Morning" | "Evening" | "Reset";
  dayCount: number;
  totalDays?: number;
  coverImage?: string;
  status: "active" | "planned" | "past";
  creatorId: string;
  creatorName: string;
  brandId?: string;
  isBrandMuseRoutine?: boolean;
  participantsCount: number;
  steps: RoutineStep[];
  journeyId?: string;
  lifecycleStatus?: "draft" | "active" | "paused" | "completed" | "stopped";
  routineType?: "time_based" | "ongoing";
  goalType?: "personal" | "circle";
  circleGoalId?: string | null;
  plannedEndAt?: string | null;
  needsCompletionChoice?: boolean;
  currentSessionId?: string | null;
  allDueComplete?: boolean;
}

export interface CircleRoomPost {
  id: string;
  authorId: string;
  authorName: string;
  authorAvatar: string;
  timeAgo: string;
  category: "experiences" | "progress" | "media";
  caption: string;
  beforeImage?: string;
  afterImage?: string;
  beforeLabel?: string;
  afterLabel?: string;
  mediaImage?: string;
  likes: number;
  comments: number;
}

export interface Circle {
  id: string;
  name: string;
  tagline?: string;
  topic: string;
  description: string;
  creatorId: string;
  creatorName: string;
  creatorAvatar: string;
  memberCount: number;
  activeNowCount: number;
  isLiveNow?: boolean;
  coverImage: string;
  avatarImage?: string;
  recentActivity: string;
  visibility?: "public" | "private";
  sharedRoutineId?: string;
  featuredProductIds: string[];
  announcement?: {
    id: string;
    text: string;
    previewThumb: string;
    sessionId: string;
    postedAgo: string;
  };
  highlights?: {
    newMoments: number;
    newQuestions: number;
    completedRoutine: number;
  };
  posts?: CircleRoomPost[];
}

export interface RoutineSession {
  id: string;
  title: string;
  hostName: string;
  hostId: string;
  circleId?: string;
  circleName?: string;
  routineId?: string;
  timeWindow: string;
  mode: "Routine Session" | "Audio Room" | "Live";
  participantsCount: number;
  completedTotalMembers?: number;
  previewImage?: string;
  nextSessionLabel?: string;
  productsUsed: ProductTag[];
  statusLabel: string;
  liveComments?: {
    id: string;
    name: string;
    avatar: string;
    text: string;
    timeAgo: string;
  }[];
}

export interface CreatorProfile {
  id: string;
  name: string;
  handle: string;
  avatar: string;
  headline: string;
  skinContext: string;
  location: string;
  circleIds: string[];
  brandMusePartner?: {
    brandId: string;
    brandName: string;
    roleTitle: string;
  };
  insights: {
    peopleReached: number;
    engagedPeople: number;
    routineParticipants: number;
    journeyInteractions: number;
    commonSkinContext: string;
  };
}

export interface BrandProfile {
  id: string;
  name: string;
  tagline: string;
  claimed: boolean;
  category: BeautyDomain;
  questionsAnsweredCount: number;
  responseRateLabel: string;
  brandMuseCreatorIds: string[];
  productIds: string[];
  officialNote: string;
}

export interface AffiliateItem {
  id: string;
  productId: string;
  productName: string;
  brand: string;
  image: string;
  commissionLabel: string;
  sellerContext: string;
  conversionsCount: number;
}

export interface HotTopic {
  id: string;
  headline: string;
  meta: string;
  target: ContextView;
}

export interface CommunityPrompt {
  id: string;
  title: string;
  detail: string;
  participants: number;
  ctaLabel: string;
}

export interface UserProfile {
  id: string;
  displayName: string;
  handle: string;
  bio: string;
  skinType: string;
  location: string;
  avatarUrl: string;
  isCreator: boolean;
  brandMusePartner?: {
    brandId: string;
    brandName: string;
    roleTitle: string;
  };
}

export interface UserSettings {
  notificationsReplies: boolean;
  notificationsCircles: boolean;
  notificationsRoutineReminders: boolean;
  privateShelfByDefault: boolean;
  reducedMotion: boolean;
  creatorModeEnabled: boolean;
  contentDomains: BeautyDomain[];
}

export type ShelfPresetId = "stand-organic" | "wall-niche" | "boutique-vitrine";
export type ShelfFinishId = "lacquer-black-brass" | "walnut-oil-brass" | "white-lacquer-gold";

export interface ShelfSlotPlacement {
  itemId: string;
  tier: number;
  slotIndex: number;
}

/** Persisted layout for the immersive Routine shelf view */
export interface ShelfWorldDecor {
  id: string;
  kind: "flower" | "sticker";
  glyph: string;
  shelfTier: number;
  xPercent: number;
}

export interface ShelfWorldZone {
  id: string;
  label: string;
  itemIds: string[];
}

export interface ShelfWorldState {
  zones: ShelfWorldZone[];
  decor: ShelfWorldDecor[];
  presetId?: ShelfPresetId;
  finishId?: ShelfFinishId;
  layout?: ShelfSlotPlacement[];
  /** First-run template picker completed */
  setupComplete?: boolean;
}

export interface UpdateNotification {
  id: string;
  actorName?: string;
  actorAvatar?: string;
  title: string;
  detail: string;
  timeAgo: string;
  unread: boolean;
  targetRoute?: MainRoute;
  targetContext?: ContextView;
}

export type AppMode = "user" | "creator";

export type CreatorStudioScreen =
  | "overview"
  | "circle-manage"
  | "post-to-circle"
  | "circle-create-activity"
  | "circle-activity"
  | "audience"
  | "circle-members"
  | "questions"
  | "activity"
  | "content";

export type CircleComposerContentType = "story" | "moment" | "question" | "experience";

export interface CircleComposerContext {
  circleId: string;
  activityId?: string;
  journeyId?: string;
  routineId?: string;
  productId?: string;
  contentType?: CircleComposerContentType;
}

export interface CreatorMember {
  id: string;
  name: string;
  avatar: string;
  joinedAgo: string;
  skinType?: string;
  startedRoutine?: boolean;
  trackingProduct?: boolean;
}

