import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  Clock,
  ExternalLink,
  History,
  MessageSquareText,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { useAdminStore } from "@/admin/store/useAdminStore";
import { useModerationStore } from "@/store/useModerationStore";
import type {
  CreatorAccountStatus,
  ModeratedCreator,
  ModerationActionType,
} from "@/types/moderation";

interface UserActivityTimelineProps {
  creator: ModeratedCreator;
  showSummary?: boolean;
  onNavigateToReport?: () => void;
}

type TimelineFilter =
  | "All"
  | "Warned"
  | "Removed content"
  | "Suspended"
  | "Banned"
  | "Appeal"
  | "Reinstated";

const TIMELINE_FILTERS: { id: TimelineFilter; label: string }[] = [
  { id: "All", label: "All" },
  { id: "Warned", label: "Warnings" },
  { id: "Removed content", label: "Removed" },
  { id: "Suspended", label: "Suspensions" },
  { id: "Banned", label: "Bans" },
  { id: "Appeal", label: "Appeals" },
  { id: "Reinstated", label: "Reinstatements" },
];

function getCreatorStatusBadge(status: CreatorAccountStatus): string {
  switch (status) {
    case "Active":
      return "bg-[#12261C] text-[#86EFAC] border-[#1F4D36]";
    case "Warned":
    case "Suspended":
      return "bg-[#271E12] text-[#E9C46A] border-[#59421D]";
    case "Banned":
      return "bg-[#2B1016] text-[#FCA5A5] border-[#690719]";
  }
}

function getCreatorStatusLabel(status: CreatorAccountStatus): string {
  return status === "Banned" ? "Account closed" : status;
}

function getActionBadgeStyle(actionType: ModerationActionType): string {
  switch (actionType) {
    case "Banned":
    case "Removed content":
      return "bg-[#2B1016] text-[#FCA5A5] border-[#690719]";
    case "Warned":
    case "Suspended":
      return "bg-[#271E12] text-[#E9C46A] border-[#59421D]";
    case "Reinstated":
      return "bg-[#12261C] text-[#86EFAC] border-[#1F4D36]";
    case "Appeal":
      return "bg-[#1B1316] text-[#D1687A] border-[#3A2227]";
    case "Dismissed":
      return "bg-[#1B1316] text-[#A8A1A2] border-[#261C1F]";
  }
}

function getActionIcon(actionType: ModerationActionType) {
  switch (actionType) {
    case "Warned":
      return AlertTriangle;
    case "Removed content":
      return Trash2;
    case "Suspended":
      return Clock;
    case "Banned":
      return Ban;
    case "Appeal":
      return MessageSquareText;
    case "Reinstated":
      return RotateCcw;
    case "Dismissed":
      return CheckCircle2;
  }
}

export function UserActivityTimeline({
  creator,
  showSummary = true,
  onNavigateToReport,
}: UserActivityTimelineProps) {
  const [filter, setFilter] = useState<TimelineFilter>("All");
  const setActiveSection = useAdminStore((s) => s.setActiveSection);
  const selectReportGroup = useModerationStore((s) => s.selectReportGroup);

  const totalRemovals = useMemo(
    () =>
      creator.pastActions.filter((a) => a.actionType === "Removed content")
        .length,
    [creator.pastActions],
  );

  const filteredActions = useMemo(() => {
    if (filter === "All") return creator.pastActions;
    return creator.pastActions.filter((a) => a.actionType === filter);
  }, [creator.pastActions, filter]);

  const handleOpenReport = (targetId: string) => {
    onNavigateToReport?.();
    selectReportGroup(targetId);
    setActiveSection("reports");
  };

  return (
    <div className="space-y-4">
      {/* Top Summary */}
      {showSummary ? (
        <div className="grid grid-cols-3 gap-2.5">
          <div className="rounded-[12px] bg-[#1B1316] border border-[#261C1F] px-3 py-2.5">
            <p className="text-[11px] text-[#A8A1A2]">Total warnings</p>
            <p className="text-[15px] font-semibold text-[#F5F3F2] mt-0.5 tabular-nums">
              {creator.warningCount}
            </p>
          </div>
          <div className="rounded-[12px] bg-[#1B1316] border border-[#261C1F] px-3 py-2.5">
            <p className="text-[11px] text-[#A8A1A2]">Total removals</p>
            <p className="text-[15px] font-semibold text-[#F5F3F2] mt-0.5 tabular-nums">
              {totalRemovals}
            </p>
          </div>
          <div className="rounded-[12px] bg-[#1B1316] border border-[#261C1F] px-3 py-2.5 flex flex-col justify-between">
            <p className="text-[11px] text-[#A8A1A2]">Current status</p>
            <span
              className={`self-start mt-1 px-2 py-0.5 rounded-full border text-[11px] font-semibold whitespace-nowrap ${getCreatorStatusBadge(
                creator.status,
              )}`}
            >
              {getCreatorStatusLabel(creator.status)}
            </span>
          </div>
        </div>
      ) : null}

      {/* Filter Pills */}
      <div
        role="group"
        aria-label="Filter user activity by action type"
        className="flex flex-wrap items-center gap-1.5"
      >
        {TIMELINE_FILTERS.map((opt) => {
          const active = filter === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => setFilter(opt.id)}
              className={`min-h-[30px] px-2.5 rounded-full text-[11.5px] font-semibold transition-colors cursor-pointer ${
                active
                  ? "bg-[#7A0B20] text-[#F5F3F2]"
                  : "bg-[#1B1316] text-[#A8A1A2] hover:text-[#F5F3F2] border border-[#261C1F]"
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      {/* Timeline */}
      {filteredActions.length > 0 ? (
        <div className="relative pl-5 space-y-3 before:content-[''] before:absolute before:left-[9px] before:top-2 before:bottom-2 before:w-px before:bg-[#261C1F]">
          {filteredActions.map((entry) => {
            const Icon = getActionIcon(entry.actionType);
            return (
              <div key={entry.id} className="relative">
                <span className="absolute -left-5 top-3 w-5 h-5 rounded-full bg-[#120C0E] border border-[#261C1F] flex items-center justify-center text-[#D1687A]">
                  <Icon size={11} />
                </span>

                <div className="rounded-[14px] bg-[#1B1316] border border-[#261C1F] p-3 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`px-2 py-0.5 rounded-full border text-[11px] font-semibold ${getActionBadgeStyle(
                          entry.actionType,
                        )}`}
                      >
                        {entry.actionType}
                        {entry.durationLabel ? ` · ${entry.durationLabel}` : ""}
                      </span>
                    </div>
                    <span className="text-[11px] text-[#A8A1A2] tabular-nums">
                      {entry.timeLabel}
                    </span>
                  </div>

                  <p className="text-[12.5px] text-[#F5F3F2] leading-relaxed">
                    {entry.reason}
                  </p>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#261C1F]/80">
                    <span className="text-[11.5px] text-[#A8A1A2]">
                      {entry.actionType === "Appeal"
                        ? `By ${entry.adminName}`
                        : `Admin: ${entry.adminName}`}
                    </span>

                    {entry.relatedReportTargetId ? (
                      <button
                        type="button"
                        onClick={() =>
                          handleOpenReport(entry.relatedReportTargetId!)
                        }
                        className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[#D1687A] hover:underline cursor-pointer"
                      >
                        <span>View related report</span>
                        <ExternalLink size={11} />
                      </button>
                    ) : null}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="rounded-[14px] bg-[#1B1316] border border-[#261C1F] px-4 py-8 flex flex-col items-center text-center">
          <div className="w-9 h-9 rounded-[12px] bg-[#120C0E] border border-[#261C1F] flex items-center justify-center text-[#D1687A] mb-2">
            <History size={16} />
          </div>
          <p className="text-[13px] font-semibold text-[#F5F3F2]">
            No matching activity
          </p>
          <p className="text-[12px] text-[#A8A1A2] mt-0.5">
            No moderation events of this type have been recorded for {creator.name}.
          </p>
        </div>
      )}
    </div>
  );
}
