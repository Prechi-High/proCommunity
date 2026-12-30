import { ArrowDown, ArrowUp, Check, Moon, Sun, Trash2 } from "lucide-react";
import { SafeImage } from "@/components/ui/Primitives";
import type { RoutineFrequencyChoice, RoutineTime } from "@/services/routineLifecycleService";
import { Chip, card, circleCard, circleMuted, field, muted } from "@/components/routine/routineUi";

export type ScheduleRow = {
  shelfItemId: string;
  name: string;
  brand: string;
  image: string;
  times: RoutineTime[];
  frequency: RoutineFrequencyChoice;
  weekdays: number[];
  intervalDays: number;
  note: string;
};

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function scheduleRowSummary(row: ScheduleRow): string {
  const time = row.times.length === 2 ? "AM & PM" : row.times[0] === "night" ? "PM" : "AM";
  const frequency =
    row.frequency === "daily"
      ? "Daily"
      : row.frequency === "every_other_day"
        ? "Every other day"
        : row.frequency === "custom"
          ? `Every ${row.intervalDays} days`
          : row.weekdays.map((day) => WEEKDAYS[day]).join(", ") || "No days chosen";
  return `${time} · ${frequency}`;
}

export function scheduleProblem(rows: ScheduleRow[]): string | null {
  if (rows.length === 0) return "Add at least one product.";
  if (rows.some((row) => row.times.length === 0)) return "Choose AM, PM or both for every product.";
  if (rows.some((row) => row.frequency === "specific_days" && row.weekdays.length === 0)) {
    return "Choose at least one day for products on specific days.";
  }
  return null;
}

export function ScheduleEditor({
  rows,
  onChange,
  tone = "default",
}: {
  rows: ScheduleRow[];
  onChange: (rows: ScheduleRow[]) => void;
  tone?: "default" | "circle";
}) {
  const circle = tone === "circle";
  const surface = circle ? circleCard : card;
  const quiet = circle ? circleMuted : muted;
  const update = (index: number, patch: Partial<ScheduleRow>) =>
    onChange(rows.map((row, i) => (i === index ? { ...row, ...patch } : row)));

  const move = (index: number, delta: number) => {
    const next = [...rows];
    const [row] = next.splice(index, 1);
    next.splice(index + delta, 0, row);
    onChange(next);
  };

  const toggleTime = (index: number, time: RoutineTime) => {
    const current = rows[index].times;
    const next = current.includes(time) ? current.filter((t) => t !== time) : [...current, time];
    update(index, { times: (["morning", "night"] as const).filter((t) => next.includes(t)) });
  };

  return (
    <ol className="space-y-3">
      {rows.map((row, index) => (
        <li key={row.shelfItemId} className={`${surface} space-y-3`}>
          <div className="flex items-center gap-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#E22C69] text-white">
              <Check size={13} />
            </span>
            <SafeImage src={row.image} alt="" className="h-12 w-12 shrink-0 rounded-xl object-cover" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[14px] font-semibold">{row.name}</p>
              <p className={`truncate text-[12px] ${quiet}`}>{row.brand}</p>
            </div>
            <div className="flex shrink-0">
              <button type="button" aria-label={`Move ${row.name} up`} disabled={index === 0} onClick={() => move(index, -1)} className="flex h-9 w-8 items-center justify-center disabled:opacity-25">
                <ArrowUp size={15} />
              </button>
              <button type="button" aria-label={`Move ${row.name} down`} disabled={index === rows.length - 1} onClick={() => move(index, 1)} className="flex h-9 w-8 items-center justify-center disabled:opacity-25">
                <ArrowDown size={15} />
              </button>
              <button type="button" aria-label={`Remove ${row.name}`} onClick={() => onChange(rows.filter((_, i) => i !== index))} className="flex h-9 w-8 items-center justify-center text-[#8B1E3C]">
                <Trash2 size={15} />
              </button>
            </div>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => toggleTime(index, "morning")}
              className={`inline-flex h-9 items-center gap-1 rounded-full px-3 text-[12px] font-semibold ${row.times.includes("morning") ? "bg-[#E22C69] text-white" : "border border-[#E8D5D8] bg-white text-[#22070B]"}`}
            >
              <Sun size={13} /> AM
            </button>
            <button
              type="button"
              onClick={() => toggleTime(index, "night")}
              className={`inline-flex h-9 items-center gap-1 rounded-full px-3 text-[12px] font-semibold ${row.times.includes("night") ? "bg-[#E22C69] text-white" : "border border-[#E8D5D8] bg-white text-[#22070B]"}`}
            >
              <Moon size={13} /> PM
            </button>
          </div>

          <select
            aria-label={`How often to use ${row.name}`}
            value={row.frequency}
            onChange={(event) => update(index, { frequency: event.target.value as RoutineFrequencyChoice })}
            className={field}
          >
            <option value="daily">Daily</option>
            {row.frequency === "every_other_day" && <option value="every_other_day" disabled>Every other day (existing)</option>}
            <option value="specific_days">Specific days</option>
            <option value="custom">Custom (every N days)</option>
          </select>

          {row.frequency === "specific_days" ? (
            <div className="flex flex-wrap gap-1.5">
              {WEEKDAYS.map((label, day) => (
                <Chip
                  key={label}
                  selected={row.weekdays.includes(day)}
                  onClick={() =>
                    update(index, {
                      weekdays: row.weekdays.includes(day)
                        ? row.weekdays.filter((d) => d !== day)
                        : [...row.weekdays, day].sort((a, b) => a - b),
                    })
                  }
                >
                  {label}
                </Chip>
              ))}
            </div>
          ) : null}

          {row.frequency === "custom" ? (
            <label className="flex items-center gap-2 text-[13px]">
              Every
              <input
                type="number"
                min={1}
                max={30}
                value={row.intervalDays}
                onChange={(event) => update(index, { intervalDays: Math.min(30, Math.max(1, Number(event.target.value) || 1)) })}
                className={`${field} w-20`}
              />
              days
            </label>
          ) : null}

          <input
            value={row.note}
            maxLength={280}
            onChange={(event) => update(index, { note: event.target.value })}
            placeholder="Note (optional), e.g. apply to damp skin"
            aria-label={`Note for ${row.name}`}
            className="sr-only"
          />
        </li>
      ))}
    </ol>
  );
}
