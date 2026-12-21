import {
  DEFAULT_SHELF_FINISH,
  DEFAULT_SHELF_PRESET,
  SHELF_FINISH_IDS,
  SHELF_FINISH_LABELS,
  SHELF_PRESET_IDS,
  SHELF_PRESET_LABELS,
  type ShelfFinishId,
  type ShelfPresetId,
} from "./constants";

interface ShelfTemplatePickerProps {
  presetId: ShelfPresetId;
  finishId: ShelfFinishId;
  onPresetChange: (id: ShelfPresetId) => void;
  onFinishChange: (id: ShelfFinishId) => void;
  onConfirm: () => void;
}

export function ShelfTemplatePicker({
  presetId,
  finishId,
  onPresetChange,
  onFinishChange,
  onConfirm,
}: ShelfTemplatePickerProps) {
  return (
    <div
      className="rounded-[20px] border border-[#EFE2E2] dark:border-[#261C1F] bg-[#FFFFFF] dark:bg-[#120C0E] p-4 space-y-4 shadow-lg"
      role="dialog"
      aria-label="Choose your shelf design"
    >
      <div>
        <p className="font-editorial text-[20px] font-bold text-[#22070B] dark:text-[#F5F3F2]">
          Design your shelf
        </p>
        <p className="text-[13px] text-[#6B575A] dark:text-[#A8A1A2]">
          Pick a fixture template and finish — you can change these anytime.
        </p>
      </div>
      <div className="space-y-2">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-[#6B575A]">Template</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
          {SHELF_PRESET_IDS.map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => onPresetChange(id)}
              className={`rounded-xl border px-3 py-2.5 text-left text-[12px] font-semibold transition-colors ${
                presetId === id
                  ? "border-[#690719] bg-[#FAF2F2] dark:bg-[#1B1316] text-[#690719] dark:text-[#F5F3F2]"
                  : "border-[#EFE2E2] dark:border-[#2C2023] text-[#3E2E31] dark:text-[#A8A1A2] hover:border-[#690719]/40"
              }`}
            >
              {SHELF_PRESET_LABELS[id]}
            </button>
          ))}
        </div>
      </div>
      <div className="space-y-2">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-[#6B575A]">Finish</p>
        <div className="flex flex-wrap gap-2">
          {SHELF_FINISH_IDS.map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => onFinishChange(id)}
              className={`rounded-full border px-3 py-1.5 text-[11px] font-semibold ${
                finishId === id
                  ? "border-[#690719] bg-[#690719] text-white"
                  : "border-[#EFE2E2] dark:border-[#2C2023] text-[#3E2E31] dark:text-[#A8A1A2]"
              }`}
            >
              {SHELF_FINISH_LABELS[id]}
            </button>
          ))}
        </div>
      </div>
      <button
        type="button"
        onClick={onConfirm}
        className="w-full min-h-[44px] rounded-full bg-[#690719] text-white text-[13px] font-semibold"
      >
        Open my shelf
      </button>
    </div>
  );
}

export function shelfNeedsSetup(
  setupComplete: boolean | undefined,
  presetId: ShelfPresetId | undefined,
): boolean {
  if (setupComplete) return false;
  return !presetId || presetId === DEFAULT_SHELF_PRESET;
}

export { DEFAULT_SHELF_FINISH, DEFAULT_SHELF_PRESET };