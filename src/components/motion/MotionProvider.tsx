import type { ReactNode } from "react";
import { LazyMotion, MotionConfig, domAnimation, useReducedMotion } from "motion/react";
import { useUnmaskStore } from "@/store/useUnmaskStore";

export const UNMASK_EASE = {
  /** Editorial fast-out, calm settle (matches index.css) */
  editorial: [0.22, 1, 0.36, 1] as const,
  /** Liquid meniscus settle */
  liquid: [0.16, 1, 0.3, 1] as const,
  /** Soft exit */
  calmExit: [0.4, 0, 0.2, 1] as const,
};

export const UNMASK_SPRINGS = {
  /** Crisp physical press-and-hold / button detent */
  detent: { type: "spring" as const, stiffness: 420, damping: 30, mass: 0.8 },
  /** Card deck glide & step progression (~700ms choreography window) */
  ritual: { type: "spring" as const, stiffness: 280, damping: 28, mass: 0.9 },
  /** 3D vessel tilt & dispense recovery */
  vessel: { type: "spring" as const, stiffness: 230, damping: 24, mass: 0.85 },
  /** Milestone badge & completion ring bloom */
  bloom: { type: "spring" as const, stiffness: 320, damping: 22, mass: 0.85 },
  /** Gentle list / reorder settle */
  gentle: { type: "spring" as const, stiffness: 240, damping: 26, mass: 0.9 },
};

export type HapticStyle = "detent" | "shine" | "skip" | "empty" | "refill" | "finale";

const HAPTIC_PATTERNS: Record<HapticStyle, number | number[]> = {
  detent: 10,
  shine: [12, 36, 18],
  skip: 8,
  empty: [14, 40, 14, 40, 24],
  refill: [10, 30, 16],
  finale: [14, 45, 22, 50, 32],
};

/** Safe tactile haptic feedback; no-ops silently on unsupported devices or reduced motion. */
export function triggerHaptic(style: HapticStyle, reducedMotion?: boolean): void {
  if (reducedMotion || typeof navigator === "undefined" || typeof navigator.vibrate !== "function") {
    return;
  }
  try {
    navigator.vibrate(HAPTIC_PATTERNS[style]);
  } catch {
    // Ignore browser gesture-policy rejections
  }
}

export function useUnmaskReducedMotion(override?: boolean): boolean {
  const storeReduced = useUnmaskStore((s) => s.settings.reducedMotion);
  const osReduced = useReducedMotion();
  if (typeof override === "boolean") return override;
  return Boolean(storeReduced || osReduced);
}

interface UnmaskMotionProviderProps {
  children: ReactNode;
  reducedMotionOverride?: boolean;
}

/**
 * Lightweight Motion provider using LazyMotion + domAnimation (~4.6 KB upfront)
 * and synced with both Unmask's in-app reducedMotion setting and OS preferences.
 */
export function UnmaskMotionProvider({
  children,
  reducedMotionOverride,
}: UnmaskMotionProviderProps) {
  const isReduced = useUnmaskReducedMotion(reducedMotionOverride);

  return (
    <LazyMotion features={domAnimation} strict>
      <MotionConfig reducedMotion={isReduced ? "always" : "user"}>
        {children}
      </MotionConfig>
    </LazyMotion>
  );
}
