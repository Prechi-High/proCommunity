export type AdminSectionId =
  | "overview"
  | "users"
  | "creators"
  | "brands"
  | "content"
  | "reports"
  | "appeals"
  | "settings";

export type AdminTimeFilter = "today" | "week" | "month";

export type AdminChartRange = "7D" | "30D" | "90D" | "1Y";

export type ChartSeriesKey = "signups" | "posts" | "engagement";

export interface NeedsReviewItem {
  id: "flagged-content" | "creator-applications" | "brand-approvals";
  title: string;
  count: number;
  description: string;
  actionLabel: string;
  targetSection: AdminSectionId;
  queueHint: string;
  priority: "attention" | "pending";
}

export interface SummaryMetricCardData {
  id: "total-users" | "total-creators" | "active-brands" | "posts-today";
  label: string;
  valueByFilter: Record<AdminTimeFilter, string>;
  changeByFilter: Record<
    AdminTimeFilter,
    {
      percent: string;
      direction: "up" | "down";
      comparisonLabel: string;
    }
  >;
  sparklineByFilter: Record<AdminTimeFilter, number[]>;
}

export interface ActivityChartPoint {
  label: string;
  fullDate: string;
  signups: number;
  posts: number;
  engagement: number;
}

export interface TopCreatorItem {
  id: string;
  name: string;
  handle: string;
  avatar: string;
  specialty: string;
  followers: string;
  engagementRate: string;
}

export interface ActiveCampaignItem {
  id: string;
  brandName: string;
  campaignTitle: string;
  status: "Live" | "Ending soon" | "Scheduled";
  endDate: string;
  participantsLabel: string;
}

export interface RecentActivityItem {
  id: string;
  actor: string;
  action: string;
  target: string;
  timestamp: string;
  category: "content" | "creator" | "brand" | "report" | "user";
}

export interface AdminNotificationItem {
  id: string;
  title: string;
  detail: string;
  timestamp: string;
  unread: boolean;
  targetSection: AdminSectionId;
}

export interface AdminProfileInfo {
  name: string;
  role: string;
  email: string;
  initials: string;
}

export interface SearchableAdminEntry {
  id: string;
  title: string;
  subtitle: string;
  category: "User" | "Creator" | "Post" | "Brand";
  targetSection: AdminSectionId;
}

export interface PlaceholderTableConfig {
  sectionId: Exclude<AdminSectionId, "overview">;
  title: string;
  description: string;
  primaryActionLabel: string;
  columns: {
    key: string;
    label: string;
    align?: "left" | "right";
  }[];
  filterChips: string[];
  emptyTitle: string;
  emptyDescription: string;
}
