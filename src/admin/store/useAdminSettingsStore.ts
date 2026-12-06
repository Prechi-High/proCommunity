import { create } from "zustand";
import { ADMIN_PROFILE } from "@/admin/data/runtimeAdminConfig";
import {
  DEFAULT_NOTIFICATION_SETTINGS,
  DEFAULT_SAFETY_RULES,
  INITIAL_AUDIT_LOG,
  INITIAL_TEAM_MEMBERS,
} from "@/admin/data/runtimeSettingsConfig";
import type {
  AlertTypeId,
  AuditLogEntry,
  NotificationChannel,
  NotificationSettingsConfig,
  SafetyRulesConfig,
  SettingsTabId,
  TeamMember,
  TeamRole,
} from "@/admin/types/settings";

interface AddMemberInput {
  name: string;
  email: string;
  role: TeamRole;
}

interface AdminSettingsState {
  activeTab: SettingsTabId;
  teamMembers: TeamMember[];
  addMemberModalOpen: boolean;

  savedSafetyRules: SafetyRulesConfig;
  draftSafetyRules: SafetyRulesConfig;
  safetyRulesSavedNotice: boolean;

  notifications: NotificationSettingsConfig;

  auditLog: AuditLogEntry[];
  selectedAuditEntryId: string | null;

  setActiveTab: (tab: SettingsTabId) => void;
  setAddMemberModalOpen: (open: boolean) => void;
  addTeamMember: (input: AddMemberInput) => void;
  updateTeamMemberRole: (memberId: string, role: TeamRole) => void;
  removeTeamMember: (memberId: string) => void;

  updateDraftSafetyRules: (patch: Partial<SafetyRulesConfig>) => void;
  saveSafetyRules: () => void;

  toggleAlertEnabled: (alertId: AlertTypeId) => void;
  setAlertChannel: (alertId: AlertTypeId, channel: NotificationChannel) => void;
  toggleDailySummary: () => void;
  setDailySummaryTime: (time: string) => void;

  setSelectedAuditEntryId: (id: string | null) => void;
}

function makeInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "TM";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ""}${parts[parts.length - 1][0] ?? ""}`.toUpperCase();
}

function formatAuditTimestamp(): string {
  try {
    const now = new Date();
    const datePart = now.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
    const timePart = now.toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
    });
    return `${datePart} · ${timePart}`;
  } catch {
    return "Just now";
  }
}

export const useAdminSettingsStore = create<AdminSettingsState>((set) => ({
  activeTab: "team",
  teamMembers: INITIAL_TEAM_MEMBERS,
  addMemberModalOpen: false,

  savedSafetyRules: DEFAULT_SAFETY_RULES,
  draftSafetyRules: DEFAULT_SAFETY_RULES,
  safetyRulesSavedNotice: false,

  notifications: DEFAULT_NOTIFICATION_SETTINGS,

  auditLog: INITIAL_AUDIT_LOG,
  selectedAuditEntryId: null,

  setActiveTab: (activeTab) => set({ activeTab }),

  setAddMemberModalOpen: (addMemberModalOpen) => set({ addMemberModalOpen }),

  addTeamMember: ({ name, email, role }) =>
    set((state) => {
      const cleanName = name.trim();
      const cleanEmail = email.trim();
      if (!cleanName || !cleanEmail) return state;

      const newMember: TeamMember = {
        id: `tm-${Date.now()}`,
        name: cleanName,
        email: cleanEmail,
        role,
        status: "Invited",
        lastActive: "Invited just now",
        avatarInitials: makeInitials(cleanName),
      };

      const newAudit: AuditLogEntry = {
        id: `aud-${Date.now()}`,
        timestamp: formatAuditTimestamp(),
        daysAgo: 0,
        adminName: ADMIN_PROFILE.name,
        adminRole: "Owner",
        action: "Member added",
        target: cleanName,
        targetHandleOrMeta: `${cleanEmail} · ${role}`,
        reason: `Invited ${cleanName} as ${role} via Team access settings.`,
        details: `Sent workspace invitation to ${cleanEmail} with ${role} permissions.`,
      };

      return {
        teamMembers: [newMember, ...state.teamMembers],
        auditLog: [newAudit, ...state.auditLog],
        addMemberModalOpen: false,
      };
    }),

  updateTeamMemberRole: (memberId, role) =>
    set((state) => {
      const existing = state.teamMembers.find((m) => m.id === memberId);
      if (!existing || existing.role === role) return state;

      const newAudit: AuditLogEntry = {
        id: `aud-${Date.now()}`,
        timestamp: formatAuditTimestamp(),
        daysAgo: 0,
        adminName: ADMIN_PROFILE.name,
        adminRole: "Owner",
        action: "Role changed",
        target: existing.name,
        targetHandleOrMeta: `${existing.role} → ${role}`,
        reason: `Updated ${existing.name}'s access role from ${existing.role} to ${role}.`,
        details: `Changed workspace permissions for ${existing.email} from ${existing.role} to ${role}.`,
      };

      return {
        teamMembers: state.teamMembers.map((m) =>
          m.id === memberId ? { ...m, role } : m,
        ),
        auditLog: [newAudit, ...state.auditLog],
      };
    }),

  removeTeamMember: (memberId) =>
    set((state) => ({
      teamMembers: state.teamMembers.filter((m) => m.id !== memberId),
    })),

  updateDraftSafetyRules: (patch) =>
    set((state) => ({
      draftSafetyRules: {
        ...state.draftSafetyRules,
        ...patch,
      },
      safetyRulesSavedNotice: false,
    })),

  saveSafetyRules: () =>
    set((state) => ({
      savedSafetyRules: state.draftSafetyRules,
      safetyRulesSavedNotice: true,
    })),

  toggleAlertEnabled: (alertId) =>
    set((state) => ({
      notifications: {
        ...state.notifications,
        alerts: state.notifications.alerts.map((alert) =>
          alert.id === alertId ? { ...alert, enabled: !alert.enabled } : alert,
        ),
      },
    })),

  setAlertChannel: (alertId, channel) =>
    set((state) => ({
      notifications: {
        ...state.notifications,
        alerts: state.notifications.alerts.map((alert) =>
          alert.id === alertId ? { ...alert, channel } : alert,
        ),
      },
    })),

  toggleDailySummary: () =>
    set((state) => ({
      notifications: {
        ...state.notifications,
        dailySummaryEnabled: !state.notifications.dailySummaryEnabled,
      },
    })),

  setDailySummaryTime: (dailySummaryTime) =>
    set((state) => ({
      notifications: {
        ...state.notifications,
        dailySummaryTime,
      },
    })),

  setSelectedAuditEntryId: (selectedAuditEntryId) =>
    set({ selectedAuditEntryId }),
}));
