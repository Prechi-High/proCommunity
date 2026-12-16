import type { UserProfile, UserSettings } from "@/types/unmask";

export const BEAUTY_DOMAINS: any[] = [];
export const SAMPLE_MOMENT_MEDIA: string[] = [];
export const DEFAULT_PROFILE: UserProfile = {
  id: "",
  displayName: "",
  handle: "",
  bio: "",
  skinType: "",
  location: "",
  avatarUrl: "",
  isCreator: false,
};
export const DEFAULT_SETTINGS: UserSettings = {
  notificationsReplies: false,
  notificationsCircles: false,
  notificationsRoutineReminders: false,
  privateShelfByDefault: true,
  reducedMotion: false,
  creatorModeEnabled: false,
  contentDomains: [],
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
export const DISCOVER_THUMB_FALLBACK = "";
export const HOME_VISUALS: any[] = [];
export const HOME_STORY_RAIL: any[] = [];
export const HOME_HOT_CARDS: any[] = [];
export const DISCOVER_HERO_SLIDES: any[] = [];
export const DISCOVER_TRENDING_CARDS: any[] = [];
export const DISCOVER_TOPIC_CARDS: any[] = [];
export const MOMENT_RECENT_MEDIA: string[] = [];
export type TrendingTopicItem = any;
export const TRENDING_SEARCH_TOPICS: TrendingTopicItem[] = [];
export type MessageThread = any;
export const MOCK_MESSAGE_THREADS: MessageThread[] = [];
export const INITIAL_MOMENT_DRAFTS: any[] = [];
