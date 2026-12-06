import { useMemo, useState } from "react";
import {
  ChevronRight,
  Flag,
  MessageCircle,
  ShieldCheck,
  UserCheck,
  Video,
  X,
} from "lucide-react";
import { AssigneeCell } from "@/admin/components/AssignmentControls";
import { ModerationReviewPanel } from "@/admin/components/ModerationReviewPanel";
import { useAdminStore } from "@/admin/store/useAdminStore";
import { CURRENT_MODERATION_ADMIN } from "@/data/moderationMockData";
import {
  groupModerationReports,
  useModerationStore,
} from "@/store/useModerationStore";
import type { ReportStatus, ReportedContentType } from "@/types/moderation";

type StatusFilter = "All" | ReportStatus;
type TypeFilter = "All" | ReportedContentType;

function getStatusBadgeClass(status: ReportStatus): string {
  switch (status) {
    case "Open":
      return "bg-[#2B1016] text-[#FCA5A5] border-[#690719]";
    case "Actioned":
      return "bg-[#12261C] text-[#86EFAC] border-[#1F4D36]";
    case "Dismissed":
      return "bg-[#1B1316] text-[#A8A1A2] border-[#261C1F]";
  }
}

export function ReportsPage() {
  const reports = useModerationStore((s) => s.reports);
  const reportAssignments = useModerationStore((s) => s.reportAssignments);
  const creators = useModerationStore((s) => s.creators);
  const removedContentIds = useModerationStore((s) => s.removedContentIds);
  const selectedGroupTargetId = useModerationStore(
    (s) => s.selectedGroupTargetId,
  );
  const selectReportGroup = useModerationStore((s) => s.selectReportGroup);
  const claimReport = useModerationStore((s) => s.claimReport);
  const releaseReport = useModerationStore((s) => s.releaseReport);

  const searchQuery = useAdminStore((s) => s.searchQuery);
  const queueHint = useAdminStore((s) => s.queueHint);
  const setActiveSection = useAdminStore((s) => s.setActiveSection);

  const [statusFilter, setStatusFilter] = useState<StatusFilter>("All");
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("All");
  const [assignedToMeOnly, setAssignedToMeOnly] = useState(false);

  const groupedReports = useMemo(
    () => groupModerationReports(reports),
    [reports],
  );

  const statusCounts = useMemo(() => {
    return {
      All: groupedReports.length,
      Open: groupedReports.filter((g) => g.status === "Open").length,
      Actioned: groupedReports.filter((g) => g.status === "Actioned").length,
      Dismissed: groupedReports.filter((g) => g.status === "Dismissed").length,
      assignedToMe: groupedReports.filter(
        (g) =>
          reportAssignments[g.targetId]?.id === CURRENT_MODERATION_ADMIN.id,
      ).length,
    };
  }, [groupedReports, reportAssignments]);

  const filteredGroups = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return groupedReports.filter((group) => {
      if (statusFilter !== "All" && group.status !== statusFilter) {
        return false;
      }
      if (typeFilter !== "All" && group.targetType !== typeFilter) {
        return false;
      }
      if (
        assignedToMeOnly &&
        reportAssignments[group.targetId]?.id !== CURRENT_MODERATION_ADMIN.id
      ) {
        return false;
      }
      if (!q) return true;
      const creatorName = creators[group.creatorId]?.name ?? "";
      return (
        group.contentPreview.toLowerCase().includes(q) ||
        group.mostCommonReason.toLowerCase().includes(q) ||
        creatorName.toLowerCase().includes(q)
      );
    });
  }, [
    groupedReports,
    statusFilter,
    typeFilter,
    assignedToMeOnly,
    reportAssignments,
    searchQuery,
    creators,
  ]);

  const selectedGroup = useMemo(
    () =>
      groupedReports.find((g) => g.targetId === selectedGroupTargetId) ?? null,
    [groupedReports, selectedGroupTargetId],
  );

  return (
    <div className="space-y-4">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-[12px] font-semibold text-[#D1687A]">
            Moderation Queue
          </p>
          <h1 className="text-[18px] font-semibold tracking-tight text-[#F5F3F2] mt-0.5">
            Reports
          </h1>
          <p className="text-[12.5px] text-[#A8A1A2] mt-0.5">
            Grouped by reported item and sorted by most reports first so urgent flags appear at the top.
          </p>
        </div>

        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#2B1016] border border-[#690719] text-[12px] font-semibold text-[#FCA5A5] self-start sm:self-auto tabular-nums">
          <Flag size={13} />
          <span>{statusCounts.Open} open</span>
        </span>
      </div>

      {/* Queue Hint Banner when opened from Overview */}
      {queueHint ? (
        <div className="bg-[#120C0E] rounded-[16px] px-4 py-3 border border-[#3A2227] flex items-center justify-between gap-3">
          <p className="text-[13px] text-[#F5F3F2]">
            Showing{" "}
            <span className="font-semibold text-[#D1687A]">{queueHint}</span>
          </p>
          <button
            type="button"
            onClick={() =>
              setActiveSection("reports", { queueHint: null, syncUrl: false })
            }
            aria-label="Dismiss queue banner"
            className="w-8 h-8 rounded-[10px] flex items-center justify-center text-[#A8A1A2] hover:bg-[#1B1316] cursor-pointer"
          >
            <X size={15} />
          </button>
        </div>
      ) : null}

      {/* Table Card */}
      <div className="bg-[#120C0E] rounded-[20px] border border-[#261C1F] overflow-hidden">
        {/* Status + Assigned to me + Type Filters */}
        <div className="px-4 py-3.5 border-b border-[#261C1F] flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <div
              role="group"
              aria-label="Filter reports by status"
              className="flex items-center gap-1.5 overflow-x-auto no-scrollbar"
            >
              {(["All", "Open", "Actioned", "Dismissed"] as const).map(
                (status) => {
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
                      {status} ({statusCounts[status]})
                    </button>
                  );
                },
              )}
            </div>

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
              <span>Assigned to me ({statusCounts.assignedToMe})</span>
            </button>
          </div>

          {/* Type Filter Pills */}
          <div
            role="group"
            aria-label="Filter reports by type"
            className="inline-flex items-center gap-1 p-1 rounded-[12px] bg-[#0A0607] border border-[#261C1F]"
          >
            {(
              [
                ["All", "All types"],
                ["comment", "Comments"],
                ["video", "Videos"],
              ] as const
            ).map(([value, label]) => {
              const active = typeFilter === value;
              return (
                <button
                  key={value}
                  type="button"
                  onClick={() => setTypeFilter(value)}
                  className={`min-h-[32px] px-3 rounded-[9px] text-[12px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? "bg-[#1B1316] text-[#F5F3F2]"
                      : "text-[#A8A1A2] hover:text-[#F5F3F2]"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Reports Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#261C1F] bg-[#0A0607]/60">
                <th
                  scope="col"
                  className="px-4 py-3 text-[12px] font-semibold text-[#A8A1A2] whitespace-nowrap"
                >
                  Reported content
                </th>
                <th
                  scope="col"
                  className="px-4 py-3 text-[12px] font-semibold text-[#A8A1A2] whitespace-nowrap"
                >
                  Most common reason
                </th>
                <th
                  scope="col"
                  className="px-4 py-3 text-[12px] font-semibold text-[#A8A1A2] whitespace-nowrap"
                >
                  Reports
                </th>
                <th
                  scope="col"
                  className="px-4 py-3 text-[12px] font-semibold text-[#A8A1A2] whitespace-nowrap"
                >
                  First reported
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
              {filteredGroups.length > 0 ? (
                filteredGroups.map((group) => {
                  const creatorName =
                    creators[group.creatorId]?.name ?? "Community Member";
                  const isRemoved = Boolean(removedContentIds[group.targetId]);
                  const assignee = reportAssignments[group.targetId] ?? null;

                  return (
                    <tr
                      key={group.targetId}
                      onClick={() => selectReportGroup(group.targetId)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          selectReportGroup(group.targetId);
                        }
                      }}
                      tabIndex={0}
                      role="button"
                      className="hover:bg-[#1B1316] transition-colors cursor-pointer group"
                    >
                      <td className="px-4 py-3.5 max-w-[300px]">
                        <div className="flex items-start gap-2.5">
                          <span className="w-8 h-8 rounded-[10px] bg-[#1B1316] border border-[#261C1F] flex items-center justify-center text-[#D1687A] shrink-0 mt-0.5">
                            {group.targetType === "video" ? (
                              <Video size={15} />
                            ) : (
                              <MessageCircle size={15} />
                            )}
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-[11.5px] font-semibold text-[#D1687A]">
                                {group.targetType === "video"
                                  ? "Video"
                                  : "Comment"}
                              </span>
                              <span className="text-[11px] text-[#8E8788]">
                                ·
                              </span>
                              <span className="text-[12px] text-[#A8A1A2]">
                                {creatorName}
                              </span>
                              {isRemoved ? (
                                <span className="px-1.5 py-0.5 rounded bg-[#2B1016] text-[10px] font-semibold text-[#FCA5A5]">
                                  Removed
                                </span>
                              ) : null}
                            </div>
                            <p className="text-[13px] font-medium text-[#F5F3F2] line-clamp-2 mt-0.5">
                              {group.contentPreview}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span className="text-[12.5px] font-medium text-[#F5F3F2]">
                          {group.mostCommonReason}
                        </span>
                      </td>

                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#1B1316] border border-[#261C1F] text-[12px] font-semibold text-[#F5F3F2] tabular-nums">
                          {group.totalReports}{" "}
                          {group.totalReports === 1 ? "report" : "reports"}
                        </span>
                      </td>

                      <td className="px-4 py-3.5 whitespace-nowrap text-[12.5px] text-[#A8A1A2] tabular-nums">
                        {group.firstReportLabel}
                      </td>

                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <AssigneeCell
                          assignedTo={assignee}
                          onClaim={() => claimReport(group.targetId)}
                          onRelease={() => releaseReport(group.targetId)}
                        />
                      </td>

                      <td className="px-4 py-3.5 whitespace-nowrap text-right">
                        <span className="inline-flex items-center gap-2 justify-end">
                          <span
                            className={`px-2.5 py-0.5 rounded-full border text-[11.5px] font-semibold ${getStatusBadgeClass(
                              group.status,
                            )}`}
                          >
                            {group.status}
                          </span>
                          <ChevronRight
                            size={15}
                            className="text-[#8E8788] group-hover:text-[#F5F3F2] transition-colors"
                          />
                        </span>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={6} className="px-6 py-14">
                    <div className="max-w-sm mx-auto flex flex-col items-center text-center">
                      <div className="w-11 h-11 rounded-[14px] bg-[#1B1316] border border-[#261C1F] flex items-center justify-center text-[#D1687A] mb-3">
                        <ShieldCheck size={20} strokeWidth={1.85} />
                      </div>
                      <h2 className="text-[15px] font-semibold text-[#F5F3F2]">
                        No matching reports
                      </h2>
                      <p className="text-[12.5px] text-[#A8A1A2] mt-1 leading-relaxed">
                        No flagged videos or comments match the current filter. Try switching status, type, or assignment filters.
                      </p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Review Slide-Over Panel */}
      <ModerationReviewPanel
        group={selectedGroup}
        onClose={() => selectReportGroup(null)}
      />
    </div>
  );
}
