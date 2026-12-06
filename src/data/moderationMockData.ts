import imgMomentGrwm from "@/assets/images/unmask_moment_grwm_1796043602284.jpg";
import imgMomentMorning from "@/assets/images/unmask_moment_morning_1796043601307.jpg";
import imgMomentStudio from "@/assets/images/unmask_moment_studio_1796043602069.jpg";
import type {
  AdminAssignee,
  ModeratedCreator,
  ModerationAppeal,
  ModerationPreviewContent,
  ReportReason,
  UserReportEntry,
} from "@/types/moderation";

export const REPORT_REASONS: ReportReason[] = [
  "Spam",
  "Harassment or bullying",
  "Misleading product claims",
  "Nudity or sexual content",
  "Violence or harm",
  "Self-harm",
  "Hate speech",
  "Other",
];

export const MODERATION_ADMINS: AdminAssignee[] = [
  {
    id: "admin-amaka",
    name: "Amaka Okafor",
    initials: "AO",
    role: "Community Lead",
  },
  {
    id: "admin-devon",
    name: "Devon Brooks",
    initials: "DB",
    role: "Moderator",
  },
  {
    id: "admin-nadia",
    name: "Nadia Mensah",
    initials: "NM",
    role: "Owner",
  },
  {
    id: "admin-priya",
    name: "Priya Nair",
    initials: "PN",
    role: "Brand Manager",
  },
];

export const CURRENT_MODERATION_ADMIN: AdminAssignee = MODERATION_ADMINS[0];

const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;
const NOW = Date.now();

export const INITIAL_MODERATED_CREATORS: Record<string, ModeratedCreator> = {
  "creator-zuri": {
    id: "creator-zuri",
    name: "Zuri Chen",
    handle: "@zurichen",
    avatar: imgMomentGrwm,
    specialty: "Wear-Test Logs",
    followers: "24.1k",
    status: "Warned",
    warningCount: 2,
    pastActions: [
      {
        id: "pa-zuri-3",
        actionType: "Warned",
        reason:
          "Avoid stating overnight pigment removal on SPF wear-test clips without study context.",
        adminName: "Devon Brooks",
        timeLabel: "Dec 4, 2026 · 02:40 AM",
        relatedReportTargetId: "m-zuri",
      },
      {
        id: "pa-zuri-2",
        actionType: "Appeal",
        reason:
          "Submitted appeal requesting clarification on sponsored disclosure rule.",
        adminName: "Zuri Chen",
        timeLabel: "Nov 22, 2026 · 04:15 PM",
      },
      {
        id: "pa-zuri-1",
        actionType: "Warned",
        reason: "Include clear wear-time disclosure on sponsored SPF clips.",
        adminName: "Amaka Okafor",
        timeLabel: "Nov 19, 2026 · 10:10 AM",
      },
    ],
  },
  "seed-baddie-r": {
    id: "seed-baddie-r",
    name: "Baddie.R",
    handle: "@baddie.r",
    specialty: "Serum Reviews",
    followers: "8.4k",
    status: "Warned",
    warningCount: 2,
    pastActions: [
      {
        id: "pa-baddie-2",
        actionType: "Removed content",
        reason: "Wholesale dropship promo link posted inside routine comment thread.",
        adminName: "Amaka Okafor",
        timeLabel: "Dec 3, 2026 · 07:30 PM",
        relatedReportTargetId: "vc-m-tiana-c2",
      },
      {
        id: "pa-baddie-1",
        actionType: "Warned",
        reason: "Repeated unsolicited promo links in product replies.",
        adminName: "Nadia Mensah",
        timeLabel: "Nov 27, 2026 · 03:22 PM",
      },
    ],
  },
  "seed-kemi": {
    id: "seed-kemi",
    name: "Kemi",
    handle: "@kemi.skin",
    specialty: "Ingredient Deep Dives",
    followers: "11.2k",
    status: "Suspended",
    warningCount: 2,
    suspensionEndDate: "Dec 11, 2026",
    suspensionReason: "Repeated unkind replies and promo codes in Circle threads.",
    pastActions: [
      {
        id: "pa-kemi-4",
        actionType: "Appeal",
        reason: "Appealed 7-day suspension, apologizing for sharp tone in mineral SPF thread.",
        adminName: "Kemi",
        timeLabel: "Dec 3, 2026 · 09:40 PM",
        relatedReportTargetId: "vc-m-tiana-c1",
      },
      {
        id: "pa-kemi-3",
        actionType: "Suspended",
        reason: "7-day suspension after hostile replies toward new community members.",
        adminName: "Devon Brooks",
        timeLabel: "Dec 3, 2026 · 05:10 PM",
        durationLabel: "7 days",
        relatedReportTargetId: "vc-m-tiana-c1",
      },
      {
        id: "pa-kemi-2",
        actionType: "Warned",
        reason: "Avoid posting referral promo codes in Circle replies.",
        adminName: "Amaka Okafor",
        timeLabel: "Nov 11, 2026 · 01:05 PM",
      },
      {
        id: "pa-kemi-1",
        actionType: "Removed content",
        reason: "Unsolicited promotional link in product thread.",
        adminName: "Amaka Okafor",
        timeLabel: "Oct 28, 2026 · 09:45 AM",
      },
    ],
  },
  "creator-malik": {
    id: "creator-malik",
    name: "Malik Adeyemi",
    handle: "@malik.ritual",
    avatar: imgMomentStudio,
    specialty: "Post-Shave Repair",
    followers: "16.2k",
    status: "Warned",
    warningCount: 1,
    pastActions: [
      {
        id: "pa-malik-3",
        actionType: "Removed content",
        reason:
          "Removed DIY high-strength acid peel post-shave video for skin barrier safety.",
        adminName: "Amaka Okafor",
        timeLabel: "Dec 3, 2026 · 11:15 AM",
        relatedReportTargetId: "m-malik-routine",
      },
      {
        id: "pa-malik-2",
        actionType: "Reinstated",
        reason: "Earlier post-shave balm guide cleared after safety context update.",
        adminName: "Nadia Mensah",
        timeLabel: "Nov 26, 2026 · 04:00 PM",
      },
      {
        id: "pa-malik-1",
        actionType: "Warned",
        reason: "Clarify non-medical advice disclaimer on razor bump routine.",
        adminName: "Amaka Okafor",
        timeLabel: "Nov 24, 2026 · 12:30 PM",
      },
    ],
  },
  "creator-tiana": {
    id: "creator-tiana",
    name: "Tiana Bello",
    handle: "@tiana.notes",
    avatar: imgMomentMorning,
    specialty: "Daily SPF & Humidity",
    followers: "28.4k",
    status: "Active",
    warningCount: 0,
    pastActions: [
      {
        id: "pa-tiana-2",
        actionType: "Reinstated",
        reason: "Morning routine video overturned on appeal — verified original creator clip.",
        adminName: "Amaka Okafor",
        timeLabel: "Dec 2, 2026 · 03:20 PM",
        relatedReportTargetId: "m-tiana",
      },
      {
        id: "pa-tiana-1",
        actionType: "Dismissed",
        reason: "Duplicate upload report dismissed after checking timestamps.",
        adminName: "Devon Brooks",
        timeLabel: "Dec 2, 2026 · 02:10 PM",
        relatedReportTargetId: "m-tiana",
      },
    ],
  },
  "user-kayla": {
    id: "user-kayla",
    name: "Kayla Vance",
    handle: "@kayla.deals",
    specialty: "Budget Skincare",
    followers: "4.9k",
    status: "Suspended",
    warningCount: 2,
    suspensionEndDate: "Dec 10, 2026",
    suspensionReason: "Repeated DM discount solicitations in routine comments.",
    pastActions: [
      {
        id: "pa-kayla-3",
        actionType: "Suspended",
        reason: "Multiple unsolicited DM promo codes after prior spam warning.",
        adminName: "Nadia Mensah",
        timeLabel: "Dec 3, 2026 · 06:15 PM",
        durationLabel: "7 days",
      },
      {
        id: "pa-kayla-2",
        actionType: "Removed content",
        reason: "Removed off-topic coupon spam comment from Barrier Care Circle.",
        adminName: "Devon Brooks",
        timeLabel: "Nov 29, 2026 · 08:40 PM",
      },
      {
        id: "pa-kayla-1",
        actionType: "Warned",
        reason: "Reminder to keep community replies free of affiliate solicitation.",
        adminName: "Amaka Okafor",
        timeLabel: "Nov 21, 2026 · 05:12 PM",
      },
    ],
  },
  "user-rory": {
    id: "user-rory",
    name: "Rory Mercer",
    handle: "@rory.skin",
    specialty: "Routine Hacks",
    followers: "2.1k",
    status: "Banned",
    warningCount: 3,
    banReason: "Automated counterfeit product links posted across 14 community threads.",
    pastActions: [
      {
        id: "pa-rory-4",
        actionType: "Appeal",
        reason: "Submitted ban appeal claiming account was compromised during travel.",
        adminName: "Rory Mercer",
        timeLabel: "Dec 1, 2026 · 09:15 AM",
      },
      {
        id: "pa-rory-3",
        actionType: "Banned",
        reason: "Automated counterfeit product links posted across 14 threads.",
        adminName: "Amaka Okafor",
        timeLabel: "Nov 19, 2026 · 09:42 AM",
        relatedReportTargetId: "vc-m-maya-c1",
      },
      {
        id: "pa-rory-2",
        actionType: "Suspended",
        reason: "30-day hold while reviewing counterfeit reseller reports.",
        adminName: "Nadia Mensah",
        timeLabel: "Nov 12, 2026 · 03:30 PM",
        durationLabel: "30 days",
      },
      {
        id: "pa-rory-1",
        actionType: "Removed content",
        reason: "Removed unverified reseller links from CeraVe discussion.",
        adminName: "Devon Brooks",
        timeLabel: "Nov 10, 2026 · 11:05 AM",
      },
    ],
  },
  "creator-maya": {
    id: "creator-maya",
    name: "Maya Cole",
    handle: "@maya.resets",
    avatar: "/assets/journal/cleansing.webp",
    specialty: "Barrier Resets",
    followers: "42.6k",
    status: "Active",
    warningCount: 0,
    pastActions: [],
  },
  "creator-ada": {
    id: "creator-ada",
    name: "Ada Nwosu",
    handle: "@ada.evidence",
    avatar: "/assets/journal/skin-progress-example.webp",
    specialty: "6-Week Timelines",
    followers: "19.8k",
    status: "Active",
    warningCount: 0,
    pastActions: [
      {
        id: "pa-ada-1",
        actionType: "Reinstated",
        reason: "False-positive lighting report cleared after creator shared raw timestamps.",
        adminName: "Priya Nair",
        timeLabel: "Nov 30, 2026 · 02:18 PM",
        relatedReportTargetId: "m-ada",
      },
    ],
  },
};

export const INITIAL_USER_REPORTS: UserReportEntry[] = [
  // Group 1: Video with 5 Open reports (Assigned to Amaka Okafor)
  {
    id: "rep-101",
    targetId: "m-zuri",
    targetType: "video",
    creatorId: "creator-zuri",
    contentPreview:
      "GRWM at 7:40 AM — testing two finger-lengths of Sunroom Daily SPF 50 over Lumé Clarifying Serum...",
    fullContent:
      "GRWM at 7:40 AM — testing two finger-lengths of Sunroom Daily SPF 50 over Lumé Clarifying Serum before an 8-hour office day.",
    contextLabel: "Zero-Cast SPF Lab · Video",
    mediaUrl: imgMomentGrwm,
    reporterId: "user-12",
    reporterName: "Sora Lindqvist",
    reason: "Misleading product claims",
    note: "Says this clears hyperpigmentation overnight, which contradicts the product label.",
    createdAt: NOW - 5 * HOUR_MS,
    timeLabel: "5h ago",
    status: "Open",
  },
  {
    id: "rep-102",
    targetId: "m-zuri",
    targetType: "video",
    creatorId: "creator-zuri",
    contentPreview:
      "GRWM at 7:40 AM — testing two finger-lengths of Sunroom Daily SPF 50 over Lumé Clarifying Serum...",
    fullContent:
      "GRWM at 7:40 AM — testing two finger-lengths of Sunroom Daily SPF 50 over Lumé Clarifying Serum before an 8-hour office day.",
    contextLabel: "Zero-Cast SPF Lab · Video",
    mediaUrl: imgMomentGrwm,
    reporterId: "user-19",
    reporterName: "Nia Mensah",
    reason: "Misleading product claims",
    note: "Lighting changes sharply between the before and after clips.",
    createdAt: NOW - 4 * HOUR_MS,
    timeLabel: "4h ago",
    status: "Open",
  },
  {
    id: "rep-103",
    targetId: "m-zuri",
    targetType: "video",
    creatorId: "creator-zuri",
    contentPreview:
      "GRWM at 7:40 AM — testing two finger-lengths of Sunroom Daily SPF 50 over Lumé Clarifying Serum...",
    fullContent:
      "GRWM at 7:40 AM — testing two finger-lengths of Sunroom Daily SPF 50 over Lumé Clarifying Serum before an 8-hour office day.",
    contextLabel: "Zero-Cast SPF Lab · Video",
    mediaUrl: imgMomentGrwm,
    reporterId: "user-23",
    reporterName: "Dara Obi",
    reason: "Misleading product claims",
    createdAt: NOW - 3 * HOUR_MS,
    timeLabel: "3h ago",
    status: "Open",
  },
  {
    id: "rep-104",
    targetId: "m-zuri",
    targetType: "video",
    creatorId: "creator-zuri",
    contentPreview:
      "GRWM at 7:40 AM — testing two finger-lengths of Sunroom Daily SPF 50 over Lumé Clarifying Serum...",
    fullContent:
      "GRWM at 7:40 AM — testing two finger-lengths of Sunroom Daily SPF 50 over Lumé Clarifying Serum before an 8-hour office day.",
    contextLabel: "Zero-Cast SPF Lab · Video",
    mediaUrl: imgMomentGrwm,
    reporterId: "user-31",
    reporterName: "Elena Park",
    reason: "Spam",
    note: "Feels like an undisclosed brand ad.",
    createdAt: NOW - 2 * HOUR_MS,
    timeLabel: "2h ago",
    status: "Open",
  },
  {
    id: "rep-105",
    targetId: "m-zuri",
    targetType: "video",
    creatorId: "creator-zuri",
    contentPreview:
      "GRWM at 7:40 AM — testing two finger-lengths of Sunroom Daily SPF 50 over Lumé Clarifying Serum...",
    fullContent:
      "GRWM at 7:40 AM — testing two finger-lengths of Sunroom Daily SPF 50 over Lumé Clarifying Serum before an 8-hour office day.",
    contextLabel: "Zero-Cast SPF Lab · Video",
    mediaUrl: imgMomentGrwm,
    reporterId: "user-44",
    reporterName: "Hana Sato",
    reason: "Misleading product claims",
    createdAt: NOW - 50 * MINUTE_MS,
    timeLabel: "50m ago",
    status: "Open",
  },

  // Group 2: Comment with 3 Open reports (Unassigned)
  {
    id: "rep-201",
    targetId: "vc-m-tiana-c2",
    targetType: "comment",
    creatorId: "seed-baddie-r",
    contentPreview:
      "Adding this serum back to my shelf — DM me for 60% wholesale dropship links.",
    fullContent:
      "Adding this serum back to my shelf — DM me for 60% wholesale dropship links before tonight.",
    contextLabel: "Comment on Tiana Bello's video",
    reporterId: "user-15",
    reporterName: "Tobi Ade",
    reason: "Spam",
    note: "Repeatedly posting suspicious wholesale store links in comments.",
    createdAt: NOW - 3.5 * HOUR_MS,
    timeLabel: "3h ago",
    status: "Open",
  },
  {
    id: "rep-202",
    targetId: "vc-m-tiana-c2",
    targetType: "comment",
    creatorId: "seed-baddie-r",
    contentPreview:
      "Adding this serum back to my shelf — DM me for 60% wholesale dropship links.",
    fullContent:
      "Adding this serum back to my shelf — DM me for 60% wholesale dropship links before tonight.",
    contextLabel: "Comment on Tiana Bello's video",
    reporterId: "user-18",
    reporterName: "Lola Vance",
    reason: "Spam",
    createdAt: NOW - 2.5 * HOUR_MS,
    timeLabel: "2h ago",
    status: "Open",
  },
  {
    id: "rep-203",
    targetId: "vc-m-tiana-c2",
    targetType: "comment",
    creatorId: "seed-baddie-r",
    contentPreview:
      "Adding this serum back to my shelf — DM me for 60% wholesale dropship links.",
    fullContent:
      "Adding this serum back to my shelf — DM me for 60% wholesale dropship links before tonight.",
    contextLabel: "Comment on Tiana Bello's video",
    reporterId: "user-27",
    reporterName: "Chidi Eze",
    reason: "Other",
    note: "Looks like counterfeit product solicitation.",
    createdAt: NOW - 35 * MINUTE_MS,
    timeLabel: "35m ago",
    status: "Open",
  },

  // Group 3: Comment with 2 Open reports (Assigned to Devon Brooks)
  {
    id: "rep-301",
    targetId: "vc-m-tiana-c1",
    targetType: "comment",
    creatorId: "seed-kemi",
    contentPreview:
      "Anyone still using mineral sunscreen in 2026 honestly shouldn't post routines here.",
    fullContent:
      "Anyone still using mineral sunscreen in 2026 honestly shouldn't post routines here. Stop wasting everyone's time.",
    contextLabel: "Comment on Tiana Bello's video",
    reporterId: "user-22",
    reporterName: "Mina Cho",
    reason: "Harassment or bullying",
    note: "Rude and discouraging toward new community members.",
    createdAt: NOW - 6 * HOUR_MS,
    timeLabel: "6h ago",
    status: "Open",
  },
  {
    id: "rep-302",
    targetId: "vc-m-tiana-c1",
    targetType: "comment",
    creatorId: "seed-kemi",
    contentPreview:
      "Anyone still using mineral sunscreen in 2026 honestly shouldn't post routines here.",
    fullContent:
      "Anyone still using mineral sunscreen in 2026 honestly shouldn't post routines here. Stop wasting everyone's time.",
    contextLabel: "Comment on Tiana Bello's video",
    reporterId: "user-35",
    reporterName: "Yara Al-Mansoor",
    reason: "Harassment or bullying",
    createdAt: NOW - 1.5 * HOUR_MS,
    timeLabel: "1h ago",
    status: "Open",
  },

  // Group 4: Video already Actioned (Assigned to Amaka Okafor)
  {
    id: "rep-401",
    targetId: "m-malik-routine",
    targetType: "video",
    creatorId: "creator-malik",
    contentPreview:
      "DIY high-strength acid peel after shaving — overnight reset challenge.",
    fullContent:
      "DIY high-strength acid peel after shaving — overnight reset challenge without moisturizer.",
    contextLabel: "Sensitive Skin Reset · Video",
    mediaUrl: imgMomentStudio,
    reporterId: "user-08",
    reporterName: "Dr. Folake",
    reason: "Violence or harm",
    note: "Applying high-strength acid immediately after shaving risks chemical burns.",
    createdAt: NOW - 28 * HOUR_MS,
    timeLabel: "1d ago",
    status: "Actioned",
  },
  {
    id: "rep-402",
    targetId: "m-malik-routine",
    targetType: "video",
    creatorId: "creator-malik",
    contentPreview:
      "DIY high-strength acid peel after shaving — overnight reset challenge.",
    fullContent:
      "DIY high-strength acid peel after shaving — overnight reset challenge without moisturizer.",
    contextLabel: "Sensitive Skin Reset · Video",
    mediaUrl: imgMomentStudio,
    reporterId: "user-14",
    reporterName: "Samira Noor",
    reason: "Misleading product claims",
    createdAt: NOW - 26 * HOUR_MS,
    timeLabel: "1d ago",
    status: "Actioned",
  },

  // Group 5: Video Dismissed (Assigned to Devon Brooks)
  {
    id: "rep-501",
    targetId: "m-tiana",
    targetType: "video",
    creatorId: "creator-tiana",
    contentPreview:
      "Week 6 and my skin is finally looking smoother and brighter. Here's my morning routine.",
    fullContent:
      "Week 6 and my skin is finally looking smoother and brighter. Here's my morning routine ✨",
    contextLabel: "Barrier First Circle · Video",
    mediaUrl: imgMomentMorning,
    reporterId: "user-41",
    reporterName: "Guest member",
    reason: "Spam",
    note: "Thought it was a repeat upload, looks fine after watching.",
    createdAt: NOW - 40 * HOUR_MS,
    timeLabel: "2d ago",
    status: "Dismissed",
  },

  // Group 6: Video Open (Assigned to Nadia Mensah)
  {
    id: "rep-601",
    targetId: "m-ada",
    targetType: "video",
    creatorId: "creator-ada",
    contentPreview:
      "6-week progress check on low-active barrier serum in humid weather.",
    fullContent:
      "6-week progress check on low-active barrier serum in humid weather — unedited morning light.",
    contextLabel: "6-Week Timelines · Video",
    mediaUrl: "/assets/journal/skin-progress-example.webp",
    reporterId: "user-50",
    reporterName: "Camille Laurent",
    reason: "Misleading product claims",
    note: "Check whether lighting matches week 1 baseline clip.",
    createdAt: NOW - 8 * HOUR_MS,
    timeLabel: "8h ago",
    status: "Open",
  },

  // Group 7: Comment Open (Assigned to Priya Nair)
  {
    id: "rep-701",
    targetId: "vc-m-maya-c1",
    targetType: "comment",
    creatorId: "user-rory",
    contentPreview:
      "Cheap factory-direct CeraVe refills on my bio link — 70% off today only.",
    fullContent:
      "Cheap factory-direct CeraVe refills on my bio link — 70% off today only while stock lasts.",
    contextLabel: "Comment on Maya Cole's 4-week skin reset",
    reporterId: "user-52",
    reporterName: "Kira Osei",
    reason: "Spam",
    note: "Suspected counterfeit product link in comment.",
    createdAt: NOW - 12 * HOUR_MS,
    timeLabel: "12h ago",
    status: "Actioned",
  },

  // Group 8: Comment Open (Unassigned)
  {
    id: "rep-801",
    targetId: "vc-m-kayla-c1",
    targetType: "comment",
    creatorId: "user-kayla",
    contentPreview:
      "Message me for private Telegram discount codes on barrier creams.",
    fullContent:
      "Message me for private Telegram discount codes on barrier creams — fastest way to get 50% off.",
    contextLabel: "Comment on Barrier Care Circle",
    reporterId: "user-61",
    reporterName: "Zainab Ali",
    reason: "Spam",
    createdAt: NOW - 90 * MINUTE_MS,
    timeLabel: "1h ago",
    status: "Open",
  },
];

// 6 grouped reports with assignments + 2 unassigned ("vc-m-tiana-c2", "vc-m-kayla-c1")
export const INITIAL_REPORT_ASSIGNMENTS: Record<string, AdminAssignee | null> = {
  "m-zuri": MODERATION_ADMINS[0], // Amaka Okafor
  "vc-m-tiana-c1": MODERATION_ADMINS[1], // Devon Brooks
  "m-malik-routine": MODERATION_ADMINS[0], // Amaka Okafor
  "m-tiana": MODERATION_ADMINS[1], // Devon Brooks
  "m-ada": MODERATION_ADMINS[2], // Nadia Mensah
  "vc-m-maya-c1": MODERATION_ADMINS[3], // Priya Nair
  "vc-m-tiana-c2": null,
  "vc-m-kayla-c1": null,
};

export const INITIAL_APPEALS: ModerationAppeal[] = [
  // 8 Open (Pending) Appeals
  {
    id: "app-101",
    creatorId: "seed-kemi",
    userName: "Kemi",
    userHandle: "@kemi.skin",
    actionAppealed: "Suspension",
    actionDate: "Dec 3, 2026",
    appealDate: "Dec 4, 2026",
    status: "Pending",
    appealMessage:
      "My reply in the mineral sunscreen thread came across harsher than I intended. I meant to share ingredient data, not discourage anyone. I removed my comment and would love to finish my 30-day barrier log.",
    originalReportTargetId: "vc-m-tiana-c1",
    originalReportSummary: "2 reports for Harassment or bullying on Tiana Bello's video.",
    originalActionReason:
      "7-day suspension after hostile replies toward new community members.",
    assignedTo: MODERATION_ADMINS[0], // Amaka Okafor
  },
  {
    id: "app-102",
    creatorId: "creator-zuri",
    userName: "Zuri Chen",
    userHandle: "@zurichen",
    userAvatar: imgMomentGrwm,
    actionAppealed: "Warning",
    actionDate: "Dec 4, 2026",
    appealDate: "Dec 4, 2026",
    status: "Pending",
    appealMessage:
      "In the full clip I showed 6 weeks of sunscreen logs and clearly mentioned dermatologist guidance. Can the team re-watch from 0:28 where I added the disclaimer?",
    originalReportTargetId: "m-zuri",
    originalReportSummary: "5 reports for Misleading product claims on GRWM video.",
    originalActionReason:
      "Avoid stating overnight pigment removal on SPF wear-test clips without study context.",
    assignedTo: null,
  },
  {
    id: "app-103",
    creatorId: "user-rory",
    userName: "Rory Mercer",
    userHandle: "@rory.skin",
    actionAppealed: "Ban",
    actionDate: "Nov 19, 2026",
    appealDate: "Dec 1, 2026",
    status: "Pending",
    appealMessage:
      "My account was logged into from an unfamiliar browser while I was traveling in November. I have since reset my password and turned on two-factor sign-in.",
    originalReportTargetId: "vc-m-maya-c1",
    originalReportSummary: "Spam report on Maya Cole's 4-week skin reset.",
    originalActionReason:
      "Automated counterfeit product links posted across 14 threads.",
    assignedTo: MODERATION_ADMINS[1], // Devon Brooks
  },
  {
    id: "app-104",
    creatorId: "user-kayla",
    userName: "Kayla Vance",
    userHandle: "@kayla.deals",
    actionAppealed: "Suspension",
    actionDate: "Dec 3, 2026",
    appealDate: "Dec 3, 2026",
    status: "Pending",
    appealMessage:
      "I shared a public retailer seasonal sale link that was flagged as unsolicited promo. I understand the rules now and won't ask members to DM for codes.",
    originalReportTargetId: "vc-m-kayla-c1",
    originalReportSummary: "Reported for Spam in Barrier Care Circle.",
    originalActionReason:
      "Multiple unsolicited DM promo codes after prior spam warning.",
    assignedTo: null,
  },
  {
    id: "app-105",
    creatorId: "seed-baddie-r",
    userName: "Baddie.R",
    userHandle: "@baddie.r",
    actionAppealed: "Warning",
    actionDate: "Nov 27, 2026",
    appealDate: "Dec 2, 2026",
    status: "Pending",
    appealMessage:
      "The link in my reply was a regular brand store page rather than an affiliate link. Could this warning be reviewed so my Brand Muse application isn't affected?",
    originalReportTargetId: "vc-m-tiana-c2",
    originalReportSummary: "3 reports for Spam on Tiana Bello's video.",
    originalActionReason: "Repeated unsolicited promo links in product replies.",
    assignedTo: MODERATION_ADMINS[0], // Amaka Okafor
  },
  {
    id: "app-106",
    creatorId: "creator-malik",
    userName: "Malik Adeyemi",
    userHandle: "@malik.ritual",
    userAvatar: imgMomentStudio,
    actionAppealed: "Warning",
    actionDate: "Nov 24, 2026",
    appealDate: "Dec 2, 2026",
    status: "Pending",
    appealMessage:
      "I added a clear non-medical disclaimer card to my post-shave balm routine and lowered the exfoliant frequency in my notes. Requesting review of the warning.",
    originalReportTargetId: "m-malik-routine",
    originalReportSummary: "2 reports for safety and product claims on routine video.",
    originalActionReason:
      "Clarify non-medical advice disclaimer on razor bump routine.",
    assignedTo: MODERATION_ADMINS[2], // Nadia Mensah
  },
  {
    id: "app-107",
    creatorId: "seed-kemi",
    userName: "Kemi",
    userHandle: "@kemi.skin",
    actionAppealed: "Warning",
    actionDate: "Nov 11, 2026",
    appealDate: "Nov 30, 2026",
    status: "Pending",
    appealMessage:
      "My Nov 11 reply listed a store loyalty code requested by another member in the thread. I didn't realize public loyalty codes also count as referral spam.",
    originalReportSummary: "Community safety filter match on Circle reply.",
    originalActionReason: "Avoid posting referral promo codes in Circle replies.",
    assignedTo: null,
  },
  {
    id: "app-108",
    creatorId: "user-kayla",
    userName: "Kayla Vance",
    userHandle: "@kayla.deals",
    actionAppealed: "Warning",
    actionDate: "Nov 21, 2026",
    appealDate: "Nov 29, 2026",
    status: "Pending",
    appealMessage:
      "I had answered a question about where to find fragrance-free cleansers on sale. Asking if this earlier warning can be cleared.",
    originalReportSummary: "Member report for off-topic promotional link.",
    originalActionReason:
      "Reminder to keep community replies free of affiliate solicitation.",
    assignedTo: null,
  },

  // 2 Resolved Appeals for filter completeness
  {
    id: "app-109",
    creatorId: "creator-tiana",
    userName: "Tiana Bello",
    userHandle: "@tiana.notes",
    userAvatar: imgMomentMorning,
    actionAppealed: "Warning",
    actionDate: "Dec 1, 2026",
    appealDate: "Dec 2, 2026",
    status: "Overturned",
    appealMessage:
      "This morning routine video is original footage from Week 6 of my Barrier First log.",
    originalReportTargetId: "m-tiana",
    originalReportSummary: "1 report for duplicate upload on Barrier First Circle.",
    originalActionReason: "Automated duplicate clip warning.",
    assignedTo: MODERATION_ADMINS[0],
    decisionNote: "Verified original footage timestamps and restored active standing.",
  },
  {
    id: "app-110",
    creatorId: "user-rory",
    userName: "Rory Mercer",
    userHandle: "@rory.skin",
    actionAppealed: "Suspension",
    actionDate: "Nov 12, 2026",
    appealDate: "Nov 14, 2026",
    status: "Upheld",
    appealMessage: "Please lift the 30-day hold while I verify my supplier.",
    originalReportTargetId: "vc-m-maya-c1",
    originalReportSummary: "Reported for counterfeit product links.",
    originalActionReason: "30-day hold while reviewing counterfeit reseller reports.",
    assignedTo: MODERATION_ADMINS[2],
    decisionNote: "Reseller links violate community commerce safety policy.",
  },
];

export const DEFAULT_MODERATION_PREVIEWS: ModerationPreviewContent = {
  warningReason:
    "Please include clear product disclosure and avoid promising overnight clinical results in routine videos.",
  suspendedEndDate: "Dec 11, 2026",
  suspendedReason:
    "Repeated promotional links and unsolicited discount codes posted across community comment threads.",
  closedReason:
    "Multiple violations of Unmask safety and honest-review guidelines following prior account warnings.",
  appealContact: "appeals@unmask.app",
};
