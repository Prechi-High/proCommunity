import { useEffect, useState } from "react";
import {
  CheckCircle2,
  ExternalLink,
  Flag,
  HelpCircle,
  MessageSquareText,
  RotateCcw,
  ShieldAlert,
  X,
} from "lucide-react";
import { PanelAssignmentBar } from "@/admin/components/AssignmentControls";
import { UserActivityTimeline } from "@/admin/components/UserActivityTimeline";
import { ADMIN_PROFILE } from "@/admin/data/runtimeAdminConfig";
import { useAdminStore } from "@/admin/store/useAdminStore";
import { useModerationStore } from "@/store/useModerationStore";
import type { AppealStatus, ModerationAppeal } from "@/types/moderation";

interface AppealReviewPanelProps {
  appeal: ModerationAppeal | null;
  onClose: () => void;
}

function getAppealStatusBadge(status: AppealStatus): string {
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

export function AppealReviewPanel({ appeal, onClose }: AppealReviewPanelProps) {
  const creators = useModerationStore((s) => s.creators);
  const claimAppeal = useModerationStore((s) => s.claimAppeal);
  const releaseAppeal = useModerationStore((s) => s.releaseAppeal);
  const upholdAppeal = useModerationStore((s) => s.upholdAppeal);
  const overturnAppeal = useModerationStore((s) => s.overturnAppeal);
  const requestMoreAppealInfo = useModerationStore(
    (s) => s.requestMoreAppealInfo,
  );
  const selectReportGroup = useModerationStore((s) => s.selectReportGroup);
  const setActiveSection = useAdminStore((s) => s.setActiveSection);

  const [infoDrawerOpen, setInfoDrawerOpen] = useState(false);
  const [infoNoteDraft, setInfoNoteDraft] = useState("");

  useEffect(() => {
    setInfoDrawerOpen(false);
    setInfoNoteDraft("");
  }, [appeal?.id]);

  useEffect(() => {
    if (!appeal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [appeal, onClose]);

  if (!appeal) return null;

  const creator = creators[appeal.creatorId] ?? {
    id: appeal.creatorId,
    name: appeal.userName,
    handle: appeal.userHandle,
    avatar: appeal.userAvatar,
    status: "Active" as const,
    warningCount: 0,
    pastActions: [],
  };

  const handleOpenOriginalReport = () => {
    if (!appeal.originalReportTargetId) return;
    onClose();
    selectReportGroup(appeal.originalReportTargetId);
    setActiveSection("reports");
  };

  const handleSendInfoRequest = () => {
    if (!infoNoteDraft.trim()) return;
    requestMoreAppealInfo(appeal.id, ADMIN_PROFILE.name, infoNoteDraft);
    setInfoNoteDraft("");
    setInfoDrawerOpen(false);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Review appeal"
      onClick={onClose}
      className="fixed inset-0 z-50 flex justify-end"
    >
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-black/70 backdrop-blur-[2px]"
      />

      <aside
        onClick={(e) => e.stopPropagation()}
        className="relative z-10 w-full max-w-[560px] h-full bg-[#0A0607] border-l border-[#261C1F] text-[#F5F3F2] flex flex-col overflow-hidden"
      >
        {/* Header with Assignee Name */}
        <header className="px-5 py-4 border-b border-[#261C1F] bg-[#120C0E] shrink-0">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[12px] font-semibold text-[#D1687A]">
                  Appeal review · {appeal.actionAppealed}
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full border text-[11px] font-semibold ${getAppealStatusBadge(
                    appeal.status,
                  )}`}
                >
                  {appeal.status}
                </span>
              </div>
              <h2 className="text-[16px] font-semibold text-[#F5F3F2] truncate mt-1">
                {appeal.userName}{" "}
                <span className="text-[13px] font-normal text-[#A8A1A2]">
                  {appeal.userHandle}
                </span>
              </h2>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close appeal panel"
              className="w-9 h-9 rounded-full flex items-center justify-center text-[#A8A1A2] hover:text-[#F5F3F2] hover:bg-[#1B1316] cursor-pointer shrink-0"
            >
              <X size={18} />
            </button>
          </div>

          <PanelAssignmentBar
            assignedTo={appeal.assignedTo}
            onClaim={() => claimAppeal(appeal.id)}
            onRelease={() => releaseAppeal(appeal.id)}
          />
        </header>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* 1. User's Written Appeal Message */}
          <section className="rounded-[18px] bg-[#120C0E] border border-[#261C1F] p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#D1687A]">
                <MessageSquareText size={14} />
                <span>Member appeal message</span>
              </span>
              <span className="text-[11.5px] text-[#A8A1A2] tabular-nums">
                Submitted {appeal.appealDate}
              </span>
            </div>

            <p className="text-[13.5px] leading-relaxed text-[#F5F3F2] bg-[#1B1316] border border-[#261C1F] rounded-[12px] p-3">
              &ldquo;{appeal.appealMessage}&rdquo;
            </p>

            {appeal.infoRequestNote ? (
              <div className="rounded-[12px] bg-[#1B1316] border border-[#3A2227] p-3 space-y-1">
                <p className="text-[11.5px] font-semibold text-[#D1687A]">
                  Note sent to {appeal.userName} (Awaiting reply)
                </p>
                <p className="text-[12.5px] text-[#F5F3F2]">
                  {appeal.infoRequestNote}
                </p>
              </div>
            ) : null}

            {appeal.decisionNote ? (
              <div className="rounded-[12px] bg-[#1B1316] border border-[#261C1F] p-3 space-y-1">
                <p className="text-[11.5px] font-semibold text-[#86EFAC]">
                  Recorded decision
                </p>
                <p className="text-[12.5px] text-[#A8A1A2]">
                  {appeal.decisionNote}
                </p>
              </div>
            ) : null}
          </section>

          {/* 2. Original Report & Reason */}
          <section className="rounded-[18px] bg-[#120C0E] border border-[#261C1F] p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#D1687A]">
                <Flag size={13} />
                <span>Original report &amp; reason</span>
              </span>
              <span className="text-[11.5px] text-[#A8A1A2] tabular-nums">
                Action date: {appeal.actionDate}
              </span>
            </div>

            <div className="rounded-[12px] bg-[#1B1316] border border-[#261C1F] p-3 space-y-1.5">
              <p className="text-[12.5px] font-semibold text-[#F5F3F2]">
                {appeal.originalActionReason}
              </p>
              <p className="text-[12px] text-[#A8A1A2]">
                {appeal.originalReportSummary}
              </p>
              {appeal.originalReportTargetId ? (
                <button
                  type="button"
                  onClick={handleOpenOriginalReport}
                  className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#D1687A] hover:underline pt-1 cursor-pointer"
                >
                  <span>Open original report</span>
                  <ExternalLink size={12} />
                </button>
              ) : null}
            </div>
          </section>

          {/* 3. Appeal Decision Controls */}
          <section className="rounded-[18px] bg-[#120C0E] border border-[#261C1F] p-4 space-y-3">
            <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[#D1687A]">
              <ShieldAlert size={14} />
              <span>Decision</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => upholdAppeal(appeal.id, ADMIN_PROFILE.name)}
                className="min-h-[42px] px-3 rounded-[12px] border border-[#690719] bg-[#2B1016] hover:bg-[#3A141D] text-[#FCA5A5] text-[12.5px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <CheckCircle2 size={14} />
                <span>Uphold action</span>
              </button>

              <button
                type="button"
                onClick={() => overturnAppeal(appeal.id, ADMIN_PROFILE.name)}
                className="min-h-[42px] px-3 rounded-[12px] bg-[#7A0B20] hover:bg-[#8F122A] text-[#F5F3F2] text-[12.5px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <RotateCcw size={14} />
                <span>Overturn action</span>
              </button>

              <button
                type="button"
                onClick={() => setInfoDrawerOpen((v) => !v)}
                className="min-h-[42px] px-3 rounded-[12px] border border-[#2C2023] bg-[#1B1316] hover:bg-[#241A1D] text-[#F5F3F2] text-[12.5px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <HelpCircle size={14} className="text-[#D1687A]" />
                <span>Request more info</span>
              </button>
            </div>

            {infoDrawerOpen ? (
              <div className="rounded-[14px] bg-[#1B1316] border border-[#261C1F] p-3.5 space-y-2.5">
                <label
                  htmlFor="appeal-info-note"
                  className="block text-[12px] font-semibold text-[#D1687A]"
                >
                  Message shown to {appeal.userName}
                </label>
                <textarea
                  id="appeal-info-note"
                  rows={2}
                  value={infoNoteDraft}
                  onChange={(e) => setInfoNoteDraft(e.target.value)}
                  placeholder="Ask for any context, timestamps, or screenshots needed to finish reviewing..."
                  className="w-full rounded-[10px] bg-[#0A0607] border border-[#261C1F] px-3 py-2 text-[12.5px] text-[#F5F3F2] placeholder:text-[#8E8788] focus:outline-none focus:border-[#7A0B20] resize-none"
                />
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setInfoDrawerOpen(false)}
                    className="min-h-[34px] px-3 rounded-[10px] text-[12px] font-medium text-[#A8A1A2] hover:text-[#F5F3F2] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={!infoNoteDraft.trim()}
                    onClick={handleSendInfoRequest}
                    className={`min-h-[36px] px-3.5 rounded-[10px] text-[12px] font-semibold transition-colors ${
                      infoNoteDraft.trim()
                        ? "bg-[#7A0B20] hover:bg-[#8F122A] text-[#F5F3F2] cursor-pointer"
                        : "bg-[#261C1F] text-[#8E8788] cursor-not-allowed"
                    }`}
                  >
                    Send &amp; set Awaiting reply
                  </button>
                </div>
              </div>
            ) : null}
          </section>

          {/* 4. User's Action History */}
          <section className="rounded-[18px] bg-[#120C0E] border border-[#261C1F] p-4 space-y-3">
            <p className="text-[12px] font-semibold text-[#D1687A]">
              Action history for {creator.name}
            </p>
            <UserActivityTimeline
              creator={creator}
              onNavigateToReport={onClose}
            />
          </section>
        </div>
      </aside>
    </div>
  );
}
