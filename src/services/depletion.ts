export type ParsedSize = { value: number; unit: string } | null;

const SIZE_RE =
  /(\d+(?:\.\d+)?)\s*(ml|milliliters?|l|liters?|litres?|cl|g|grams?|kg|kilograms?|oz|ounces?|fl\.?\s?oz|lb|lbs)\b/i;

export function normalizeSizeUnit(unit: string): string {
  const u = unit.toLowerCase().replace(/\s+/g, " ").trim();
  if (u === "milliliter" || u === "milliliters") return "ml";
  if (u === "liter" || u === "liters" || u === "litre" || u === "litres") return "l";
  if (u === "gram" || u === "grams") return "g";
  if (u === "kilogram" || u === "kilograms") return "kg";
  if (u === "ounce" || u === "ounces") return "oz";
  if (u === "floz" || u === "fluid ounce" || u === "fluid ounces") return "fl oz";
  if (u === "lb" || u === "lbs") return u;
  return u;
}

export function parseSize(label: string | null | undefined): ParsedSize {
  if (!label?.trim()) return null;
  const m = label.match(SIZE_RE);
  if (!m) return null;
  const value = Number(m[1]);
  if (!Number.isFinite(value) || value <= 0) return null;
  return { value, unit: normalizeSizeUnit(m[2]) };
}

export function formatSizeChip(sizeValue: number | null | undefined, sizeUnit: string | null | undefined): string {
  if (sizeValue == null || !sizeUnit) return "Standard";
  const v = Number(sizeValue);
  if (!Number.isFinite(v) || v <= 0) return "Standard";
  return `${v % 1 === 0 ? v.toFixed(0) : v} ${normalizeSizeUnit(sizeUnit)}`;
}

export function variantHasTrackableSize(sizeValue: number | null | undefined, sizeUnit: string | null | undefined): boolean {
  if (sizeValue == null || !sizeUnit) return false;
  const v = Number(sizeValue);
  return Number.isFinite(v) && v > 0;
}

/**
 * Estimate finish date from variant net size, remaining %, and daily usage in the same units as size_value.
 */
export function computeEstimatedFinishAt(input: {
  sizeValue: number;
  remainingPercent: number;
  dailyUsageAmount: number;
  from?: Date;
}): Date | null {
  const { sizeValue, remainingPercent, dailyUsageAmount } = input;
  if (
    !Number.isFinite(sizeValue) ||
    sizeValue <= 0 ||
    !Number.isFinite(dailyUsageAmount) ||
    dailyUsageAmount <= 0
  ) {
    return null;
  }
  const remaining = Math.max(0, Math.min(100, remainingPercent));
  const daysLeft = (sizeValue * (remaining / 100)) / dailyUsageAmount;
  if (!Number.isFinite(daysLeft) || daysLeft < 0) return null;
  const base = input.from ?? new Date();
  return new Date(base.getTime() + daysLeft * 86_400_000);
}

/** True when finish is within `withinDays` (default 7). */
export function isNearFinish(estimatedFinishAt: string | Date | null | undefined, withinDays = 7, now = new Date()): boolean {
  if (!estimatedFinishAt) return false;
  const finish = estimatedFinishAt instanceof Date ? estimatedFinishAt : new Date(estimatedFinishAt);
  if (Number.isNaN(finish.getTime())) return false;
  const ms = finish.getTime() - now.getTime();
  return ms >= 0 && ms <= withinDays * 86_400_000;
}

export function defaultDailyUsageFromFrequency(frequencyType?: string): number {
  switch (frequencyType) {
    case "twice_daily":
      return 2;
    case "weekly":
      return 0.25;
    case "interval":
      return 0.5;
    default:
      return 1;
  }
}