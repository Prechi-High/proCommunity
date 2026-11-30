import { create } from "zustand";
import { persist } from "zustand/middleware";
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
  INITIAL_RITUALS,
  INITIAL_SHELF,
  INITIAL_UPDATES,
  PREVIEW_MOMENTS,
  RITUAL_SESSIONS,
} from "@/data/mockData";
import type {
  BeautyDomain,
  BrandProfile,
  Circle,
  CommunityAnswer,
  CommunityExperience,
  CommunityPrompt,
  CommunityQuestion,
  ContextView,
  CreatorProfile,
  MainRoute,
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
  searchHistory: string[];
  customProducts: Product[];

  // Sheets & Viewers
  createSheetOpen: boolean;
  momentComposerOpen: boolean;
  momentComposerInitialBeat?: string;
  askModalOpen: boolean;
  askModalProductId?: string;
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
  openMomentComposer: (beat?: string) => void;
  closeMomentComposer: () => void;
  openAskModal: (productId?: string) => void;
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
    ritualId?: string;
    journeyId?: string;
    circleId?: string;
    skinType: string;
    timeline?: string;
    kind?: PulseMoment["kind"];
  }) => void;
  toggleStoryLike: (id: string) => void;

  // Questions & Answers
  addQuestion: (input: {
    title: string;
    body: string;
    productId?: string;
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
  joinRitualSession: (sessionId: string) => void;
  toggleFollowCreator: (creatorId: string) => void;
  joinPrompt: (promptId: string) => void;

  // Utility
  addSearchHistory: (query: string) => void;
  clearSearchHistory: () => void;
  updateProfile: (patch: Partial<UserProfile>) => void;
  updateSettings: (patch: Partial<UserSettings>) => void;
  markAllNotificationsRead: () => void;
  markNotificationRead: (id: string) => void;
}

export const useUnmaskStore = create<UnmaskState>()(
  persist(
    (set, get) => ({
      route: "home",
      contextStack: [],
      themeMode: "light",
      profile: DEFAULT_PROFILE,
      settings: DEFAULT_SETTINGS,

      moments: PREVIEW_MOMENTS,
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
      searchHistory: ["Sunroom SPF", "CeraVe", "Niacinamide"],
      customProducts: [],

      createSheetOpen: false,
      momentComposerOpen: false,
      momentComposerInitialBeat: undefined,
      askModalOpen: false,
      askModalProductId: undefined,
      addShelfModalOpen: false,
      addShelfInitialProductId: undefined,
      createRitualModalOpen: false,
      notificationsOpen: false,
      storyViewerQueue: [],
      storyViewerIndex: 0,

      setRoute: (route) => set({ route, contextStack: [] }),
      navigateContext: (view) =>
        set((s) => ({
          contextStack: [...s.contextStack, view],
          notificationsOpen: false,
        })),
      popContext: () =>
        set((s) => ({ contextStack: s.contextStack.slice(0, -1) })),
      clearContext: () => set({ contextStack: [] }),
      setThemeMode: (themeMode) => set({ themeMode }),

      setCreateSheetOpen: (createSheetOpen) => set({ createSheetOpen }),
      openMomentComposer: (beat) =>
        set({
          createSheetOpen: false,
          momentComposerOpen: true,
          momentComposerInitialBeat: beat,
        }),
      closeMomentComposer: () =>
        set({ momentComposerOpen: false, momentComposerInitialBeat: undefined }),
      openAskModal: (productId) =>
        set({
          createSheetOpen: false,
          askModalOpen: true,
          askModalProductId: productId,
        }),
      closeAskModal: () =>
        set({ askModalOpen: false, askModalProductId: undefined }),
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
      setNotificationsOpen: (notificationsOpen) => set({ notificationsOpen }),
      openStoryViewer: (storyViewerQueue, storyViewerIndex = 0) =>
        set({ storyViewerQueue, storyViewerIndex }),
      closeStoryViewer: () => set({ storyViewerQueue: [], storyViewerIndex: 0 }),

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
          ritualId: ritual?.id,
          ritualTitle: ritual?.title,
          journeyId: input.journeyId,
          circleId: circle?.id,
          circleName: circle?.name,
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
        set((s) => ({
          moments: [newMoment, ...s.moments],
          momentComposerOpen: false,
          route: "home",
          contextStack: [],
        }));
      },

      toggleStoryLike: (id) =>
        set((s) => ({
          storyLikes: { ...s.storyLikes, [id]: !s.storyLikes[id] },
        })),

      addQuestion: (input) => {
        const state = get();
        const product = [...CATALOG_PRODUCTS, ...state.customProducts].find(
          (p) => p.id === input.productId,
        );
        const id = `q-${Date.now()}`;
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
          skinType: input.skinType,
          tags: [
            input.skinType ? `${input.skinType.replace(/ skin$/i, "")} Skin` : "Routine",
            "Routine",
          ],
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
          contextStack: [...s.contextStack, { type: "question", id }],
        }));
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

      clearSearchHistory: () => set({ searchHistory: [] }),

      updateProfile: (patch) =>
        set((s) => ({ profile: { ...s.profile, ...patch } })),

      updateSettings: (patch) =>
        set((s) => ({ settings: { ...s.settings, ...patch } })),

      markAllNotificationsRead: () =>
        set((s) => ({
          updates: s.updates.map((u) => ({ ...u, unread: false })),
        })),

      markNotificationRead: (id) =>
        set((s) => ({
          updates: s.updates.map((u) => (u.id === id ? { ...u, unread: false } : u)),
        })),
    }),
    {
      name: "unmask_master_state_v5",
      partialize: (state) => ({
        themeMode: state.themeMode,
        profile: state.profile,
        settings: state.settings,
        moments: state.moments,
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
        searchHistory: state.searchHistory,
      }),
    },
  ),
);
