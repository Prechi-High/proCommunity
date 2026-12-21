import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, m } from "motion/react";
import { Check, Sparkles, SkipForward } from "lucide-react";
import { UNMASK_EASE, UNMASK_SPRINGS, triggerHaptic, useUnmaskReducedMotion } from "./MotionProvider";
import { ProductVessel3D, inferVesselShape } from "./ProductVessel3D";
import type { VesselShape } from "./ProductVessel3D";
import {
  RITUAL_MOTION,
  RITUAL_USE_DECREMENT_PERCENT,
  ritualUseAdvanceDelay,
} from "./ritualMotionConfig";
import { inferDispenseKind, type DispenseKind } from "./productDispenseKind";

export interface RitualDueProduct {
  id: string;
  name: string;
  brand?: string | null;
  category?: string | null;
  variantLabel?: string | null;
  imageUrl?: string | null;
  modelUrl?: string | null;
  remainingPercent: number;
  vesselShape?: VesselShape;
  dispenseKind?: DispenseKind;
  sectionLabel?: string;
}

export interface RitualStepCardProps {
  /** Currently due product to display */
  product: RitualDueProduct;
  /** 1-based step index for the calm progress dots */
  stepIndex: number;
  /** Total due steps in this session */
  totalSteps: number;
  /** Called after the cinematic use sequence finishes */
  onComplete: (productId: string, options?: { decrementPercent: number }) => void;
  /** Called when the user explicitly skips the product */
  onSkip: (productId: string) => void;
  /** Called when the user confirms a manual fill adjustment (0–100) */
  onQuantityConfirm?: (productId: string, nextPercent: number) => void;
  /** Called when the user taps Refill at 0% */
  onRefill?: (productId: string) => void;
  /** Hold duration in ms for tactile anticipation (default 380ms) */
  holdDurationMs?: number;
  /** Disable actions while an async mutation is in flight */
  busy?: boolean;
  className?: string;
}

/**
 * Tactile "Ritual, not checklist" step card:
 * - ~380ms press-and-hold "Hold to Apply" detent + 1-tap accessibility fallback
 * - Immediate "Shine" payoff: vessel tilts, liquid drains, warm shimmer blooms,
 *   then glides smoothly to the next due product (~700ms total)
 * - Guilt-free Skip: calm neutral horizontal slide-away ("Skipped for today")
 */
export function RitualStepCard({
  product,
  stepIndex,
  totalSteps,
  onComplete,
  onSkip,
  onQuantityConfirm,
  onRefill,
  holdDurationMs = 380,
  busy = false,
  className = "",
}: RitualStepCardProps) {
  const reducedMotion = useUnmaskReducedMotion();
  const [holdProgress, setHoldProgress] = useState(0);
  const [isHolding, setIsHolding] = useState(false);
  const [feedbackState, setFeedbackState] = useState<"idle" | "dispense" | "shine" | "skipped">("idle");
  const [dispenseCount, setDispenseCount] = useState(0);
  /** Local vessel % during apply choreography (stable until idle; ignores noisy refetches) */
  const [vesselPercent, setVesselPercent] = useState(product.remainingPercent);

  const holdStartRef = useRef<number | null>(null);
  const holdRafRef = useRef<number>(0);
  const completedHoldRef = useRef(false);
  const applyTimersRef = useRef<number[]>([]);

  // Reset local state cleanly when the active product changes
  useEffect(() => {
    setHoldProgress(0);
    setIsHolding(false);
    setFeedbackState("idle");
    setVesselPercent(product.remainingPercent);
    completedHoldRef.current = false;
  }, [product.id, product.remainingPercent]);
  // remainingPercent in deps only when switching products (id change resets vessel)

  useEffect(() => {
    return () => {
      cancelAnimationFrame(holdRafRef.current);
      applyTimersRef.current.forEach((id) => window.clearTimeout(id));
      applyTimersRef.current = [];
    };
  }, []);

  const fireComplete = useCallback(() => {
    if (busy || feedbackState !== "idle") return;

    const decrement = RITUAL_USE_DECREMENT_PERCENT;
    const nextPercent = Math.max(0, Math.round(vesselPercent - decrement));
    setVesselPercent(nextPercent);
    setDispenseCount((c) => c + 1);
    setFeedbackState(reducedMotion ? "shine" : "dispense");
    triggerHaptic(nextPercent <= 5 ? "empty" : "shine", reducedMotion);

    const advanceDelay = ritualUseAdvanceDelay(reducedMotion);

    applyTimersRef.current.forEach((id) => window.clearTimeout(id));
    applyTimersRef.current = [];

    if (!reducedMotion) {
      applyTimersRef.current.push(
        window.setTimeout(
          () => setFeedbackState("shine"),
          RITUAL_MOTION.dispenseMs + RITUAL_MOTION.successBeatMs,
        ),
      );
    }

    applyTimersRef.current.push(
      window.setTimeout(() => {
        onComplete(product.id, { decrementPercent: decrement });
      }, advanceDelay),
    );
  }, [busy, feedbackState, onComplete, product.id, reducedMotion, vesselPercent]);

  const fireSkip = useCallback(() => {
    if (busy || feedbackState !== "idle") return;
    setFeedbackState("skipped");
    triggerHaptic("skip", reducedMotion);

    const delay = reducedMotion ? RITUAL_MOTION.skipAdvanceReducedMs : RITUAL_MOTION.skipAdvanceMs;
    window.setTimeout(() => {
      onSkip(product.id);
    }, delay);
  }, [busy, feedbackState, onSkip, product.id, reducedMotion]);

  const startHold = useCallback(() => {
    if (busy || feedbackState !== "idle") return;
    if (reducedMotion) {
      fireComplete();
      return;
    }
    completedHoldRef.current = false;
    setIsHolding(true);
    holdStartRef.current = performance.now();
    triggerHaptic("detent", reducedMotion);

    const tick = (now: number) => {
      if (holdStartRef.current === null) return;
      const elapsed = now - holdStartRef.current;
      const pct = Math.min(1, elapsed / holdDurationMs);
      setHoldProgress(pct);
      if (pct >= 1) {
        completedHoldRef.current = true;
        setIsHolding(false);
        holdStartRef.current = null;
        fireComplete();
        return;
      }
      holdRafRef.current = requestAnimationFrame(tick);
    };
    holdRafRef.current = requestAnimationFrame(tick);
  }, [busy, feedbackState, fireComplete, holdDurationMs, reducedMotion]);

  const cancelHold = useCallback(() => {
    cancelAnimationFrame(holdRafRef.current);
    holdStartRef.current = null;
    setIsHolding(false);
    if (!completedHoldRef.current) {
      setHoldProgress(0);
    }
  }, []);

  const shape = product.vesselShape ?? inferVesselShape(product.category ?? product.name);
  const dispenseKind =
    product.dispenseKind ?? inferDispenseKind(product.category ?? product.variantLabel ?? product.name);

  return (
    <div className={`relative w-full ${className}`}>
      {/* Calm Step-Dot Progress Arc */}
      <div className="mb-4 flex items-center justify-between px-1">
        <span className="text-xs font-medium tracking-wide uppercase text-[var(--unmask-muted)]">
          {product.sectionLabel ? `${product.sectionLabel} Ritual` : "Due Now"}
        </span>
        <div className="flex items-center gap-1.5" aria-label={`Step ${stepIndex} of ${totalSteps}`}>
          {Array.from({ length: Math.max(1, totalSteps) }).map((_, i) => {
            const isCurrent = i + 1 === stepIndex;
            const isDone = i + 1 < stepIndex;
            return (
              <m.span
                key={i}
                animate={{
                  width: isCurrent ? 20 : 6,
                  opacity: isDone || isCurrent ? 1 : 0.35,
                }}
                transition={UNMASK_SPRINGS.gentle}
                className={`h-1.5 rounded-full ${
                  isCurrent || isDone
                    ? "bg-[var(--unmask-core)]"
                    : "bg-[var(--unmask-muted)]"
                }`}
              />
            );
          })}
        </div>
      </div>

      {/* Hero Deck Card */}
      <AnimatePresence mode="wait">
        <m.div
          key={product.id}
          initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 18, scale: 0.97 }}
          animate={
            feedbackState === "skipped"
              ? { opacity: 0.25, x: -36, scale: 0.97 }
              : { opacity: 1, x: 0, y: 0, scale: 1 }
          }
          exit={
            reducedMotion
              ? { opacity: 0 }
              : feedbackState === "skipped"
                ? { opacity: 0, x: -56, transition: { duration: 0.26, ease: UNMASK_EASE.calmExit } }
                : { opacity: 0, y: -16, scale: 0.96, transition: { duration: 0.24, ease: UNMASK_EASE.calmExit } }
          }
          transition={UNMASK_SPRINGS.ritual}
          className="relative overflow-hidden rounded-3xl border border-[var(--unmask-divider)] bg-[var(--unmask-surface-warm)] p-5 shadow-sm"
        >
          {/* Success badge — after liquid drain; does not cover the vessel */}
          <AnimatePresence>
            {feedbackState === "shine" && (
              <m.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="pointer-events-none absolute inset-x-0 top-3 z-20 flex justify-center"
              >
                <m.div
                  initial={{ scale: 0.86, opacity: 0, y: -8 }}
                  animate={{ scale: 1, opacity: 1, y: 0 }}
                  transition={UNMASK_SPRINGS.bloom}
                  className="inline-flex items-center gap-2 rounded-full bg-[var(--unmask-core)] px-3.5 py-2 text-sm font-semibold text-white shadow-lg"
                >
                  <Check className="h-4 w-4 stroke-[2.5]" />
                  <span>Applied</span>
                </m.div>
              </m.div>
            )}
          </AnimatePresence>

          {/* Guilt-Free Neutral Skip Confirmation Overlay */}
          <AnimatePresence>
            {feedbackState === "skipped" && (
              <m.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-[var(--unmask-surface)]/80 backdrop-blur-[2px]"
              >
                <span className="rounded-full bg-[var(--unmask-canvas)] px-4 py-1.5 text-xs font-medium text-[var(--unmask-muted)] shadow-sm ring-1 ring-[var(--unmask-divider)]">
                  Skipped for today
                </span>
              </m.div>
            )}
          </AnimatePresence>

          {/* Product Meta */}
          <div className="flex flex-col items-center text-center">
            {product.category && (
              <span className="mb-1.5 rounded-full bg-[var(--unmask-core)]/8 px-3 py-0.5 text-[11px] font-medium text-[var(--unmask-core)] dark:bg-[var(--unmask-rose)]/18 dark:text-[#f2b3bd]">
                {product.category}
              </span>
            )}
            <h3 className="font-editorial text-xl font-medium tracking-tight text-[var(--unmask-text)]">
              {product.name}
            </h3>
            {(product.brand || product.variantLabel) && (
              <p className="mt-0.5 text-xs text-[var(--unmask-muted)]">
                {[product.brand, product.variantLabel].filter(Boolean).join(" · ")}
              </p>
            )}
          </div>

          {/* Interactive 3D-Tilt Vessel with Live Liquid Level */}
          <div className="my-5 flex justify-center">
            <ProductVessel3D
              productName={product.name}
              remainingPercent={vesselPercent}
              vesselShape={shape}
              imageUrl={product.imageUrl}
              modelUrl={product.modelUrl}
              dispenseSignal={dispenseCount}
              dispenseKind={dispenseKind}
              interactiveQuantity={Boolean(onQuantityConfirm) && feedbackState === "idle"}
              onQuantityCommit={
                onQuantityConfirm ? (next) => onQuantityConfirm(product.id, next) : undefined
              }
              onRefill={onRefill ? () => onRefill(product.id) : undefined}
              size="lg"
            />
          </div>

          {/* Primary Ritual Action: Press-and-Hold (~380ms) + 1-Tap Accessible Fallback */}
          <div className="flex flex-col gap-2.5">
            <m.button
              type="button"
              disabled={busy || feedbackState !== "idle"}
              onPointerDown={startHold}
              onPointerUp={cancelHold}
              onPointerLeave={cancelHold}
              onPointerCancel={cancelHold}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  fireComplete();
                }
              }}
              whileTap={reducedMotion ? undefined : { scale: 0.985 }}
              transition={UNMASK_SPRINGS.detent}
              className="relative flex h-12 w-full items-center justify-center overflow-hidden rounded-2xl bg-[var(--unmask-core)] text-sm font-semibold text-white shadow-sm select-none disabled:opacity-50"
            >
              {/* Tactile Hold Fill Sweep (GPU transform scaleX) */}
              <span
                aria-hidden="true"
                style={{
                  transform: `scaleX(${isHolding ? holdProgress : 0})`,
                  transformOrigin: "left center",
                }}
                className="pointer-events-none absolute inset-0 bg-[var(--unmask-highlight)]/45 transition-transform duration-75"
              />
              <span className="relative z-10 inline-flex items-center gap-2">
                <Sparkles className="h-4 w-4" />
                <span>{isHolding ? "Applying..." : "Hold to Apply"}</span>
              </span>
            </m.button>

            {/* Secondary Row: 1-Tap Accessibility Option + Calm Guilt-Free Skip */}
            <div className="flex items-center justify-between gap-2 pt-0.5">
              <button
                type="button"
                disabled={busy || feedbackState !== "idle"}
                onClick={fireComplete}
                className="rounded-xl px-3 py-2 text-xs font-medium text-[var(--unmask-text)]/80 transition hover:bg-[var(--unmask-surface)] hover:text-[var(--unmask-text)] disabled:opacity-40"
              >
                Quick tap: Applied
              </button>

              <button
                type="button"
                disabled={busy || feedbackState !== "idle"}
                onClick={fireSkip}
                className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium text-[var(--unmask-muted)] transition hover:bg-[var(--unmask-surface)] hover:text-[var(--unmask-text)] disabled:opacity-40"
              >
                <SkipForward className="h-3.5 w-3.5" />
                <span>Skip today</span>
              </button>
            </div>
          </div>
        </m.div>
      </AnimatePresence>
    </div>
  );
}
