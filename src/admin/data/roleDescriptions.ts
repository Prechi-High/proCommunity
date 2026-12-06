import type { RoleDescriptionItem } from "@/admin/types/settings";

export const ROLE_DESCRIPTIONS: RoleDescriptionItem[] = [
  {
    role: "Owner",
    summary:
      "Full workspace access, including team invitations, safety rules, and permanent account closures.",
    permissions: ["Manage team & roles", "Edit safety rules", "Ban accounts"],
  },
  {
    role: "Moderator",
    summary:
      "Reviews flagged videos and comments, issues warnings, removes content, and applies suspensions.",
    permissions: ["Review reports", "Remove content", "Suspend users"],
  },
  {
    role: "Brand Manager",
    summary:
      "Approves official brand partners, manages Brand Muse links, and monitors active campaigns.",
    permissions: ["Approve brands", "Manage campaigns", "View creators"],
  },
  {
    role: "Viewer",
    summary:
      "Read-only access to Overview insights, community activity charts, and moderation logs.",
    permissions: ["View analytics", "Read audit log", "No edit access"],
  },
];
