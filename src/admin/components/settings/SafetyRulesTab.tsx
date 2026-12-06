import { CheckCircle2, Minus, Plus, ShieldAlert } from "lucide-react";
import { SUSPENSION_LENGTH_OPTIONS } from "@/admin/data/runtimeSettingsConfig";
import { useAdminSettingsStore } from "@/admin/store/useAdminSettingsStore";

export function SafetyRulesTab() {
  const savedSafetyRules = useAdminSettingsStore((s) => s.savedSafetyRules);
  const draftSafetyRules = useAdminSettingsStore((s) => s.draftSafetyRules);
  const safetyRulesSavedNotice = useAdminSettingsStore(
    (s) => s.safetyRulesSavedNotice,
  );
  const updateDraftSafetyRules = useAdminSettingsStore(
    (s) => s.updateDraftSafetyRules,
  );
  const saveSafetyRules = useAdminSettingsStore((s) => s.saveSafetyRules);

  const hasChanges =
    draftSafetyRules.reportThreshold !== savedSafetyRules.reportThreshold ||
    draftSafetyRules.autoHideThreshold !== savedSafetyRules.autoHideThreshold ||
    draftSafetyRules.defaultSuspensionLength !==
      savedSafetyRules.defaultSuspensionLength ||
    draftSafetyRules.warningsBeforeSuspension !==
      savedSafetyRules.warningsBeforeSuspension;

  const clampCount = (val: number, min: number, max: number) =>
    Math.max(min, Math.min(max, Math.round(val)));

  return (
    <section
      aria-label="Safety rules configuration"
      className="bg-[#120C0E] rounded-[20px] border border-[#261C1F] overflow-hidden"
    >
      <div className="px-5 py-4 border-b border-[#261C1F] flex items-center gap-2.5">
        <span className="w-8 h-8 rounded-[10px] bg-[#1B1316] border border-[#261C1F] flex items-center justify-center text-[#D1687A] shrink-0">
          <ShieldAlert size={15} />
        </span>
        <div>
          <h2 className="text-[14.5px] font-semibold text-[#F5F3F2]">
            Community safety thresholds
          </h2>
          <p className="text-[12px] text-[#A8A1A2]">
            Control how flagged posts surface in Reports and set default moderation steps.
          </p>
        </div>
      </div>

      <div className="divide-y divide-[#261C1F]">
        {/* 1. Report threshold */}
        <div className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5 max-w-xl">
            <label
              htmlFor="safety-report-threshold"
              className="text-[13.5px] font-semibold text-[#F5F3F2]"
            >
              Report threshold
            </label>
            <p className="text-[12px] text-[#A8A1A2]">
              Number of reports before an item goes to the top of the moderation queue.
            </p>
          </div>

          <div className="inline-flex items-center gap-1.5 self-start sm:self-auto">
            <button
              type="button"
              aria-label="Decrease report threshold"
              onClick={() =>
                updateDraftSafetyRules({
                  reportThreshold: clampCount(
                    draftSafetyRules.reportThreshold - 1,
                    1,
                    50,
                  ),
                })
              }
              className="w-9 h-9 rounded-[10px] bg-[#1B1316] border border-[#261C1F] hover:border-[#3A2B30] text-[#F5F3F2] flex items-center justify-center cursor-pointer"
            >
              <Minus size={14} />
            </button>
            <input
              id="safety-report-threshold"
              type="number"
              min={1}
              max={50}
              value={draftSafetyRules.reportThreshold}
              onChange={(e) => {
                const parsed = Number(e.target.value);
                if (!Number.isNaN(parsed)) {
                  updateDraftSafetyRules({
                    reportThreshold: clampCount(parsed, 1, 50),
                  });
                }
              }}
              className="w-16 h-9 rounded-[10px] bg-[#0A0607] border border-[#261C1F] text-center text-[13px] font-semibold text-[#F5F3F2] tabular-nums focus:outline-none focus:border-[#7A0B20]"
            />
            <button
              type="button"
              aria-label="Increase report threshold"
              onClick={() =>
                updateDraftSafetyRules({
                  reportThreshold: clampCount(
                    draftSafetyRules.reportThreshold + 1,
                    1,
                    50,
                  ),
                })
              }
              className="w-9 h-9 rounded-[10px] bg-[#1B1316] border border-[#261C1F] hover:border-[#3A2B30] text-[#F5F3F2] flex items-center justify-center cursor-pointer"
            >
              <Plus size={14} />
            </button>
          </div>
        </div>

        {/* 2. Auto-hide threshold */}
        <div className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5 max-w-xl">
            <label
              htmlFor="safety-autohide-threshold"
              className="text-[13.5px] font-semibold text-[#F5F3F2]"
            >
              Auto-hide threshold
            </label>
            <p className="text-[12px] text-[#A8A1A2]">
              Number of reports before content is hidden automatically pending review.
            </p>
          </div>

          <div className="inline-flex items-center gap-1.5 self-start sm:self-auto">
            <button
              type="button"
              aria-label="Decrease auto-hide threshold"
              onClick={() =>
                updateDraftSafetyRules({
                  autoHideThreshold: clampCount(
                    draftSafetyRules.autoHideThreshold - 1,
                    1,
                    100,
                  ),
                })
              }
              className="w-9 h-9 rounded-[10px] bg-[#1B1316] border border-[#261C1F] hover:border-[#3A2B30] text-[#F5F3F2] flex items-center justify-center cursor-pointer"
            >
              <Minus size={14} />
            </button>
            <input
              id="safety-autohide-threshold"
              type="number"
              min={1}
              max={100}
              value={draftSafetyRules.autoHideThreshold}
              onChange={(e) => {
                const parsed = Number(e.target.value);
                if (!Number.isNaN(parsed)) {
                  updateDraftSafetyRules({
                    autoHideThreshold: clampCount(parsed, 1, 100),
                  });
                }
              }}
              className="w-16 h-9 rounded-[10px] bg-[#0A0607] border border-[#261C1F] text-center text-[13px] font-semibold text-[#F5F3F2] tabular-nums focus:outline-none focus:border-[#7A0B20]"
            />
            <button
              type="button"
              aria-label="Increase auto-hide threshold"
              onClick={() =>
                updateDraftSafetyRules({
                  autoHideThreshold: clampCount(
                    draftSafetyRules.autoHideThreshold + 1,
                    1,
                    100,
                  ),
                })
              }
              className="w-9 h-9 rounded-[10px] bg-[#1B1316] border border-[#261C1F] hover:border-[#3A2B30] text-[#F5F3F2] flex items-center justify-center cursor-pointer"
            >
              <Plus size={14} />
            </button>
          </div>
        </div>

        {/* 3. Default suspension length */}
        <div className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5 max-w-xl">
            <p className="text-[13.5px] font-semibold text-[#F5F3F2]">
              Default suspension length
            </p>
            <p className="text-[12px] text-[#A8A1A2]">
              Default pause duration selected when moderators suspend an account.
            </p>
          </div>

          <div
            role="group"
            aria-label="Default suspension length"
            className="inline-flex items-center gap-1 p-1 rounded-[12px] bg-[#0A0607] border border-[#261C1F] self-start sm:self-auto"
          >
            {SUSPENSION_LENGTH_OPTIONS.map((option) => {
              const active = draftSafetyRules.defaultSuspensionLength === option;
              return (
                <button
                  key={option}
                  type="button"
                  onClick={() =>
                    updateDraftSafetyRules({ defaultSuspensionLength: option })
                  }
                  className={`min-h-[34px] px-3 rounded-[9px] text-[12px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    active
                      ? "bg-[#7A0B20] text-[#F5F3F2]"
                      : "text-[#A8A1A2] hover:text-[#F5F3F2]"
                  }`}
                >
                  {option}
                </button>
              );
            })}
          </div>
        </div>

        {/* 4. Warnings before suspension */}
        <div className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5 max-w-xl">
            <label
              htmlFor="safety-warnings-before-suspension"
              className="text-[13.5px] font-semibold text-[#F5F3F2]"
            >
              Warnings before suspension
            </label>
            <p className="text-[12px] text-[#A8A1A2]">
              How many warnings a user receives before a temporary suspension is recommended.
            </p>
          </div>

          <div className="inline-flex items-center gap-1.5 self-start sm:self-auto">
            <button
              type="button"
              aria-label="Decrease warnings before suspension"
              onClick={() =>
                updateDraftSafetyRules({
                  warningsBeforeSuspension: clampCount(
                    draftSafetyRules.warningsBeforeSuspension - 1,
                    1,
                    10,
                  ),
                })
              }
              className="w-9 h-9 rounded-[10px] bg-[#1B1316] border border-[#261C1F] hover:border-[#3A2B30] text-[#F5F3F2] flex items-center justify-center cursor-pointer"
            >
              <Minus size={14} />
            </button>
            <input
              id="safety-warnings-before-suspension"
              type="number"
              min={1}
              max={10}
              value={draftSafetyRules.warningsBeforeSuspension}
              onChange={(e) => {
                const parsed = Number(e.target.value);
                if (!Number.isNaN(parsed)) {
                  updateDraftSafetyRules({
                    warningsBeforeSuspension: clampCount(parsed, 1, 10),
                  });
                }
              }}
              className="w-16 h-9 rounded-[10px] bg-[#0A0607] border border-[#261C1F] text-center text-[13px] font-semibold text-[#F5F3F2] tabular-nums focus:outline-none focus:border-[#7A0B20]"
            />
            <button
              type="button"
              aria-label="Increase warnings before suspension"
              onClick={() =>
                updateDraftSafetyRules({
                  warningsBeforeSuspension: clampCount(
                    draftSafetyRules.warningsBeforeSuspension + 1,
                    1,
                    10,
                  ),
                })
              }
              className="w-9 h-9 rounded-[10px] bg-[#1B1316] border border-[#261C1F] hover:border-[#3A2B30] text-[#F5F3F2] flex items-center justify-center cursor-pointer"
            >
              <Plus size={14} />
            </button>
          </div>
        </div>
      </div>

      {/* Save Changes Footer */}
      <div className="px-5 py-3.5 border-t border-[#261C1F] bg-[#0A0607]/40 flex flex-wrap items-center justify-between gap-3">
        <div className="min-h-[20px] flex items-center">
          {safetyRulesSavedNotice ? (
            <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#86EFAC]">
              <CheckCircle2 size={14} />
              <span>Safety rules updated</span>
            </span>
          ) : hasChanges ? (
            <span className="text-[12px] text-[#D1687A]">
              You have unsaved rule changes.
            </span>
          ) : (
            <span className="text-[12px] text-[#A8A1A2]">
              All safety thresholds are up to date.
            </span>
          )}
        </div>

        <button
          type="button"
          disabled={!hasChanges}
          onClick={saveSafetyRules}
          className={`min-h-[40px] px-4 rounded-[12px] text-[13px] font-semibold transition-colors ${
            hasChanges
              ? "bg-[#7A0B20] hover:bg-[#8F122A] text-[#F5F3F2] cursor-pointer"
              : "bg-[#1B1316] border border-[#261C1F] text-[#8E8788] cursor-not-allowed"
          }`}
        >
          Save changes
        </button>
      </div>
    </section>
  );
}
