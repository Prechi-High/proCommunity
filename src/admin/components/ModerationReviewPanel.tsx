import { useEffect, useState } from "react";
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  Clock,
  EyeOff,
  Flag,
  History,
  MessageCircle,
  ShieldAlert,
  Trash2,
  Video,
  X,
} from "lucide-react";
import { PanelAssignmentBar } from "@/admin/components/AssignmentControls";
import { ADMIN_PROFILE } from "@/admin/data/runtimeAdminConfig";
import { useAdminStore } from "@/admin/store/useAdminStore";
import { useModerationStore } from "@/store/useModerationStore";
import type {
  CreatorAccountStatus,
  GroupedReportItem,
  SuspensionDuration,
} from "@/types/moderation";

interface ModerationReviewPanelProps {
  group: GroupedReportItem | null;
  onClose: () => void;
}

type ActiveActionDrawer = null | "warn" | "suspend" | "ban";

const SUSPENSION_DURATIONS: SuspensionDuration[] = [
  "24 hours",
  "7 days",
  "30 days",
];

function getCreatorStatusBadge(status: CreatorAccountStatus): string {
  switch (status) {
    case "Active":
      return "bg-[#12261C] text-[#86EFAC] border-[#1F4D36]";
    case "Warned":
      return "bg-[#271E12] text-[#E9C46A] border-[#59421D]";
    case "Suspended":
      return "bg-[#271E12] text-[#E9C46A] border-[#59421D]";
    case "Banned":
      return "bg-[#2B1016] text-[#FCA5A5] border-[#690719]";
  }
}

function getCreatorStatusLabel(status: CreatorAccountStatus): string {
  if (status === "Banned") return "Account closed";
  return status;
}

export function ModerationReviewPanel({
  group,
  onClose,
}: ModerationReviewPanelProps) {
  const creators = useModerationStore((s) => s.creators);
  const reportAssignments = useModerationStore((s) => s.reportAssignments);
  const removedContentIds = useModerationStore((s) => s.removedContentIds);
  const localPanelLogs = useModerationStore((s) => s.localPanelLogs);
  const claimReport = useModerationStore((s) => s.claimReport);
  const releaseReport = useModerationStore((s) => s.releaseReport);
  const openCreatorPanel = useModerationStore((s) => s.openCreatorPanel);
  const setActiveSection = useAdminStore((s) => s.setActiveSection);
  const dismissReportGroup = useModerationStore((s) => s.dismissReportGroup);
  const warnCreator = useModerationStore((s) => s.warnCreator);
  const removeReportedContent = useModerationStore(
    (s) => s.removeReportedContent,
  );
  const suspendCreator = useModerationStore((s) => s.suspendCreator);
  const banCreator = useModerationStore((s) => s.banCreator);

  const [activeAction, setActiveAction] = useState<ActiveActionDrawer>(null);
  const [warnReason, setWarnReason] = useState("");
  const [suspendDuration, setSuspendDuration] =
    useState<SuspensionDuration>("7 days");
  const [suspendReason, setSuspendReason] = useState("");
  const [banReason, setBanReason] = useState("");
  const [banSecondConfirm, setBanSecondConfirm] = useState(false);

  useEffect(() => {
    setActiveAction(null);
    setWarnReason("");
    setSuspendDuration("7 days");
    setSuspendReason("");
    setBanReason("");
    setBanSecondConfirm(false);
  }, [group?.targetId]);

  useEffect(() => {
    if (!group) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [group, onClose]);

  if (!group) return null;

  const creator = creators[group.creatorId] ?? {
    id: group.creatorId,
    name: "Community Member",
    handle: "@member",
    status: "Active" as const,
    warningCount: 0,
    pastActions: [],
  };
  const isRemoved = Boolean(removedContentIds[group.targetId]);
  const panelLogs = localPanelLogs[group.targetId] ?? [];
  const assignee = reportAssignments[group.targetId] ?? null;

  const handleConfirmWarn = () => {
    if (!warnReason.trim()) return;
    warnCreator(group.targetId, creator.id, warnReason, ADMIN_PROFILE.name);
    setWarnReason("");
    setActiveAction(null);
  };

  const handleConfirmSuspend = () => {
    suspendCreator(
      group.targetId,
      creator.id,
      suspendDuration,
      suspendReason,
      ADMIN_PROFILE.name,
    );
    setSuspendReason("");
    setActiveAction(null);
  };

  const handleBanClick = () => {
    if (!banReason.trim()) return;
    if (!banSecondConfirm) {
      setBanSecondConfirm(true);
      return;
    }
    banCreator(group.targetId, creator.id, banReason, ADMIN_PROFILE.name);
    setBanReason("");
    setBanSecondConfirm(false);
    setActiveAction(null);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Review reported content"
      onClick={onClose}
    >
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-black/70 backdrop-blur-[2px]"
      />

      <aside
        onClick={(e) => e.stopPropagation()}
        className="relative z-10 w-full max-w-[540px] h-full bg-[#0A0607] border-l border-[#261C1F] text-[#F5F3F2] flex flex-col overflow-hidden"
      >
        {/* Header */}
        <header className="px-5 py-4 border-b border-[#261C1F] bg-[#120C0E] shrink-0">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[12px] font-semibold text-[#D1687A]">
                Moderation review · {group.totalReports}{" "}
                {group.totalReports === 1 ? "report" : "reports"}
              </p>
              <h2 className="text-[16px] font-semibold text-[#F5F3F2] truncate mt-0.5">
                {group.contextLabel ||
                  (group.targetType === "video"
                    ? "Reported video"
                    : "Reported comment")}
              </h2>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close review panel"
              className="w-10 h-10 -mr-1 rounded-full flex items-center justify-center text-[#A8A1A2] hover:text-[#F5F3F2] hover:bg-[#1B1316] cursor-pointer shrink-0"
            >
              <X size={19} />
            </button>
          </div>

          <PanelAssignmentBar
            assignedTo={assignee}
            onClaim={() => claimReport(group.targetId)}
            onRelease={() => releaseReport(group.targetId)}
          />
        </header>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* 1. Full Content */}
          <section className="rounded-[18px] bg-[#120C0E] border border-[#261C1F] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#D1687A]">
                {group.targetType === "video" ? (
                  <Video size={14} />
                ) : (
                  <MessageCircle size={14} />
                )}
                <span>
                  Full {group.targetType === "video" ? "video caption" : "comment"}
                </span>
              </span>

              {isRemoved ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#2B1016] border border-[#690719] text-[11px] font-semibold text-[#FCA5A5]">
                  <EyeOff size={11} />
                  Content removed
                </span>
              ) : (
                <span className="px-2.5 py-0.5 rounded-full bg-[#1B1316] border border-[#261C1F] text-[11px] font-medium text-[#A8A1A2]">
                  Status: {group.status}
                </span>
              )}
            </div>

            {group.mediaUrl ? (
              <div className="rounded-[14px] overflow-hidden border border-[#261C1F] bg-[#1B1316] max-h-52">
                <img
                  src={group.mediaUrl}
                  alt={group.contentPreview}
                  className={`w-full h-44 object-cover ${
                    isRemoved ? "opacity-40 grayscale" : ""
                  }`}
                />
              </div>
            ) : null}

            <p className="text-[13.5px] leading-relaxed text-[#F5F3F2] bg-[#1B1316] border border-[#261C1F] rounded-[12px] p-3">
              {group.fullContent}
            </p>
          </section>

          {/* 2. Creator Info, Warning Count & Past Actions */}
          <section className="rounded-[18px] bg-[#120C0E] border border-[#261C1F] p-4 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                {creator.avatar ? (
                  <img
                    src={creator.avatar}
                    alt={creator.name}
                    className="w-11 h-11 rounded-full object-cover border border-[#261C1F] shrink-0"
                  />
                ) : (
                  <span className="w-11 h-11 rounded-full bg-[#1B1316] border border-[#261C1F] flex items-center justify-center text-[13px] font-semibold text-[#D1687A] shrink-0">
                    {creator.name.slice(0, 2).toUpperCase()}
                  </span>
                )}
                <div className="min-w-0">
                  <p className="text-[14.5px] font-semibold text-[#F5F3F2] truncate">
                    {creator.name}
                  </p>
                  <p className="text-[12px] text-[#A8A1A2] truncate">
                    {creator.handle}
                  </p>
                </div>
              </div>

              <span
                className={`px-2.5 py-0.5 rounded-full border text-[11.5px] font-semibold whitespace-nowrap ${getCreatorStatusBadge(
                  creator.status,
                )}`}
              >
                {getCreatorStatusLabel(creator.status)}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-[12px] bg-[#1B1316] border border-[#261C1F] px-3 py-2.5">
                <p className="text-[11px] text-[#A8A1A2]">Warnings on account</p>
                <p className="text-[15px] font-semibold text-[#F5F3F2] mt-0.5 tabular-nums">
                  {creator.warningCount}{" "}
                  {creator.warningCount === 1 ? "warning" : "warnings"}
                </p>
              </div>
              <div className="rounded-[12px] bg-[#1B1316] border border-[#261C1F] px-3 py-2.5">
                <p className="text-[11px] text-[#A8A1A2]">Past actions</p>
                <p className="text-[15px] font-semibold text-[#F5F3F2] mt-0.5 tabular-nums">
                  {creator.pastActions.length}
                </p>
              </div>
            </div>

            {creator.pastActions.length > 0 ? (
              <div className="space-y-2 pt-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[12px] font-semibold text-[#D1687A]">
                    Previous moderation history
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      openCreatorPanel(creator.id, "activity");
                      setActiveSection("creators");
                    }}
                    className="text-[11.5px] font-semibold text-[#D1687A] hover:underline cursor-pointer"
                  >
                    Open full Activity tab
                  </button>
                </div>
                <div className="space-y-1.5">
                  {creator.pastActions.map((act) => (
                    <div
                      key={act.id}
                      className="rounded-[12px] bg-[#1B1316] border border-[#261C1F] px-3 py-2 text-[12px]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[#F5F3F2]">
                          {act.actionType}
                          {act.durationLabel ? ` (${act.durationLabel})` : ""}
                        </span>
                        <span className="text-[11px] text-[#A8A1A2]">
                          {act.timeLabel}
                        </span>
                      </div>
                      <p className="text-[#A8A1A2] mt-0.5">{act.reason}</p>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <p className="text-[12px] text-[#A8A1A2]">
                No previous warnings or restrictions on this account.
              </p>
            )}
          </section>

          {/* 3. Individual Reports */}
          <section className="rounded-[18px] bg-[#120C0E] border border-[#261C1F] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#D1687A]">
                <Flag size={13} />
                <span>Reports ({group.reports.length})</span>
              </span>
              <span className="text-[11.5px] text-[#A8A1A2]">
                Top reason: {group.mostCommonReason}
              </span>
            </div>

            <div className="space-y-2">
              {group.reports.map((report) => (
                <div
                  key={report.id}
                  className="rounded-[12px] bg-[#1B1316] border border-[#261C1F] px-3 py-2.5 space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12.5px] font-semibold text-[#F5F3F2]">
                      {report.reason}
                    </span>
                    <span className="text-[11px] text-[#A8A1A2] tabular-nums">
                      {report.timeLabel}
                    </span>
                  </div>
                  <p className="text-[11.5px] text-[#A8A1A2]">
                    Reported by {report.reporterName}
                  </p>
                  {report.note ? (
                    <p className="text-[12.5px] text-[#F5F3F2] pt-1 border-t border-[#261C1F]">
                      &ldquo;{report.note}&rdquo;
                    </p>
                  ) : null}
                </div>
              ))}
            </div>
          </section>

          {/* 4. Moderation Actions */}
          <section className="rounded-[18px] bg-[#120C0E] border border-[#261C1F] p-4 space-y-3">
            <p className="text-[12px] font-semibold text-[#D1687A]">
              Take action
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setActiveAction(null);
                  dismissReportGroup(group.targetId, ADMIN_PROFILE.name);
                }}
                className="min-h-[42px] px-3.5 rounded-[12px] border border-[#2C2023] bg-[#1B1316] hover:bg-[#241A1D] text-[#F5F3F2] text-[12.5px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <CheckCircle2 size={15} className="text-[#A8A1A2]" />
                <span>Dismiss report</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveAction(activeAction === "warn" ? null : "warn");
                  setBanSecondConfirm(false);
                }}
                className={`min-h-[42px] px-3.5 rounded-[12px] border text-[12.5px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                  activeAction === "warn"
                    ? "bg-[#7A0B20] border-[#7A0B20] text-[#F5F3F2]"
                    : "border-[#2C2023] bg-[#1B1316] hover:bg-[#241A1D] text-[#F5F3F2]"
                }`}
              >
                <AlertTriangle size={15} className="text-[#E9C46A]" />
                <span>Warn user</span>
              </button>

              <button
                type="button"
                disabled={isRemoved}
                onClick={() => {
                  setActiveAction(null);
                  removeReportedContent(
                    group.targetId,
                    creator.id,
                    ADMIN_PROFILE.name,
                  );
                }}
                className={`min-h-[42px] px-3.5 rounded-[12px] border text-[12.5px] font-semibold inline-flex items-center justify-center gap-2 transition-colors ${
                  isRemoved
                    ? "border-[#261C1F] bg-[#120C0E] text-[#8E8788] cursor-not-allowed"
                    : "border-[#2C2023] bg-[#1B1316] hover:bg-[#241A1D] text-[#F5F3F2] cursor-pointer"
                }`}
              >
                <Trash2 size={15} className="text-[#D1687A]" />
                <span>{isRemoved ? "Content removed" : "Remove content"}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveAction(
                    activeAction === "suspend" ? null : "suspend",
                  );
                  setBanSecondConfirm(false);
                }}
                className={`min-h-[42px] px-3.5 rounded-[12px] border text-[12.5px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                  activeAction === "suspend"
                    ? "bg-[#7A0B20] border-[#7A0B20] text-[#F5F3F2]"
                    : "border-[#2C2023] bg-[#1B1316] hover:bg-[#241A1D] text-[#F5F3F2]"
                }`}
              >
                <Clock size={15} className="text-[#E9C46A]" />
                <span>Suspend user</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveAction(activeAction === "ban" ? null : "ban");
                  setBanSecondConfirm(false);
                }}
                className={`sm:col-span-2 min-h-[42px] px-3.5 rounded-[12px] border text-[12.5px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                  activeAction === "ban"
                    ? "bg-[#7A0B20] border-[#7A0B20] text-[#F5F3F2]"
                    : "border-[#690719] bg-[#2B1016] hover:bg-[#3A141D] text-[#FCA5A5]"
                }`}
              >
                <Ban size={15} />
                <span>Ban user</span>
              </button>
            </div>

            {/* Warn User Sub-Form */}
            {activeAction === "warn" ? (
              <div className="rounded-[14px] bg-[#1B1316] border border-[#261C1F] p-3.5 space-y-2.5">
                <label
                  htmlFor="warn-reason-input"
                  className="block text-[12px] font-semibold text-[#D1687A]"
                >
                  Reason for warning {creator.name}
                </label>
                <textarea
                  id="warn-reason-input"
                  rows={2}
                  value={warnReason}
                  onChange={(e) => setWarnReason(e.target.value)}
                  placeholder="Write a clear, friendly note explaining what needs to change..."
                  className="w-full rounded-[10px] bg-[#0A0607] border border-[#261C1F] px-3 py-2 text-[12.5px] text-[#F5F3F2] placeholder:text-[#A8A1A2] focus:outline-none focus:border-[#7A0B20] resize-none"
                />
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveAction(null)}
                    className="min-h-[36px] px-3 rounded-[10px] text-[12px] font-medium text-[#A8A1A2] hover:text-[#F5F3F2] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={!warnReason.trim()}
                    onClick={handleConfirmWarn}
                    className={`min-h-[38px] px-4 rounded-[10px] text-[12.5px] font-semibold transition-colors ${
                      warnReason.trim()
                        ? "bg-[#7A0B20] hover:bg-[#8F122A] text-[#F5F3F2] cursor-pointer"
                        : "bg-[#261C1F] text-[#8E8788] cursor-not-allowed"
                    }`}
                  >
                    Send warning
                  </button>
                </div>
              </div>
            ) : null}

            {/* Suspend User Sub-Form */}
            {activeAction === "suspend" ? (
              <div className="rounded-[14px] bg-[#1B1316] border border-[#261C1F] p-3.5 space-y-3">
                <div className="space-y-1.5">
                  <p className="text-[12px] font-semibold text-[#D1687A]">
                    Choose suspension length
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    {SUSPENSION_DURATIONS.map((duration) => {
                      const active = suspendDuration === duration;
                      return (
                        <button
                          key={duration}
                          type="button"
                          onClick={() => setSuspendDuration(duration)}
                          className={`min-h-[36px] px-2 rounded-[10px] border text-[12px] font-semibold cursor-pointer transition-colors ${
                            active
                              ? "bg-[#7A0B20] border-[#7A0B20] text-[#F5F3F2]"
                              : "bg-[#0A0607] border-[#261C1F] text-[#A8A1A2] hover:text-[#F5F3F2]"
                          }`}
                        >
                          {duration}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="suspend-reason-input"
                    className="block text-[12px] font-semibold text-[#A8A1A2]"
                  >
                    Reason shown to user (optional)
                  </label>
                  <input
                    id="suspend-reason-input"
                    type="text"
                    value={suspendReason}
                    onChange={(e) => setSuspendReason(e.target.value)}
                    placeholder={`e.g. Repeated spam (${suspendDuration} hold)`}
                    className="w-full h-10 rounded-[10px] bg-[#0A0607] border border-[#261C1F] px-3 text-[12.5px] text-[#F5F3F2] placeholder:text-[#A8A1A2] focus:outline-none focus:border-[#7A0B20]"
                  />
                </div>

                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveAction(null)}
                    className="min-h-[36px] px-3 rounded-[10px] text-[12px] font-medium text-[#A8A1A2] hover:text-[#F5F3F2] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmSuspend}
                    className="min-h-[38px] px-4 rounded-[10px] bg-[#7A0B20] hover:bg-[#8F122A] text-[#F5F3F2] text-[12.5px] font-semibold cursor-pointer transition-colors"
                  >
                    Suspend for {suspendDuration}
                  </button>
                </div>
              </div>
            ) : null}

            {/* Ban User Sub-Form (requires reason + second click to confirm) */}
            {activeAction === "ban" ? (
              <div className="rounded-[14px] bg-[#1B1316] border border-[#690719] p-3.5 space-y-2.5">
                <div className="flex items-center gap-2 text-[12px] font-semibold text-[#FCA5A5]">
                  <ShieldAlert size={14} />
                  <span>Close account for {creator.name}</span>
                </div>
                <textarea
                  id="ban-reason-input"
                  rows={2}
                  value={banReason}
                  onChange={(e) => {
                    setBanReason(e.target.value);
                    setBanSecondConfirm(false);
                  }}
                  placeholder="Enter the reason for closing this account..."
                  className="w-full rounded-[10px] bg-[#0A0607] border border-[#261C1F] px-3 py-2 text-[12.5px] text-[#F5F3F2] placeholder:text-[#A8A1A2] focus:outline-none focus:border-[#7A0B20] resize-none"
                />

                {banSecondConfirm ? (
                  <p className="text-[11.5px] text-[#FCA5A5]">
                    Click &ldquo;Confirm ban&rdquo; again to permanently close this account.
                  </p>
                ) : null}

                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveAction(null);
                      setBanSecondConfirm(false);
                    }}
                    className="min-h-[36px] px-3 rounded-[10px] text-[12px] font-medium text-[#A8A1A2] hover:text-[#F5F3F2] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={!banReason.trim()}
                    onClick={handleBanClick}
                    className={`min-h-[38px] px-4 rounded-[10px] text-[12.5px] font-semibold transition-colors ${
                      !banReason.trim()
                        ? "bg-[#261C1F] text-[#8E8788] cursor-not-allowed"
                        : banSecondConfirm
                          ? "bg-[#B91C1C] hover:bg-[#991B1B] text-white cursor-pointer"
                          : "bg-[#7A0B20] hover:bg-[#8F122A] text-[#F5F3F2] cursor-pointer"
                    }`}
                  >
                    {banSecondConfirm ? "Confirm ban" : "Ban user"}
                  </button>
                </div>
              </div>
            ) : null}
          </section>

          {/* 5. Local Session Activity Log (not stored permanently) */}
          <section className="rounded-[18px] bg-[#120C0E] border border-[#261C1F] p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#D1687A]">
                <History size={13} />
                <span>Session activity log</span>
              </span>
              <span className="text-[11px] text-[#A8A1A2]">Local only</span>
            </div>

            {panelLogs.length > 0 ? (
              <div className="space-y-2">
                {panelLogs.map((entry) => (
                  <div
                    key={entry.id}
                    className="rounded-[12px] bg-[#1B1316] border border-[#261C1F] px-3 py-2 text-[12px]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#F5F3F2]">
                        {entry.actionLabel}
                      </span>
                      <span className="text-[11px] text-[#A8A1A2] tabular-nums">
                        {entry.timeLabel}
                      </span>
                    </div>
                    <p className="text-[11.5px] text-[#D1687A] mt-0.5">
                      By {entry.adminName}
                    </p>
                    {entry.detail ? (
                      <p className="text-[#A8A1A2] mt-0.5">{entry.detail}</p>
                    ) : null}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-[12px] text-[#A8A1A2]">
                Actions you take during this review session will appear here with your name and timestamp.
              </p>
            )}
          </section>
        </div>
      </aside>
    </div>
  );
}
