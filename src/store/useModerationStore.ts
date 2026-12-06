import { create } from "zustand";
import {
  CURRENT_MODERATION_ADMIN,
  DEFAULT_MODERATION_PREVIEWS,
  INITIAL_APPEALS,
  INITIAL_MODERATED_CREATORS,
  INITIAL_REPORT_ASSIGNMENTS,
  INITIAL_USER_REPORTS,
} from "@/data/moderationMockData";
import type {
  AdminAssignee,
  GroupedReportItem,
  LocalPanelActivityEntry,
  ModeratedCreator,
  ModerationActionRecord,
  ModerationAppeal,
  ModerationPreviewContent,
  ReportReason,
  ReportStatus,
  ReportTarget,
  SuspensionDuration,
  UserModerationPreviewState,
  UserReportEntry,
} from "@/types/moderation";

interface SubmitReportInput {
  target: ReportTarget;
  reporterId: string;
  reporterName: string;
  reason: ReportReason;
  note?: string;
}

export type CreatorPanelTab = "overview" | "activity";

interface ModerationState {
  creators: Record<string, ModeratedCreator>;
  reports: UserReportEntry[];
  reportAssignments: Record<string, AdminAssignee | null>;
  appeals: ModerationAppeal[];
  removedContentIds: Record<string, boolean>;
  reportedByCurrentUserIds: Record<string, boolean>;
  reportSheetTarget: ReportTarget | null;

  selectedGroupTargetId: string | null;
  selectedAppealId: string | null;
  selectedCreatorId: string | null;
  creatorPanelTab: CreatorPanelTab;

  localPanelLogs: Record<string, LocalPanelActivityEntry[]>;
  previewAccountState: UserModerationPreviewState;
  previewContent: ModerationPreviewContent;
  warningDismissed: boolean;

  // User-side reporting actions
  openReportSheet: (target: ReportTarget) => void;
  closeReportSheet: () => void;
  submitReport: (input: SubmitReportInput) => void;

  // Report queue & assignment actions
  selectReportGroup: (targetId: string | null) => void;
  claimReport: (targetId: string, admin?: AdminAssignee) => void;
  releaseReport: (targetId: string, adminId?: string) => void;
  dismissReportGroup: (targetId: string, adminName: string) => void;
  warnCreator: (
    targetId: string,
    creatorId: string,
    reason: string,
    adminName: string,
  ) => void;
  removeReportedContent: (
    targetId: string,
    creatorId: string,
    adminName: string,
  ) => void;
  suspendCreator: (
    targetId: string,
    creatorId: string,
    duration: SuspensionDuration,
    reason: string,
    adminName: string,
  ) => void;
  banCreator: (
    targetId: string,
    creatorId: string,
    reason: string,
    adminName: string,
  ) => void;

  // Appeals queue & review actions
  selectAppeal: (appealId: string | null) => void;
  claimAppeal: (appealId: string, admin?: AdminAssignee) => void;
  releaseAppeal: (appealId: string, adminId?: string) => void;
  upholdAppeal: (appealId: string, adminName: string, note?: string) => void;
  overturnAppeal: (appealId: string, adminName: string, note?: string) => void;
  requestMoreAppealInfo: (
    appealId: string,
    adminName: string,
    note: string,
  ) => void;

  // Creator detail panel actions
  openCreatorPanel: (creatorId: string, tab?: CreatorPanelTab) => void;
  closeCreatorPanel: () => void;
  setCreatorPanelTab: (tab: CreatorPanelTab) => void;

  // Dev preview actions
  setPreviewAccountState: (state: UserModerationPreviewState) => void;
  dismissWarningPreview: () => void;
}

function formatNowTimestamp(): string {
  try {
    const now = new Date();
    const datePart = now.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
    const timePart = now.toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
    });
    return `${datePart} · ${timePart}`;
  } catch {
    return "Just now";
  }
}

function formatNowTime(): string {
  try {
    return new Date().toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
    });
  } catch {
    return "Just now";
  }
}

function computeSuspensionEndDate(duration: SuspensionDuration): string {
  const days = duration === "24 hours" ? 1 : duration === "7 days" ? 7 : 30;
  const end = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  return end.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function pickMostCommonReason(reports: UserReportEntry[]): ReportReason {
  const counts = new Map<ReportReason, number>();
  for (const r of reports) {
    counts.set(r.reason, (counts.get(r.reason) ?? 0) + 1);
  }
  let topReason = reports[0]?.reason ?? "Other";
  let topCount = -1;
  for (const [reason, count] of counts.entries()) {
    if (count > topCount) {
      topCount = count;
      topReason = reason;
    }
  }
  return topReason;
}

function resolveGroupStatus(reports: UserReportEntry[]): ReportStatus {
  if (reports.some((r) => r.status === "Open")) return "Open";
  if (reports.some((r) => r.status === "Actioned")) return "Actioned";
  return "Dismissed";
}

export function groupModerationReports(
  reports: UserReportEntry[],
): GroupedReportItem[] {
  const byTarget = new Map<string, UserReportEntry[]>();
  for (const r of reports) {
    const bucket = byTarget.get(r.targetId);
    if (bucket) {
      bucket.push(r);
    } else {
      byTarget.set(r.targetId, [r]);
    }
  }

  const groups: GroupedReportItem[] = [];
  for (const [targetId, items] of byTarget.entries()) {
    const sortedItems = [...items].sort((a, b) => a.createdAt - b.createdAt);
    const earliest = sortedItems[0];
    const latest = sortedItems[sortedItems.length - 1];

    groups.push({
      targetId,
      targetType: latest.targetType,
      creatorId: latest.creatorId,
      contentPreview: latest.contentPreview,
      fullContent: latest.fullContent,
      contextLabel: latest.contextLabel,
      mediaUrl: latest.mediaUrl,
      mostCommonReason: pickMostCommonReason(sortedItems),
      totalReports: sortedItems.length,
      firstReportAt: earliest.createdAt,
      firstReportLabel: earliest.timeLabel,
      status: resolveGroupStatus(sortedItems),
      reports: sortedItems,
    });
  }

  // Sort by most reports first, then newest first report
  return groups.sort((a, b) => {
    if (b.totalReports !== a.totalReports) {
      return b.totalReports - a.totalReports;
    }
    return b.firstReportAt - a.firstReportAt;
  });
}

function appendPanelLog(
  logs: Record<string, LocalPanelActivityEntry[]>,
  targetId: string,
  adminName: string,
  actionLabel: string,
  detail?: string,
): Record<string, LocalPanelActivityEntry[]> {
  const existing = logs[targetId] ?? [];
  const nextEntry: LocalPanelActivityEntry = {
    id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    adminName,
    actionLabel,
    detail,
    timeLabel: `Today · ${formatNowTime()}`,
  };
  return {
    ...logs,
    [targetId]: [nextEntry, ...existing],
  };
}

function appendCreatorAction(
  creators: Record<string, ModeratedCreator>,
  creatorId: string,
  action: ModerationActionRecord,
  patch: Partial<ModeratedCreator>,
): Record<string, ModeratedCreator> {
  const existing = creators[creatorId] ?? {
    id: creatorId,
    name: "Community Member",
    handle: "@member",
    status: "Active" as const,
    warningCount: 0,
    pastActions: [],
  };

  return {
    ...creators,
    [creatorId]: {
      ...existing,
      ...patch,
      pastActions: [action, ...existing.pastActions],
    },
  };
}

export const useModerationStore = create<ModerationState>((set) => ({
  creators: INITIAL_MODERATED_CREATORS,
  reports: INITIAL_USER_REPORTS,
  reportAssignments: INITIAL_REPORT_ASSIGNMENTS,
  appeals: INITIAL_APPEALS,
  removedContentIds: {},
  reportedByCurrentUserIds: {},
  reportSheetTarget: null,

  selectedGroupTargetId: null,
  selectedAppealId: null,
  selectedCreatorId: null,
  creatorPanelTab: "activity",

  localPanelLogs: {},
  previewAccountState: "normal",
  previewContent: DEFAULT_MODERATION_PREVIEWS,
  warningDismissed: false,

  openReportSheet: (target) => set({ reportSheetTarget: target }),

  closeReportSheet: () => set({ reportSheetTarget: null }),

  submitReport: ({ target, reporterId, reporterName, reason, note }) =>
    set((state) => {
      if (state.reportedByCurrentUserIds[target.targetId]) {
        return state;
      }

      const cleanNote = note?.trim() || undefined;
      const newEntry: UserReportEntry = {
        id: `rep-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        targetId: target.targetId,
        targetType: target.targetType,
        creatorId: target.creatorId,
        contentPreview: target.contentPreview,
        fullContent: target.fullContent,
        contextLabel: target.contextLabel,
        mediaUrl: target.mediaUrl,
        reporterId,
        reporterName,
        reason,
        note: cleanNote,
        createdAt: Date.now(),
        timeLabel: "Just now",
        status: "Open",
      };

      const existingCreator = state.creators[target.creatorId];
      const nextCreators = existingCreator
        ? state.creators
        : {
            ...state.creators,
            [target.creatorId]: {
              id: target.creatorId,
              name: target.creatorName,
              handle: target.creatorHandle.startsWith("@")
                ? target.creatorHandle
                : `@${target.creatorHandle}`,
              avatar: target.creatorAvatar,
              status: "Active" as const,
              warningCount: 0,
              pastActions: [],
            },
          };

      return {
        creators: nextCreators,
        reports: [newEntry, ...state.reports],
        reportAssignments:
          target.targetId in state.reportAssignments
            ? state.reportAssignments
            : { ...state.reportAssignments, [target.targetId]: null },
        reportedByCurrentUserIds: {
          ...state.reportedByCurrentUserIds,
          [target.targetId]: true,
        },
      };
    }),

  selectReportGroup: (selectedGroupTargetId) => set({ selectedGroupTargetId }),

  claimReport: (targetId, admin = CURRENT_MODERATION_ADMIN) =>
    set((state) => {
      if (state.reportAssignments[targetId]) {
        return state;
      }
      return {
        reportAssignments: {
          ...state.reportAssignments,
          [targetId]: admin,
        },
        localPanelLogs: appendPanelLog(
          state.localPanelLogs,
          targetId,
          admin.name,
          "Claimed report",
          `Assigned queue item to ${admin.name}.`,
        ),
      };
    }),

  releaseReport: (targetId, adminId = CURRENT_MODERATION_ADMIN.id) =>
    set((state) => {
      const current = state.reportAssignments[targetId];
      if (!current || current.id !== adminId) return state;
      return {
        reportAssignments: {
          ...state.reportAssignments,
          [targetId]: null,
        },
        localPanelLogs: appendPanelLog(
          state.localPanelLogs,
          targetId,
          current.name,
          "Released report",
          "Returned item to the unassigned moderation queue.",
        ),
      };
    }),

  dismissReportGroup: (targetId, adminName) =>
    set((state) => {
      const firstReport = state.reports.find((r) => r.targetId === targetId);
      const nextCreators = firstReport
        ? appendCreatorAction(
            state.creators,
            firstReport.creatorId,
            {
              id: `act-${Date.now()}`,
              actionType: "Dismissed",
              reason: "Report reviewed and dismissed with no policy violation.",
              adminName,
              timeLabel: formatNowTimestamp(),
              relatedReportTargetId: targetId,
            },
            {},
          )
        : state.creators;

      return {
        creators: nextCreators,
        reports: state.reports.map((r) =>
          r.targetId === targetId ? { ...r, status: "Dismissed" } : r,
        ),
        localPanelLogs: appendPanelLog(
          state.localPanelLogs,
          targetId,
          adminName,
          "Dismissed report",
          "Marked queue item as reviewed with no action needed.",
        ),
      };
    }),

  warnCreator: (targetId, creatorId, reason, adminName) =>
    set((state) => {
      const cleanReason =
        reason.trim() || "Reminder to follow Unmask community guidelines.";
      const current = state.creators[creatorId];
      const nextWarnings = (current?.warningCount ?? 0) + 1;

      return {
        reports: state.reports.map((r) =>
          r.targetId === targetId ? { ...r, status: "Actioned" } : r,
        ),
        creators: appendCreatorAction(
          state.creators,
          creatorId,
          {
            id: `act-${Date.now()}`,
            actionType: "Warned",
            reason: cleanReason,
            adminName,
            timeLabel: formatNowTimestamp(),
            relatedReportTargetId: targetId,
          },
          {
            status:
              current?.status === "Banned"
                ? "Banned"
                : current?.status === "Suspended"
                  ? "Suspended"
                  : "Warned",
            warningCount: nextWarnings,
          },
        ),
        previewContent: {
          ...state.previewContent,
          warningReason: cleanReason,
        },
        localPanelLogs: appendPanelLog(
          state.localPanelLogs,
          targetId,
          adminName,
          "Warned user",
          cleanReason,
        ),
      };
    }),

  removeReportedContent: (targetId, creatorId, adminName) =>
    set((state) => ({
      removedContentIds: {
        ...state.removedContentIds,
        [targetId]: true,
      },
      reports: state.reports.map((r) =>
        r.targetId === targetId ? { ...r, status: "Actioned" } : r,
      ),
      creators: appendCreatorAction(
        state.creators,
        creatorId,
        {
          id: `act-${Date.now()}`,
          actionType: "Removed content",
          reason: "Removed reported content from community feed.",
          adminName,
          timeLabel: formatNowTimestamp(),
          relatedReportTargetId: targetId,
        },
        {},
      ),
      localPanelLogs: appendPanelLog(
        state.localPanelLogs,
        targetId,
        adminName,
        "Removed content",
        "Hidden from public feeds and discussions.",
      ),
    })),

  suspendCreator: (targetId, creatorId, duration, reason, adminName) =>
    set((state) => {
      const endDate = computeSuspensionEndDate(duration);
      const cleanReason =
        reason.trim() ||
        `Temporary ${duration} suspension for guideline review.`;

      return {
        reports: state.reports.map((r) =>
          r.targetId === targetId ? { ...r, status: "Actioned" } : r,
        ),
        creators: appendCreatorAction(
          state.creators,
          creatorId,
          {
            id: `act-${Date.now()}`,
            actionType: "Suspended",
            reason: cleanReason,
            adminName,
            timeLabel: formatNowTimestamp(),
            durationLabel: duration,
            relatedReportTargetId: targetId,
          },
          {
            status: "Suspended",
            suspensionEndDate: endDate,
            suspensionReason: cleanReason,
          },
        ),
        previewContent: {
          ...state.previewContent,
          suspendedEndDate: endDate,
          suspendedReason: cleanReason,
        },
        localPanelLogs: appendPanelLog(
          state.localPanelLogs,
          targetId,
          adminName,
          `Suspended user (${duration})`,
          `${cleanReason} · Ends ${endDate}`,
        ),
      };
    }),

  banCreator: (targetId, creatorId, reason, adminName) =>
    set((state) => {
      const cleanReason =
        reason.trim() ||
        "Account closed for severe or repeated policy violations.";

      return {
        reports: state.reports.map((r) =>
          r.targetId === targetId ? { ...r, status: "Actioned" } : r,
        ),
        creators: appendCreatorAction(
          state.creators,
          creatorId,
          {
            id: `act-${Date.now()}`,
            actionType: "Banned",
            reason: cleanReason,
            adminName,
            timeLabel: formatNowTimestamp(),
            relatedReportTargetId: targetId,
          },
          {
            status: "Banned",
            banReason: cleanReason,
          },
        ),
        previewContent: {
          ...state.previewContent,
          closedReason: cleanReason,
        },
        localPanelLogs: appendPanelLog(
          state.localPanelLogs,
          targetId,
          adminName,
          "Banned user",
          cleanReason,
        ),
      };
    }),

  selectAppeal: (selectedAppealId) => set({ selectedAppealId }),

  claimAppeal: (appealId, admin = CURRENT_MODERATION_ADMIN) =>
    set((state) => ({
      appeals: state.appeals.map((appeal) =>
        appeal.id === appealId && !appeal.assignedTo
          ? { ...appeal, assignedTo: admin }
          : appeal,
      ),
    })),

  releaseAppeal: (appealId, adminId = CURRENT_MODERATION_ADMIN.id) =>
    set((state) => ({
      appeals: state.appeals.map((appeal) =>
        appeal.id === appealId && appeal.assignedTo?.id === adminId
          ? { ...appeal, assignedTo: null }
          : appeal,
      ),
    })),

  upholdAppeal: (appealId, adminName, note) =>
    set((state) => {
      const targetAppeal = state.appeals.find((a) => a.id === appealId);
      if (!targetAppeal) return state;

      const cleanNote =
        note?.trim() ||
        `Appeal for ${targetAppeal.actionAppealed.toLowerCase()} was upheld after review.`;

      return {
        appeals: state.appeals.map((a) =>
          a.id === appealId
            ? {
                ...a,
                status: "Upheld",
                decisionNote: cleanNote,
              }
            : a,
        ),
        creators: appendCreatorAction(
          state.creators,
          targetAppeal.creatorId,
          {
            id: `act-${Date.now()}`,
            actionType: "Appeal",
            reason: `${targetAppeal.actionAppealed} upheld on appeal: ${cleanNote}`,
            adminName,
            timeLabel: formatNowTimestamp(),
            relatedReportTargetId: targetAppeal.originalReportTargetId,
          },
          {},
        ),
      };
    }),

  overturnAppeal: (appealId, adminName, note) =>
    set((state) => {
      const targetAppeal = state.appeals.find((a) => a.id === appealId);
      if (!targetAppeal) return state;

      const currentCreator = state.creators[targetAppeal.creatorId];
      const nextWarnings =
        targetAppeal.actionAppealed === "Warning"
          ? Math.max(0, (currentCreator?.warningCount ?? 1) - 1)
          : (currentCreator?.warningCount ?? 0);

      const cleanNote =
        note?.trim() ||
        `${targetAppeal.actionAppealed} overturned on appeal and account standing restored.`;

      return {
        appeals: state.appeals.map((a) =>
          a.id === appealId
            ? {
                ...a,
                status: "Overturned",
                decisionNote: cleanNote,
              }
            : a,
        ),
        creators: appendCreatorAction(
          state.creators,
          targetAppeal.creatorId,
          {
            id: `act-${Date.now()}`,
            actionType: "Reinstated",
            reason: cleanNote,
            adminName,
            timeLabel: formatNowTimestamp(),
            relatedReportTargetId: targetAppeal.originalReportTargetId,
          },
          {
            status: "Active",
            warningCount: nextWarnings,
            suspensionEndDate: undefined,
            suspensionReason: undefined,
            banReason: undefined,
          },
        ),
      };
    }),

  requestMoreAppealInfo: (appealId, adminName, note) =>
    set((state) => {
      const targetAppeal = state.appeals.find((a) => a.id === appealId);
      if (!targetAppeal) return state;

      const cleanNote =
        note.trim() ||
        "Please reply with additional context or screenshots to help us review your appeal.";

      return {
        appeals: state.appeals.map((a) =>
          a.id === appealId
            ? {
                ...a,
                status: "Awaiting reply",
                infoRequestNote: cleanNote,
              }
            : a,
        ),
        creators: appendCreatorAction(
          state.creators,
          targetAppeal.creatorId,
          {
            id: `act-${Date.now()}`,
            actionType: "Appeal",
            reason: `Requested more info on appeal: ${cleanNote}`,
            adminName,
            timeLabel: formatNowTimestamp(),
            relatedReportTargetId: targetAppeal.originalReportTargetId,
          },
          {},
        ),
      };
    }),

  openCreatorPanel: (selectedCreatorId, creatorPanelTab = "activity") =>
    set({ selectedCreatorId, creatorPanelTab }),

  closeCreatorPanel: () => set({ selectedCreatorId: null }),

  setCreatorPanelTab: (creatorPanelTab) => set({ creatorPanelTab }),

  setPreviewAccountState: (previewAccountState) =>
    set({ previewAccountState, warningDismissed: false }),

  dismissWarningPreview: () => set({ warningDismissed: true }),
}));
