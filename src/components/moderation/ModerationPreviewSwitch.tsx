import { useState } from "react";
import { ChevronDown, ChevronUp, Shield } from "lucide-react";
import { useModerationStore } from "@/store/useModerationStore";
import type { UserModerationPreviewState } from "@/types/moderation";

const PREVIEW_OPTIONS: {
  id: UserModerationPreviewState;
  label: string;
}[] = [
  { id: "normal", label: "Normal" },
  { id: "warning", label: "Warning" },
  { id: "suspended", label: "Suspended" },
  { id: "closed", label: "Account closed" },
];

export function ModerationPreviewSwitch() {
  const previewAccountState = useModerationStore((s) => s.previewAccountState);
  const setPreviewAccountState = useModerationStore(
    (s) => s.setPreviewAccountState,
  );
  const [expanded, setExpanded] = useState(false);

  const currentLabel =
    PREVIEW_OPTIONS.find((opt) => opt.id === previewAccountState)?.label ??
    "Normal";

  return (
    <div className="hidden md:block fixed md:bottom-24 md:right-3 lg:bottom-4 lg:right-4 z-[70]">
      {expanded ? (
        <div className="rounded-[16px] bg-[#120C0E]/95 backdrop-blur-md border border-[#261C1F] shadow-xl p-2 space-y-1.5 min-w-[176px]">
          <button
            type="button"
            onClick={() => setExpanded(false)}
            className="w-full px-2 py-1 flex items-center justify-between gap-2 text-[11px] font-semibold text-[#D1687A] cursor-pointer"
          >
            <span className="inline-flex items-center gap-1.5">
              <Shield size={12} />
              <span>Dev state preview</span>
            </span>
            <ChevronDown size={13} />
          </button>

          <div className="grid grid-cols-1 gap-1">
            {PREVIEW_OPTIONS.map((option) => {
              const active = previewAccountState === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setPreviewAccountState(option.id)}
                  className={`min-h-[34px] px-2.5 rounded-[10px] text-[12px] font-semibold text-left transition-colors cursor-pointer ${
                    active
                      ? "bg-[#7A0B20] text-[#F5F3F2]"
                      : "bg-[#1B1316] text-[#A8A1A2] hover:text-[#F5F3F2]"
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setExpanded(true)}
          aria-label="Toggle account moderation preview switch"
          className="h-9 px-3 rounded-full bg-[#120C0E]/95 backdrop-blur-md border border-[#261C1F] shadow-lg text-[11.5px] font-semibold text-[#F5F3F2] hover:border-[#3A2B30] inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Shield size={13} className="text-[#D1687A]" />
          <span>Preview: {currentLabel}</span>
          <ChevronUp size={13} className="text-[#A8A1A2]" />
        </button>
      )}
    </div>
  );
}
