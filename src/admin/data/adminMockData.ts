import imgMomentMorning from "@/assets/images/unmask_moment_morning_1796043601307.jpg";
import imgMomentStudio from "@/assets/images/unmask_moment_studio_1796043602069.jpg";
import imgMomentGrwm from "@/assets/images/unmask_moment_grwm_1796043602284.jpg";
import type {
  ActiveCampaignItem,
  ActivityChartPoint,
  AdminChartRange,
  AdminNotificationItem,
  AdminProfileInfo,
  AdminSectionId,
  AdminTimeFilter,
  NeedsReviewItem,
  PlaceholderTableConfig,
  RecentActivityItem,
  SearchableAdminEntry,
  SummaryMetricCardData,
  TopCreatorItem,
} from "@/admin/types";

export const ADMIN_PROFILE: AdminProfileInfo = {
  name: "Amaka Okafor",
  role: "Community Lead",
  email: "dunmasker@gmail.com",
  initials: "AO",
};

export const ADMIN_NAV_ITEMS: {
  id: AdminSectionId;
  label: string;
  path: string;
}[] = [
  { id: "overview", label: "Overview", path: "/admin" },
  { id: "users", label: "Users", path: "/admin/users" },
  { id: "creators", label: "Creators", path: "/admin/creators" },
  { id: "brands", label: "Brands", path: "/admin/brands" },
  { id: "content", label: "Content", path: "/admin/content" },
  { id: "reports", label: "Reports", path: "/admin/reports" },
  { id: "appeals", label: "Appeals", path: "/admin/appeals" },
  { id: "settings", label: "Settings", path: "/admin/settings" },
];

export const ADMIN_TIME_FILTERS: {
  id: AdminTimeFilter;
  label: string;
}[] = [
  { id: "today", label: "Today" },
  { id: "week", label: "This week" },
  { id: "month", label: "This month" },
];

export const ADMIN_CHART_RANGES: AdminChartRange[] = ["7D", "30D", "90D", "1Y"];

export const NEEDS_REVIEW_ITEMS: NeedsReviewItem[] = [
  {
    id: "flagged-content",
    title: "Flagged content",
    count: 14,
    description: "Posts and comments reported by members that need a quick check.",
    actionLabel: "Open queue",
    targetSection: "reports",
    queueHint: "Flagged content queue",
    priority: "attention",
  },
  {
    id: "creator-applications",
    title: "Creator applications",
    count: 9,
    description: "Skincare and beauty creators waiting for profile verification.",
    actionLabel: "Review creators",
    targetSection: "creators",
    queueHint: "Pending creator applications",
    priority: "attention",
  },
  {
    id: "brand-approvals",
    title: "Brand approvals",
    count: 4,
    description: "Partner brands requesting official verification and campaign access.",
    actionLabel: "Review brands",
    targetSection: "brands",
    queueHint: "Brand approvals queue",
    priority: "pending",
  },
];

export const SUMMARY_METRICS: SummaryMetricCardData[] = [
  {
    id: "total-users",
    label: "Total users",
    valueByFilter: {
      today: "48,920",
      week: "48,920",
      month: "48,920",
    },
    changeByFilter: {
      today: { percent: "2.4%", direction: "up", comparisonLabel: "vs. yesterday" },
      week: { percent: "6.8%", direction: "up", comparisonLabel: "vs. last week" },
      month: { percent: "14.2%", direction: "up", comparisonLabel: "vs. last month" },
    },
    sparklineByFilter: {
      today: [44, 46, 45, 48, 50, 53, 55],
      week: [38, 41, 43, 46, 49, 52, 58],
      month: [28, 32, 36, 40, 45, 51, 60],
    },
  },
  {
    id: "total-creators",
    label: "Total creators",
    valueByFilter: {
      today: "1,486",
      week: "1,486",
      month: "1,486",
    },
    changeByFilter: {
      today: { percent: "1.1%", direction: "up", comparisonLabel: "vs. yesterday" },
      week: { percent: "4.5%", direction: "up", comparisonLabel: "vs. last week" },
      month: { percent: "11.6%", direction: "up", comparisonLabel: "vs. last month" },
    },
    sparklineByFilter: {
      today: [30, 31, 31, 33, 34, 35, 36],
      week: [26, 28, 29, 31, 33, 35, 38],
      month: [20, 23, 25, 29, 32, 35, 40],
    },
  },
  {
    id: "active-brands",
    label: "Active brands",
    valueByFilter: {
      today: "128",
      week: "128",
      month: "128",
    },
    changeByFilter: {
      today: { percent: "0.8%", direction: "up", comparisonLabel: "vs. yesterday" },
      week: { percent: "3.2%", direction: "up", comparisonLabel: "vs. last week" },
      month: { percent: "8.5%", direction: "up", comparisonLabel: "vs. last month" },
    },
    sparklineByFilter: {
      today: [22, 22, 23, 23, 24, 24, 25],
      week: [18, 19, 20, 21, 22, 24, 25],
      month: [14, 16, 18, 20, 22, 24, 26],
    },
  },
  {
    id: "posts-today",
    label: "Posts today",
    valueByFilter: {
      today: "1,942",
      week: "1,942",
      month: "1,942",
    },
    changeByFilter: {
      today: { percent: "9.4%", direction: "up", comparisonLabel: "vs. yesterday" },
      week: { percent: "12.1%", direction: "up", comparisonLabel: "vs. 7-day avg" },
      month: { percent: "16.7%", direction: "up", comparisonLabel: "vs. 30-day avg" },
    },
    sparklineByFilter: {
      today: [24, 29, 27, 34, 38, 42, 47],
      week: [28, 32, 30, 37, 41, 45, 52],
      month: [22, 26, 31, 35, 40, 46, 54],
    },
  },
];

export const ACTIVITY_CHART_DATA: Record<AdminChartRange, ActivityChartPoint[]> = {
  "7D": [
    { label: "Nov 28", fullDate: "Nov 28, 2026", signups: 340, posts: 1420, engagement: 8900 },
    { label: "Nov 29", fullDate: "Nov 29, 2026", signups: 390, posts: 1580, engagement: 9420 },
    { label: "Nov 30", fullDate: "Nov 30, 2026", signups: 375, posts: 1510, engagement: 9180 },
    { label: "Dec 1", fullDate: "Dec 1, 2026", signups: 440, posts: 1710, engagement: 10340 },
    { label: "Dec 2", fullDate: "Dec 2, 2026", signups: 470, posts: 1820, engagement: 11120 },
    { label: "Dec 3", fullDate: "Dec 3, 2026", signups: 515, posts: 1890, engagement: 11840 },
    { label: "Dec 4", fullDate: "Dec 4, 2026", signups: 548, posts: 1942, engagement: 12460 },
  ],
  "30D": [
    { label: "Nov 6", fullDate: "Nov 6, 2026", signups: 260, posts: 1120, engagement: 7200 },
    { label: "Nov 10", fullDate: "Nov 10, 2026", signups: 295, posts: 1240, engagement: 7850 },
    { label: "Nov 14", fullDate: "Nov 14, 2026", signups: 320, posts: 1360, engagement: 8420 },
    { label: "Nov 18", fullDate: "Nov 18, 2026", signups: 350, posts: 1440, engagement: 8910 },
    { label: "Nov 22", fullDate: "Nov 22, 2026", signups: 385, posts: 1540, engagement: 9540 },
    { label: "Nov 26", fullDate: "Nov 26, 2026", signups: 430, posts: 1680, engagement: 10280 },
    { label: "Nov 30", fullDate: "Nov 30, 2026", signups: 465, posts: 1790, engagement: 11100 },
    { label: "Dec 4", fullDate: "Dec 4, 2026", signups: 548, posts: 1942, engagement: 12460 },
  ],
  "90D": [
    { label: "Sep 10", fullDate: "Sep 10, 2026", signups: 190, posts: 880, engagement: 5400 },
    { label: "Sep 24", fullDate: "Sep 24, 2026", signups: 225, posts: 970, engagement: 6150 },
    { label: "Oct 8", fullDate: "Oct 8, 2026", signups: 265, posts: 1120, engagement: 7020 },
    { label: "Oct 22", fullDate: "Oct 22, 2026", signups: 310, posts: 1290, engagement: 8040 },
    { label: "Nov 5", fullDate: "Nov 5, 2026", signups: 360, posts: 1450, engagement: 9120 },
    { label: "Nov 19", fullDate: "Nov 19, 2026", signups: 445, posts: 1710, engagement: 10680 },
    { label: "Dec 4", fullDate: "Dec 4, 2026", signups: 548, posts: 1942, engagement: 12460 },
  ],
  "1Y": [
    { label: "Jan", fullDate: "Jan 2026", signups: 1450, posts: 9200, engagement: 48200 },
    { label: "Mar", fullDate: "Mar 2026", signups: 1890, posts: 12400, engagement: 62800 },
    { label: "May", fullDate: "May 2026", signups: 2420, posts: 16800, engagement: 84100 },
    { label: "Jul", fullDate: "Jul 2026", signups: 3100, posts: 22400, engagement: 112600 },
    { label: "Sep", fullDate: "Sep 2026", signups: 3860, posts: 29100, engagement: 148400 },
    { label: "Nov", fullDate: "Nov 2026", signups: 4680, posts: 37600, engagement: 196200 },
    { label: "Dec", fullDate: "Dec 2026", signups: 5240, posts: 42800, engagement: 228500 },
  ],
};

export const TOP_CREATORS: TopCreatorItem[] = [
  {
    id: "creator-maya",
    name: "Maya Cole",
    handle: "@maya.resets",
    avatar: "/assets/journal/cleansing.webp",
    specialty: "Barrier Resets",
    followers: "42.6k",
    engagementRate: "8.9%",
  },
  {
    id: "creator-tiana",
    name: "Tiana Bello",
    handle: "@tiana.notes",
    avatar: imgMomentMorning,
    specialty: "Daily SPF & Humidity",
    followers: "28.4k",
    engagementRate: "8.2%",
  },
  {
    id: "creator-zuri",
    name: "Zuri Chen",
    handle: "@zurichen",
    avatar: imgMomentGrwm,
    specialty: "Wear-Test Logs",
    followers: "24.1k",
    engagementRate: "7.6%",
  },
  {
    id: "creator-ada",
    name: "Ada Nwosu",
    handle: "@ada.evidence",
    avatar: "/assets/journal/skin-progress-example.webp",
    specialty: "6-Week Timelines",
    followers: "19.8k",
    engagementRate: "9.1%",
  },
  {
    id: "creator-malik",
    name: "Malik Adeyemi",
    handle: "@malik.ritual",
    avatar: imgMomentStudio,
    specialty: "Post-Shave Repair",
    followers: "16.2k",
    engagementRate: "7.4%",
  },
  {
    id: "creator-amara",
    name: "Amara Osei",
    handle: "@amara.glow",
    avatar: "/assets/journal/shine.webp",
    specialty: "Calm Hydration",
    followers: "14.7k",
    engagementRate: "8.0%",
  },
];

export const ACTIVE_CAMPAIGNS: ActiveCampaignItem[] = [
  {
    id: "camp-sunroom",
    brandName: "Sunroom",
    campaignTitle: "30-Day Daily SPF Routine Challenge",
    status: "Live",
    endDate: "Dec 28, 2026",
    participantsLabel: "12,840 joined",
  },
  {
    id: "camp-dewdays",
    brandName: "Dew Days",
    campaignTitle: "Winter Barrier Cushion Wear Test",
    status: "Live",
    endDate: "Dec 22, 2026",
    participantsLabel: "6,420 joined",
  },
  {
    id: "camp-cerave",
    brandName: "CeraVe",
    campaignTitle: "Gentle Morning Cleanse 14-Day Log",
    status: "Ending soon",
    endDate: "Dec 9, 2026",
    participantsLabel: "9,150 joined",
  },
  {
    id: "camp-glowatelier",
    brandName: "Glow Atelier",
    campaignTitle: "Low-Active Even Tone Check-In",
    status: "Scheduled",
    endDate: "Jan 15, 2027",
    participantsLabel: "Starts Dec 10",
  },
];

export const RECENT_ACTIVITY: RecentActivityItem[] = [
  {
    id: "act-1",
    actor: "Tiana Bello",
    action: "submitted a verified 30-day check-in for",
    target: "Sunroom Ultra Veil SPF",
    timestamp: "4m ago",
    category: "creator",
  },
  {
    id: "act-2",
    actor: "Community safety filter",
    action: "flagged 2 comments for review on",
    target: "Acne & Breakout Circle",
    timestamp: "18m ago",
    category: "report",
  },
  {
    id: "act-3",
    actor: "Dew Days",
    action: "requested approval for a new campaign",
    target: "Holiday Barrier Kit",
    timestamp: "42m ago",
    category: "brand",
  },
  {
    id: "act-4",
    actor: "Maya Cole",
    action: "published a morning ritual video in",
    target: "Barrier Care Circle",
    timestamp: "1h ago",
    category: "content",
  },
  {
    id: "act-5",
    actor: "Sora Lindqvist",
    action: "applied to join the",
    target: "Creator Verification Cohort",
    timestamp: "2h ago",
    category: "creator",
  },
  {
    id: "act-6",
    actor: "184 new members",
    action: "joined the community via",
    target: "Daily SPF Challenge",
    timestamp: "3h ago",
    category: "user",
  },
];

export const ADMIN_NOTIFICATIONS: AdminNotificationItem[] = [
  {
    id: "notif-1",
    title: "14 flagged posts waiting in Reports",
    detail: "3 items were marked urgent by community members in the last hour.",
    timestamp: "12m ago",
    unread: true,
    targetSection: "reports",
  },
  {
    id: "notif-2",
    title: "9 creator applications ready to review",
    detail: "New skincare and wear-test creators submitted verification logs.",
    timestamp: "1h ago",
    unread: true,
    targetSection: "creators",
  },
  {
    id: "notif-3",
    title: "4 brand profiles awaiting approval",
    detail: "Dew Days and three new partners requested official status.",
    timestamp: "3h ago",
    unread: false,
    targetSection: "brands",
  },
];

export const SEARCHABLE_ADMIN_ENTRIES: SearchableAdminEntry[] = [
  {
    id: "search-1",
    title: "Maya Cole",
    subtitle: "@maya.resets · 42.6k followers",
    category: "Creator",
    targetSection: "creators",
  },
  {
    id: "search-2",
    title: "Tiana Bello",
    subtitle: "@tiana.notes · Sunroom Brand Muse",
    category: "Creator",
    targetSection: "creators",
  },
  {
    id: "search-3",
    title: "Sunroom",
    subtitle: "Verified brand · 30-Day Daily SPF Challenge",
    category: "Brand",
    targetSection: "brands",
  },
  {
    id: "search-4",
    title: "Dew Days",
    subtitle: "Verified brand · Winter Barrier Cushion",
    category: "Brand",
    targetSection: "brands",
  },
  {
    id: "search-5",
    title: "4-week barrier reset without active overload",
    subtitle: "Video post by @maya.resets",
    category: "Post",
    targetSection: "content",
  },
  {
    id: "search-6",
    title: "Amaka Okafor",
    subtitle: "@amaka.unmasks · Lagos",
    category: "User",
    targetSection: "users",
  },
  {
    id: "search-7",
    title: "CeraVe",
    subtitle: "Active brand · 14-Day Cleanse Log",
    category: "Brand",
    targetSection: "brands",
  },
];

export const PLACEHOLDER_PAGE_CONFIGS: Record<
  Exclude<AdminSectionId, "overview">,
  PlaceholderTableConfig
> = {
  users: {
    sectionId: "users",
    title: "Users",
    description:
      "Browse community members, check account status, and manage membership details.",
    primaryActionLabel: "Export member list",
    filterChips: ["All members", "New this week", "Verified", "Needs check"],
    columns: [
      { key: "member", label: "Member" },
      { key: "skinContext", label: "Skin focus" },
      { key: "joined", label: "Joined" },
      { key: "activity", label: "Posts & notes" },
      { key: "status", label: "Status", align: "right" },
    ],
    emptyTitle: "Member directory is ready",
    emptyDescription:
      "Connect your live member feed to inspect profiles, join dates, and community participation here.",
  },
  creators: {
    sectionId: "creators",
    title: "Creators",
    description:
      "Review pending creator applications, verified profiles, and Brand Muse partnerships.",
    primaryActionLabel: "Invite creator",
    filterChips: [
      "Pending applications (9)",
      "Verified creators",
      "Brand Muses",
      "Paused",
    ],
    columns: [
      { key: "creator", label: "Creator" },
      { key: "specialty", label: "Routine focus" },
      { key: "followers", label: "Followers" },
      { key: "submitted", label: "Applied on" },
      { key: "status", label: "Status", align: "right" },
    ],
    emptyTitle: "Creator queue is ready for live data",
    emptyDescription:
      "Pending applications and verified creator records will appear in this table once connected.",
  },
  brands: {
    sectionId: "brands",
    title: "Brands",
    description:
      "Manage brand verification requests, official partner profiles, and active community challenges.",
    primaryActionLabel: "Add brand partner",
    filterChips: [
      "Pending approvals (4)",
      "Official partners",
      "Active campaigns",
      "Archived",
    ],
    columns: [
      { key: "brand", label: "Brand" },
      { key: "category", label: "Category" },
      { key: "campaigns", label: "Campaigns" },
      { key: "requested", label: "Requested" },
      { key: "status", label: "Approval", align: "right" },
    ],
    emptyTitle: "Brand workspace is ready",
    emptyDescription:
      "Brand verification requests and active campaign records will load into these columns when connected.",
  },
  content: {
    sectionId: "content",
    title: "Content",
    description:
      "Explore moments, video wear-tests, ritual guides, and community Q&A threads across Unmask.",
    primaryActionLabel: "New featured pin",
    filterChips: ["All posts", "Videos", "Ritual logs", "Q&A threads"],
    columns: [
      { key: "post", label: "Post" },
      { key: "author", label: "Creator" },
      { key: "circle", label: "Circle" },
      { key: "published", label: "Published" },
      { key: "visibility", label: "Visibility", align: "right" },
    ],
    emptyTitle: "Content library is ready",
    emptyDescription:
      "Published videos, routines, and community questions will appear here once synced with your backend.",
  },
  reports: {
    sectionId: "reports",
    title: "Reports",
    description:
      "Review flagged posts, member safety reports, and moderation decisions in one calm queue.",
    primaryActionLabel: "Moderation rules",
    filterChips: [
      "Flagged content (14)",
      "In review",
      "Resolved",
      "Dismissed",
    ],
    columns: [
      { key: "item", label: "Reported item" },
      { key: "reason", label: "Reason" },
      { key: "reporter", label: "Reported by" },
      { key: "reportedAt", label: "Time" },
      { key: "state", label: "Queue state", align: "right" },
    ],
    emptyTitle: "Moderation queue is ready",
    emptyDescription:
      "Flagged posts and member safety reports will populate this table as soon as live moderation data is connected.",
  },
  appeals: {
    sectionId: "appeals",
    title: "Appeals",
    description:
      "Review user appeals against warnings, suspensions, and account closures.",
    primaryActionLabel: "Review queue",
    filterChips: ["Pending", "Awaiting reply", "Upheld", "Overturned"],
    columns: [
      { key: "user", label: "User" },
      { key: "action", label: "Appealed action" },
      { key: "actionDate", label: "Action date" },
      { key: "appealDate", label: "Appeal date" },
      { key: "assignedTo", label: "Assigned to" },
      { key: "status", label: "Status", align: "right" },
    ],
    emptyTitle: "Appeals queue is clear",
    emptyDescription: "Submitted user appeals will appear here for moderation review.",
  },
  settings: {
    sectionId: "settings",
    title: "Settings",
    description:
      "Configure admin permissions, review thresholds, notification preferences, and workspace defaults.",
    primaryActionLabel: "Add team member",
    filterChips: ["Team access", "Safety rules", "Notifications", "Audit log"],
    columns: [
      { key: "setting", label: "Setting" },
      { key: "scope", label: "Applies to" },
      { key: "owner", label: "Updated by" },
      { key: "updatedAt", label: "Last updated" },
      { key: "state", label: "State", align: "right" },
    ],
    emptyTitle: "Admin settings table is ready",
    emptyDescription:
      "Role permissions, team member assignments, and safety configuration rows will display here once wired up.",
  },
};
