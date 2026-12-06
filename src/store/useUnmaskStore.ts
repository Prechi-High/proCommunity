import { create } from "zustand";
import { persist } from "zustand/middleware";
import { useNavigationStore } from "@/store/useNavigationStore";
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
  INITIAL_RITUALS,
  INITIAL_SHELF,
  INITIAL_UPDATES,
  PREVIEW_MOMENTS,
  PULL_REFRESH_UPDATES,
  RITUAL_SESSIONS,
} from "@/data/mockData";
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
  Ritual,
  RitualSession,
  ShelfItem,
  ThemeMode,
  TrackedJourney,
  UpdateNotification,
  UserProfile,
  UserSettings,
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
  helpfulAnswers: Record<string, boolean>;

  rituals: Ritual[];
  shelf: ShelfItem[];
  journeys: TrackedJourney[];

  circles: Circle[];
  joinedCircles: Record<string, boolean>;
  ritualSessions: RitualSession[];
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

  // Sheets & Viewers
  createSheetOpen: boolean;
  momentComposerOpen: boolean;
  momentComposerInitialBeat?: string;
  momentComposerInitialCircleId?: string;
  askModalOpen: boolean;
  askModalProductId?: string;
  askModalCircleId?: string;
  addShelfModalOpen: boolean;
  addShelfInitialProductId?: string;
  createRitualModalOpen: boolean;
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
  openMomentComposer: (beat?: string, circleId?: string) => void;
  closeMomentComposer: () => void;
  openAskModal: (productId?: string, circleId?: string) => void;
  closeAskModal: () => void;
  openAddShelfModal: (productId?: string) => void;
  closeAddShelfModal: () => void;
  setCreateRitualModalOpen: (open: boolean) => void;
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
    ritualId?: string;
    journeyId?: string;
    circleId?: string;
    skinType: string;
    timeline?: string;
    occasion?: string;
    location?: string;
    taggedPeople?: string[];
    slides?: string[];
    kind?: PulseMoment["kind"];
    draftId?: string;
    keepOpen?: boolean;
    skipFeed?: boolean;
  }) => void;
  saveMomentDraft: (draft: Omit<MomentDraft, "id" | "updatedAt"> & { id?: string }) => void;
  deleteMomentDraft: (draftId: string) => void;
  toggleStoryLike: (id: string) => void;

  // Questions & Answers
  addQuestion: (input: {
    title: string;
    body: string;
    productId?: string;
    ritualId?: string;
    ritualTitle?: string;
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

  // Rituals, Shelf, Journeys
  toggleRitualStep: (ritualId: string, stepId: string) => void;
  completeRitualStep: (ritualId: string, stepId: string) => void;
  createRitual: (input: {
    title: string;
    subtitle: string;
    timeOfDay: Ritual["timeOfDay"];
    productIds: string[];
  }) => void;
  activateRitual: (ritualId: string) => void;
  addToShelf: (input: {
    productId: string;
    ownershipState: ShelfItem["ownershipState"];
    verifiedShelf: boolean;
    note: string;
    usageContext: string;
  }) => void;
  toggleShelfVerification: (shelfItemId: string) => void;
  addJourney: (input: {
    title?: string;
    productId: string;
    frequency: string;
    visibility: "private" | "public";
    note: string;
    ritualId?: string;
  }) => string;
  addJourneyMilestone: (
    journeyId: string,
    label: string,
    note: string,
    status: string,
    photo?: string,
  ) => void;
  toggleJourneyVisibility: (journeyId: string) => void;

  // Ecosystem Social Actions
  toggleFollowProduct: (productId: string) => void;
  toggleSaveProduct: (productId: string) => void;
  toggleJoinCircle: (circleId: string) => void;
  joinCircle: (circleId: string) => void;
  joinRitualSession: (sessionId: string) => void;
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
  markAllNotificationsRead: () => void;
  markNotificationRead: (id: string) => void;
  refreshNotifications: () => number;
  resetUnreadCount: () => void;
}

export const useUnmaskStore = create<UnmaskState>()(
  persist(
    (set, get) => ({
      route: "home",
      contextStack: [],
      themeMode: "light",
      profile: DEFAULT_PROFILE,
      settings: DEFAULT_SETTINGS,

      // Creator Studio
      appMode: "user",
      creatorStudioScreen: "overview",
      creatorScreenHistory: ["overview"],
      activeManageCircleId: "circle-glow",


      moments: PREVIEW_MOMENTS,
      momentDrafts: INITIAL_MOMENT_DRAFTS,
      likedMoments: {},
      savedMoments: {},
      repostedMoments: {
        "m-maya-reset": true,
        "m-tiana": true,
        "m-zuri": true,
      },
      storyLikes: {},

      questions: COMMUNITY_QUESTIONS,
      experiences: COMMUNITY_EXPERIENCES,
      helpfulAnswers: {},

      rituals: INITIAL_RITUALS,
      shelf: INITIAL_SHELF,
      journeys: INITIAL_JOURNEYS,

      circles: CIRCLES,
      joinedCircles: {
        "circle-glow": true,
        "circle-acne": true,
        "circle-ingredients": true,
        "circle-barrier": true,
      },
      ritualSessions: RITUAL_SESSIONS,
      joinedSessions: {},
      prompts: COMMUNITY_PROMPTS,
      joinedPrompts: {},

      creators: CREATORS,
      followedCreators: {
        "creator-maya": true,
        "creator-tiana": true,
        "creator-zuri": true,
      },
      brands: BRANDS,
      followingProducts: ["prod-cerave-cleanser", "prod-sunroom-spf"],
      savedProducts: ["prod-ordinary-niacinamide"],

      updates: INITIAL_UPDATES,
      unreadCount: INITIAL_UPDATES.filter((u) => u.unread).length,
      searchHistory: ["Sunroom SPF", "CeraVe", "Niacinamide"],
      customProducts: [],

      createSheetOpen: false,
      momentComposerOpen: false,
      momentComposerInitialBeat: undefined,
      momentComposerInitialCircleId: undefined,
      askModalOpen: false,
      askModalProductId: undefined,
      askModalCircleId: undefined,
      addShelfModalOpen: false,
      addShelfInitialProductId: undefined,
      createRitualModalOpen: false,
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
      openMomentComposer: (beat, circleId) =>
        set({
          createSheetOpen: false,
          momentComposerOpen: true,
          momentComposerInitialBeat: beat,
          momentComposerInitialCircleId: circleId,
        }),
      closeMomentComposer: () =>
        set({
          momentComposerOpen: false,
          momentComposerInitialBeat: undefined,
          momentComposerInitialCircleId: undefined,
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
      openAddShelfModal: (productId) =>
        set({
          createSheetOpen: false,
          addShelfModalOpen: true,
          addShelfInitialProductId: productId,
        }),
      closeAddShelfModal: () =>
        set({ addShelfModalOpen: false, addShelfInitialProductId: undefined }),
      setCreateRitualModalOpen: (createRitualModalOpen) =>
        set({ createSheetOpen: false, createRitualModalOpen }),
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

      toggleLikeMoment: (id) =>
        set((s) => {
          const next = !s.likedMoments[id];
          return {
            likedMoments: { ...s.likedMoments, [id]: next },
            moments: s.moments.map((m) =>
              m.id === id ? { ...m, likes: Math.max(0, m.likes + (next ? 1 : -1)) } : m,
            ),
          };
        }),

      toggleSaveMoment: (id) =>
        set((s) => ({
          savedMoments: { ...s.savedMoments, [id]: !s.savedMoments[id] },
        })),

      toggleRepostMoment: (id) =>
        set((s) => ({
          repostedMoments: { ...s.repostedMoments, [id]: !s.repostedMoments[id] },
        })),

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
        const product = [...CATALOG_PRODUCTS, ...state.customProducts].find(
          (p) => p.id === input.productId,
        );
        const ritual = state.rituals.find((r) => r.id === input.ritualId);
        const circle = state.circles.find((c) => c.id === input.circleId);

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
          productId: product?.id,
          productTags: input.productTags,
          ritualId: ritual?.id,
          ritualTitle: ritual?.title,
          journeyId: input.journeyId,
          circleId: circle?.id,
          circleName: circle?.name,
          occasion: input.occasion,
          location: input.location,
          taggedPeople: input.taggedPeople,
          slides: input.slides,
          timeline: input.timeline || "Day 1",
          skinType: input.skinType,
          usageDuration: input.timeline || "Day 1",
          likes: 1,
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

        set((s) => ({
          moments: input.skipFeed ? s.moments : [newMoment, ...s.moments],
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
          nav.selectTab("home", { clearTabStack: true });
        }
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
            ritualId: draft.ritualId,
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
        const product = [...CATALOG_PRODUCTS, ...state.customProducts].find(
          (p) => p.id === input.productId,
        );
        const ritual = state.rituals.find((r) => r.id === input.ritualId);
        const journey = state.journeys.find((j) => j.id === input.journeyId);
        const id = `q-${Date.now()}`;
        const derivedTags =
          input.tags && input.tags.length > 0
            ? input.tags
            : [
                input.skinType
                  ? `${input.skinType.replace(/ skin$/i, "")} Skin`
                  : "Routine",
                ritual ? ritual.title : "Routine",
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
          ritualId: ritual?.id ?? input.ritualId,
          ritualTitle: ritual?.title ?? input.ritualTitle,
          journeyId: journey?.id ?? input.journeyId,
          journeyTitle: journey?.title ?? input.journeyTitle,
          circleId: input.circleId ?? ritual?.id,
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
        set((s) => ({
          questions: [newQ, ...s.questions],
          askModalOpen: false,
          askModalProductId: undefined,
          askModalCircleId: undefined,
        }));
        useNavigationStore.getState().pushTabContext({ type: "question", id });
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

      toggleRitualStep: (ritualId, stepId) =>
        set((s) => ({
          rituals: s.rituals.map((r) =>
            r.id === ritualId
              ? {
                  ...r,
                  steps: r.steps.map((st) =>
                    st.id === stepId
                      ? { ...st, completedToday: !st.completedToday }
                      : st,
                  ),
                }
              : r,
          ),
        })),

      completeRitualStep: (ritualId, stepId) =>
        set((s) => ({
          rituals: s.rituals.map((r) =>
            r.id === ritualId
              ? {
                  ...r,
                  steps: r.steps.map((st) =>
                    st.id === stepId ? { ...st, completedToday: true } : st,
                  ),
                }
              : r,
          ),
        })),

      createRitual: (input) => {
        const state = get();
        const products = input.productIds
          .map((pid) => CATALOG_PRODUCTS.find((p) => p.id === pid))
          .filter((p): p is Product => Boolean(p));
        if (!products.length) return;

        const newRitual: Ritual = {
          id: `rit-${Date.now()}`,
          title: input.title.trim() || "Daily Practice",
          subtitle: input.subtitle.trim() || `${products.length}-step personal sequence`,
          timeOfDay: input.timeOfDay,
          dayCount: 1,
          totalDays: 30,
          coverImage: products[0]?.heroImageUrl,
          status: "active",
          creatorId: state.profile.id,
          creatorName: state.profile.displayName,
          participantsCount: 1,
          steps: products.map((p, idx) => ({
            id: `step-${Date.now()}-${idx}`,
            order: idx + 1,
            productId: p.id,
            productName: p.name,
            brand: p.brand,
            image: p.heroImageUrl,
            actionTitle: p.category.replace(/s$/, ""),
            formatLabel: p.category,
            durationCue: "Apply · 30–60 seconds",
            instruction: `Step ${idx + 1} · Apply gently in sequence`,
            completedToday: false,
          })),
        };

        set((s) => ({
          rituals: [
            newRitual,
            ...s.rituals.map((r) =>
              r.creatorId === state.profile.id && r.timeOfDay === input.timeOfDay && r.status === "active"
                ? { ...r, status: "past" as const }
                : r,
            ),
          ],
          createRitualModalOpen: false,
          route: "ritual",
          contextStack: [],
        }));
        useNavigationStore.getState().selectTab("ritual", { clearTabStack: true });
      },

      activateRitual: (ritualId) =>
        set((s) => {
          const target = s.rituals.find((r) => r.id === ritualId);
          if (!target) return s;
          return {
            rituals: s.rituals.map((r) => {
              if (r.id === ritualId) return { ...r, status: "active" };
              if (r.creatorId === target.creatorId && r.timeOfDay === target.timeOfDay && r.status === "active") {
                return { ...r, status: "past" };
              }
              return r;
            }),
          };
        }),

      addToShelf: (input) => {
        const state = get();
        const product = CATALOG_PRODUCTS.find((p) => p.id === input.productId);
        if (!product) return;
        const existing = state.shelf.find((item) => item.productId === product.id);
        if (existing) {
          set((s) => ({
            shelf: s.shelf.map((item) =>
              item.id === existing.id
                ? {
                    ...item,
                    ownershipState: input.ownershipState,
                    verifiedShelf: input.verifiedShelf || item.verifiedShelf,
                    note: input.note || item.note,
                    usageContext: input.usageContext || item.usageContext,
                  }
                : item,
            ),
            addShelfModalOpen: false,
          }));
          return;
        }
        const newItem: ShelfItem = {
          id: `shelf-${Date.now()}`,
          productId: product.id,
          productName: product.name,
          brand: product.brand,
          image: product.heroImageUrl,
          domain: product.domain,
          ownershipState: input.ownershipState,
          verifiedShelf: input.verifiedShelf,
          note: input.note || "Added to personal shelf.",
          usageContext: input.usageContext || "Daily rotation",
          addedAt: "Today",
        };
        set((s) => ({
          shelf: [newItem, ...s.shelf],
          addShelfModalOpen: false,
        }));
      },

      toggleShelfVerification: (shelfItemId) =>
        set((s) => ({
          shelf: s.shelf.map((item) =>
            item.id === shelfItemId
              ? { ...item, verifiedShelf: !item.verifiedShelf }
              : item,
          ),
        })),

      addJourney: (input) => {
        const state = get();
        const product = CATALOG_PRODUCTS.find((p) => p.id === input.productId);
        if (!product) return "";
        const id = `j-${Date.now()}`;
        const newJourney: TrackedJourney = {
          id,
          title: input.title?.trim() || `${product.name} Log`,
          authorName: state.profile.displayName,
          authorId: state.profile.id,
          productId: product.id,
          productName: product.name,
          brand: product.brand,
          image: product.heroImageUrl,
          ritualId: input.ritualId,
          status: "currently_using",
          usageDuration: "Day 1",
          frequency: input.frequency,
          skinType: state.profile.skinType,
          visibility: input.visibility,
          ownershipVerified: true,
          note: input.note || "Documenting baseline before changes.",
          milestones: [
            {
              id: `ms-${Date.now()}`,
              label: "Day 1",
              note: input.note || "Started tracking this product.",
              date: "Today",
              status: "Baseline",
            },
          ],
        };
        set((s) => ({
          journeys: [newJourney, ...s.journeys],
        }));
        return id;
      },

      addJourneyMilestone: (journeyId, label, note, status, photo) =>
        set((s) => ({
          journeys: s.journeys.map((j) =>
            j.id === journeyId
              ? {
                  ...j,
                  usageDuration: label,
                  note,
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
        })),

      toggleJourneyVisibility: (journeyId) =>
        set((s) => ({
          journeys: s.journeys.map((j) =>
            j.id === journeyId
              ? { ...j, visibility: j.visibility === "private" ? "public" : "private" }
              : j,
          ),
        })),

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

      joinRitualSession: (sessionId) =>
        set((s) => {
          const already = !!s.joinedSessions[sessionId];
          if (already) return s;
          return {
            joinedSessions: { ...s.joinedSessions, [sessionId]: true },
            ritualSessions: s.ritualSessions.map((rs) =>
              rs.id === sessionId
                ? { ...rs, participantsCount: rs.participantsCount + 1 }
                : rs,
            ),
          };
        }),

      toggleFollowCreator: (creatorId) =>
        set((s) => ({
          followedCreators: {
            ...s.followedCreators,
            [creatorId]: !s.followedCreators[creatorId],
          },
        })),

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

      updateProfile: (patch) =>
        set((s) => ({ profile: { ...s.profile, ...patch } })),

      updateSettings: (patch) =>
        set((s) => ({ settings: { ...s.settings, ...patch } })),

      markAllNotificationsRead: () =>
        set((s) => ({
          updates: s.updates.map((u) => ({ ...u, unread: false })),
          unreadCount: 0,
        })),

      markNotificationRead: (id) =>
        set((s) => {
          const nextUpdates = s.updates.map((u) =>
            u.id === id ? { ...u, unread: false } : u,
          );
          return {
            updates: nextUpdates,
            unreadCount: nextUpdates.filter((u) => u.unread).length,
          };
        }),

      refreshNotifications: () => {
        const s = get();
        const existingIds = new Set(s.updates.map((u) => u.id));
        const nextNew = PULL_REFRESH_UPDATES.find((u) => !existingIds.has(u.id));
        if (!nextNew) {
          return 0;
        }
        const nextUpdates = [{ ...nextNew, unread: true }, ...s.updates];
        set({
          updates: nextUpdates,
          unreadCount: nextUpdates.filter((u) => u.unread).length,
        });
        return 1;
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
      name: "unmask_master_state_v5",
      merge: (persistedState, currentState) => {
        const persisted = (persistedState ?? {}) as Partial<UnmaskState>;
        const merged = { ...currentState, ...persisted };

        // Ensure newly introduced Flow 5 mock records are always present even on older persisted sessions
        const existingMomentIds = new Set(merged.moments.map((m) => m.id));
        const missingMoments = PREVIEW_MOMENTS.filter((m) => !existingMomentIds.has(m.id));
        if (missingMoments.length > 0) {
          merged.moments = [...missingMoments, ...merged.moments];
        }

        const existingRitualIds = new Set(merged.rituals.map((r) => r.id));
        const missingRituals = INITIAL_RITUALS.filter((r) => !existingRitualIds.has(r.id));
        if (missingRituals.length > 0) {
          merged.rituals = [...missingRituals, ...merged.rituals];
        }

        const existingJourneyIds = new Set(merged.journeys.map((j) => j.id));
        const missingJourneys = INITIAL_JOURNEYS.filter((j) => !existingJourneyIds.has(j.id));
        if (missingJourneys.length > 0) {
          merged.journeys = [...missingJourneys, ...merged.journeys];
        }

        if (!Array.isArray(merged.momentDrafts)) {
          merged.momentDrafts = INITIAL_MOMENT_DRAFTS;
        }

        // Backfill actor avatars/names on persisted notifications and keep unreadCount synced
        const seedById = new Map(
          [...INITIAL_UPDATES, ...PULL_REFRESH_UPDATES].map((u) => [u.id, u]),
        );
        merged.updates = (merged.updates ?? INITIAL_UPDATES).map((u) => {
          const seed = seedById.get(u.id);
          return seed
            ? {
                ...u,
                actorName: u.actorName ?? seed.actorName,
                actorAvatar: u.actorAvatar ?? seed.actorAvatar,
              }
            : u;
        });
        merged.unreadCount = merged.updates.filter((u) => u.unread).length;
        return merged;
      },
      partialize: (state) => ({
        themeMode: state.themeMode,
        profile: state.profile,
        settings: state.settings,
        moments: state.moments,
        momentDrafts: state.momentDrafts,
        likedMoments: state.likedMoments,
        savedMoments: state.savedMoments,
        repostedMoments: state.repostedMoments,
        storyLikes: state.storyLikes,
        questions: state.questions,
        helpfulAnswers: state.helpfulAnswers,
        rituals: state.rituals,
        shelf: state.shelf,
        journeys: state.journeys,
        joinedCircles: state.joinedCircles,
        joinedSessions: state.joinedSessions,
        followedCreators: state.followedCreators,
        followingProducts: state.followingProducts,
        savedProducts: state.savedProducts,
        updates: state.updates,
        unreadCount: state.unreadCount,
        searchHistory: state.searchHistory,
        messagesOpen: state.messagesOpen,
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
