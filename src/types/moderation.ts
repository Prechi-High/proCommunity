export type ReportReason =
  | "Spam"
  | "Harassment or bullying"
  | "Misleading product claims"
  | "Nudity or sexual content"
  | "Violence or harm"
  | "Self-harm"
  | "Hate speech"
  | "Other";

export type ReportedContentType = "video" | "comment";

export type ReportStatus = "Open" | "Actioned" | "Dismissed";

export type CreatorAccountStatus =
  | "Active"
  | "Warned"
  | "Suspended"
  | "Banned";

export type SuspensionDuration = "24 hours" | "7 days" | "30 days";

export type UserModerationPreviewState =
  | "normal"
  | "warning"
  | "suspended"
  | "closed";

export interface AdminAssignee {
  id: string;
  name: string;
  initials: string;
  role: string;
}

export interface ReportTarget {
  targetId: string;
  targetType: ReportedContentType;
  creatorId: string;
  creatorName: string;
  creatorHandle: string;
  creatorAvatar?: string;
  contentPreview: string;
  fullContent: string;
  contextLabel?: string;
  mediaUrl?: string;
}

export interface UserReportEntry {
  id: string;
  targetId: string;
  targetType: ReportedContentType;
  creatorId: string;
  contentPreview: string;
  fullContent: string;
  contextLabel?: string;
  mediaUrl?: string;
  reporterId: string;
  reporterName: string;
  reason: ReportReason;
  note?: string;
  createdAt: number;
  timeLabel: string;
  status: ReportStatus;
}

export interface GroupedReportItem {
  targetId: string;
  targetType: ReportedContentType;
  creatorId: string;
  contentPreview: string;
  fullContent: string;
  contextLabel?: string;
  mediaUrl?: string;
  mostCommonReason: ReportReason;
  totalReports: number;
  firstReportAt: number;
  firstReportLabel: string;
  status: ReportStatus;
  reports: UserReportEntry[];
}

export type ModerationActionType =
  | "Dismissed"
  | "Warned"
  | "Removed content"
  | "Suspended"
  | "Banned"
  | "Appeal"
  | "Reinstated";

export interface ModerationActionRecord {
  id: string;
  actionType: ModerationActionType;
  reason: string;
  adminName: string;
  timeLabel: string;
  durationLabel?: string;
  relatedReportTargetId?: string;
}

export interface ModeratedCreator {
  id: string;
  name: string;
  handle: string;
  avatar?: string;
  specialty?: string;
  followers?: string;
  status: CreatorAccountStatus;
  warningCount: number;
  suspensionEndDate?: string;
  suspensionReason?: string;
  banReason?: string;
  pastActions: ModerationActionRecord[];
}

export type AppealedActionKind = "Warning" | "Suspension" | "Ban";

export type AppealStatus =
  | "Pending"
  | "Awaiting reply"
  | "Upheld"
  | "Overturned";

export interface ModerationAppeal {
  id: string;
  creatorId: string;
  userName: string;
  userHandle: string;
  userAvatar?: string;
  actionAppealed: AppealedActionKind;
  actionDate: string;
  appealDate: string;
  status: AppealStatus;
  appealMessage: string;
  originalReportTargetId?: string;
  originalReportSummary: string;
  originalActionReason: string;
  assignedTo: AdminAssignee | null;
  decisionNote?: string;
  infoRequestNote?: string;
}

export interface LocalPanelActivityEntry {
  id: string;
  adminName: string;
  actionLabel: string;
  detail?: string;
  timeLabel: string;
}

export interface ModerationPreviewContent {
  warningReason: string;
  suspendedEndDate: string;
  suspendedReason: string;
  closedReason: string;
  appealContact: string;
}
