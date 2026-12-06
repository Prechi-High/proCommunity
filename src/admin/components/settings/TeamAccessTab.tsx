import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  AlertTriangle,
  Check,
  MoreHorizontal,
  Shield,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { AdminDataTable, type AdminTableColumn } from "@/admin/components/AdminDataTable";
import { ROLE_DESCRIPTIONS } from "@/admin/data/roleDescriptions";
import { useAdminSettingsStore } from "@/admin/store/useAdminSettingsStore";
import type { TeamMember, TeamRole } from "@/admin/types/settings";

const ALL_ROLES: TeamRole[] = ["Owner", "Moderator", "Brand Manager", "Viewer"];

function getRoleBadgeClass(role: TeamRole): string {
  switch (role) {
    case "Owner":
      return "bg-[#2B1016] text-[#FCA5A5] border-[#690719]";
    case "Moderator":
      return "bg-[#1B1316] text-[#D1687A] border-[#3A2227]";
    case "Brand Manager":
      return "bg-[#1B1316] text-[#F5F3F2] border-[#261C1F]";
    case "Viewer":
      return "bg-[#0A0607] text-[#A8A1A2] border-[#261C1F]";
  }
}

function getStatusBadgeClass(status: TeamMember["status"]): string {
  if (status === "Active") {
    return "bg-[#12261C] text-[#86EFAC] border-[#1F4D36]";
  }
  return "bg-[#271E12] text-[#E9C46A] border-[#59421D]";
}

export function TeamAccessTab() {
  const teamMembers = useAdminSettingsStore((s) => s.teamMembers);
  const addMemberModalOpen = useAdminSettingsStore((s) => s.addMemberModalOpen);
  const setAddMemberModalOpen = useAdminSettingsStore(
    (s) => s.setAddMemberModalOpen,
  );
  const addTeamMember = useAdminSettingsStore((s) => s.addTeamMember);
  const updateTeamMemberRole = useAdminSettingsStore(
    (s) => s.updateTeamMemberRole,
  );
  const removeTeamMember = useAdminSettingsStore((s) => s.removeTeamMember);

  const [openMenuMemberId, setOpenMenuMemberId] = useState<string | null>(null);
  const [ownerRemoveTarget, setOwnerRemoveTarget] = useState<TeamMember | null>(
    null,
  );
  const [nameDraft, setNameDraft] = useState("");
  const [emailDraft, setEmailDraft] = useState("");
  const [roleDraft, setRoleDraft] = useState<TeamRole>("Moderator");
  const menuContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!openMenuMemberId) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!menuContainerRef.current?.contains(e.target as Node)) {
        setOpenMenuMemberId(null);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenMenuMemberId(null);
    };
    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [openMenuMemberId]);

  useEffect(() => {
    if (!addMemberModalOpen) {
      setNameDraft("");
      setEmailDraft("");
      setRoleDraft("Moderator");
    }
  }, [addMemberModalOpen]);

  const ownerCount = teamMembers.filter((m) => m.role === "Owner").length;

  const handleInviteSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!nameDraft.trim() || !emailDraft.trim()) return;
    addTeamMember({
      name: nameDraft,
      email: emailDraft,
      role: roleDraft,
    });
  };

  const handleRequestRemove = (member: TeamMember) => {
    setOpenMenuMemberId(null);
    if (member.role === "Owner") {
      setOwnerRemoveTarget(member);
      return;
    }
    removeTeamMember(member.id);
  };

  const columns: AdminTableColumn<TeamMember>[] = [
    {
      key: "name",
      label: "Team member",
      render: (member) => (
        <div className="flex items-center gap-2.5 min-w-[180px]">
          <span className="w-8 h-8 rounded-full bg-[#1B1316] border border-[#261C1F] flex items-center justify-center text-[11px] font-semibold text-[#D1687A] shrink-0">
            {member.avatarInitials}
          </span>
          <span className="text-[13.5px] font-semibold text-[#F5F3F2] truncate">
            {member.name}
          </span>
        </div>
      ),
    },
    {
      key: "email",
      label: "Email",
      render: (member) => (
        <span className="text-[12.5px] text-[#A8A1A2] whitespace-nowrap">
          {member.email}
        </span>
      ),
    },
    {
      key: "role",
      label: "Role",
      render: (member) => (
        <span
          className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-[11.5px] font-semibold whitespace-nowrap ${getRoleBadgeClass(
            member.role,
          )}`}
        >
          {member.role}
        </span>
      ),
    },
    {
      key: "status",
      label: "Status",
      render: (member) => (
        <span
          className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-[11.5px] font-semibold whitespace-nowrap ${getStatusBadgeClass(
            member.status,
          )}`}
        >
          {member.status}
        </span>
      ),
    },
    {
      key: "lastActive",
      label: "Last active",
      render: (member) => (
        <span className="text-[12.5px] text-[#A8A1A2] whitespace-nowrap tabular-nums">
          {member.lastActive}
        </span>
      ),
    },
    {
      key: "actions",
      label: "Actions",
      align: "right",
      render: (member) => {
        const isOpen = openMenuMemberId === member.id;
        const isOnlyOwner = member.role === "Owner" && ownerCount <= 1;

        return (
          <div className="relative inline-flex justify-end">
            <button
              type="button"
              aria-label={`Manage ${member.name}`}
              aria-expanded={isOpen}
              onClick={(e) => {
                e.stopPropagation();
                setOpenMenuMemberId((prev) =>
                  prev === member.id ? null : member.id,
                );
              }}
              className="w-8 h-8 rounded-[10px] inline-flex items-center justify-center text-[#A8A1A2] hover:text-[#F5F3F2] hover:bg-[#1B1316] cursor-pointer"
            >
              <MoreHorizontal size={16} />
            </button>

            {isOpen ? (
              <div
                role="menu"
                aria-label={`Actions for ${member.name}`}
                onClick={(e) => e.stopPropagation()}
                className="absolute right-0 top-[calc(100%+4px)] z-30 w-52 rounded-[14px] bg-[#120C0E] border border-[#261C1F] shadow-2xl py-1.5 text-left"
              >
                <p className="px-3 py-1 text-[11px] font-semibold text-[#A8A1A2]">
                  Change role
                </p>
                {ALL_ROLES.map((roleOption) => {
                  const selected = member.role === roleOption;
                  return (
                    <button
                      key={roleOption}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        updateTeamMemberRole(member.id, roleOption);
                        setOpenMenuMemberId(null);
                      }}
                      className="w-full px-3 py-1.5 text-[12.5px] text-[#F5F3F2] hover:bg-[#1B1316] flex items-center justify-between gap-2 cursor-pointer"
                    >
                      <span>{roleOption}</span>
                      {selected ? (
                        <Check size={13} className="text-[#D1687A]" />
                      ) : null}
                    </button>
                  );
                })}

                <div className="my-1 border-t border-[#261C1F]" />

                <button
                  type="button"
                  role="menuitem"
                  disabled={isOnlyOwner}
                  onClick={() => handleRequestRemove(member)}
                  title={
                    isOnlyOwner
                      ? "At least one Owner is required"
                      : undefined
                  }
                  className={`w-full px-3 py-1.5 text-[12.5px] font-medium flex items-center gap-2 ${
                    isOnlyOwner
                      ? "text-[#8E8788] cursor-not-allowed"
                      : "text-[#FCA5A5] hover:bg-[#2B1016] cursor-pointer"
                  }`}
                >
                  <Trash2 size={13} />
                  <span>
                    {isOnlyOwner ? "Only Owner remaining" : "Remove member"}
                  </span>
                </button>
              </div>
            ) : null}
          </div>
        );
      },
    },
  ];

  return (
    <div ref={menuContainerRef} className="space-y-4">
      {/* Role Descriptions Panel */}
      <section
        aria-label="Role permissions overview"
        className="bg-[#120C0E] rounded-[20px] border border-[#261C1F] p-4"
      >
        <div className="flex items-center justify-between gap-3 mb-3">
          <div className="flex items-center gap-2">
            <Shield size={15} className="text-[#D1687A]" />
            <h2 className="text-[14px] font-semibold text-[#F5F3F2]">
              Role permissions
            </h2>
          </div>
          <span className="text-[12px] text-[#A8A1A2] tabular-nums">
            {teamMembers.length}{" "}
            {teamMembers.length === 1 ? "member" : "members"}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2.5">
          {ROLE_DESCRIPTIONS.map((item) => (
            <div
              key={item.role}
              className="rounded-[14px] bg-[#1B1316] border border-[#261C1F] p-3 space-y-1.5"
            >
              <span
                className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[11px] font-semibold ${getRoleBadgeClass(
                  item.role,
                )}`}
              >
                {item.role}
              </span>
              <p className="text-[12px] text-[#A8A1A2] leading-relaxed">
                {item.summary}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Team Members Table */}
      <AdminDataTable
        rows={teamMembers}
        columns={columns}
        getRowKey={(m) => m.id}
        emptyIcon={Users}
        emptyTitle="No team members yet"
        emptyDescription="Use Add team member to invite moderators, brand managers, or workspace viewers."
      />

      {/* Add Team Member Modal */}
      {addMemberModalOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Add team member"
          onClick={() => setAddMemberModalOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-black/70 backdrop-blur-[2px]"
          />
          <form
            onSubmit={handleInviteSubmit}
            onClick={(e) => e.stopPropagation()}
            className="relative z-10 w-full max-w-[440px] rounded-[20px] bg-[#120C0E] border border-[#261C1F] text-[#F5F3F2] shadow-2xl overflow-hidden"
          >
            <header className="px-5 py-4 border-b border-[#261C1F] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-[10px] bg-[#1B1316] border border-[#261C1F] flex items-center justify-center text-[#D1687A]">
                  <UserPlus size={15} />
                </span>
                <div>
                  <h2 className="text-[15px] font-semibold text-[#F5F3F2]">
                    Add team member
                  </h2>
                  <p className="text-[11.5px] text-[#A8A1A2]">
                    Send a workspace invite with role permissions.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAddMemberModalOpen(false)}
                aria-label="Close modal"
                className="w-8 h-8 rounded-[10px] flex items-center justify-center text-[#A8A1A2] hover:bg-[#1B1316] cursor-pointer"
              >
                <X size={16} />
              </button>
            </header>

            <div className="p-5 space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="invite-name"
                  className="block text-[12px] font-semibold text-[#F5F3F2]"
                >
                  Full name
                </label>
                <input
                  id="invite-name"
                  type="text"
                  required
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  placeholder="e.g. Jordan Patel"
                  className="w-full h-10 rounded-[12px] bg-[#0A0607] border border-[#261C1F] px-3.5 text-[13px] text-[#F5F3F2] placeholder:text-[#8E8788] focus:outline-none focus:border-[#7A0B20]"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="invite-email"
                  className="block text-[12px] font-semibold text-[#F5F3F2]"
                >
                  Work email
                </label>
                <input
                  id="invite-email"
                  type="email"
                  required
                  value={emailDraft}
                  onChange={(e) => setEmailDraft(e.target.value)}
                  placeholder="e.g. jordan@unmask.app"
                  className="w-full h-10 rounded-[12px] bg-[#0A0607] border border-[#261C1F] px-3.5 text-[13px] text-[#F5F3F2] placeholder:text-[#8E8788] focus:outline-none focus:border-[#7A0B20]"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="invite-role"
                  className="block text-[12px] font-semibold text-[#F5F3F2]"
                >
                  Role
                </label>
                <select
                  id="invite-role"
                  value={roleDraft}
                  onChange={(e) => setRoleDraft(e.target.value as TeamRole)}
                  className="w-full h-10 rounded-[12px] bg-[#0A0607] border border-[#261C1F] px-3 text-[13px] text-[#F5F3F2] focus:outline-none focus:border-[#7A0B20]"
                >
                  {ALL_ROLES.map((roleOption) => (
                    <option key={roleOption} value={roleOption}>
                      {roleOption}
                    </option>
                  ))}
                </select>
                <p className="text-[11.5px] text-[#A8A1A2]">
                  {
                    ROLE_DESCRIPTIONS.find((r) => r.role === roleDraft)
                      ?.summary
                  }
                </p>
              </div>
            </div>

            <footer className="px-5 py-3.5 border-t border-[#261C1F] flex items-center justify-end gap-2 bg-[#0A0607]/40">
              <button
                type="button"
                onClick={() => setAddMemberModalOpen(false)}
                className="min-h-[38px] px-3.5 rounded-[10px] text-[12.5px] font-medium text-[#A8A1A2] hover:text-[#F5F3F2] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!nameDraft.trim() || !emailDraft.trim()}
                className={`min-h-[38px] px-4 rounded-[10px] text-[12.5px] font-semibold transition-colors ${
                  nameDraft.trim() && emailDraft.trim()
                    ? "bg-[#7A0B20] hover:bg-[#8F122A] text-[#F5F3F2] cursor-pointer"
                    : "bg-[#261C1F] text-[#8E8788] cursor-not-allowed"
                }`}
              >
                Send invite
              </button>
            </footer>
          </form>
        </div>
      ) : null}

      {/* Owner Removal Confirmation Modal */}
      {ownerRemoveTarget ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirm removing owner"
          onClick={() => setOwnerRemoveTarget(null)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-black/70 backdrop-blur-[2px]"
          />
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative z-10 w-full max-w-[420px] rounded-[20px] bg-[#120C0E] border border-[#690719] text-[#F5F3F2] shadow-2xl p-5 space-y-4"
          >
            <div className="flex items-start gap-3">
              <span className="w-10 h-10 rounded-[12px] bg-[#2B1016] border border-[#690719] flex items-center justify-center text-[#FCA5A5] shrink-0">
                <AlertTriangle size={18} />
              </span>
              <div className="space-y-1">
                <h2 className="text-[15px] font-semibold text-[#F5F3F2]">
                  Remove Owner {ownerRemoveTarget.name}?
                </h2>
                <p className="text-[12.5px] text-[#A8A1A2] leading-relaxed">
                  Owners have full control over team access and safety settings.
                  Please confirm you want to remove{" "}
                  <span className="text-[#F5F3F2] font-medium">
                    {ownerRemoveTarget.email}
                  </span>{" "}
                  from the workspace.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setOwnerRemoveTarget(null)}
                className="min-h-[38px] px-3.5 rounded-[10px] border border-[#261C1F] bg-[#1B1316] hover:bg-[#241A1D] text-[12.5px] font-medium text-[#F5F3F2] cursor-pointer"
              >
                Keep owner
              </button>
              <button
                type="button"
                onClick={() => {
                  removeTeamMember(ownerRemoveTarget.id);
                  setOwnerRemoveTarget(null);
                }}
                className="min-h-[38px] px-4 rounded-[10px] bg-[#B91C1C] hover:bg-[#991B1B] text-white text-[12.5px] font-semibold cursor-pointer"
              >
                Confirm removal
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
