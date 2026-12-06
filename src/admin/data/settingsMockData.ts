import type {
  AuditActionType,
  AuditLogEntry,
  DefaultSuspensionLength,
  NotificationSettingsConfig,
  SafetyRulesConfig,
  SettingsTabId,
  TeamMember,
} from "@/admin/types/settings";

export const SETTINGS_TABS: { id: SettingsTabId; label: string }[] = [
  { id: "team", label: "Team access" },
  { id: "safety", label: "Safety rules" },
  { id: "notifications", label: "Notifications" },
  { id: "audit", label: "Audit log" },
];

export const INITIAL_TEAM_MEMBERS: TeamMember[] = [
  {
    id: "tm-amaka",
    name: "Amaka Okafor",
    email: "dunmasker@gmail.com",
    role: "Owner",
    status: "Active",
    lastActive: "Online now",
    avatarInitials: "AO",
  },
  {
    id: "tm-nadia",
    name: "Nadia Mensah",
    email: "nadia@unmask.app",
    role: "Owner",
    status: "Active",
    lastActive: "18m ago",
    avatarInitials: "NM",
  },
  {
    id: "tm-devon",
    name: "Devon Brooks",
    email: "devon@unmask.app",
    role: "Moderator",
    status: "Active",
    lastActive: "1h ago",
    avatarInitials: "DB",
  },
  {
    id: "tm-priya",
    name: "Priya Nair",
    email: "priya@unmask.app",
    role: "Brand Manager",
    status: "Active",
    lastActive: "3h ago",
    avatarInitials: "PN",
  },
  {
    id: "tm-lucas",
    name: "Lucas Silva",
    email: "lucas@unmask.app",
    role: "Moderator",
    status: "Invited",
    lastActive: "Invited 2d ago",
    avatarInitials: "LS",
  },
  {
    id: "tm-hana",
    name: "Hana Sato",
    email: "hana@unmask.app",
    role: "Viewer",
    status: "Active",
    lastActive: "Yesterday",
    avatarInitials: "HS",
  },
];

export const DEFAULT_SAFETY_RULES: SafetyRulesConfig = {
  reportThreshold: 3,
  autoHideThreshold: 10,
  defaultSuspensionLength: "7 days",
  warningsBeforeSuspension: 3,
};

export const SUSPENSION_LENGTH_OPTIONS: DefaultSuspensionLength[] = [
  "24 hours",
  "7 days",
  "30 days",
];

export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettingsConfig = {
  alerts: [
    {
      id: "flagged_content",
      label: "New flagged content",
      description:
        "Alert when a video or comment reaches the priority report threshold.",
      enabled: true,
      channel: "Both",
    },
    {
      id: "creator_applications",
      label: "Pending creator applications",
      description:
        "Notify when new creators submit routine logs for profile verification.",
      enabled: true,
      channel: "In-app",
    },
    {
      id: "brand_approvals",
      label: "Brand approvals",
      description:
        "Alert when skincare or beauty brands request official partner status.",
      enabled: true,
      channel: "Email",
    },
    {
      id: "suspension_appeals",
      label: "Suspension appeals",
      description:
        "Notify immediately when a suspended member submits an appeal note.",
      enabled: true,
      channel: "Both",
    },
  ],
  dailySummaryEnabled: true,
  dailySummaryTime: "09:00",
};

export const AUDIT_ACTION_TYPES: AuditActionType[] = [
  "Warned",
  "Removed content",
  "Suspended",
  "Banned",
  "Dismissed report",
  "Role changed",
  "Member added",
];

export const INITIAL_AUDIT_LOG: AuditLogEntry[] = [
  {
    id: "aud-1",
    timestamp: "Dec 4, 2026 · 04:05 AM",
    daysAgo: 0,
    adminName: "Amaka Okafor",
    adminRole: "Owner",
    action: "Removed content",
    target: "Comment by @skinglow_spam",
    targetHandleOrMeta: "Comment ID #vc-m-tiana-c2",
    reason: "Repeated promotional discount links unrelated to the routine thread.",
    details:
      "Comment received 4 member reports for Spam. Hidden from Tiana Bello's Morning Sunscreen Check-in and logged against the commenter's account.",
  },
  {
    id: "aud-2",
    timestamp: "Dec 4, 2026 · 02:40 AM",
    daysAgo: 0,
    adminName: "Devon Brooks",
    adminRole: "Moderator",
    action: "Warned",
    target: "Zuri Chen",
    targetHandleOrMeta: "@zurichen · Video post",
    reason: "Unverified medical claim in sunscreen comparison caption.",
    details:
      "Sent a formal reminder to include source context and avoid phrasing SPF comparisons as clinical guarantees.",
  },
  {
    id: "aud-3",
    timestamp: "Dec 3, 2026 · 06:15 PM",
    daysAgo: 1,
    adminName: "Nadia Mensah",
    adminRole: "Owner",
    action: "Suspended",
    target: "Kayla Vance",
    targetHandleOrMeta: "@kayla.deals · 7 days",
    reason: "Multiple unsolicited DM promo codes after prior spam warning.",
    details:
      "Account suspended for 7 days following 3 member reports and 1 prior warning. Access automatically restores Dec 10, 2026.",
  },
  {
    id: "aud-4",
    timestamp: "Dec 2, 2026 · 11:20 AM",
    daysAgo: 2,
    adminName: "Devon Brooks",
    adminRole: "Moderator",
    action: "Dismissed report",
    target: "Malik Adeyemi",
    targetHandleOrMeta: "@malik.ritual · Post-shave video",
    reason: "Routine clip follows community guidelines; no harmful content found.",
    details:
      "Reviewed full 48-second post-shave balm routine video. Flag marked as false positive and cleared from open queue.",
  },
  {
    id: "aud-5",
    timestamp: "Dec 1, 2026 · 04:50 PM",
    daysAgo: 3,
    adminName: "Amaka Okafor",
    adminRole: "Owner",
    action: "Member added",
    target: "Lucas Silva",
    targetHandleOrMeta: "lucas@unmask.app · Moderator",
    reason: "Added to cover evening moderation queue for EU & UK timezones.",
    details:
      "Invitation sent to lucas@unmask.app with Moderator permissions for Reports and Content review.",
  },
  {
    id: "aud-6",
    timestamp: "Nov 28, 2026 · 01:12 PM",
    daysAgo: 6,
    adminName: "Nadia Mensah",
    adminRole: "Owner",
    action: "Role changed",
    target: "Priya Nair",
    targetHandleOrMeta: "Viewer → Brand Manager",
    reason: "Expanded access to oversee Dew Days and Sunroom partner approvals.",
    details:
      "Updated workspace role from Viewer to Brand Manager so Priya can verify official brands and manage campaign status.",
  },
  {
    id: "aud-7",
    timestamp: "Nov 19, 2026 · 09:42 AM",
    daysAgo: 15,
    adminName: "Amaka Okafor",
    adminRole: "Owner",
    action: "Banned",
    target: "Rory Mercer",
    targetHandleOrMeta: "@rory_bot09 · Account closed",
    reason: "Automated counterfeit product links posted across 14 threads.",
    details:
      "Permanent account closure confirmed after repeated policy violations and automated spam behavior across Acne & Breakout Circle.",
  },
];
