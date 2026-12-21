export type ShelfDeviceQuality = "high" | "mid" | "low";

export interface ShelfQualityProfile {
  tier: ShelfDeviceQuality;
  maxProducts: number;
  dynamicShadows: boolean;
  bloom: boolean;
  decorInstances: number;
  dpr: [number, number];
}

function detectMidRangeAndroid(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent.toLowerCase();
  if (!ua.includes("android")) return false;
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  if (typeof mem === "number" && mem <= 4) return true;
  const cores = navigator.hardwareConcurrency;
  if (typeof cores === "number" && cores <= 6) return true;
  return false;
}

export function resolveShelfDeviceQuality(): ShelfQualityProfile {
  if (typeof window === "undefined") {
    return {
      tier: "mid",
      maxProducts: 8,
      dynamicShadows: false,
      bloom: false,
      decorInstances: 1,
      dpr: [1, 1.25],
    };
  }

  const reduced =
    window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false;
  const coarse = window.matchMedia?.("(pointer: coarse)")?.matches ?? false;
  const midAndroid = detectMidRangeAndroid();

  if (reduced || (coarse && midAndroid)) {
    return {
      tier: "low",
      maxProducts: 6,
      dynamicShadows: false,
      bloom: false,
      decorInstances: 1,
      dpr: [1, 1.25],
    };
  }

  if (midAndroid) {
    return {
      tier: "mid",
      maxProducts: 8,
      dynamicShadows: false,
      bloom: false,
      decorInstances: 1,
      dpr: [1, 1.25],
    };
  }

  return {
    tier: "high",
    maxProducts: 10,
    dynamicShadows: false,
    bloom: false,
    decorInstances: 2,
    dpr: [1, 1.5],
  };
}