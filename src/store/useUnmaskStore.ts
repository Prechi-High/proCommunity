import { create } from "zustand";
import { persist } from "zustand/middleware";
import { useNavigationStore } from "@/store/useNavigationStore";
import { addShelfProduct, loadShelf } from "@/services/shelfService";
import {
  fetchInAppNotifications,
  markAllInAppNotificationsRead,
  markInAppNotificationsRead,
} from "@/services/inAppNotifications";
import { RITUAL_USE_DECREMENT_PERCENT } from "@/components/motion/ritualMotionConfig";
import { buildShelfWorldFromItems } from "@/services/shelfWorldLayout";
import {
  adjustRoutineQuantity,
  changeRoutineProduct,
  createRoutine as createRoutineRecord,
  endRoutine as endRoutineRecord,
  extendRoutine as extendRoutineRecord,
  joinCircleGoal as joinCircleGoalRecord,
  loadRoutineModels,
  pauseRoutine as pauseRoutineRecord,
  resumeRoutine as resumeRoutineRecord,
  trackRoutineProduct,
  type TrackRoutineResult,
} from "@/services/routineService";
import {
  getCurrentSession,
  loadUserProfile,
  logoutUnmaskUser,
  saveUserProfile,
} from "@/services/authClient";
import {
  createMoment,
  createQuestion,
  loadMomentById,
  loadPublicCommunityContent,
} from "@/services/communityDataService";
import {
  loadViewerMomentState,
  reactMoment,
  toggleProfileFollow,
} from "@/services/momentEngagementService";
import { fetchCommunityFeed } from "@/services/communityPostService";
import {
  createJourney as createJourneyApi,
  endJourney as endJourneyApi,
  loadJourneyDetail,
  loadUserJourneys,
  addJourneyMilestoneRecord,
  linkRoutineToJourney,
  updateJourney,
} from "@/services/journeyService";
import {
  getCircle,
  joinCircle as joinCircleRemote,
  listDiscoverCircles,
  listMyActiveMembershipCircleIds,
  listMyCircles,
  listOwnedCircles,
} from "@/services/circleService";
import { isUuidId } from "@/lib/circleCompat";
import { isServerJourneyId, journeyRecordToTracked } from "@/lib/journeyCompat";
import { mirrorToCircleContent } from "@/services/circleContentSync";
import { emitJourneyEvent, journeyEventToUpdateTitle } from "@/services/journeyEvents";
import { validateJourneyReference } from "@/services/communityReferenceValidation";
import type { JourneyTargetType } from "@/types/unmask";
import {
  BRANDS,
  CATALOG_PRODUCTS,
  CIRCLES,
  COMMUNITY_EXPERIENCES,
  COMMUNITY_PROMPTS,
  COMMUNITY_QUESTIONS,
  CREATORS,
  DEFAULT_PROFILE,
  DEFAULT_SETTINGS,
  INITIAL_JOURNEYS,
  INITIAL_MOMENT_DRAFTS,
  INITIAL_ROUTINES,
  INITIAL_SHELF,
  INITIAL_UPDATES,
  PREVIEW_MOMENTS,
  ROUTINE_SESSIONS,
} from "@/data/runtimeData";
import type {
  AppMode,
  BeautyDomain,
  BrandProfile,
  Circle,
  CircleRoomPost,
  CommunityAnswer,
  CommunityExperience,
  CommunityPrompt,
  CommunityQuestion,
  ContextView,
  CreatorProfile,
  CreatorStudioScreen,
  MainRoute,
  MomentDraft,
  Product,
  PulseComment,
  PulseMoment,
  Routine,
  RoutineSession,
  ShelfItem,
  ThemeMode,
  TrackedJourney,
  UpdateNotification,
  UserProfile,
  UserSettings,
  ShelfWorldState,
  ShelfWorldZone,
  ShelfWorldDecor,
} from "@/types/unmask";


interface UnmaskState {
  route: MainRoute;
  contextStack: ContextView[];
  themeMode: ThemeMode;
  profile: UserProfile;
  settings: UserSettings;

  moments: PulseMoment[];
  momentDrafts: MomentDraft[];
  likedMoments: Record<string, boolean>;
  savedMoments: Record<string, boolean>;
  repostedMoments: Record<string, boolean>;
  storyLikes: Record<string, boolean>;

  questions: CommunityQuestion[];
  experiences: CommunityExperience[];
  communityPosts: import("@/services/communityPostService").CommunityPostRecord[];
  communityFeedPage: number;
  communityFeedHasMore: boolean;
  communityFeedReady: boolean;
  helpfulAnswers: Record<string, boolean>;

  routines: Routine[];
  shelf: ShelfItem[];
  shelfWorld: ShelfWorldState;
  journeys: TrackedJourney[];

  circles: Circle[];
  joinedCircles: Record<string, boolean>;
  routineSessions: RoutineSession[];
  joinedSessions: Record<string, boolean>;
  prompts: CommunityPrompt[];
  joinedPrompts: Record<string, boolean>;

  creators: CreatorProfile[];
  followedCreators: Record<string, boolean>;
  brands: BrandProfile[];
  followingProducts: string[];
  savedProducts: string[];

  updates: UpdateNotification[];
  unreadCount: number;
  searchHistory: string[];
  customProducts: Product[];
  messagesOpen: boolean;

  // Auth state
  isAuthenticated: boolean;
  currentUser: any | null;
  publishNotice: string | null;
  setPublishNotice: (notice: string | null) => void;
  authModalOpen: boolean;
  authModalStep:
    | "gateway"
    | "login"
    | "signup_identity"
    | "signup_credentials"
    | "signup_verify_email"
    | "signup_success"
    | "signup_location"
    | "signup_skin"
    | "signup_concerns"
    | "completion";
  pendingAction: (() => void) | null;
  setAuthModalOpen: (
    open: boolean,
    step?:
      | "gateway"
      | "login"
      | "signup_identity"
      | "signup_credentials"
      | "signup_verify_email"
      | "signup_success"
      | "signup_location"
      | "signup_skin"
      | "signup_concerns"
      | "completion",
    pendingAction?: (() => void) | null,
  ) => void;
  setAuthModalStep: (
    step:
      | "gateway"
      | "login"
      | "signup_identity"
      | "signup_credentials"
      | "signup_verify_email"
      | "signup_success"
      | "signup_location"
      | "signup_skin"
      | "signup_concerns"
      | "completion",
  ) => void;
  requireAuth: (action: () => void) => boolean;
  logoutUser: () => Promise<void>;

  // Sheets & Viewers
  createSheetOpen: boolean;
  momentComposerOpen: boolean;
  momentComposerInitialBeat?: string;
  momentComposerInitialCircleId?: string;
  momentComposerContext?: { routineId?: string; journeyId?: string; circleJourneyId?: string; files?: File[]; mediaLabels?: string[]; caption?: string; styles?: string[] };
  askModalOpen: boolean;
  askModalProductId?: string;
  askModalCircleId?: string;
  circleComposerOpen: boolean;
  circleComposerContext?: import("@/types/unmask").CircleComposerContext;
  addShelfModalOpen: boolean;
  addShelfInitialProductId?: string;
  createRoutineModalOpen: boolean;
  journeyEntryOpen: boolean;
  startJourneyOpen: boolean;
  trackRoutineOpen: boolean;
  pendingJourneyAttachId: string | null;
  routineNavTick: number;
  notificationsOpen: boolean;
  storyViewerQueue: PulseMoment[];
  storyViewerIndex: number;

  // Navigation Actions
  setRoute: (route: MainRoute) => void;
  navigateContext: (view: ContextView) => void;
  popContext: () => void;
  clearContext: () => void;
  setThemeMode: (mode: ThemeMode) => void;

  // Sheet Triggers
  setCreateSheetOpen: (open: boolean) => void;
  openMomentComposer: (beat?: string, circleId?: string, context?: { routineId?: string; journeyId?: string; circleJourneyId?: string; files?: File[]; mediaLabels?: string[]; caption?: string; styles?: string[] }) => void;
  closeMomentComposer: () => void;
  openAskModal: (productId?: string, circleId?: string) => void;
  closeAskModal: () => void;
  openCircleComposer: (context: import("@/types/unmask").CircleComposerContext) => void;
  closeCircleComposer: () => void;
  openAddShelfModal: (productId?: string) => void;
  closeAddShelfModal: () => void;
  setCreateRoutineModalOpen: (open: boolean) => void;
  setJourneyEntryOpen: (open: boolean) => void;
  openStartJourneySheet: () => void;
  openTrackRoutineSheet: () => void;
  setStartJourneyOpen: (open: boolean) => void;
  setTrackRoutineOpen: (open: boolean) => void;
  setPendingJourneyAttachId: (id: string | null) => void;
  refreshJourneysFromServer: () => Promise<void>;
  createJourneyOnServer: (input: {
    title: string;
    description?: string;
    focus?: string[];
    targetType?: JourneyTargetType;
    targetValue?: number | null;
    targetEndAt?: string | null;
    routineId?: string | null;
    circleId?: string | null;
    visibility?: "private" | "public";
    legacyProductId?: string | null;
    legacyProductName?: string | null;
    legacyBrand?: string | null;
    legacyImage?: string | null;
  }) => Promise<string>;
  endJourneyOnServer: (journeyId: string, endReason?: string) => Promise<void>;
  recordJourneyMilestoneOnServer: (
    journeyId: string,
    title: string,
    note?: string,
  ) => Promise<void>;
  mergeJourneyFromServer: (
    journeyId: string,
    detail: Awaited<ReturnType<typeof loadJourneyDetail>>,
  ) => Promise<void>;
  pushJourneyActivityUpdate: (event: string, payload: Record<string, unknown>) => void;
  setNotificationsOpen: (open: boolean) => void;
  openStoryViewer: (queue: PulseMoment[], index?: number) => void;
  closeStoryViewer: () => void;

  // Moments & Stories
  toggleLikeMoment: (id: string) => void;
  toggleSaveMoment: (id: string) => void;
  toggleRepostMoment: (id: string) => void;
  addMomentComment: (momentId: string, text: string) => void;
  publishMoment: (input: {
    caption: string;
    momentBeat: string;
    media: string;
    productId?: string;
    productTags?: import("@/types/unmask").ProductTag[];
    routineId?: string;
    journeyId?: string;
    circleId?: string;
    skinType: string;
    timeline?: string;
    occasion?: string;
    location?: string;
    taggedPeople?: string[];
    slides?: string[];
    sound?: string;
    kind?: PulseMoment["kind"];
    draftId?: string;
    keepOpen?: boolean;
    skipFeed?: boolean;
    visibility?: "public" | "circle" | "private";
    styles?: string[];
  }) => void;
  saveMomentDraft: (draft: Omit<MomentDraft, "id" | "updatedAt"> & { id?: string }) => void;
  deleteMomentDraft: (draftId: string) => void;
  toggleStoryLike: (id: string) => void;

  // Questions & Answers
  addQuestion: (input: {
    title: string;
    body: string;
    productId?: string;
    routineId?: string;
    routineTitle?: string;
    journeyId?: string;
    journeyTitle?: string;
    circleId?: string;
    tags?: string[];
    skinType: string;
    duration: string;
    routine: string;
    category?: BeautyDomain;
  }) => string;
  addAnswer: (input: {
    questionId: string;
    body: string;
    duration: string;
    context: string;
    attachedJourneyId?: string;
  }) => void;
  toggleHelpfulAnswer: (answerId: string, questionId: string) => void;

  // Routines, Shelf, Journeys
  lastTrackResult: TrackRoutineResult | null;
  clearLastTrackResult: () => void;
  toggleRoutineStep: (routineId: string, stepId: string) => void;
  completeRoutineStep: (routineId: string, stepId: string, decrementPercent?: number) => Promise<TrackRoutineResult | null>;
  skipRoutineStep: (routineId: string, stepId: string) => Promise<TrackRoutineResult | null>;
  adjustRoutineQuantity: (routineId: string, stepId: string, percent: number) => Promise<TrackRoutineResult | null>;
  refillRoutineProduct: (routineProductId: string) => Promise<void>;
  removeRoutineProduct: (routineProductId: string, reason?: string) => Promise<void>;
  replaceRoutineProduct: (routineProductId: string, newShelfItemId: string, reason?: string) => Promise<void>;
  pauseRoutine: (routineId: string, reason?: string) => Promise<void>;
  resumeRoutine: (routineId: string) => Promise<void>;
  extendRoutine: (routineId: string, newPlannedEndAt: string) => Promise<void>;
  endRoutine: (routineId: string, status?: "completed" | "stopped", endedIncomplete?: boolean) => Promise<void>;
  joinRoutineCircleGoal: (circleGoalId: string, routineId: string) => Promise<void>;
  createRoutine: (input: {
    title: string;
    subtitle: string;
    domain?: string;
    goalType?: "personal" | "circle";
    circleGoalId?: string | null;
    journeyId?: string | null;
    timeOfDay: Routine["timeOfDay"];
    sections?: Array<{ key?: string; name: string; sectionType: "morning" | "afternoon" | "night" | "anytime" | "custom"; startTime?: string; endTime?: string }>;
    shelfProducts: Array<{ shelfItemId:string; categoryId:string; sectionKey?:string; frequencyType:"daily"|"interval"|"weekly"|"twice_daily"|"custom"|"anytime"; intervalDays?:number; weekdays?:number[]; timesOfDay?:string[]; sortOrder?:number; }>;
    routineType:"time_based"|"ongoing";
    startAt:string;
    plannedEndAt?:string|null;
    visibility:"private"|"followers"|"circle"|"public";
  }) => Promise<void>;
  activateRoutine: (routineId: string) => void;
  addToShelf: (input: {
    productId: string;
    product?: import("@/types/unmask").Product;
    closeModal?: boolean;
    ownershipState: ShelfItem["ownershipState"];
    verifiedShelf: boolean;
    note: string;
    usageContext: string;
    variantId?: string;
    dailyUsageAmount?: number;
    submittedSizeLabel?: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  toggleShelfVerification: (shelfItemId: string) => void;
  /** @deprecated Prefer createJourneyOnServer for new journeys; routes product moments through journey-create. */
  addJourney: (input: {
    title?: string;
    productId: string;
    frequency: string;
    visibility: "private" | "public";
    note: string;
    routineId?: string;
  }) => Promise<string>;
  addJourneyMilestone: (
    journeyId: string,
    label: string,
    note: string,
    status: string,
    photo?: string,
  ) => Promise<void>;
  toggleJourneyVisibility: (journeyId: string) => Promise<void>;

  // Ecosystem Social Actions
  toggleFollowProduct: (productId: string) => void;
  toggleSaveProduct: (productId: string) => void;
  toggleJoinCircle: (circleId: string) => void;
  joinCircle: (circleId: string) => void;
  /** Persisted circle row from API (for discover / creator studio). */
  upsertServerCircle: (circle: Circle) => void;
  ensureCircleLoaded: (circleId: string) => Promise<Circle | null>;
  refreshMyCirclesFromServer: () => Promise<void>;
  joinCircleOnServer: (circleId: string) => Promise<"joined" | "pending">;
  joinRoutineSession: (sessionId: string) => void;
  toggleFollowCreator: (creatorId: string) => void;
  joinPrompt: (promptId: string) => void;

  // Utility
  addSearchHistory: (query: string) => void;
  removeSearchHistoryItem: (query: string) => void;
  clearSearchHistory: () => void;
  // Creator Studio
  appMode: AppMode;
  creatorStudioScreen: CreatorStudioScreen;
  creatorScreenHistory: CreatorStudioScreen[];
  activeManageCircleId: string | null;

  setAppMode: (mode: AppMode) => void;
  setCreatorStudioScreen: (screen: CreatorStudioScreen) => void;
  pushCreatorScreen: (screen: CreatorStudioScreen) => void;
  popCreatorScreen: () => void;
  setActiveManageCircleId: (id: string | null) => void;
  createCircle: (data: {
    name: string;
    topic: string;
    description: string;
    coverImage?: string;
    tagline?: string;
  }) => Circle;
  postToCircle: (
    circleId: string,
    post: { caption: string; media?: string; category?: "experiences" | "progress" | "media" },
  ) => void;

  setMessagesOpen: (open: boolean) => void;
  updateProfile: (patch: Partial<UserProfile>) => void;
  updateSettings: (patch: Partial<UserSettings>) => void;
  syncShelfWorldLayout: () => void;
  renameShelfZone: (zoneId: string, label: string) => void;
  reorderShelfZoneItems: (zoneId: string, itemIds: string[]) => void;
  moveShelfItemToZone: (itemId: string, toZoneId: string, index: number) => void;
  addShelfDecor: (decor: ShelfWorldDecor) => void;
  removeShelfDecor: (decorId: string) => void;
  setShelfPreset: (presetId: import("@/types/unmask").ShelfPresetId) => void;
  setShelfFinish: (finishId: import("@/types/unmask").ShelfFinishId) => void;
  setShelfLayout: (layout: import("@/types/unmask").ShelfSlotPlacement[]) => void;
  completeShelfSetup: () => void;
  markAllNotificationsRead: () => void;
  markNotificationRead: (id: string) => void;
  refreshNotifications: () => number;
  resetUnreadCount: () => void;
  hydrateFromDatabase: () => Promise<void>;
  hydratedUserId: string | null;
  refreshCommunityFeed: (page?: number) => Promise<void>;
}

function resolveLegacyProductMeta(
  state: Pick<UnmaskState, "shelf" | "routines">,
  productId: string,
): { productId: string; productName: string; brand: string; image: string } | null {
  const product = CATALOG_PRODUCTS.find((p) => p.id === productId);
  const shelfItem = state.shelf.find(
    (item) => item.productId === productId || item.id === productId,
  );
  const routineStep = state.routines
    .flatMap((routine) => routine.steps)
    .find((step) => step.productId === productId);
  const productName = product?.name ?? shelfItem?.productName ?? routineStep?.productName;
  if (!productId || !productName) return null;
  return {
    productId: product?.id ?? productId,
    productName,
    brand: product?.brand ?? shelfItem?.brand ?? routineStep?.brand ?? "",
    image: product?.heroImageUrl ?? shelfItem?.image ?? routineStep?.image ?? "",
  };
}

export const useUnmaskStore = create<UnmaskState>()(
  persist(
    (set, get) => ({
      route: "home",
      contextStack: [],
      themeMode: "light",
      profile: DEFAULT_PROFILE,
      settings: DEFAULT_SETTINGS,

      isAuthenticated: false,
      currentUser: null,
      publishNotice: null,
      setPublishNotice: (notice) => set({ publishNotice: notice }),
      authModalOpen: false,
      authModalStep: "gateway",
      pendingAction: null,
      setAuthModalOpen: (open, step = "gateway", pendingAction = null) =>
        set({
          authModalOpen: open,
          authModalStep: step,
          pendingAction,
        }),
      setAuthModalStep: (step) => set({ authModalStep: step }),
      requireAuth: (action) => {
        const state = get();
        if (state.isAuthenticated) {
          action();
          return true;
        } else {
          state.setAuthModalOpen(true, "gateway", action);
          return false;
        }
      },
      logoutUser: async () => {
        await logoutUnmaskUser();
        set({
          isAuthenticated: false,
          currentUser: null,
          profile: DEFAULT_PROFILE,
          moments: [],
          questions: [],
        });
      },
      refreshCommunityFeed: async (page = 1) => {
        try {
          const feed = await fetchCommunityFeed(page, 10);
          set((state) => ({
            communityPosts: page <= 1 ? feed.items : [...state.communityPosts, ...feed.items],
            communityFeedPage: page,
            communityFeedHasMore: feed.hasMore,
            communityFeedReady: true,
          }));
        } catch {
          if (page <= 1) {
            set({ communityPosts: [], communityFeedPage: 1, communityFeedHasMore: false, communityFeedReady: true });
          }
        }
      },

      hydratedUserId: null,
      hydrateFromDatabase: async () => {
        try {
          const session = await getCurrentSession();
          if (session?.user) {
            const profile = await loadUserProfile(session.user);
            const shelf = await loadShelf(session.user.id);
            const routines = await loadRoutineModels(session.user.id);
            let journeys = get().journeys;
            try {
              const serverJourneys = await loadUserJourneys(session.user.id, {
                displayName: profile.displayName,
                skinType: profile.skinType,
              });
              if (serverJourneys.length > 0) {
                journeys = serverJourneys;
              }
            } catch (journeyLoadErr) {
              console.warn("Server journey load unavailable; using local journeys.", journeyLoadErr);
            }
            const inApp = await fetchInAppNotifications();
            let circles = get().circles;
            const joinedCircles = { ...get().joinedCircles };
            try {
              const [owned, discovered, membershipIds] = await Promise.all([
                listOwnedCircles(),
                listDiscoverCircles(40),
                listMyActiveMembershipCircleIds(),
              ]);
              const byId = new Map<string, (typeof owned)[number]>();
              for (const c of [...discovered, ...owned]) byId.set(c.id, c);
              for (const circleId of membershipIds) {
                joinedCircles[circleId] = true;
                if (!byId.has(circleId) && isUuidId(circleId)) {
                  const remote = await getCircle(circleId);
                  if (remote) byId.set(circleId, remote);
                }
              }
              for (const c of owned) joinedCircles[c.id] = true;
              circles = Array.from(byId.values());
            } catch (circleLoadErr) {
              console.warn("Circle hydration unavailable; using local circles.", circleLoadErr);
            }
            set({
              isAuthenticated: true,
              currentUser: session.user,
              profile,
              shelf,
              routines: routines,
              journeys,
              circles,
              joinedCircles,
              updates: inApp.updates,
              unreadCount: inApp.unread,
              hydratedUserId: session.user.id,
            });
          } else {
            set({
              isAuthenticated: false,
              currentUser: null,
              profile: DEFAULT_PROFILE,
              shelf: [],
      shelfWorld: { zones: [], decor: [] },
            });
          }

          try {
            const content = await loadPublicCommunityContent(session.user.id);
            let social = {
              liked: {} as Record<string, boolean>,
              saved: {} as Record<string, boolean>,
              reposted: {} as Record<string, boolean>,
              followed: {} as Record<string, boolean>,
            };
            try {
              social = await loadViewerMomentState(session.user.id);
            } catch (socialErr) {
              console.warn("Moment reactions unavailable.", socialErr);
            }
            set({
              moments: content.moments,
              questions: content.questions,
              likedMoments: social.liked,
              savedMoments: social.saved,
              repostedMoments: social.reposted,
              followedCreators: social.followed,
            });
          } catch (communityErr) {
            console.warn("Legacy community tables unavailable.", communityErr);
          }
          try {
            await get().refreshCommunityFeed(1);
          } catch (feedErr) {
            console.warn("Community feed unavailable.", feedErr);
          }
        } catch (error) {
          console.error("Failed to hydrate Unmask data", error);
          set({ hydratedUserId: get().profile.id });
          void get().refreshCommunityFeed(1).catch(() => undefined);
        }
      },

      // Creator Studio
      appMode: "user",
      creatorStudioScreen: "overview",
      creatorScreenHistory: ["overview"],
      activeManageCircleId: null,


      moments: [],
      momentDrafts: [],
      likedMoments: {},
      savedMoments: {},
      repostedMoments: {},
      storyLikes: {},

      questions: [],
      experiences: [],
      communityPosts: [],
      communityFeedPage: 1,
      communityFeedHasMore: false,
      communityFeedReady: false,
      helpfulAnswers: {},

      routines: [],
      shelf: [],
      shelfWorld: { zones: [], decor: [] },
      journeys: [],

      circles: [],
      joinedCircles: {},
      routineSessions: [],
      joinedSessions: {},
      prompts: [],
      joinedPrompts: {},

      creators: [],
      followedCreators: {},
      brands: BRANDS,
      followingProducts: [],
      savedProducts: [],

      updates: [],
      unreadCount: 0,
      searchHistory: [],
      customProducts: [],

      createSheetOpen: false,
      momentComposerOpen: false,
      momentComposerInitialBeat: undefined,
      momentComposerInitialCircleId: undefined,
      askModalOpen: false,
      askModalProductId: undefined,
      askModalCircleId: undefined,
      circleComposerOpen: false,
      circleComposerContext: undefined,
      addShelfModalOpen: false,
      addShelfInitialProductId: undefined,
      createRoutineModalOpen: false,
      journeyEntryOpen: false,
      startJourneyOpen: false,
      trackRoutineOpen: false,
      pendingJourneyAttachId: null,
      routineNavTick: 0,
      lastTrackResult: null,
      clearLastTrackResult: () => set({ lastTrackResult: null }),
      notificationsOpen: false,
      storyViewerQueue: [],
      storyViewerIndex: 0,
      messagesOpen: false,

      setRoute: (route) => {
        useNavigationStore.getState().selectTab(route, { clearTabStack: true });
      },
      navigateContext: (view) => {
        useNavigationStore.getState().closeNotifications();
        set({ notificationsOpen: false });
        if (view.type === "creator") {
          useNavigationStore.getState().openProfile(view.id);
          return;
        }
        useNavigationStore.getState().pushTabContext(view);
      },
      popContext: () => {
        useNavigationStore.getState().popTabContext();
      },
      clearContext: () => {
        useNavigationStore.getState().clearTabContext();
      },
      setThemeMode: (themeMode) => set({ themeMode }),

      setCreateSheetOpen: (createSheetOpen) => set({ createSheetOpen }),
      openMomentComposer: (beat, circleId, context) => {
        const state = get();
        if (!state.isAuthenticated) {
          state.setAuthModalOpen(true, "gateway", () => {
            useUnmaskStore.getState().openMomentComposer(beat, circleId, context);
          });
          return;
        }
        set({
          createSheetOpen: false,
          momentComposerOpen: true,
          momentComposerInitialBeat: beat,
          momentComposerInitialCircleId: circleId,
          momentComposerContext: context,
        });
      },
      closeMomentComposer: () =>
        set({
          momentComposerOpen: false,
          momentComposerInitialBeat: undefined,
          momentComposerInitialCircleId: undefined,
          momentComposerContext: undefined,
        }),
      openAskModal: (productId, circleId) =>
        set({
          createSheetOpen: false,
          askModalOpen: true,
          askModalProductId: productId,
          askModalCircleId: circleId,
        }),
      closeAskModal: () =>
        set({
          askModalOpen: false,
          askModalProductId: undefined,
          askModalCircleId: undefined,
        }),
      openCircleComposer: (circleComposerContext) =>
        set({ circleComposerOpen: true, circleComposerContext }),
      closeCircleComposer: () =>
        set({ circleComposerOpen: false, circleComposerContext: undefined }),
      openAddShelfModal: (productId) => {
        const state = get();
        if (!state.isAuthenticated) {
          state.setAuthModalOpen(true, "gateway", () => {
            useUnmaskStore.getState().openAddShelfModal(productId);
          });
          return;
        }
        set({
          createSheetOpen: false,
          addShelfModalOpen: true,
          addShelfInitialProductId: productId,
        });
      },
      closeAddShelfModal: () =>
        set({ addShelfModalOpen: false, addShelfInitialProductId: undefined }),
      setCreateRoutineModalOpen: (createRoutineModalOpen) => {
        const state = get();
        if (createRoutineModalOpen && !state.isAuthenticated) {
          state.setAuthModalOpen(true, "gateway", () => {
            useUnmaskStore.getState().setCreateRoutineModalOpen(true);
          });
          return;
        }
        set({ createSheetOpen: false, createRoutineModalOpen });
      },
      setJourneyEntryOpen: (journeyEntryOpen) => set({ journeyEntryOpen }),
      openStartJourneySheet: () => {
        const state = get();
        if (!state.requireAuth(() => state.setStartJourneyOpen(true))) return;
        set({ journeyEntryOpen: false, startJourneyOpen: true });
      },
      openTrackRoutineSheet: () => {
        const state = get();
        if (!state.requireAuth(() => state.setTrackRoutineOpen(true))) return;
        set({ journeyEntryOpen: false, trackRoutineOpen: true });
      },
      setStartJourneyOpen: (startJourneyOpen) => set({ startJourneyOpen }),
      setTrackRoutineOpen: (trackRoutineOpen) => set({ trackRoutineOpen }),
      setPendingJourneyAttachId: (pendingJourneyAttachId) => set({ pendingJourneyAttachId }),

      refreshJourneysFromServer: async () => {
        const state = get();
        const userId = state.currentUser?.id;
        if (!userId) return;
        try {
          const serverJourneys = await loadUserJourneys(userId, {
            displayName: state.profile.displayName,
            skinType: state.profile.skinType,
          });
          if (serverJourneys.length > 0) {
            set({ journeys: serverJourneys });
          }
        } catch (e) {
          console.warn("refreshJourneysFromServer failed", e);
        }
      },

      createJourneyOnServer: async (input) => {
        const state = get();
        if (!state.currentUser?.id) throw new Error("Sign in required.");
        const id = await createJourneyApi({
          title: input.title,
          description: input.description,
          focus: input.focus,
          targetType: input.targetType ?? "none",
          targetValue: input.targetValue ?? null,
          targetEndAt: input.targetEndAt ?? null,
          routineId: input.routineId ?? null,
          circleId: input.circleId ?? null,
          visibility: input.visibility ?? "private",
          legacyProductId: input.legacyProductId ?? null,
          legacyProductName: input.legacyProductName ?? null,
          legacyBrand: input.legacyBrand ?? null,
          legacyImage: input.legacyImage ?? null,
        });
        emitJourneyEvent("journey.created", { journeyId: id, title: input.title });
        state.pushJourneyActivityUpdate("journey.created", { journeyId: id, title: input.title });
        await state.refreshJourneysFromServer();
        return id;
      },

      endJourneyOnServer: async (journeyId, endReason) => {
        const state = get();
        await endJourneyApi(journeyId, endReason);
        emitJourneyEvent("journey.ended", { journeyId });
        state.pushJourneyActivityUpdate("journey.ended", { journeyId });
        await state.refreshJourneysFromServer();
      },

      recordJourneyMilestoneOnServer: async (journeyId, title, note) => {
        const state = get();
        const res = await addJourneyMilestoneRecord({ journeyId, title, note, markAchieved: true });
        if (res.event) {
          emitJourneyEvent(res.event, { journeyId });
          state.pushJourneyActivityUpdate(res.event, { journeyId, title });
        }
        const detail = await loadJourneyDetail(journeyId);
        await state.mergeJourneyFromServer(journeyId, detail);
      },

      mergeJourneyFromServer: async (journeyId, detail) => {
        const state = get();
        const userId = state.currentUser?.id ?? state.profile.id;
        const tracked = journeyRecordToTracked(detail.record, {
          authorName: state.profile.displayName,
          authorId: userId,
          skinType: state.profile.skinType,
          currentRoutineId: detail.currentRoutineId,
          milestones: detail.milestones,
        });
        set((s) => {
          const exists = s.journeys.some((j) => j.id === journeyId);
          const journeys = exists
            ? s.journeys.map((j) =>
                j.id === journeyId
                  ? { ...j, ...tracked, routineId: detail.currentRoutineId ?? j.routineId }
                  : j,
              )
            : [tracked, ...s.journeys];
          return { journeys };
        });
      },

      pushJourneyActivityUpdate: (event, payload) => {
        const id = `journey-ev-${Date.now()}`;
        set((s) => ({
          updates: [
            {
              id,
              title: journeyEventToUpdateTitle(event),
              detail:
                typeof payload.title === "string" ? String(payload.title) : "Your journey was updated.",
              timeAgo: "Just now",
              unread: true,
              targetContext:
                typeof payload.journeyId === "string"
                  ? { type: "journey", id: String(payload.journeyId) }
                  : undefined,
            },
            ...s.updates,
          ],
          unreadCount: s.unreadCount + 1,
        }));
      },

      setNotificationsOpen: (notificationsOpen) => {
        const nav = useNavigationStore.getState();
        if (notificationsOpen) {
          nav.openNotifications();
        } else {
          nav.closeNotifications();
        }
        set({ notificationsOpen });
      },
      openStoryViewer: (storyViewerQueue, storyViewerIndex = 0) => {
        useNavigationStore
          .getState()
          .setStoryViewerOpen(storyViewerQueue.length > 0);
        set({ storyViewerQueue, storyViewerIndex });
      },
      closeStoryViewer: () => {
        useNavigationStore.getState().setStoryViewerOpen(false);
        set({ storyViewerQueue: [], storyViewerIndex: 0 });
      },
      setMessagesOpen: (messagesOpen) => set({ messagesOpen }),

      toggleLikeMoment: (id) => {
        const next = !get().likedMoments[id];
        set((s) => ({
          likedMoments: { ...s.likedMoments, [id]: next },
          moments: s.moments.map((m) =>
            m.id === id ? { ...m, likes: Math.max(0, m.likes + (next ? 1 : -1)) } : m,
          ),
        }));
        if (!isUuidId(id)) return;
        void reactMoment(id, "like")
          .then((result) => {
            set((s) => ({
              likedMoments: { ...s.likedMoments, [id]: result.on },
              moments: s.moments.map((m) => (m.id === id ? { ...m, likes: result.likes } : m)),
            }));
          })
          .catch((error) => {
            console.error("Could not save moment like", error);
            set((s) => ({
              likedMoments: { ...s.likedMoments, [id]: !next },
              moments: s.moments.map((m) =>
                m.id === id ? { ...m, likes: Math.max(0, m.likes + (next ? -1 : 1)) } : m,
              ),
            }));
          });
      },

      toggleSaveMoment: (id) => {
        const next = !get().savedMoments[id];
        set((s) => ({
          savedMoments: { ...s.savedMoments, [id]: next },
        }));
        if (!isUuidId(id)) return;
        void reactMoment(id, "save")
          .then((result) => {
            set((s) => ({ savedMoments: { ...s.savedMoments, [id]: result.on } }));
          })
          .catch((error) => {
            console.error("Could not save moment", error);
            set((s) => ({ savedMoments: { ...s.savedMoments, [id]: !next } }));
          });
      },

      toggleRepostMoment: (id) => {
        const next = !get().repostedMoments[id];
        set((s) => ({
          repostedMoments: { ...s.repostedMoments, [id]: next },
          moments: s.moments.map((m) =>
            m.id === id ? { ...m, reposts: Math.max(0, (m.reposts ?? 0) + (next ? 1 : -1)) } : m,
          ),
        }));
        if (!isUuidId(id)) return;
        void reactMoment(id, "repost")
          .then((result) => {
            set((s) => ({
              repostedMoments: { ...s.repostedMoments, [id]: result.on },
              moments: s.moments.map((m) => (m.id === id ? { ...m, reposts: result.reposts } : m)),
            }));
          })
          .catch((error) => {
            console.error("Could not repost moment", error);
            set((s) => ({
              repostedMoments: { ...s.repostedMoments, [id]: !next },
              moments: s.moments.map((m) =>
                m.id === id ? { ...m, reposts: Math.max(0, (m.reposts ?? 0) + (next ? -1 : 1)) } : m,
              ),
            }));
          });
      },

      addMomentComment: (momentId, text) => {
        const clean = text.trim();
        if (!clean) return;
        const author = get().profile.displayName;
        const newComment: PulseComment = {
          id: `mc-${Date.now()}`,
          name: author,
          text: clean,
          createdAt: "Just now",
        };
        set((s) => ({
          moments: s.moments.map((m) =>
            m.id === momentId
              ? {
                  ...m,
                  comments: m.comments + 1,
                  thread: [...m.thread, newComment],
                }
              : m,
          ),
        }));
      },

      publishMoment: (input) => {
        const state = get();
        if (!state.isAuthenticated || !state.currentUser?.id) {
          state.setAuthModalOpen(true, "gateway", null);
          return;
        }
        const product = [...CATALOG_PRODUCTS, ...state.customProducts].find(
          (p) => p.id === input.productId,
        );
        const routine = state.routines.find((r) => r.id === input.routineId);
        const circle = state.circles.find((c) => c.id === input.circleId);
        const productId = product?.id ?? input.productId;
        const routineId = routine?.id ?? input.routineId;
        const circleId = circle?.id ?? input.circleId;

        const newMoment: PulseMoment = {
          id: `m-user-${Date.now()}`,
          name: state.profile.displayName,
          creatorId: state.profile.id,
          face: state.profile.avatarUrl,
          media: input.media,
          caption: input.caption,
          kind: input.kind ?? "moment",
          momentBeat: input.momentBeat,
          storyLabel: input.momentBeat,
          product: product?.name,
          productId,
          productTags: input.productTags,
          routineId,
          routineTitle: routine?.title,
          journeyId: input.journeyId,
          circleId,
          circleName: circle?.name,
          soundUrl: input.sound,
          occasion: input.occasion,
          location: input.location,
          taggedPeople: input.taggedPeople,
          slides: input.slides,
          timeline: input.timeline || "Day 1",
          skinType: input.skinType,
          usageDuration: input.timeline || "Day 1",
          likes: 0,
          comments: 0,
          thread: [],
          verified: true,
          timeLabel: "Now",
          isYours: true,
        };
        const hadCircleOrigin = Boolean(state.momentComposerInitialCircleId);
        const nav = useNavigationStore.getState();
        const inCircleOrSession = nav.tabContextStacks[nav.activeTab].some(
          (v) => v.type === "circle" || v.type === "session",
        );

        const circleIdForMirror =
          circleId ?? state.momentComposerInitialCircleId;
        void createMoment({
          userId: state.currentUser.id,
          authorName: state.profile.displayName,
          authorHandle: state.profile.handle,
          authorAvatar: state.profile.avatarUrl,
          caption: input.caption,
          momentBeat: input.momentBeat,
          media: input.media,
          productId,
          routineId,
          journeyId: input.journeyId,
          circleId,
          sound: input.sound,
          skinType: input.skinType,
          timeline: input.timeline,
          occasion: input.occasion,
          location: input.location,
          taggedPeople: input.taggedPeople,
          slides: input.slides,
          visibility: input.visibility,
          styles: input.styles,
          kind: input.kind,
        })
          .then((persistedMoment) => {
            if (circleIdForMirror && isUuidId(circleIdForMirror)) {
              void mirrorToCircleContent({
                circleId: circleIdForMirror,
                type: input.kind === "experience" ? "experience" : "moment",
                body: input.caption,
                activityId: state.circleComposerContext?.activityId,
                journeyId: input.journeyId,
                routineId,
                productId,
              });
            }
            set((s) => ({
              moments: input.skipFeed
                ? s.moments
                : [persistedMoment, ...s.moments.filter((m) => m.id !== persistedMoment.id)],
              momentDrafts: input.draftId
                ? s.momentDrafts.filter((d) => d.id !== input.draftId)
                : s.momentDrafts,
              ...(input.keepOpen
                ? {}
                : {
                    momentComposerOpen: false,
                    momentComposerInitialBeat: undefined,
                    momentComposerInitialCircleId: undefined,
                    ...(hadCircleOrigin || inCircleOrSession
                      ? {}
                      : { route: "home" as MainRoute, contextStack: [] }),
                  }),
            }));
            if (!input.keepOpen && !hadCircleOrigin && !inCircleOrSession) {
              nav.selectTab("discover", { clearTabStack: true });
            }
          })
          .catch((error) => {
            console.error("Failed to publish moment", error);
            set({ publishNotice: error instanceof Error ? error.message : "Could not publish this moment." });
          });
      },

      saveMomentDraft: (draft) =>
        set((s) => {
          const id = draft.id || `draft-${Date.now()}`;
          const nextDraft: MomentDraft = {
            id,
            title: draft.title.trim() || `${draft.formatLabel} Draft`,
            formatId: draft.formatId,
            formatLabel: draft.formatLabel,
            media: draft.media,
            caption: draft.caption,
            productId: draft.productId,
            routineId: draft.routineId,
            circleId: draft.circleId,
            updatedAt: "Just now",
          };
          const exists = s.momentDrafts.some((d) => d.id === id);
          return {
            momentDrafts: exists
              ? s.momentDrafts.map((d) => (d.id === id ? nextDraft : d))
              : [nextDraft, ...s.momentDrafts],
            momentComposerOpen: false,
            momentComposerInitialBeat: undefined,
            momentComposerInitialCircleId: undefined,
          };
        }),

      deleteMomentDraft: (draftId) =>
        set((s) => ({
          momentDrafts: s.momentDrafts.filter((d) => d.id !== draftId),
        })),

      toggleStoryLike: (id) =>
        set((s) => ({
          storyLikes: { ...s.storyLikes, [id]: !s.storyLikes[id] },
        })),

      addQuestion: (input) => {
        const state = get();
        if (!state.isAuthenticated || !state.currentUser?.id) {
          state.setAuthModalOpen(true, "gateway", null);
          return "";
        }
        const product = [...CATALOG_PRODUCTS, ...state.customProducts].find(
          (p) => p.id === input.productId,
        );
        const routine = state.routines.find((r) => r.id === input.routineId);
        const journey = state.journeys.find((j) => j.id === input.journeyId);
        const id = `q-${Date.now()}`;
        const derivedTags =
          input.tags && input.tags.length > 0
            ? input.tags
            : [
                input.skinType
                  ? `${input.skinType.replace(/ skin$/i, "")} Skin`
                  : "Routine",
                routine ? routine.title : "Routine",
              ];
        const newQ: CommunityQuestion = {
          id,
          author: state.profile.displayName,
          authorId: state.profile.id,
          authorAvatar: state.profile.avatarUrl,
          title: input.title,
          body: input.body,
          productId: product?.id,
          productName: product?.name,
          productBrand: product?.brand,
          productSubtitle: product?.subtitle,
          productImage: product?.heroImageUrl,
          routineId: routine?.id ?? input.routineId,
          routineTitle: routine?.title ?? input.routineTitle,
          journeyId: journey?.id ?? input.journeyId,
          journeyTitle: journey?.title ?? input.journeyTitle,
          circleId: input.circleId ?? routine?.id,
          skinType: input.skinType,
          tags: derivedTags,
          context: `${input.duration} · ${input.routine}`,
          category: input.category ?? "Skincare",
          helpful: 1,
          answersCountLabel: 0,
          views: 1,
          createdAt: "Just now",
          answers: [],
        };
        if (input.journeyId) {
          const journeyCheck = validateJourneyReference(
            input.journeyId,
            state.journeys,
            state.profile.id,
          );
          if (journeyCheck.ok === false) {
            console.warn(journeyCheck.error);
            return id;
          }
        }

        const askCircleId = input.circleId ?? state.askModalCircleId;
        void createQuestion({
          userId: state.currentUser.id,
          authorName: state.profile.displayName,
          body: input.body,
          productId: product?.id,
          routineId: routine?.id,
          journeyId: journey?.id ?? input.journeyId,
          skinType: input.skinType,
          context: `${input.duration} · ${input.routine}`,
        })
          .then((persistedQuestion) => {
            if (askCircleId && isUuidId(askCircleId)) {
              void mirrorToCircleContent({
                circleId: askCircleId,
                type: "question",
                body: input.body,
                journeyId: journey?.id ?? input.journeyId,
                routineId: routine?.id,
                productId: product?.id,
              });
            }
            set((s) => ({
              questions: [persistedQuestion, ...s.questions.filter((q) => q.id !== persistedQuestion.id)],
              askModalOpen: false,
              askModalProductId: undefined,
              askModalCircleId: undefined,
            }));
            useNavigationStore.getState().pushTabContext({
              type: "question",
              id: persistedQuestion.id,
            });
          })
          .catch((error) => {
            console.error("Failed to create question", error);
          });
        return id;
      },

      addAnswer: (input) => {
        const clean = input.body.trim();
        if (!clean) return;
        const state = get();
        const attachedJourney = state.journeys.find(
          (j) => j.id === input.attachedJourneyId,
        );
        const newAnswer: CommunityAnswer = {
          id: `ans-${Date.now()}`,
          questionId: input.questionId,
          author: state.profile.displayName,
          authorId: state.profile.id,
          authorAvatar: state.profile.avatarUrl,
          authorSkinType: `${state.profile.skinType} Skin`,
          body: clean,
          duration: input.duration,
          context: input.context,
          helpfulCount: 1,
          commentsCount: 0,
          attachedJourneyId: attachedJourney?.id,
          attachedJourneyTitle: attachedJourney?.title,
          journeyDurationLabel: attachedJourney?.usageDuration,
          createdAt: "Just now",
        };
        set((s) => ({
          questions: s.questions.map((q) =>
            q.id === input.questionId
              ? {
                  ...q,
                  answers: [newAnswer, ...q.answers],
                  answersCountLabel:
                    (q.answersCountLabel ?? q.answers.length) + 1,
                }
              : q,
          ),
        }));
      },

      toggleHelpfulAnswer: (answerId, questionId) =>
        set((s) => {
          const next = !s.helpfulAnswers[answerId];
          return {
            helpfulAnswers: { ...s.helpfulAnswers, [answerId]: next },
            questions: s.questions.map((q) =>
              q.id === questionId
                ? {
                    ...q,
                    answers: q.answers.map((a) =>
                      a.id === answerId
                        ? {
                            ...a,
                            helpfulCount: Math.max(0, a.helpfulCount + (next ? 1 : -1)),
                          }
                        : a,
                    ),
                  }
                : q,
            ),
          };
        }),

      toggleRoutineStep: (routineId, stepId) => {
        const state = get();
        const routine = state.routines.find((r) => r.id === routineId);
        const step = routine?.steps.find((s) => s.id === stepId);
        if (!step) return;
        if (step.completedToday) {
          void state.skipRoutineStep(routineId, stepId);
        } else {
          void state.completeRoutineStep(routineId, stepId);
        }
      },

      completeRoutineStep: async (routineId, stepId, decrementPercent) => {
        const state = get();
        const routine = state.routines.find((r) => r.id === routineId);
        const dose =
          typeof decrementPercent === "number" && decrementPercent > 0
            ? decrementPercent
            : RITUAL_USE_DECREMENT_PERCENT;
        // Optimistic update for instant 60fps tactile feedback
        set((s) => ({
          routines: s.routines.map((r) =>
            r.id !== routineId
              ? r
              : {
                  ...r,
                  steps: r.steps.map((st) =>
                    st.id !== stepId
                      ? st
                      : {
                          ...st,
                          completedToday: true,
                          skippedToday: false,
                          sessionState: "completed",
                          remainingPercent: Math.max(
                            0,
                            Math.round((st.remainingPercent ?? 100) - dose),
                          ),
                        },
                  ),
                },
          ),
        }));
        if (!state.currentUser?.id) return null;
        try {
          const result = await trackRoutineProduct({
            userId: state.currentUser.id,
            routineId,
            routineProductId: stepId,
            sessionId: routine?.currentSessionId ?? undefined,
            action: "used",
            decrementPercent: dose,
          });
          set({ lastTrackResult: result });
          const routines = await loadRoutineModels(state.currentUser.id);
          set({ routines });
          return result;
        } catch (err) {
          console.error(err);
          return null;
        }
      },

      skipRoutineStep: async (routineId, stepId) => {
        const state = get();
        const routine = state.routines.find((r) => r.id === routineId);
        set((s) => ({
          routines: s.routines.map((r) =>
            r.id !== routineId
              ? r
              : {
                  ...r,
                  steps: r.steps.map((st) =>
                    st.id !== stepId
                      ? st
                      : { ...st, completedToday: false, skippedToday: true, sessionState: "skipped" },
                  ),
                },
          ),
        }));
        if (!state.currentUser?.id) return null;
        try {
          const result = await trackRoutineProduct({
            userId: state.currentUser.id,
            routineId,
            routineProductId: stepId,
            sessionId: routine?.currentSessionId ?? undefined,
            action: "skipped",
          });
          set({ lastTrackResult: result });
          const routines = await loadRoutineModels(state.currentUser.id);
          set({ routines });
          return result;
        } catch (err) {
          console.error(err);
          return null;
        }
      },

      adjustRoutineQuantity: async (routineId, stepId, percent) => {
        const state = get();
        const clamped = Math.max(0, Math.min(100, Math.round(percent)));
        set((s) => ({
          routines: s.routines.map((r) =>
            r.id !== routineId
              ? r
              : {
                  ...r,
                  steps: r.steps.map((st) =>
                    st.id !== stepId ? st : { ...st, remainingPercent: clamped },
                  ),
                },
          ),
        }));
        if (!state.currentUser?.id) return null;
        try {
          const result = await adjustRoutineQuantity({
            userId: state.currentUser.id,
            routineId,
            routineProductId: stepId,
            percent: clamped,
          });
          set({ lastTrackResult: result });
          const confirmed =
            typeof result?.remainingPercent === "number"
              ? Math.round(result.remainingPercent)
              : clamped;
          set((s) => ({
            routines: s.routines.map((r) =>
              r.id !== routineId
                ? r
                : {
                    ...r,
                    steps: r.steps.map((st) =>
                      st.id !== stepId ? st : { ...st, remainingPercent: confirmed },
                    ),
                  },
            ),
          }));
          return result;
        } catch (err) {
          console.error(err);
          return null;
        }
      },

      refillRoutineProduct: async (routineProductId) => {
        const state = get();
        if (!state.currentUser?.id) return;
        await changeRoutineProduct({ routineProductId, operation: "refill" });
        const routines = await loadRoutineModels(state.currentUser.id);
        set({ routines });
      },

      removeRoutineProduct: async (routineProductId, reason) => {
        const state = get();
        if (!state.currentUser?.id) return;
        await changeRoutineProduct({ routineProductId, operation: "remove", reason });
        const routines = await loadRoutineModels(state.currentUser.id);
        set({ routines });
      },

      replaceRoutineProduct: async (routineProductId, newShelfItemId, reason) => {
        const state = get();
        if (!state.currentUser?.id) return;
        await changeRoutineProduct({ routineProductId, operation: "replace", newShelfItemId, reason });
        const routines = await loadRoutineModels(state.currentUser.id);
        set({ routines });
      },

      pauseRoutine: async (routineId, reason) => {
        const state = get();
        if (!state.currentUser?.id) return;
        await pauseRoutineRecord(routineId, reason);
        const routines = await loadRoutineModels(state.currentUser.id);
        set({ routines });
      },

      resumeRoutine: async (routineId) => {
        const state = get();
        if (!state.currentUser?.id) return;
        await resumeRoutineRecord(routineId);
        const routines = await loadRoutineModels(state.currentUser.id);
        set({ routines });
      },

      extendRoutine: async (routineId, newPlannedEndAt) => {
        const state = get();
        if (!state.currentUser?.id) return;
        await extendRoutineRecord(routineId, newPlannedEndAt);
        const routines = await loadRoutineModels(state.currentUser.id);
        set({ routines });
      },

      endRoutine: async (routineId, status = "completed", endedIncomplete = false) => {
        const state = get();
        if (!state.currentUser?.id) return;
        await endRoutineRecord(routineId, status, endedIncomplete);
        const routines = await loadRoutineModels(state.currentUser.id);
        set({ routines });
      },

      joinRoutineCircleGoal: async (circleGoalId, routineId) => {
        const state = get();
        if (!state.currentUser?.id) return;
        await joinCircleGoalRecord(circleGoalId, routineId);
        const routines = await loadRoutineModels(state.currentUser.id);
        set({ routines });
      },

      createRoutine: async (input) => {
        const state = get();
        const userId = state.currentUser?.id;
        if (!userId) {
          state.setAuthModalOpen(true, "gateway");
          return;
        }
        const sections =
          input.sections && input.sections.length > 0
            ? input.sections
            : input.timeOfDay === "Morning"
              ? [{ key: "morning", name: "Morning", sectionType: "morning" as const, startTime: "06:00", endTime: "11:59" }]
              : input.timeOfDay === "Evening"
                ? [{ key: "night", name: "Night", sectionType: "night" as const, startTime: "18:00", endTime: "23:59" }]
                : [{ key: "anytime", name: "Anytime", sectionType: "anytime" as const }];
        const journeyId =
          input.journeyId ??
          get().pendingJourneyAttachId ??
          null;
        const newRoutineId = await createRoutineRecord({
          userId,
          name: input.title.trim() || "Daily Practice",
          domain: input.domain ?? "Skincare",
          goalType: input.goalType ?? "personal",
          circleGoalId: input.circleGoalId ?? null,
          journeyId,
          routineType: input.routineType,
          startAt: input.startAt,
          plannedEndAt: input.plannedEndAt ?? null,
          visibility: input.visibility,
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
          sections,
          products: input.shelfProducts.map((p, idx) => ({
            shelfItemId: p.shelfItemId,
            categoryId: p.categoryId,
            sectionId: "",
            sectionKey: p.sectionKey ?? sections[0]?.key,
            frequencyType: p.frequencyType,
            intervalDays: p.intervalDays,
            weekdays: p.weekdays,
            timesOfDay: p.timesOfDay,
            sortOrder: p.sortOrder ?? idx,
          })),
        });
        let routines = get().routines;
        try {
          routines = await loadRoutineModels(userId);
        } catch (reloadErr) {
          console.error("Routine created but refresh failed; retry on next hydrate.", reloadErr);
        }
        if (journeyId && newRoutineId) {
          try {
            await linkRoutineToJourney(journeyId, newRoutineId, "routine_create_attach");
            emitJourneyEvent("journey.routine_attached", { journeyId, routineId: newRoutineId });
            get().pushJourneyActivityUpdate("journey.routine_attached", { journeyId, routineId: newRoutineId });
          } catch (linkErr) {
            console.warn("Routine created but journey link failed", linkErr);
          }
        }
        set({
          routines,
          createRoutineModalOpen: false,
          pendingJourneyAttachId: null,
          routineNavTick: get().routineNavTick + 1,
          route: "routine",
          contextStack: [],
        });
        useNavigationStore.getState().selectTab("routine", { clearTabStack: true });
      },

      activateRoutine: (routineId) => {
        set((s)=>({routines:s.routines.map(r=>r.id===routineId?{...r,status:"active"}:r)}));
      },

      addToShelf: async (input) => {
        const state = get();
        const userId = state.currentUser?.id;
        if (!userId) {
          set({ authModalOpen: true, authModalStep: "gateway" });
          return { ok: false, error: "Sign in required." };
        }

        const product = input.product ?? await import("@/services/catalogService").then(({ getProductById }) => getProductById(input.productId));
        if (!product) return { ok: false, error: "Product could not be loaded." };

        const result = await addShelfProduct(
          userId,
          product,
          input.ownershipState !== "wishlist",
          input.verifiedShelf,
          {
            variantId: input.variantId,
            dailyUsageAmount: input.dailyUsageAmount,
            submittedSizeLabel: input.submittedSizeLabel,
          },
        );
        if (!result.ok) return result;

        const shelf = await loadShelf(userId);
        set({ shelf, ...(input.closeModal === false ? {} : { addShelfModalOpen: false }) });
        return { ok: true };
      },

      toggleShelfVerification: (shelfItemId) =>
        set((s) => ({
          shelf: s.shelf.map((item) =>
            item.id === shelfItemId
              ? { ...item, verifiedShelf: !item.verifiedShelf }
              : item,
          ),
        })),

      addJourney: async (input) => {
        const state = get();
        const meta = resolveLegacyProductMeta(state, input.productId);
        if (!meta) return "";
        if (!state.currentUser?.id) {
          state.setAuthModalOpen(true, "gateway");
          return "";
        }
        try {
          const id = await state.createJourneyOnServer({
            title: input.title?.trim() || `${meta.productName} Log`,
            description: input.note || undefined,
            routineId: input.routineId ?? null,
            visibility: input.visibility,
            legacyProductId: meta.productId,
            legacyProductName: meta.productName,
            legacyBrand: meta.brand,
            legacyImage: meta.image,
          });
          await addJourneyMilestoneRecord({
            journeyId: id,
            title: "Day 1",
            note: input.note || "Started tracking this product.",
            markAchieved: true,
          });
          await state.refreshJourneysFromServer();
          return id;
        } catch (e) {
          console.warn("addJourney failed", e);
          return "";
        }
      },

      addJourneyMilestone: async (journeyId, label, note, status, photo) => {
        const state = get();
        if (isServerJourneyId(journeyId)) {
          try {
            await state.recordJourneyMilestoneOnServer(journeyId, label || status, note);
          } catch (e) {
            console.warn("addJourneyMilestone server failed", e);
          }
          if (photo) {
            set((s) => ({
              journeys: s.journeys.map((j) => {
                if (j.id !== journeyId || j.milestones.length === 0) return j;
                const last = j.milestones[j.milestones.length - 1];
                return {
                  ...j,
                  milestones: [
                    ...j.milestones.slice(0, -1),
                    { ...last, photo },
                  ],
                };
              }),
            }));
          }
          return;
        }
        set((s) => ({
          journeys: s.journeys.map((j) =>
            j.id === journeyId
              ? {
                  ...j,
                  milestones: [
                    ...j.milestones,
                    {
                      id: `ms-${Date.now()}`,
                      label,
                      note,
                      date: "Today",
                      status,
                      photo,
                    },
                  ],
                }
              : j,
          ),
        }));
      },

      toggleJourneyVisibility: async (journeyId) => {
        const state = get();
        const journey = state.journeys.find((j) => j.id === journeyId);
        if (!journey) return;
        const nextVisibility = journey.visibility === "private" ? "public" : "private";
        set((s) => ({
          journeys: s.journeys.map((j) =>
            j.id === journeyId ? { ...j, visibility: nextVisibility } : j,
          ),
        }));
        if (!isServerJourneyId(journeyId) || !state.currentUser?.id) return;
        try {
          await updateJourney({ journeyId, visibility: nextVisibility });
          await state.refreshJourneysFromServer();
        } catch (e) {
          console.warn("toggleJourneyVisibility failed", e);
        }
      },

      toggleFollowProduct: (productId) =>
        set((s) => ({
          followingProducts: s.followingProducts.includes(productId)
            ? s.followingProducts.filter((id) => id !== productId)
            : [...s.followingProducts, productId],
        })),

      toggleSaveProduct: (productId) =>
        set((s) => ({
          savedProducts: s.savedProducts.includes(productId)
            ? s.savedProducts.filter((id) => id !== productId)
            : [...s.savedProducts, productId],
        })),

      toggleJoinCircle: (circleId) =>
        set((s) => {
          const joined = !s.joinedCircles[circleId];
          return {
            joinedCircles: { ...s.joinedCircles, [circleId]: joined },
            circles: s.circles.map((c) =>
              c.id === circleId
                ? { ...c, memberCount: Math.max(0, c.memberCount + (joined ? 1 : -1)) }
                : c,
            ),
          };
        }),

      joinCircle: (circleId) =>
        set((s) => {
          if (s.joinedCircles[circleId]) return s;
          return {
            joinedCircles: { ...s.joinedCircles, [circleId]: true },
            circles: s.circles.map((c) =>
              c.id === circleId
                ? { ...c, memberCount: c.memberCount + 1 }
                : c,
            ),
          };
        }),

      upsertServerCircle: (circle) =>
        set((s) => {
          const exists = s.circles.some((c) => c.id === circle.id);
          const circles = exists
            ? s.circles.map((c) => (c.id === circle.id ? { ...circle, posts: c.posts } : c))
            : [circle, ...s.circles];
          return { circles };
        }),

      ensureCircleLoaded: async (circleId) => {
        const state = get();
        const existing = state.circles.find((c) => c.id === circleId);
        if (existing) return existing;
        if (!isUuidId(circleId)) return null;
        try {
          const remote = await getCircle(circleId);
          if (!remote) return null;
          state.upsertServerCircle(remote);
          return remote;
        } catch (e) {
          console.warn("ensureCircleLoaded failed", e);
          return null;
        }
      },

      refreshMyCirclesFromServer: async () => {
        const state = get();
        const userId = state.currentUser?.id;
        if (!userId) return;
        const { circles, joinedCircles } = await listMyCircles({
          displayName: state.profile.displayName,
          avatarUrl: state.profile.avatarUrl,
        });
        set((s) => {
          const byId = new Map(s.circles.map((c) => [c.id, c]));
          for (const c of circles) {
            const prev = byId.get(c.id);
            byId.set(c.id, prev ? { ...c, posts: prev.posts } : c);
          }
          return {
            circles: [...byId.values()],
            joinedCircles: { ...s.joinedCircles, ...joinedCircles },
          };
        });
      },

      joinCircleOnServer: async (circleId) => {
        const state = get();
        const result = await joinCircleRemote(circleId);
        if (result === "joined") state.joinCircle(circleId);
        await state.ensureCircleLoaded(circleId);
        return result;
      },

      joinRoutineSession: (sessionId) =>
        set((s) => {
          const already = !!s.joinedSessions[sessionId];
          if (already) return s;
          return {
            joinedSessions: { ...s.joinedSessions, [sessionId]: true },
            routineSessions: s.routineSessions.map((rs) =>
              rs.id === sessionId
                ? { ...rs, participantsCount: rs.participantsCount + 1 }
                : rs,
            ),
          };
        }),

      toggleFollowCreator: (creatorId) => {
        const next = !get().followedCreators[creatorId];
        set((s) => ({
          followedCreators: {
            ...s.followedCreators,
            [creatorId]: next,
          },
        }));
        if (!isUuidId(creatorId)) return;
        void toggleProfileFollow(creatorId)
          .then((result) => {
            set((s) => ({
              followedCreators: { ...s.followedCreators, [creatorId]: result.on },
            }));
          })
          .catch((error) => {
            console.error("Could not update follow", error);
            set((s) => ({
              followedCreators: { ...s.followedCreators, [creatorId]: !next },
            }));
          });
      },

      joinPrompt: (promptId) =>
        set((s) => {
          if (s.joinedPrompts[promptId]) return s;
          return {
            joinedPrompts: { ...s.joinedPrompts, [promptId]: true },
            prompts: s.prompts.map((p) =>
              p.id === promptId ? { ...p, participants: p.participants + 1 } : p,
            ),
          };
        }),

      addSearchHistory: (query) =>
        set((s) => {
          const q = query.trim();
          if (!q) return s;
          const next = [
            q,
            ...s.searchHistory.filter((item) => item.toLowerCase() !== q.toLowerCase()),
          ].slice(0, 6);
          return { searchHistory: next };
        }),

      removeSearchHistoryItem: (query) =>
        set((s) => ({
          searchHistory: s.searchHistory.filter(
            (item) => item.toLowerCase() !== query.toLowerCase(),
          ),
        })),

      clearSearchHistory: () => set({ searchHistory: [] }),

      updateProfile: (patch) => {
        const current = get();
        const next = { ...current.profile, ...patch };
        set({ profile: next });
        if (current.isAuthenticated && current.currentUser?.id) {
          void saveUserProfile(current.currentUser.id, patch).catch((error) => {
            console.error("Failed to save profile", error);
          });
        }
      },

      updateSettings: (patch) =>
        set((s) => ({ settings: { ...s.settings, ...patch } })),

      syncShelfWorldLayout: () =>
        set((s) => ({
          shelfWorld: buildShelfWorldFromItems(s.shelf, s.shelfWorld),
        })),

      renameShelfZone: (zoneId, label) =>
        set((s) => ({
          shelfWorld: {
            ...s.shelfWorld,
            zones: s.shelfWorld.zones.map((z) =>
              z.id === zoneId ? { ...z, label: label.trim() || z.label } : z,
            ),
          },
        })),

      reorderShelfZoneItems: (zoneId, itemIds) =>
        set((s) => ({
          shelfWorld: {
            ...s.shelfWorld,
            zones: s.shelfWorld.zones.map((z) =>
              z.id === zoneId ? { ...z, itemIds } : z,
            ),
          },
        })),

      moveShelfItemToZone: (itemId, toZoneId, index) =>
        set((s) => {
          const zones = s.shelfWorld.zones.map((z) => ({
            ...z,
            itemIds: z.itemIds.filter((id) => id !== itemId),
          }));
          const target = zones.find((z) => z.id === toZoneId);
          if (target) {
            const next = [...target.itemIds];
            next.splice(Math.max(0, index), 0, itemId);
            target.itemIds = next;
          }
          return { shelfWorld: { ...s.shelfWorld, zones } };
        }),

      addShelfDecor: (decor) =>
        set((s) => ({
          shelfWorld: {
            ...s.shelfWorld,
            decor: [...s.shelfWorld.decor, decor],
          },
        })),

      removeShelfDecor: (decorId) =>
        set((s) => ({
          shelfWorld: {
            ...s.shelfWorld,
            decor: s.shelfWorld.decor.filter((d) => d.id !== decorId),
          },
        })),

      setShelfPreset: (presetId) =>
        set((s) => ({
          shelfWorld: { ...s.shelfWorld, presetId },
        })),

      setShelfFinish: (finishId) =>
        set((s) => ({
          shelfWorld: { ...s.shelfWorld, finishId },
        })),

      setShelfLayout: (layout) =>
        set((s) => ({
          shelfWorld: { ...s.shelfWorld, layout },
        })),

      completeShelfSetup: () =>
        set((s) => ({
          shelfWorld: { ...s.shelfWorld, setupComplete: true },
        })),

      markAllNotificationsRead: () => {
        void markAllInAppNotificationsRead();
        set((s) => ({
          updates: s.updates.map((u) => ({ ...u, unread: false })),
          unreadCount: 0,
        }));
      },

      markNotificationRead: (id) => {
        void markInAppNotificationsRead([id]);
        set((s) => {
          const nextUpdates = s.updates.map((u) =>
            u.id === id ? { ...u, unread: false } : u,
          );
          return {
            updates: nextUpdates,
            unreadCount: nextUpdates.filter((u) => u.unread).length,
          };
        });
      },

      refreshNotifications: () => {
        void (async () => {
          const inApp = await fetchInAppNotifications();
          set({
            updates: inApp.updates,
            unreadCount: inApp.unread,
          });
        })();
        return 0;
      },

      setAppMode: (mode) => set({ appMode: mode }),
      setCreatorStudioScreen: (screen) => set({ creatorStudioScreen: screen }),
      pushCreatorScreen: (screen) =>
        set((s) => ({
          creatorStudioScreen: screen,
          creatorScreenHistory: [...s.creatorScreenHistory, screen],
        })),
      popCreatorScreen: () =>
        set((s) => {
          if (s.creatorScreenHistory.length <= 1) {
            return {
              creatorStudioScreen: "overview",
              creatorScreenHistory: ["overview"],
            };
          }
          const nextHistory = s.creatorScreenHistory.slice(0, -1);
          const prevScreen = nextHistory[nextHistory.length - 1];
          return {
            creatorStudioScreen: prevScreen,
            creatorScreenHistory: nextHistory,
          };
        }),
      setActiveManageCircleId: (id) => set({ activeManageCircleId: id }),
      createCircle: (data) => {
        const state = get();
        const newCircle: Circle = {
          id: `circle-${Date.now()}`,
          name: data.name.trim(),
          topic: data.topic.trim() || "Community routines & experiences",
          description: data.description.trim(),
          tagline: data.tagline?.trim() || "Community Circle",
          creatorId: state.profile.id,
          creatorName: state.profile.displayName,
          creatorAvatar: state.profile.avatarUrl,
          memberCount: 1,
          activeNowCount: 1,
          coverImage: data.coverImage || state.profile.avatarUrl,
          recentActivity: "Circle just created",
          featuredProductIds: [],
          posts: [],
        };
        set((s) => ({
          circles: [newCircle, ...s.circles],
          joinedCircles: { ...s.joinedCircles, [newCircle.id]: true },
          activeManageCircleId: newCircle.id,
          creatorStudioScreen: "circle-manage",
          creatorScreenHistory: [...s.creatorScreenHistory, "circle-manage"],
        }));
        return newCircle;
      },
      postToCircle: (circleId, post) => {
        const state = get();
        const newPost: CircleRoomPost = {
          id: `cp-${Date.now()}`,
          authorId: state.profile.id,
          authorName: state.profile.displayName,
          authorAvatar: state.profile.avatarUrl,
          timeAgo: "Just now",
          category: post.category || "experiences",
          caption: post.caption,
          mediaImage: post.media,
          likes: 0,
          comments: 0,
        };
        set((s) => ({
          circles: s.circles.map((c) =>
            c.id === circleId
              ? { ...c, posts: [newPost, ...(c.posts || [])] }
              : c,
          ),
        }));
      },

      resetUnreadCount: () => set({ unreadCount: 0 }),
    }),
    {
      name: "unmask_master_state_clean_v1",
      merge: (persistedState, currentState) => {
        const persisted = (persistedState ?? {}) as Partial<UnmaskState>;
        const merged = { ...currentState, ...persisted };
        merged.unreadCount = (merged.updates ?? []).filter((u) => u.unread).length;
        return merged;
      },
      partialize: (state) => ({
        themeMode: state.themeMode,
        settings: state.settings,
        searchHistory: state.searchHistory,
        shelfWorld: state.shelfWorld,
      }),
    },
  ),
);

// Keep useUnmaskStore.route, contextStack & notificationsOpen mirrored to useNavigationStore
useNavigationStore.subscribe((navState) => {
  const nextStack = navState.tabContextStacks[navState.activeTab];
  const current = useUnmaskStore.getState();
  if (
    current.route !== navState.activeTab ||
    current.contextStack !== nextStack ||
    current.notificationsOpen !== navState.notificationsOpen
  ) {
    useUnmaskStore.setState({
      route: navState.activeTab,
      contextStack: nextStack,
      notificationsOpen: navState.notificationsOpen,
    });
  }
});
