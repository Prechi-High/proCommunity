import { useEffect, useState, type FormEvent } from "react";
import { CheckCircle2, Flag, ShieldAlert, X } from "lucide-react";
import { REPORT_REASONS } from "@/data/moderationMockData";
import { useModerationStore } from "@/store/useModerationStore";
import { useUnmaskStore } from "@/store/useUnmaskStore";
import type { ReportReason } from "@/types/moderation";

export function ReportContentSheet() {
  const target = useModerationStore((s) => s.reportSheetTarget);
  const closeReportSheet = useModerationStore((s) => s.closeReportSheet);
  const submitReport = useModerationStore((s) => s.submitReport);
  const reportedByCurrentUserIds = useModerationStore(
    (s) => s.reportedByCurrentUserIds,
  );
  const profile = useUnmaskStore((s) => s.profile);

  const [selectedReason, setSelectedReason] = useState<ReportReason | null>(null);
  const [otherNote, setOtherNote] = useState("");
  const [justSubmitted, setJustSubmitted] = useState(false);

  useEffect(() => {
    setSelectedReason(null);
    setOtherNote("");
    setJustSubmitted(false);
  }, [target?.targetId]);

  useEffect(() => {
    if (!target) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeReportSheet();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [target, closeReportSheet]);

  if (!target) return null;

  const alreadyReported = Boolean(reportedByCurrentUserIds[target.targetId]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!selectedReason || alreadyReported) return;

    submitReport({
      target,
      reporterId: profile.id,
      reporterName: profile.displayName,
      reason: selectedReason,
      note: selectedReason === "Other" ? otherNote : undefined,
    });
    setJustSubmitted(true);
  };

  return (
    <div
      className="fixed inset-0 z-[65] flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Report content"
      onClick={closeReportSheet}
    >
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-black/65 backdrop-blur-[2px]"
      />

      <section
        onClick={(e) => e.stopPropagation()}
        className="unmask-sheet-slide-up relative z-10 w-full max-w-[460px] rounded-t-[24px] sm:rounded-[24px] bg-[#FFFFFF] dark:bg-[#120C0E] text-[#111111] dark:text-[#F5F3F2] border border-[#E8E7E5] dark:border-[#261C1F] shadow-2xl overflow-hidden max-h-[86dvh] flex flex-col"
      >
        {/* Drag handle on mobile */}
        <div className="sm:hidden pt-2.5 pb-1 flex justify-center shrink-0">
          <span className="w-10 h-1 rounded-full bg-[#E8E7E5] dark:bg-[#261C1F]" />
        </div>

        {/* Header */}
        <header className="px-5 py-3.5 border-b border-[#E8E7E5] dark:border-[#261C1F] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-8 h-8 rounded-[10px] bg-[#FDF2F4] dark:bg-[#1B1316] border border-[#F0D4DA] dark:border-[#261C1F] flex items-center justify-center text-[#690719] dark:text-[#D1687A] shrink-0">
              <Flag size={15} strokeWidth={2} />
            </span>
            <div className="min-w-0">
              <h2 className="text-[15px] font-bold text-[#111111] dark:text-[#F5F3F2] leading-tight">
                Report {target.targetType === "video" ? "video" : "comment"}
              </h2>
              <p className="text-[11.5px] text-[#6B6B6B] dark:text-[#A8A1A2] truncate">
                {target.creatorName} · {target.contentPreview}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={closeReportSheet}
            aria-label="Close report sheet"
            className="w-10 h-10 -mr-2 rounded-full flex items-center justify-center text-[#6B6B6B] dark:text-[#A8A1A2] hover:bg-[#F9F8F7] dark:hover:bg-[#1B1316] cursor-pointer shrink-0"
          >
            <X size={19} />
          </button>
        </header>

        {/* Body */}
        <div className="p-5 overflow-y-auto">
          {justSubmitted ? (
            <div className="py-6 flex flex-col items-center text-center space-y-3">
              <span className="w-12 h-12 rounded-full bg-[#FDF2F4] dark:bg-[#1B1316] border border-[#F0D4DA] dark:border-[#3A2227] flex items-center justify-center text-[#690719] dark:text-[#D1687A]">
                <CheckCircle2 size={24} strokeWidth={2} />
              </span>
              <div className="space-y-1 max-w-xs">
                <p className="text-[15px] font-semibold text-[#111111] dark:text-[#F5F3F2]">
                  Thanks for reporting. Our team will review this.
                </p>
                <p className="text-[12.5px] text-[#6B6B6B] dark:text-[#A8A1A2]">
                  Your report is confidential and helps keep Unmask safe and trustworthy.
                </p>
              </div>
              <button
                type="button"
                onClick={closeReportSheet}
                className="w-full min-h-[44px] mt-2 rounded-[12px] bg-[#690719] dark:bg-[#7A0B20] dark:hover:bg-[#8F122A] text-white dark:text-[#F5F3F2] text-[13px] font-semibold cursor-pointer transition-colors"
              >
                Done
              </button>
            </div>
          ) : alreadyReported ? (
            <div className="py-6 flex flex-col items-center text-center space-y-3">
              <span className="w-12 h-12 rounded-full bg-[#F9F8F7] dark:bg-[#1B1316] border border-[#E8E7E5] dark:border-[#261C1F] flex items-center justify-center text-[#690719] dark:text-[#D1687A]">
                <ShieldAlert size={22} strokeWidth={1.9} />
              </span>
              <div className="space-y-1 max-w-xs">
                <p className="text-[15px] font-semibold text-[#111111] dark:text-[#F5F3F2]">
                  You&apos;ve reported this
                </p>
                <p className="text-[12.5px] text-[#6B6B6B] dark:text-[#A8A1A2]">
                  Our moderation team already received your report and will take a look.
                </p>
              </div>
              <button
                type="button"
                onClick={closeReportSheet}
                className="w-full min-h-[44px] mt-2 rounded-[12px] border border-[#E8E7E5] dark:border-[#2C2023] bg-[#F9F8F7] dark:bg-[#1B1316] text-[#111111] dark:text-[#F5F3F2] text-[13px] font-semibold cursor-pointer transition-colors hover:bg-[#F3ECEE] dark:hover:bg-[#241A1D]"
              >
                Close
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1">
                <p className="text-[13px] font-semibold text-[#111111] dark:text-[#F5F3F2]">
                  Why are you reporting this?
                </p>
                <p className="text-[12px] text-[#6B6B6B] dark:text-[#A8A1A2]">
                  Choose the closest match so our team can review it faster.
                </p>
              </div>

              <div className="space-y-1.5">
                {REPORT_REASONS.map((reason) => {
                  const selected = selectedReason === reason;
                  return (
                    <button
                      key={reason}
                      type="button"
                      onClick={() => setSelectedReason(reason)}
                      aria-pressed={selected}
                      className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-[12px] border text-left text-[13.5px] font-medium flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                        selected
                          ? "bg-[#FDF2F4] dark:bg-[#1B1316] border-[#690719] dark:border-[#7A0B20] text-[#111111] dark:text-[#F5F3F2] font-semibold"
                          : "bg-[#F9F8F7] dark:bg-[#0A0607] border-[#E8E7E5] dark:border-[#261C1F] text-[#111111] dark:text-[#F5F3F2] hover:border-[#690719]/40 dark:hover:border-[#3A2B30]"
                      }`}
                    >
                      <span>{reason}</span>
                      <span
                        className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                          selected
                            ? "border-[#690719] dark:border-[#D1687A] bg-[#690719] dark:bg-[#7A0B20]"
                            : "border-[#C7C2C3] dark:border-[#3A2B30]"
                        }`}
                      >
                        {selected ? (
                          <span className="w-1.5 h-1.5 rounded-full bg-white" />
                        ) : null}
                      </span>
                    </button>
                  );
                })}
              </div>

              {selectedReason === "Other" ? (
                <div className="space-y-1.5">
                  <label
                    htmlFor="report-other-details"
                    className="block text-[12px] font-semibold text-[#690719] dark:text-[#D1687A]"
                  >
                    Tell us more (optional)
                  </label>
                  <textarea
                    id="report-other-details"
                    rows={2}
                    maxLength={240}
                    value={otherNote}
                    onChange={(e) => setOtherNote(e.target.value)}
                    placeholder="Add a short note for the review team..."
                    className="w-full rounded-[12px] bg-[#F9F8F7] dark:bg-[#0A0607] border border-[#E8E7E5] dark:border-[#261C1F] px-3.5 py-2.5 text-[13px] text-[#111111] dark:text-[#F5F3F2] placeholder:text-[#6B6B6B] dark:placeholder:text-[#A8A1A2] focus:outline-none focus:border-[#690719] dark:focus:border-[#7A0B20] resize-none"
                  />
                </div>
              ) : null}

              <button
                type="submit"
                disabled={!selectedReason}
                className={`w-full min-h-[44px] px-4 rounded-[12px] text-[13px] font-semibold transition-colors ${
                  selectedReason
                    ? "bg-[#690719] hover:bg-[#801126] dark:bg-[#7A0B20] dark:hover:bg-[#8F122A] text-white dark:text-[#F5F3F2] cursor-pointer"
                    : "bg-[#E8E7E5] dark:bg-[#1B1316] text-[#8E8788] cursor-not-allowed"
                }`}
              >
                Submit report
              </button>
            </form>
          )}
        </div>
      </section>
    </div>
  );
}
