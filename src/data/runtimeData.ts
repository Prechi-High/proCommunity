import type { UserProfile, UserSettings } from "@/types/unmask";

const imgMomentMorning = "/assets/images/unmask_moment_morning_1796043601307.jpg";
const imgMomentGrwm = "/assets/images/unmask_moment_grwm_1796043602284.jpg";
const imgMomentStudio = "/assets/images/unmask_moment_studio_1796043602069.jpg";
const imgCare = "/assets/search-home/categories/care.jpg";
const imgProgress = "/assets/journal/skin-progress-example.webp";

export const BEAUTY_DOMAINS: string[] = ["Skincare", "Makeup", "Body care", "Hair", "Fragrance"];
export const SAMPLE_MOMENT_MEDIA: string[] = [imgMomentMorning, imgMomentGrwm, imgMomentStudio];
export const DEFAULT_PROFILE: UserProfile = {
  id: "prof-1",
  displayName: "Maya Lin",
  handle: "mayalin",
  bio: "Unmasking active skincare combinations and real barrier recovery journeys.",
  skinType: "Combination",
  location: "New York, NY",
  avatarUrl: imgMomentMorning,
  isCreator: true,
};
export const DEFAULT_SETTINGS: UserSettings = {
  notificationsReplies: true,
  notificationsCircles: true,
  notificationsRoutineReminders: true,
  privateShelfByDefault: false,
  reducedMotion: false,
  creatorModeEnabled: false,
  contentDomains: ["Skincare", "Makeup"],
};
export const BRANDS: any[] = [];
export const CREATORS: any[] = [];
export const CATALOG_PRODUCTS: any[] = [];
export const EMPTY_PRODUCT = {
  id: "",
  name: "",
  brand: "",
  brandId: "",
  category: "",
  domain: "Skincare",
  heroImageUrl: "",
  description: "",
  rating: 0,
  ratingCount: 0,
  claimsSummary: [],
  watchFor: [],
  keyIngredients: [],
  whereToBuy: [],
  activeUsersCount: 0,
} as any;
export const CIRCLES: any[] = [];
export const ROUTINE_SESSIONS: any[] = [];
export const INITIAL_JOURNEYS: any[] = [];
export const INITIAL_ROUTINES: any[] = [];
export const INITIAL_SHELF: any[] = [];
export const PREVIEW_MOMENTS: any[] = [];
export const COMMUNITY_QUESTIONS: any[] = [];
export const COMMUNITY_EXPERIENCES: any[] = [];
export const HOT_ON_UNMASK: any[] = [];
export const COMMUNITY_PROMPTS: any[] = [];
export const AFFILIATE_PRODUCTS: any[] = [];
export const INITIAL_UPDATES: any[] = [];
export const PULL_REFRESH_UPDATES: any[] = [];
export const DISCOVER_THUMB_FALLBACK = imgMomentMorning;
export const HOME_VISUALS: Record<string, string> = {
  avatarMaya: imgMomentMorning,
  progressThumb: imgProgress,
  challengePortrait: imgMomentGrwm,
  creamThumb: imgCare,
};
export const HOME_STORY_RAIL: any[] = [];
export const HOME_HOT_CARDS: any[] = [];
export const DISCOVER_HERO_SLIDES: any[] = [];
export const DISCOVER_TRENDING_CARDS: any[] = [];
export const DISCOVER_TOPIC_CARDS: any[] = [];
export const MOMENT_RECENT_MEDIA = [
  { id: "rm-1", src: imgMomentMorning, label: "Morning routine", isVideo: false },
  { id: "rm-2", src: imgMomentGrwm, label: "GRWM clip", isVideo: true, duration: "0:15" },
  { id: "rm-3", src: imgMomentStudio, label: "Studio shelf", isVideo: false },
  { id: "rm-4", src: imgProgress, label: "Skin update", isVideo: false },
];
export type TrendingTopicItem = any;
export const TRENDING_SEARCH_TOPICS: TrendingTopicItem[] = [];
export type MessageThread = any;
export const MOCK_MESSAGE_THREADS: MessageThread[] = [];
export const INITIAL_MOMENT_DRAFTS: any[] = [];
