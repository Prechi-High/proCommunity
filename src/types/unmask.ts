export type MainRoute = "home" | "updates" | "community" | "you" | "search" | "products";

export type HomeFeedTab = "for-you" | "following" | "routines" | "products";

export type ThemeMode = "light" | "dark";

export interface ProductTag {
  name: string;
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
  face: string;
  media: string;
  video?: string;
  caption: string;
  product?: string;
  productId?: string;
  productTags?: ProductTag[];
  momentBeat?: string;
  timeline?: string;
  skin?: string;
  skinType?: string;
  usageFrequency?: string;
  usageDuration?: string;
  occasion?: string;
  likes: number;
  comments: number;
  thread: PulseComment[];
  invite: string;
  stickers?: string[];
  verified?: boolean;
  timeLabel?: string;
  isYours?: boolean;
}

export interface StoryRailMeta {
  label: string;
  ring: readonly [string, string];
  glow: string;
}

export interface Product {
  id: string;
  name: string;
  brand: string;
  category: string;
  heroImageUrl: string;
  description: string;
  rating: number;
  ratingCount: number;
  claimsSummary: string[];
  watchFor: string[];
  keyIngredients: string[];
  whereToBuy: { store: string; note: string }[];
  searchCount?: number;
}

export interface CommunityAnswer {
  id: string;
  questionId: string;
  author: string;
  authorId: string;
  body: string;
  duration?: string;
  context?: string;
  helpfulCount: number;
  isBrand?: boolean;
  createdAt: string;
}

export interface CommunityQuestion {
  id: string;
  author: string;
  authorId: string;
  title: string;
  body: string;
  productId?: string;
  productName?: string;
  productBrand?: string;
  productImage?: string;
  skinType?: string;
  context?: string;
  category: "Skincare" | "Makeup" | "Hair" | "Body";
  helpful: number;
  views: number;
  createdAt: string;
  answers: CommunityAnswer[];
}

export interface CommunityExperience {
  id: string;
  author: string;
  authorId: string;
  title: string;
  body: string;
  productId: string;
  productName: string;
  productBrand: string;
  productImage: string;
  skinType?: string;
  duration?: string;
  frequency?: string;
  helpful: number;
  createdAt: string;
  category: "Skincare" | "Makeup" | "Hair" | "Body";
}

export interface JourneyMilestone {
  id: string;
  label: string;
  note: string;
  date: string;
  status: string;
}

export interface TrackedJourney {
  id: string;
  productId: string;
  productName: string;
  brand: string;
  image: string;
  status: "currently_using" | "paused" | "finished";
  usageDuration: string;
  frequency: string;
  visibility: "private" | "public";
  ownershipVerified: boolean;
  note: string;
  milestones: JourneyMilestone[];
}

export interface UltraUnmaskCase {
  id: string;
  title: string;
  summary: string;
  author: string;
  creatorName?: string;
  creatorAvatar?: string;
  productId: string;
  productName: string;
  productImage: string;
  status: "Open for Sparks" | "Creator assigned" | "In the making" | "Ultra Unmasked";
  sparks: number;
  supporters: number;
  findings?: string;
  uncertainty?: string;
  createdAt: string;
}

export interface UserProfile {
  id: string;
  displayName: string;
  handle: string;
  bio: string;
  skinType: string;
  location: string;
  avatarUrl: string;
  sparksBalance: number;
}

export interface UpdateNotification {
  id: string;
  title: string;
  detail: string;
  timeAgo: string;
  unread: boolean;
  targetRoute: MainRoute;
  targetId?: string;
}
