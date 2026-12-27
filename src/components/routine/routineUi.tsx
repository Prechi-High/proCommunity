import type { ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { loadRoutineModels } from "@/services/routineService";
import { useUnmaskStore } from "@/store/useUnmaskStore";

export async function refreshStoreRoutines() {
  const userId = useUnmaskStore.getState().profile.id;
  if (!userId) return;
  useUnmaskStore.setState({ routines: await loadRoutineModels(userId) });
}

export const primaryButton =
  "inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#690719] to-[#B0194A] text-[14px] font-semibold text-white shadow-[0_10px_24px_rgba(176,25,74,0.28)] transition-opacity hover:opacity-95 disabled:opacity-45 disabled:shadow-none";

export const secondaryButton =
  "inline-flex h-11 items-center justify-center gap-1.5 rounded-full border border-[#E8D5D8] bg-white px-4 text-[13px] font-semibold text-[#22070B] disabled:opacity-45 dark:border-[#2C2023] dark:bg-[#1B1316] dark:text-[#F5F3F2]";

export const card =
  "rounded-[22px] border border-[#EFE2E2] bg-white p-4 dark:border-[#261C1F] dark:bg-[#120C0E]";

export const muted = "text-[#6B575A] dark:text-[#A8A1A2]";

export const field =
  "h-12 w-full rounded-2xl border border-[#EFE2E2] bg-white px-4 text-[14px] text-[#22070B] focus:border-[#B0194A] focus:outline-none dark:border-[#261C1F] dark:bg-[#1B1316] dark:text-[#F5F3F2]";

export function Chip({ selected, onClick, children }: { selected?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={`min-h-[38px] shrink-0 whitespace-nowrap rounded-full px-4 text-[13px] font-semibold transition-colors ${
        selected
          ? "bg-[#690719] text-white dark:bg-[#8F122A]"
          : "bg-[#F7EFF1] text-[#6B575A] dark:bg-[#1B1316] dark:text-[#A8A1A2]"
      }`}
    >
      {children}
    </button>
  );
}

export function ProgressBar({ percent }: { percent: number }) {
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#F0DDE1] dark:bg-[#261C1F]">
      <div
        className="h-full rounded-full bg-gradient-to-r from-[#690719] to-[#D6336C] transition-all duration-300"
        style={{ width: `${Math.max(0, Math.min(100, percent))}%` }}
      />
    </div>
  );
}

export function Skeleton({ className = "h-24" }: { className?: string }) {
  return <div aria-hidden className={`animate-pulse rounded-[22px] bg-[#F4EAEC] dark:bg-[#1B1316] ${className}`} />;
}

export function ErrorNote({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex items-center justify-between gap-3 rounded-2xl bg-[#FFF1F3] px-3 py-2 text-[13px] text-[#8B1E3C] dark:bg-[#211216] dark:text-[#F0A6B8]">
      <span>{message}</span>
      {onRetry ? (
        <button type="button" onClick={onRetry} className="shrink-0 font-semibold underline">
          Retry
        </button>
      ) : null}
    </div>
  );
}

export function Empty({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return (
    <div className={`${card} py-8 text-center`}>
      <p className={`mx-auto max-w-[280px] text-[14px] ${muted}`}>{title}</p>
      {action && onAction ? (
        <button type="button" onClick={onAction} className={`${primaryButton} mt-4 max-w-[220px]`}>
          {action}
        </button>
      ) : null}
    </div>
  );
}

/** Full-screen flow surface; sits above navigation but below global sheets. */
export const circleCard = "rounded-[22px] border border-white/10 bg-white/8 p-4 text-white";
export const circleMuted = "text-white/70";
export const circlePrimary =
  "inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#E22C69] text-[14px] font-semibold text-white disabled:opacity-45";
export const circleSecondary =
  "inline-flex h-11 items-center justify-center gap-1.5 rounded-full border border-white/20 bg-white/5 px-4 text-[13px] font-semibold text-white disabled:opacity-45";

export function FlowScreen({
  title,
  onBack,
  onClose,
  footer,
  headerBelow,
  children,
  tone = "default",
}: {
  title: string;
  onBack?: () => void;
  onClose?: () => void;
  footer?: ReactNode;
  headerBelow?: ReactNode;
  children: ReactNode;
  tone?: "default" | "circle" | "sheet";
}) {
  const circle = tone === "circle";
  const sheet = tone === "sheet";
  const darkHeader = circle || sheet;
  return (
    <div role="dialog" aria-modal="true" aria-label={title} className={`fixed inset-0 z-[45] flex justify-center ${circle ? "bg-[#1C080E]" : "bg-[#2A060D]/40 backdrop-blur-sm"}`}>
      <div className={`flex h-full w-full max-w-[520px] flex-col sm:my-4 sm:h-[calc(100%-2rem)] sm:overflow-hidden sm:rounded-[28px] ${circle ? "bg-gradient-to-b from-[#1C080E] via-[#2C0B14] to-[#4E1524] text-white" : "bg-[#FFFAFB] text-[#22070B] dark:bg-[#0A0607] dark:text-[#F5F3F2]"}`}>
        <header className={`flex items-center gap-2 px-4 pb-3 pt-4 ${sheet ? "bg-[#1C080E] text-white" : ""}`}>
          {onBack || onClose ? (
            <button
              type="button"
              aria-label={onBack ? "Back" : "Close"}
              onClick={onBack ?? onClose}
              className={`flex h-10 w-10 shrink-0 items-center justify-center ${darkHeader ? "text-white" : "text-[#22070B]"}`}
            >
              <ArrowLeft size={20} />
            </button>
          ) : (
            <span className="w-10" />
          )}
          <h1 className={`flex-1 text-center text-[16px] font-bold ${sheet ? "text-white" : ""}`}>{title}</h1>
          <span className="w-10" />
        </header>
        {headerBelow ? <div className={`px-4 pb-3 ${sheet ? "bg-[#1C080E]" : ""}`}>{headerBelow}</div> : null}
        <div className={`flex-1 space-y-4 overflow-y-auto px-4 pb-6 pt-2 ${sheet ? "bg-[#FFF7F8]" : ""}`}>{children}</div>
        {footer ? <footer className={`space-y-2 border-t px-4 pb-5 pt-3 ${circle ? "border-white/10" : "border-[#F0E2E5] dark:border-[#1F1619]"}`}>{footer}</footer> : null}
      </div>
    </div>
  );
}

export function ConfirmSheet({
  title,
  body,
  children,
  onClose,
}: {
  title: string;
  body?: string;
  children: ReactNode;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/55 sm:items-center" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(event) => event.stopPropagation()}
        className="max-h-[85vh] w-full max-w-[440px] space-y-3 overflow-y-auto rounded-t-[28px] bg-white p-5 text-[#22070B] dark:bg-[#120C0E] dark:text-[#F5F3F2] sm:rounded-[28px]"
      >
        <h2 className="text-[18px] font-bold">{title}</h2>
        {body ? <p className={`text-[13px] ${muted}`}>{body}</p> : null}
        {children}
      </div>
    </div>
  );
}
