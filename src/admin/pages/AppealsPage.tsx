import { useMemo, useState } from "react";
import { ChevronRight, Scale, ShieldCheck, UserCheck } from "lucide-react";
import { AppealReviewPanel } from "@/admin/components/AppealReviewPanel";
import { AssigneeCell } from "@/admin/components/AssignmentControls";
import { useAdminStore } from "@/admin/store/useAdminStore";
import { CURRENT_MODERATION_ADMIN } from "@/data/moderationMockData";
import { useModerationStore } from "@/store/useModerationStore";
import type { AppealStatus, AppealedActionKind } from "@/types/moderation";

type AppealStatusFilter = "All" | AppealStatus;
type AppealActionFilter = "All" | AppealedActionKind;

function getAppealStatusBadgeClass(status: AppealStatus): string {
  switch (status) {
    case "Pending":
      return "bg-[#271E12] text-[#E9C46A] border-[#59421D]";
    case "Awaiting reply":
      return "bg-[#1B1316] text-[#D1687A] border-[#3A2227]";
    case "Upheld":
      return "bg-[#2B1016] text-[#FCA5A5] border-[#690719]";
    case "Overturned":
      return "bg-[#12261C] text-[#86EFAC] border-[#1F4D36]";
  }
}

export function AppealsPage() {
  const appeals = useModerationStore((s) => s.appeals);
  const selectedAppealId = useModerationStore((s) => s.selectedAppealId);
  const selectAppeal = useModerationStore((s) => s.selectAppeal);
  const claimAppeal = useModerationStore((s) => s.claimAppeal);
  const releaseAppeal = useModerationStore((s) => s.releaseAppeal);
  const searchQuery = useAdminStore((s) => s.searchQuery);

  const [statusFilter, setStatusFilter] = useState<AppealStatusFilter>("All");
  const [actionFilter, setActionFilter] = useState<AppealActionFilter>("All");
  const [assignedToMeOnly, setAssignedToMeOnly] = useState(false);

  const counts = useMemo(() => {
    return {
      All: appeals.length,
      Pending: appeals.filter((a) => a.status === "Pending").length,
      "Awaiting reply": appeals.filter((a) => a.status === "Awaiting reply")
        .length,
      Upheld: appeals.filter((a) => a.status === "Upheld").length,
      Overturned: appeals.filter((a) => a.status === "Overturned").length,
      assignedToMe: appeals.filter(
        (a) => a.assignedTo?.id === CURRENT_MODERATION_ADMIN.id,
      ).length,
    };
  }, [appeals]);

  const filteredAppeals = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return appeals.filter((appeal) => {
      if (statusFilter !== "All" && appeal.status !== statusFilter) {
        return false;
      }
      if (actionFilter !== "All" && appeal.actionAppealed !== actionFilter) {
        return false;
      }
      if (
        assignedToMeOnly &&
        appeal.assignedTo?.id !== CURRENT_MODERATION_ADMIN.id
      ) {
        return false;
      }
      if (!q) return true;
      return (
        appeal.userName.toLowerCase().includes(q) ||
        appeal.userHandle.toLowerCase().includes(q) ||
        appeal.actionAppealed.toLowerCase().includes(q) ||
        appeal.appealMessage.toLowerCase().includes(q)
      );
    });
  }, [appeals, statusFilter, actionFilter, assignedToMeOnly, searchQuery]);

  const selectedAppeal = useMemo(
    () => appeals.find((a) => a.id === selectedAppealId) ?? null,
    [appeals, selectedAppealId],
  );

  return (
    <div className="space-y-4">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-[12px] font-semibold text-[#D1687A]">
            Moderation · Appeals
          </p>
          <h1 className="text-[18px] font-semibold tracking-tight text-[#F5F3F2] mt-0.5">
            Appeals
          </h1>
          <p className="text-[12.5px] text-[#A8A1A2] mt-0.5">
            Review member appeals on warnings, suspensions, and closed accounts in one queue.
          </p>
        </div>

        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#271E12] border border-[#59421D] text-[12px] font-semibold text-[#E9C46A] self-start sm:self-auto tabular-nums">
          <Scale size={13} />
          <span>{counts.Pending} pending</span>
        </span>
      </div>

      {/* Table Card */}
      <div className="bg-[#120C0E] rounded-[20px] border border-[#261C1F] overflow-hidden">
        {/* Filter Bar */}
        <div className="px-4 py-3.5 border-b border-[#261C1F] flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              ["All", "Pending", "Awaiting reply", "Upheld", "Overturned"] as const
            ).map((status) => {
              const active = statusFilter === status;
              return (
                <button
                  key={status}
                  type="button"
                  onClick={() => setStatusFilter(status)}
                  className={`min-h-[34px] px-3.5 rounded-full text-[12px] font-semibold whitespace-nowrap transition-colors cursor-pointer tabular-nums ${
                    active
                      ? "bg-[#7A0B20] text-[#F5F3F2]"
                      : "bg-[#1B1316] text-[#A8A1A2] hover:text-[#F5F3F2] border border-[#261C1F]"
                  }`}
                >
                  {status} ({counts[status]})
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => setAssignedToMeOnly((prev) => !prev)}
              aria-pressed={assignedToMeOnly}
              className={`min-h-[34px] px-3.5 rounded-full text-[12px] font-semibold whitespace-nowrap transition-colors cursor-pointer inline-flex items-center gap-1.5 tabular-nums ${
                assignedToMeOnly
                  ? "bg-[#7A0B20] text-[#F5F3F2]"
                  : "bg-[#1B1316] text-[#A8A1A2] hover:text-[#F5F3F2] border border-[#261C1F]"
              }`}
            >
              <UserCheck size={13} />
              <span>Assigned to me ({counts.assignedToMe})</span>
            </button>
          </div>

          <div
            role="group"
            aria-label="Filter appeals by action"
            className="inline-flex items-center gap-1 p-1 rounded-[12px] bg-[#0A0607] border border-[#261C1F]"
          >
            {(["All", "Warning", "Suspension", "Ban"] as const).map(
              (action) => {
                const active = actionFilter === action;
                return (
                  <button
                    key={action}
                    type="button"
                    onClick={() => setActionFilter(action)}
                    className={`min-h-[32px] px-3 rounded-[9px] text-[12px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? "bg-[#1B1316] text-[#F5F3F2]"
                        : "text-[#A8A1A2] hover:text-[#F5F3F2]"
                    }`}
                  >
                    {action === "All" ? "All actions" : action}
                  </button>
                );
              },
            )}
          </div>
        </div>

        {/* Appeals Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#261C1F] bg-[#0A0607]/60">
                <th
                  scope="col"
                  className="px-4 py-3 text-[12px] font-semibold text-[#A8A1A2] whitespace-nowrap"
                >
                  User
                </th>
                <th
                  scope="col"
                  className="px-4 py-3 text-[12px] font-semibold text-[#A8A1A2] whitespace-nowrap"
                >
                  Action appealed
                </th>
                <th
                  scope="col"
                  className="px-4 py-3 text-[12px] font-semibold text-[#A8A1A2] whitespace-nowrap"
                >
                  Action date
                </th>
                <th
                  scope="col"
                  className="px-4 py-3 text-[12px] font-semibold text-[#A8A1A2] whitespace-nowrap"
                >
                  Appeal date
                </th>
                <th
                  scope="col"
                  className="px-4 py-3 text-[12px] font-semibold text-[#A8A1A2] whitespace-nowrap"
                >
                  Assigned to
                </th>
                <th
                  scope="col"
                  className="px-4 py-3 text-[12px] font-semibold text-[#A8A1A2] whitespace-nowrap text-right"
                >
                  Status
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#261C1F] bg-[#120C0E]">
              {filteredAppeals.length > 0 ? (
                filteredAppeals.map((appeal) => (
                  <tr
                    key={appeal.id}
                    onClick={() => selectAppeal(appeal.id)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        selectAppeal(appeal.id);
                      }
                    }}
                    tabIndex={0}
                    role="button"
                    className="hover:bg-[#1B1316] transition-colors cursor-pointer group"
                  >
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <div className="flex items-center gap-2.5">
                        {appeal.userAvatar ? (
                          <img
                            src={appeal.userAvatar}
                            alt={appeal.userName}
                            className="w-8 h-8 rounded-full object-cover border border-[#261C1F] shrink-0"
                          />
                        ) : (
                          <span className="w-8 h-8 rounded-full bg-[#1B1316] border border-[#261C1F] flex items-center justify-center text-[11px] font-semibold text-[#D1687A] shrink-0">
                            {appeal.userName.slice(0, 2).toUpperCase()}
                          </span>
                        )}
                        <div className="min-w-0">
                          <p className="text-[13px] font-semibold text-[#F5F3F2] truncate">
                            {appeal.userName}
                          </p>
                          <p className="text-[11.5px] text-[#A8A1A2] truncate">
                            {appeal.userHandle}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <span className="text-[13px] font-medium text-[#F5F3F2]">
                        {appeal.actionAppealed}
                      </span>
                    </td>

                    <td className="px-4 py-3.5 whitespace-nowrap text-[12.5px] text-[#A8A1A2] tabular-nums">
                      {appeal.actionDate}
                    </td>

                    <td className="px-4 py-3.5 whitespace-nowrap text-[12.5px] text-[#A8A1A2] tabular-nums">
                      {appeal.appealDate}
                    </td>

                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <AssigneeCell
                        assignedTo={appeal.assignedTo}
                        onClaim={() => claimAppeal(appeal.id)}
                        onRelease={() => releaseAppeal(appeal.id)}
                      />
                    </td>

                    <td className="px-4 py-3.5 whitespace-nowrap text-right">
                      <span className="inline-flex items-center gap-2 justify-end">
                        <span
                          className={`px-2.5 py-0.5 rounded-full border text-[11.5px] font-semibold ${getAppealStatusBadgeClass(
                            appeal.status,
                          )}`}
                        >
                          {appeal.status}
                        </span>
                        <ChevronRight
                          size={15}
                          className="text-[#8E8788] group-hover:text-[#F5F3F2] transition-colors"
                        />
                      </span>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="px-6 py-14">
                    <div className="max-w-sm mx-auto flex flex-col items-center text-center">
                      <div className="w-11 h-11 rounded-[14px] bg-[#1B1316] border border-[#261C1F] flex items-center justify-center text-[#D1687A] mb-3">
                        <ShieldCheck size={20} strokeWidth={1.85} />
                      </div>
                      <h2 className="text-[15px] font-semibold text-[#F5F3F2]">
                        No matching appeals
                      </h2>
                      <p className="text-[12.5px] text-[#A8A1A2] mt-1 leading-relaxed">
                        No member appeals match the current filters. Try switching status or clearing Assigned to me.
                      </p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Appeal Slide-Over Review Panel */}
      <AppealReviewPanel
        appeal={selectedAppeal}
        onClose={() => selectAppeal(null)}
      />
    </div>
  );
}
