import { useState } from "react";
import {
  AlertTriangle,
  Ban,
  Calendar,
  Check,
  Clock,
  Mail,
  X,
} from "lucide-react";
import { useModerationStore } from "@/store/useModerationStore";

export function AccountStatusPreviewScreens() {
  const previewAccountState = useModerationStore((s) => s.previewAccountState);
  const previewContent = useModerationStore((s) => s.previewContent);
  const warningDismissed = useModerationStore((s) => s.warningDismissed);
  const dismissWarningPreview = useModerationStore(
    (s) => s.dismissWarningPreview,
  );
  const setPreviewAccountState = useModerationStore(
    (s) => s.setPreviewAccountState,
  );

  const [copiedEmail, setCopiedEmail] = useState(false);

  if (previewAccountState === "normal") {
    return null;
  }

  /* 1. Warning notification card */
  if (previewAccountState === "warning") {
    if (warningDismissed) return null;

    return (
      <div
        role="status"
        aria-label="Community warning notification"
        className="fixed top-4 left-1/2 -translate-x-1/2 z-[66] w-[calc(100%-2rem)] max-w-[460px] rounded-[20px] bg-[#120C0E] border border-[#690719] text-[#F5F3F2] shadow-2xl p-4 space-y-3"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <span className="w-10 h-10 rounded-[12px] bg-[#2B1016] border border-[#690719] flex items-center justify-center text-[#FCA5A5] shrink-0">
              <AlertTriangle size={18} strokeWidth={2} />
            </span>
            <div className="min-w-0">
              <p className="text-[12px] font-semibold text-[#D1687A]">
                Account warning
              </p>
              <h2 className="text-[15px] font-semibold text-[#F5F3F2] leading-snug mt-0.5">
                Please follow Unmask community guidelines
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={dismissWarningPreview}
            aria-label="Dismiss warning notice"
            className="w-9 h-9 -mr-1 -mt-1 rounded-full flex items-center justify-center text-[#A8A1A2] hover:bg-[#1B1316] cursor-pointer shrink-0"
          >
            <X size={17} />
          </button>
        </div>

        <div className="rounded-[14px] bg-[#1B1316] border border-[#261C1F] px-3.5 py-2.5">
          <p className="text-[11.5px] font-semibold text-[#D1687A]">Reason</p>
          <p className="text-[13px] text-[#F5F3F2] leading-relaxed mt-0.5">
            {previewContent.warningReason}
          </p>
        </div>

        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={dismissWarningPreview}
            className="min-h-[40px] px-4 rounded-[12px] bg-[#7A0B20] hover:bg-[#8F122A] text-[#F5F3F2] text-[13px] font-semibold cursor-pointer transition-colors"
          >
            Got it
          </button>
        </div>
      </div>
    );
  }

  /* 2. Suspended screen */
  if (previewAccountState === "suspended") {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Account suspended"
        className="fixed inset-0 z-[66] bg-[#0A0607] text-[#F5F3F2] flex items-center justify-center p-4 overflow-y-auto"
      >
        <div className="w-full max-w-[440px] rounded-[22px] bg-[#120C0E] border border-[#261C1F] p-6 space-y-5">
          <div className="flex items-center gap-3">
            <span className="w-11 h-11 rounded-[14px] bg-[#271E12] border border-[#59421D] flex items-center justify-center text-[#E9C46A] shrink-0">
              <Clock size={21} strokeWidth={2} />
            </span>
            <div>
              <p className="text-[12px] font-semibold text-[#D1687A]">
                Temporary hold
              </p>
              <h1 className="text-[18px] font-semibold text-[#F5F3F2]">
                Account suspended
              </h1>
            </div>
          </div>

          <p className="text-[13px] text-[#A8A1A2] leading-relaxed">
            Posting, commenting, and messaging are paused on your account while this hold is active.
          </p>

          <div className="space-y-2.5">
            <div className="rounded-[14px] bg-[#1B1316] border border-[#261C1F] p-3.5 flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-2 text-[12.5px] text-[#A8A1A2]">
                <Calendar size={14} className="text-[#D1687A]" />
                <span>Suspension ends</span>
              </span>
              <span className="text-[13px] font-semibold text-[#F5F3F2] tabular-nums">
                {previewContent.suspendedEndDate}
              </span>
            </div>

            <div className="rounded-[14px] bg-[#1B1316] border border-[#261C1F] p-3.5 space-y-1">
              <p className="text-[12px] font-semibold text-[#D1687A]">Reason</p>
              <p className="text-[13px] text-[#F5F3F2] leading-relaxed">
                {previewContent.suspendedReason}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setPreviewAccountState("normal")}
            className="w-full min-h-[44px] rounded-[12px] border border-[#2C2023] bg-[#1B1316] hover:bg-[#241A1D] text-[#F5F3F2] text-[13px] font-semibold cursor-pointer transition-colors"
          >
            Exit preview
          </button>
        </div>
      </div>
    );
  }

  /* 3. Account closed screen */
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Account closed"
      className="fixed inset-0 z-[66] bg-[#0A0607] text-[#F5F3F2] flex items-center justify-center p-4 overflow-y-auto"
    >
      <div className="w-full max-w-[440px] rounded-[22px] bg-[#120C0E] border border-[#261C1F] p-6 space-y-5">
        <div className="flex items-center gap-3">
          <span className="w-11 h-11 rounded-[14px] bg-[#2B1016] border border-[#690719] flex items-center justify-center text-[#FCA5A5] shrink-0">
            <Ban size={21} strokeWidth={2} />
          </span>
          <div>
            <p className="text-[12px] font-semibold text-[#D1687A]">
              Account notice
            </p>
            <h1 className="text-[18px] font-semibold text-[#F5F3F2]">
              Account closed
            </h1>
          </div>
        </div>

        <p className="text-[13px] text-[#A8A1A2] leading-relaxed">
          This Unmask account has been closed and can no longer post, comment, or join Circles.
        </p>

        <div className="space-y-2.5">
          <div className="rounded-[14px] bg-[#1B1316] border border-[#261C1F] p-3.5 space-y-1">
            <p className="text-[12px] font-semibold text-[#D1687A]">Reason</p>
            <p className="text-[13px] text-[#F5F3F2] leading-relaxed">
              {previewContent.closedReason}
            </p>
          </div>

          <div className="rounded-[14px] bg-[#1B1316] border border-[#261C1F] p-3.5 space-y-2">
            <p className="text-[12px] font-semibold text-[#D1687A]">
              Think this was a mistake?
            </p>
            <p className="text-[12.5px] text-[#A8A1A2] leading-snug">
              You can contact our safety team to appeal this decision:
            </p>
            <div className="flex items-center justify-between gap-2 pt-0.5">
              <span className="inline-flex items-center gap-2 text-[13px] font-semibold text-[#F5F3F2] truncate">
                <Mail size={14} className="text-[#D1687A] shrink-0" />
                <span className="truncate">{previewContent.appealContact}</span>
              </span>
              <button
                type="button"
                onClick={() => {
                  if (navigator.clipboard?.writeText) {
                    void navigator.clipboard.writeText(
                      previewContent.appealContact,
                    );
                  }
                  setCopiedEmail(true);
                  window.setTimeout(() => setCopiedEmail(false), 1800);
                }}
                className="min-h-[34px] px-3 rounded-[10px] bg-[#7A0B20] hover:bg-[#8F122A] text-[#F5F3F2] text-[12px] font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
              >
                {copiedEmail ? <Check size={13} /> : null}
                <span>{copiedEmail ? "Copied" : "Copy email"}</span>
              </button>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setPreviewAccountState("normal")}
          className="w-full min-h-[44px] rounded-[12px] border border-[#2C2023] bg-[#1B1316] hover:bg-[#241A1D] text-[#F5F3F2] text-[13px] font-semibold cursor-pointer transition-colors"
        >
          Exit preview
        </button>
      </div>
    </div>
  );
}
