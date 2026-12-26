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

export type UsageKind =
  | "cleanser"
  | "toner"
  | "serum"
  | "moisturizer"
  | "sunscreen"
  | "eye"
  | "body_lotion"
  | "body_wash"
  | "shampoo"
  | "conditioner"
  | "lip"
  | "mask"
  | "other";

const USE_ML: Record<UsageKind, number> = {
  cleanser: 2,
  toner: 1.5,
  serum: 0.3,
  moisturizer: 0.84,
  sunscreen: 1.25,
  eye: 0.05,
  body_lotion: 3.45,
  body_wash: 9.5,
  shampoo: 9.56,
  conditioner: 8,
  lip: 0.01,
  mask: 5,
  other: 0.5,
};

const TYPICAL_SIZE_ML: Record<UsageKind, number> = {
  cleanser: 150,
  toner: 150,
  serum: 30,
  moisturizer: 50,
  sunscreen: 50,
  eye: 15,
  body_lotion: 250,
  body_wash: 250,
  shampoo: 250,
  conditioner: 200,
  lip: 4,
  mask: 50,
  other: 50,
};

export function usageKindFromLabel(label: string | null | undefined): UsageKind {
  const text = (label ?? "").toLowerCase();
  if (/sun|spf/.test(text)) return "sunscreen";
  if (/eye/.test(text)) return "eye";
  if (/lip/.test(text)) return "lip";
  if (/shampoo/.test(text)) return "shampoo";
  if (/condition|hair mask/.test(text)) return "conditioner";
  if (/body wash|shower|body cleanser/.test(text)) return "body_wash";
  if (/body (lotion|cream|butter)|body care/.test(text)) return "body_lotion";
  if (/mask/.test(text)) return "mask";
  if (/cleanse|cleanser|face wash|foam/.test(text)) return "cleanser";
  if (/toner|essence/.test(text)) return "toner";
  if (/serum|ampoule|treatment|niacinamide|retin/.test(text)) return "serum";
  if (/moistur|cream|lotion|balm/.test(text)) return "moisturizer";
  return "other";
}

export function sizeToMl(sizeValue: number | null | undefined, sizeUnit: string | null | undefined): number | null {
  if (sizeValue == null || !sizeUnit) return null;
  const value = Number(sizeValue);
  if (!Number.isFinite(value) || value <= 0) return null;
  const unit = normalizeSizeUnit(sizeUnit);
  if (unit === "ml" || unit === "g") return value;
  if (unit === "l" || unit === "kg") return value * 1000;
  if (unit === "cl") return value * 10;
  if (unit === "oz" || unit === "fl oz") return value * 29.5735;
  if (unit === "lb" || unit === "lbs") return value * 453.592;
  return null;
}

/** Percent of the container used by one application. See docs/product-usage-estimates.md. */
export function decreasePercentPerUse(input: {
  kindLabel?: string | null;
  sizeValue?: number | null;
  sizeUnit?: string | null;
  productName?: string | null;
}): number {
  const kind = usageKindFromLabel([input.kindLabel, input.productName].filter(Boolean).join(" "));
  const sizeMl = sizeToMl(input.sizeValue ?? null, input.sizeUnit ?? null) ?? TYPICAL_SIZE_ML[kind];
  const raw = (USE_ML[kind] / sizeMl) * 100;
  const rounded = Math.round(raw * 10) / 10;
  return Math.min(25, Math.max(0.2, rounded));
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