import { UserCheck, UserMinus } from "lucide-react";
import { CURRENT_MODERATION_ADMIN } from "@/data/moderationMockData";
import type { AdminAssignee } from "@/types/moderation";

interface AssigneeCellProps {
  assignedTo: AdminAssignee | null;
  onClaim: () => void;
  onRelease: () => void;
}

export function AssigneeCell({
  assignedTo,
  onClaim,
  onRelease,
}: AssigneeCellProps) {
  const isCurrentAdmin = assignedTo?.id === CURRENT_MODERATION_ADMIN.id;

  if (!assignedTo) {
    return (
      <div className="flex items-center justify-between gap-2.5 min-w-[168px]">
        <span className="text-[12.5px] text-[#A8A1A2]">Unassigned</span>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onClaim();
          }}
          className="min-h-[30px] px-2.5 rounded-[9px] bg-[#7A0B20] hover:bg-[#8F122A] text-[#F5F3F2] text-[11.5px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap"
        >
          <UserCheck size={12} />
          <span>Claim</span>
        </button>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-between gap-2.5 min-w-[168px]">
      <div className="flex items-center gap-2 min-w-0">
        <span className="w-6 h-6 rounded-full bg-[#1B1316] border border-[#3A2227] flex items-center justify-center text-[10px] font-semibold text-[#D1687A] shrink-0">
          {assignedTo.initials}
        </span>
        <span className="text-[12.5px] font-medium text-[#F5F3F2] truncate">
          {assignedTo.name}
        </span>
      </div>

      {isCurrentAdmin ? (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onRelease();
          }}
          className="min-h-[28px] px-2 rounded-[8px] border border-[#261C1F] bg-[#1B1316] hover:bg-[#241A1D] text-[#A8A1A2] hover:text-[#F5F3F2] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap shrink-0"
        >
          <UserMinus size={11} />
          <span>Release</span>
        </button>
      ) : (
        <button
          type="button"
          disabled
          onClick={(e) => e.stopPropagation()}
          title={`Assigned to ${assignedTo.name}`}
          className="min-h-[28px] px-2 rounded-[8px] border border-[#261C1F] bg-[#0A0607] text-[#8E8788] text-[11px] font-semibold cursor-not-allowed whitespace-nowrap shrink-0"
        >
          Claimed
        </button>
      )}
    </div>
  );
}

interface PanelAssignmentBarProps {
  assignedTo: AdminAssignee | null;
  onClaim: () => void;
  onRelease: () => void;
}

export function PanelAssignmentBar({
  assignedTo,
  onClaim,
  onRelease,
}: PanelAssignmentBarProps) {
  const isCurrentAdmin = assignedTo?.id === CURRENT_MODERATION_ADMIN.id;

  return (
    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-[12px] bg-[#0A0607] border border-[#261C1F] px-3 py-2">
      <div className="flex items-center gap-2 min-w-0">
        {assignedTo ? (
          <>
            <span className="w-6 h-6 rounded-full bg-[#1B1316] border border-[#3A2227] flex items-center justify-center text-[10px] font-semibold text-[#D1687A] shrink-0">
              {assignedTo.initials}
            </span>
            <p className="text-[12px] text-[#A8A1A2] truncate">
              Assigned to{" "}
              <span className="font-semibold text-[#F5F3F2]">
                {assignedTo.name}
              </span>
            </p>
          </>
        ) : (
          <p className="text-[12px] text-[#A8A1A2]">
            Assigned to{" "}
            <span className="font-semibold text-[#F5F3F2]">Unassigned</span>
          </p>
        )}
      </div>

      {!assignedTo ? (
        <button
          type="button"
          onClick={onClaim}
          className="min-h-[30px] px-3 rounded-[9px] bg-[#7A0B20] hover:bg-[#8F122A] text-[#F5F3F2] text-[11.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors shrink-0"
        >
          <UserCheck size={12} />
          <span>Claim</span>
        </button>
      ) : isCurrentAdmin ? (
        <button
          type="button"
          onClick={onRelease}
          className="min-h-[30px] px-3 rounded-[9px] border border-[#2C2023] bg-[#1B1316] hover:bg-[#241A1D] text-[#F5F3F2] text-[11.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors shrink-0"
        >
          <UserMinus size={12} className="text-[#D1687A]" />
          <span>Release</span>
        </button>
      ) : (
        <button
          type="button"
          disabled
          title={`Assigned to ${assignedTo.name}`}
          className="min-h-[30px] px-3 rounded-[9px] border border-[#261C1F] bg-[#120C0E] text-[#8E8788] text-[11.5px] font-semibold cursor-not-allowed shrink-0"
        >
          Claimed
        </button>
      )}
    </div>
  );
}
