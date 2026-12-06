export type TeamRole = "Owner" | "Moderator" | "Brand Manager" | "Viewer";

export type TeamMemberStatus = "Active" | "Invited";

export interface TeamMember {
  id: string;
  name: string;
  email: string;
  role: TeamRole;
  status: TeamMemberStatus;
  lastActive: string;
  avatarInitials: string;
}

export interface RoleDescriptionItem {
  role: TeamRole;
  summary: string;
  permissions: string[];
}

export type DefaultSuspensionLength = "24 hours" | "7 days" | "30 days";

export interface SafetyRulesConfig {
  reportThreshold: number;
  autoHideThreshold: number;
  defaultSuspensionLength: DefaultSuspensionLength;
  warningsBeforeSuspension: number;
}

export type AlertTypeId =
  | "flagged_content"
  | "creator_applications"
  | "brand_approvals"
  | "suspension_appeals";

export type NotificationChannel = "In-app" | "Email" | "Both";

export interface AdminAlertPreference {
  id: AlertTypeId;
  label: string;
  description: string;
  enabled: boolean;
  channel: NotificationChannel;
}

export interface NotificationSettingsConfig {
  alerts: AdminAlertPreference[];
  dailySummaryEnabled: boolean;
  dailySummaryTime: string;
}

export type AuditActionType =
  | "Warned"
  | "Removed content"
  | "Suspended"
  | "Banned"
  | "Dismissed report"
  | "Role changed"
  | "Member added";

export type AuditDateRange = "all" | "today" | "7d" | "30d";

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  daysAgo: number;
  adminName: string;
  adminRole: TeamRole;
  action: AuditActionType;
  target: string;
  targetHandleOrMeta: string;
  reason: string;
  details: string;
}

export type SettingsTabId =
  | "team"
  | "safety"
  | "notifications"
  | "audit";
