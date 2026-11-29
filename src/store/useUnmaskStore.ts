import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  CATALOG_PRODUCTS,
  COMMUNITY_EXPERIENCES,
  COMMUNITY_QUESTIONS,
  DEFAULT_PROFILE,
  INITIAL_JOURNEYS,
  INITIAL_UPDATES,
  PREVIEW_MOMENTS,
  ULTRA_UNMASKS,
} from "@/data/mockData";
import type {
  CommunityAnswer,
  CommunityExperience,
  CommunityQuestion,
  MainRoute,
  Product,
  PulseComment,
  PulseMoment,
  ThemeMode,
  TrackedJourney,
  UltraUnmaskCase,
  UpdateNotification,
  UserProfile,
} from "@/types/unmask";

interface UnmaskState {
  route: MainRoute;
  themeMode: ThemeMode;
  profile: UserProfile;
  moments: PulseMoment[];
  likedMoments: Record<string, boolean>;
  savedMoments: Record<string, boolean>;
  storyLikes: Record<string, boolean>;
  questions: CommunityQuestion[];
  experiences: CommunityExperience[];
  helpfulAnswers: Record<string, boolean>;
  journeys: TrackedJourney[];
  followingProducts: string[];
  savedProducts: string[];
  ultraCases: UltraUnmaskCase[];
  supportedUltra: Record<string, boolean>;
  updates: UpdateNotification[];
  searchHistory: string[];
  customProducts: Product[];

  // UI overlays / modals
  createSheetOpen: boolean;
  momentComposerOpen: boolean;
  momentComposerInitialBeat?: string;
  askModalOpen: boolean;
  askModalProductId?: string;
  addShelfModalOpen: boolean;
  selectedProductId: string | null;
  selectedQuestionId: string | null;
  selectedMomentId: string | null;
  storyViewerQueue: PulseMoment[];
  storyViewerIndex: number;

  // Actions
  setRoute: (route: MainRoute) => void;
  setThemeMode: (mode: ThemeMode) => void;
  setCreateSheetOpen: (open: boolean) => void;
  openMomentComposer: (beat?: string) => void;
  closeMomentComposer: () => void;
  openAskModal: (productId?: string) => void;
  closeAskModal: () => void;
  setAddShelfModalOpen: (open: boolean) => void;
  setSelectedProductId: (id: string | null) => void;
  setSelectedQuestionId: (id: string | null) => void;
  setSelectedMomentId: (id: string | null) => void;
  openStoryViewer: (queue: PulseMoment[], index?: number) => void;
  closeStoryViewer: () => void;

  toggleLikeMoment: (id: string) => void;
  toggleSaveMoment: (id: string) => void;
  addMomentComment: (momentId: string, text: string) => void;
  publishMoment: (input: {
    caption: string;
    momentBeat: string;
    media: string;
    product?: string;
    productId?: string;
    skinType: string;
    timeline?: string;
    addToStory?: boolean;
  }) => void;
  toggleStoryLike: (id: string) => void;

  addQuestion: (input: {
    title: string;
    body: string;
    productId?: string;
    skinType: string;
    duration: string;
    routine: string;
  }) => string;
  addAnswer: (input: {
    questionId: string;
    body: string;
    duration: string;
    context: string;
  }) => void;
  toggleHelpfulAnswer: (answerId: string, questionId: string) => void;

  addJourney: (input: {
    productId: string;
    productName: string;
    brand: string;
    image: string;
    frequency: string;
    visibility: "private" | "public";
    note: string;
  }) => void;
  addJourneyMilestone: (journeyId: string, label: string, note: string, status: string) => void;
  toggleJourneyVisibility: (journeyId: string) => void;
  toggleFollowProduct: (productId: string) => void;
  toggleSaveProduct: (productId: string) => void;

  sparkUltraCase: (caseId: string, amount?: number) => void;
  addSearchHistory: (query: string) => void;
  clearSearchHistory: () => void;
  updateProfile: (patch: Partial<UserProfile>) => void;
  markAllNotificationsRead: () => void;
  markNotificationRead: (id: string) => void;
}

export const useUnmaskStore = create<UnmaskState>()(
  persist(
    (set, get) => ({
      route: "home",
      themeMode: "light",
      profile: DEFAULT_PROFILE,
      moments: PREVIEW_MOMENTS,
      likedMoments: {},
      savedMoments: {},
      storyLikes: {},
      questions: COMMUNITY_QUESTIONS,
      experiences: COMMUNITY_EXPERIENCES,
      helpfulAnswers: {},
      journeys: INITIAL_JOURNEYS,
      followingProducts: ["prod-cerave-cleanser", "prod-sunroom-spf"],
      savedProducts: ["prod-ordinary-niacinamide"],
      ultraCases: ULTRA_UNMASKS,
      supportedUltra: {},
      updates: INITIAL_UPDATES,
      searchHistory: ["CeraVe", "Sunroom SPF", "Niacinamide"],
      customProducts: [],

      createSheetOpen: false,
      momentComposerOpen: false,
      momentComposerInitialBeat: undefined,
      askModalOpen: false,
      askModalProductId: undefined,
      addShelfModalOpen: false,
      selectedProductId: null,
      selectedQuestionId: null,
      selectedMomentId: null,
      storyViewerQueue: [],
      storyViewerIndex: 0,

      setRoute: (route) => set({ route }),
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
      setAddShelfModalOpen: (addShelfModalOpen) =>
        set({ createSheetOpen: false, addShelfModalOpen }),
      setSelectedProductId: (selectedProductId) => set({ selectedProductId }),
      setSelectedQuestionId: (selectedQuestionId) => set({ selectedQuestionId }),
      setSelectedMomentId: (selectedMomentId) => set({ selectedMomentId }),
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

      addMomentComment: (momentId, text) => {
        const clean = text.trim();
        if (!clean) return;
        const author = get().profile.displayName.split(" ")[0] || "You";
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
        const profile = get().profile;
        const firstName = profile.displayName.split(" ")[0] || "You";
        const newMoment: PulseMoment = {
          id: `m-user-${Date.now()}`,
          name: firstName,
          face: profile.avatarUrl,
          media: input.media,
          caption: input.caption,
          momentBeat: input.momentBeat,
          product: input.product,
          productId: input.productId,
          timeline: input.timeline || "Day 1",
          skin: input.skinType,
          skinType: input.skinType,
          usageDuration: input.timeline || "Day 1",
          likes: 1,
          comments: 0,
          thread: [],
          invite: "Your Unmask moment.",
          verified: true,
          timeLabel: "Just now",
          isYours: true,
          stickers: [input.momentBeat],
        };
        set((s) => ({
          moments: [newMoment, ...s.moments],
          momentComposerOpen: false,
          route: "home",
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
          author: state.profile.displayName.split(" ")[0] || "You",
          authorId: state.profile.id,
          title: input.title,
          body: input.body,
          productId: product?.id,
          productName: product?.name,
          productBrand: product?.brand,
          productImage: product?.heroImageUrl,
          skinType: input.skinType,
          context: `Duration: ${input.duration} · ${input.routine}`,
          category: "Skincare",
          helpful: 1,
          views: 1,
          createdAt: "Just now",
          answers: [],
        };
        set((s) => ({
          questions: [newQ, ...s.questions],
          askModalOpen: false,
          route: "community",
          selectedQuestionId: id,
        }));
        return id;
      },

      addAnswer: (input) => {
        const clean = input.body.trim();
        if (!clean) return;
        const state = get();
        const newAnswer: CommunityAnswer = {
          id: `ans-${Date.now()}`,
          questionId: input.questionId,
          author: state.profile.displayName.split(" ")[0] || "You",
          authorId: state.profile.id,
          body: clean,
          duration: input.duration,
          context: input.context,
          helpfulCount: 1,
          createdAt: "Just now",
        };
        set((s) => ({
          questions: s.questions.map((q) =>
            q.id === input.questionId
              ? { ...q, answers: [newAnswer, ...q.answers] }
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

      addJourney: (input) => {
        const newJourney: TrackedJourney = {
          id: `j-${Date.now()}`,
          productId: input.productId,
          productName: input.productName,
          brand: input.brand,
          image: input.image,
          status: "currently_using",
          usageDuration: "Day 1",
          frequency: input.frequency,
          visibility: input.visibility,
          ownershipVerified: true,
          note: input.note || "Documenting my starting point.",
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
          addShelfModalOpen: false,
          route: "products",
        }));
      },

      addJourneyMilestone: (journeyId, label, note, status) =>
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

      sparkUltraCase: (caseId, amount = 10) =>
        set((s) => {
          if (s.profile.sparksBalance < amount) return s;
          return {
            profile: {
              ...s.profile,
              sparksBalance: s.profile.sparksBalance - amount,
            },
            supportedUltra: { ...s.supportedUltra, [caseId]: true },
            ultraCases: s.ultraCases.map((c) =>
              c.id === caseId
                ? { ...c, sparks: c.sparks + amount, supporters: c.supporters + 1 }
                : c,
            ),
          };
        }),

      addSearchHistory: (query) =>
        set((s) => {
          const q = query.trim();
          if (!q) return s;
          const next = [q, ...s.searchHistory.filter((item) => item.toLowerCase() !== q.toLowerCase())].slice(0, 6);
          return { searchHistory: next };
        }),

      clearSearchHistory: () => set({ searchHistory: [] }),

      updateProfile: (patch) =>
        set((s) => ({ profile: { ...s.profile, ...patch } })),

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
      name: "unmask_web_state_v1",
      partialize: (state) => ({
        themeMode: state.themeMode,
        profile: state.profile,
        moments: state.moments,
        likedMoments: state.likedMoments,
        savedMoments: state.savedMoments,
        storyLikes: state.storyLikes,
        questions: state.questions,
        helpfulAnswers: state.helpfulAnswers,
        journeys: state.journeys,
        followingProducts: state.followingProducts,
        savedProducts: state.savedProducts,
        ultraCases: state.ultraCases,
        supportedUltra: state.supportedUltra,
        updates: state.updates,
        searchHistory: state.searchHistory,
      }),
    },
  ),
);
