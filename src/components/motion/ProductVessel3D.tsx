import { useCallback, useEffect, useId, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import { AnimatePresence, m, useMotionValue, useSpring, useTransform } from "motion/react";
import { Sparkles, RotateCcw } from "lucide-react";
import { UNMASK_EASE, UNMASK_SPRINGS, triggerHaptic, useUnmaskReducedMotion } from "./MotionProvider";
import type { DispenseKind } from "./productDispenseKind";

export type VesselShape = "bottle" | "dropper" | "jar" | "tube" | "pump";

export interface ProductVessel3DProps {
  /** Product display name for accessible labels */
  productName: string;
  /** Remaining quantity percentage (0–100) */
  remainingPercent: number;
  /** Optional product form/category hint to pick silhouette */
  vesselShape?: VesselShape;
  /** Optional product photo shown softly on the vessel label */
  imageUrl?: string | null;
  /** Optional canonical shared 3D GLB asset URL (product_3d_assets.model_url) */
  modelUrl?: string | null;
  /** Optional liquid tint hex; defaults to Unmask editorial rose-burgundy */
  accentColor?: string;
  /** Liquid drop vs powder dust-out motion */
  dispenseKind?: DispenseKind;
  /** Trigger a dispense tilt + warm Shine pulse (increment counter on each apply) */
  dispenseSignal?: number;
  /** Allow direct vertical drag or slider scrubbing to correct 0–100% quantity */
  interactiveQuantity?: boolean;
  /** Callback when user confirms a manual quantity correction (0–100) */
  onQuantityCommit?: (nextPercent: number) => void;
  /** Callback for one-tap Refill when container hits 0% (or low) */
  onRefill?: () => void;
  /** Compact size for cards vs hero size for daily tracking player */
  size?: "sm" | "md" | "lg";
  className?: string;
}

const SIZE_MAP = {
  sm: { width: 84, height: 112 },
  md: { width: 132, height: 176 },
  lg: { width: 172, height: 228 },
};

function clampPercent(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function inferVesselShape(categoryOrForm?: string | null): VesselShape {
  const text = (categoryOrForm ?? "").toLowerCase();
  if (text.includes("serum") || text.includes("oil") || text.includes("drop")) return "dropper";
  if (text.includes("cream") || text.includes("balm") || text.includes("mask") || text.includes("jar")) return "jar";
  if (text.includes("spf") || text.includes("sunscreen") || text.includes("tube") || text.includes("gel")) return "tube";
  if (text.includes("cleanser") || text.includes("lotion") || text.includes("pump")) return "pump";
  return "bottle";
}

function getVesselClipPath(shape: VesselShape): string {
  switch (shape) {
    case "jar":
      return "M24 58 C24 50 32 46 42 46 L118 46 C128 46 136 50 136 58 L136 168 C136 184 124 194 108 194 L52 194 C36 194 24 184 24 168 Z";
    case "tube":
      return "M36 22 L124 22 L118 164 C117 178 108 188 96 192 L64 192 C52 188 43 178 42 164 Z";
    case "dropper":
      return "M48 64 C40 70 36 80 36 92 L36 172 C36 185 46 194 60 194 L100 194 C114 194 124 185 124 172 L124 92 C124 80 120 70 112 64 L100 54 L60 54 Z";
    case "pump":
      return "M42 58 C34 64 32 74 32 86 L32 174 C32 186 42 194 56 194 L104 194 C118 194 128 186 128 174 L128 86 C128 74 126 64 118 58 L104 48 L56 48 Z";
    case "bottle":
    default:
      return "M46 58 C36 66 34 76 34 90 L34 172 C34 185 44 194 58 194 L102 194 C116 194 126 185 126 172 L126 90 C126 76 124 66 114 58 L102 48 L58 48 Z";
  }
}

function VesselCap({ shape }: { shape: VesselShape }) {
  if (shape === "jar") {
    return (
      <g>
        <rect x="30" y="28" width="100" height="18" rx="6" fill="currentColor" fillOpacity="0.16" stroke="currentColor" strokeOpacity="0.28" strokeWidth="1.5" />
        <line x1="42" y1="37" x2="118" y2="37" stroke="currentColor" strokeOpacity="0.14" strokeWidth="1.5" strokeLinecap="round" />
      </g>
    );
  }
  if (shape === "dropper") {
    return (
      <g>
        <rect x="68" y="8" width="24" height="24" rx="12" fill="currentColor" fillOpacity="0.24" />
        <rect x="58" y="30" width="44" height="18" rx="4" fill="currentColor" fillOpacity="0.16" stroke="currentColor" strokeOpacity="0.28" strokeWidth="1.5" />
        <rect x="62" y="48" width="36" height="8" rx="2" fill="currentColor" fillOpacity="0.12" />
      </g>
    );
  }
  if (shape === "pump") {
    return (
      <g>
        <path d="M74 16 L108 16 C112 16 115 19 115 23 L115 26 L74 26 Z" fill="currentColor" fillOpacity="0.22" />
        <rect x="66" y="14" width="22" height="16" rx="4" fill="currentColor" fillOpacity="0.24" />
        <rect x="58" y="30" width="44" height="18" rx="5" fill="currentColor" fillOpacity="0.15" stroke="currentColor" strokeOpacity="0.26" strokeWidth="1.5" />
      </g>
    );
  }
  if (shape === "tube") {
    return (
      <g>
        <rect x="34" y="14" width="92" height="10" rx="2" fill="currentColor" fillOpacity="0.2" />
        <rect x="64" y="192" width="32" height="14" rx="4" fill="currentColor" fillOpacity="0.22" />
      </g>
    );
  }
  return (
    <g>
      <rect x="58" y="18" width="44" height="24" rx="6" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeOpacity="0.28" strokeWidth="1.5" />
      <rect x="62" y="42" width="36" height="8" rx="2" fill="currentColor" fillOpacity="0.12" />
    </g>
  );
}

/**
 * Tactile 2.5D/3D product vessel with pointer tilt, specular glass sheen,
 * GPU-composited dual-sine-wave SVG liquid fill that visibly drains as
 * remainingPercent drops, low-quantity amber glint (<20%), Bottle Emptied (0%)
 * celebration + Refill pour-up animation, and a hook for lazy-loaded GLB assets.
 */
export function ProductVessel3D({
  productName,
  remainingPercent,
  vesselShape = "bottle",
  imageUrl,
  modelUrl,
  accentColor,
  dispenseKind = "liquid",
  dispenseSignal = 0,
  interactiveQuantity = false,
  onQuantityCommit,
  onRefill,
  size = "lg",
  className = "",
}: ProductVessel3DProps) {
  const uid = useId().replace(/:/g, "");
  const reducedMotion = useUnmaskReducedMotion();
  const clamped = clampPercent(remainingPercent);
  const prevPercentRef = useRef(clamped);
  const animRafRef = useRef(0);
  const [brokenImage, setBrokenImage] = useState<string | null>(null);
  const [displayPercent, setDisplayPercent] = useState(clamped);
  const [pulseMode, setPulseMode] = useState<"idle" | "drain" | "refill">("idle");
  const [dropKey, setDropKey] = useState(0);
  const [isScrubbing, setIsScrubbing] = useState(false);
  const [draftPercent, setDraftPercent] = useState(clamped);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [isCommitting, setIsCommitting] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!confirmOpen && !isScrubbing && !isCommitting) {
      setDraftPercent(clamped);
    }
  }, [clamped, confirmOpen, isScrubbing, isCommitting]);

  useEffect(() => {
    setDraftPercent(clamped);
    setConfirmOpen(false);
  }, [productName]);

  // Pointer-driven 3D tilt (GPU transform only)
  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const rotateY = useSpring(useTransform(rawX, [-0.5, 0.5], [-14, 14]), UNMASK_SPRINGS.vessel);
  const rotateX = useSpring(useTransform(rawY, [-0.5, 0.5], [12, -12]), UNMASK_SPRINGS.vessel);
  const sheenX = useSpring(useTransform(rawX, [-0.5, 0.5], [-26, 26]), UNMASK_SPRINGS.vessel);

  // Animate % counter only on intentional level changes (apply / adjust), not idle prop jitter
  useEffect(() => {
    const prev = prevPercentRef.current;
    if (prev === clamped) {
      return;
    }
    prevPercentRef.current = clamped;

    if (clamped < prev) {
      setPulseMode("drain");
    } else if (clamped > prev && clamped >= 90) {
      setPulseMode("refill");
    }
    const clearTimer = window.setTimeout(() => setPulseMode("idle"), 750);

    cancelAnimationFrame(animRafRef.current);
    if (reducedMotion) {
      setDisplayPercent(clamped);
      return () => window.clearTimeout(clearTimer);
    }

    const start = performance.now();
    const duration = 520;
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayPercent(Math.round(prev + (clamped - prev) * eased));
      if (progress < 1) {
        animRafRef.current = requestAnimationFrame(tick);
      } else {
        setDisplayPercent(clamped);
      }
    };
    animRafRef.current = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(animRafRef.current);
      window.clearTimeout(clearTimer);
    };
  }, [clamped, reducedMotion]);

  useEffect(
    () => () => {
      cancelAnimationFrame(animRafRef.current);
    },
    [],
  );

  // External dispense: cinematic drop + tilt (level follows `remainingPercent` from parent)
  useEffect(() => {
    if (dispenseSignal <= 0) return;
    setPulseMode("drain");
    setDropKey((k) => k + 1);
    const t = window.setTimeout(() => setPulseMode("idle"), 1_150);
    return () => window.clearTimeout(t);
  }, [dispenseSignal]);

  const handlePointerMove = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / rect.width - 0.5;
      const ny = (e.clientY - rect.top) / rect.height - 0.5;

      if (!reducedMotion) {
        rawX.set(Math.max(-0.5, Math.min(0.5, nx)));
        rawY.set(Math.max(-0.5, Math.min(0.5, ny)));
      }

      if (isScrubbing && interactiveQuantity) {
        const liquidTop = rect.top + rect.height * 0.24;
        const liquidBottom = rect.top + rect.height * 0.88;
        const ratio = 1 - (e.clientY - liquidTop) / Math.max(1, liquidBottom - liquidTop);
        setDraftPercent(clampPercent(ratio * 100));
      }
    },
    [interactiveQuantity, isScrubbing, rawX, rawY, reducedMotion],
  );

  const handlePointerLeave = useCallback(() => {
    rawX.set(0);
    rawY.set(0);
    setIsScrubbing(false);
  }, [rawX, rawY]);

  const handlePointerDown = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      if (!interactiveQuantity) return;
      setIsScrubbing(true);
      setConfirmOpen(false);
      e.currentTarget.setPointerCapture?.(e.pointerId);
      const rect = e.currentTarget.getBoundingClientRect();
      const liquidTop = rect.top + rect.height * 0.24;
      const liquidBottom = rect.top + rect.height * 0.88;
      const ratio = 1 - (e.clientY - liquidTop) / Math.max(1, liquidBottom - liquidTop);
      setDraftPercent(clampPercent(ratio * 100));
    },
    [interactiveQuantity],
  );

  const openConfirmIfNeeded = useCallback(() => {
    if (!interactiveQuantity) return;
    if (draftPercent !== clamped) {
      setConfirmOpen(true);
      triggerHaptic("detent", reducedMotion);
    }
  }, [clamped, draftPercent, interactiveQuantity, reducedMotion]);

  const handlePointerUp = useCallback(() => {
    if (isScrubbing) {
      setIsScrubbing(false);
      openConfirmIfNeeded();
    }
  }, [isScrubbing, openConfirmIfNeeded]);

  const cancelQuantityConfirm = useCallback(() => {
    setDraftPercent(clamped);
    setConfirmOpen(false);
  }, [clamped]);

  const confirmQuantity = useCallback(() => {
    if (!onQuantityCommit) return;
    setIsCommitting(true);
    setConfirmOpen(false);
    onQuantityCommit(draftPercent);
    triggerHaptic(draftPercent > clamped ? "refill" : "detent", reducedMotion);
    window.setTimeout(() => setIsCommitting(false), 400);
  }, [clamped, draftPercent, onQuantityCommit, reducedMotion]);

  const visualLevel =
    confirmOpen || isScrubbing ? draftPercent : clamped;
  const isLow = visualLevel > 0 && visualLevel < 20;
  const isEmpty = visualLevel === 0;
  const dims = SIZE_MAP[size];
  const vesselPath = getVesselClipPath(vesselShape);
  const isPowder = dispenseKind === "powder";

  // Liquid vertical fill inside viewBox 0..210 (body sits roughly y=48..194 -> height 146)
  const liquidHeight = 146;
  const fillY = 194 - (visualLevel / 100) * liquidHeight;
  const dropTargetY = fillY - 6;
  const confirmDirection = draftPercent > clamped ? "up" : "down";

  const liquidPrimary = isLow
    ? "#d97706"
    : accentColor ?? "var(--unmask-rose, #a2233a)";
  const liquidDeep = isLow
    ? "#92400e"
    : "var(--unmask-core, #690719)";

  return (
    <div className={`relative inline-flex flex-col items-center select-none ${className}`}>
      {/* 3D Perspective Stage */}
      <div
        ref={containerRef}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        style={{ perspective: 900, width: dims.width, height: dims.height }}
        className={`relative flex items-center justify-center ${
          interactiveQuantity ? "cursor-ns-resize touch-none" : "cursor-default"
        }`}
        aria-label={`${productName}, ${clamped}% remaining`}
        data-model-url={modelUrl ?? undefined}
      >
        {/* Warm ambient Shine halo behind vessel */}
        <m.div
          aria-hidden="true"
          animate={
            pulseMode === "drain"
              ? { scale: [0.92, 1.18, 1], opacity: [0.25, 0.72, 0.28] }
              : pulseMode === "refill"
                ? { scale: [0.9, 1.22, 1], opacity: [0.2, 0.8, 0.3] }
                : isEmpty
                  ? { scale: 1.08, opacity: 0.48 }
                  : { scale: 1, opacity: 0.24 }
          }
          transition={{ duration: 0.65, ease: UNMASK_EASE.editorial }}
          className="pointer-events-none absolute inset-3 rounded-full blur-2xl"
          style={{
            background: isLow
              ? "radial-gradient(circle, rgba(245,158,11,0.42) 0%, transparent 72%)"
              : "radial-gradient(circle, rgba(198,87,103,0.45) 0%, transparent 72%)",
          }}
        />

        {/* Tilting 2.5D/3D Vessel Body */}
        <m.div
          style={
            reducedMotion
              ? undefined
              : {
                  rotateX,
                  rotateY,
                  transformStyle: "preserve-3d",
                }
          }
          animate={
            pulseMode === "drain" && !reducedMotion
              ? { rotateZ: [0, -7, 2.5, 0], y: [0, -6, 0] }
              : pulseMode === "refill" && !reducedMotion
                ? { scale: [1, 1.05, 1], y: [0, -4, 0] }
                : { rotateZ: 0, y: 0, scale: 1 }
          }
          transition={UNMASK_SPRINGS.vessel}
          className="relative h-full w-full"
        >
          <svg
            viewBox="0 0 160 212"
            className="h-full w-full overflow-visible text-[var(--unmask-text)] drop-shadow-[0_14px_24px_rgba(105,7,25,0.16)]"
            role="img"
            aria-hidden="true"
          >
            <defs>
              <clipPath id={`vessel-clip-${uid}`}>
                <path d={vesselPath} />
              </clipPath>
              <linearGradient id={`liquid-grad-${uid}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={liquidPrimary} stopOpacity="0.92" />
                <stop offset="100%" stopColor={liquidDeep} stopOpacity="0.98" />
              </linearGradient>
              <linearGradient id={`glass-grad-${uid}`} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="0.52" />
                <stop offset="38%" stopColor="#ffffff" stopOpacity="0.08" />
                <stop offset="100%" stopColor="#000000" stopOpacity="0.1" />
              </linearGradient>
              <linearGradient id={`amber-glint-${uid}`} x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#fbbf24" stopOpacity="0.2" />
                <stop offset="50%" stopColor="#fde68a" stopOpacity="0.95" />
                <stop offset="100%" stopColor="#fbbf24" stopOpacity="0.2" />
              </linearGradient>
            </defs>

            {/* Cinematic dispense: liquid drop or powder dust puff */}
            <AnimatePresence>
              {dropKey > 0 && pulseMode === "drain" && !reducedMotion && !isPowder && (
                <m.ellipse
                  key={dropKey}
                  cx="80"
                  initial={{ cy: 28, rx: 5, ry: 7, opacity: 0.95 }}
                  animate={{ cy: dropTargetY, rx: 7, ry: 5, opacity: [0.95, 0.85, 0] }}
                  exit={{ opacity: 0 }}
                  transition={{
                    duration: 0.62,
                    ease: [0.33, 1, 0.32, 1],
                    opacity: { delay: 0.38, duration: 0.24 },
                  }}
                  fill={liquidPrimary}
                  fillOpacity="0.92"
                />
              )}
            </AnimatePresence>
            {dropKey > 0 && pulseMode === "drain" && !reducedMotion && isPowder && (
              <g key={`dust-${dropKey}`}>
                {Array.from({ length: 14 }).map((_, i) => (
                  <m.circle
                    key={`${dropKey}-${i}`}
                    cx={72 + (i % 5) * 4}
                    cy={42 + (i % 3) * 3}
                    r={2 + (i % 3)}
                    fill={liquidPrimary}
                    fillOpacity={0.55}
                    initial={{ opacity: 0.9, cy: 44 }}
                    animate={{
                      opacity: [0.85, 0.45, 0],
                      cy: [44, 18 - (i % 4) * 6, 6],
                      cx: [72 + (i % 5) * 4, 58 + i * 5, 52 + i * 6],
                      r: [2.5, 4.5, 6],
                    }}
                    transition={{ duration: 0.9, delay: i * 0.03, ease: UNMASK_EASE.editorial }}
                  />
                ))}
              </g>
            )}

            {/* Vessel Cap */}
            <VesselCap shape={vesselShape} />

            {/* Glass Vessel Base Fill */}
            <path
              d={vesselPath}
              fill="var(--unmask-surface-warm, #fdfcfb)"
              fillOpacity="0.65"
            />

            {/* Clipped Animated Liquid Level */}
            <g clipPath={`url(#vessel-clip-${uid})`}>
              <m.g
                initial={false}
                animate={{ y: fillY }}
                transition={
                  reducedMotion
                    ? { duration: 0.01 }
                    : pulseMode === "refill"
                      ? { duration: 0.72, ease: UNMASK_EASE.liquid }
                      : { duration: 0.68, ease: UNMASK_EASE.liquid }
                }
              >
                {/* Back oscillating wave (GPU-composited via CSS transform) */}
                {isPowder ? (
                  <rect
                    x="-40"
                    y="0"
                    width="240"
                    height="186"
                    fill={liquidPrimary}
                    fillOpacity="0.88"
                    rx="4"
                  />
                ) : (
                  <>
                    <g className={reducedMotion ? "" : "unmask-wave-back"}>
                      <path
                        d="M-160 6 Q-120 -3 -80 6 T0 6 T80 6 T160 6 T240 6 T320 6 L320 185 L-160 185 Z"
                        fill={liquidPrimary}
                        fillOpacity="0.45"
                      />
                    </g>
                    <g className={reducedMotion ? "" : "unmask-wave-front"}>
                      <path
                        d="M-160 4 Q-120 13 -80 4 T0 4 T80 4 T160 4 T240 4 T320 4 L320 185 L-160 185 Z"
                        fill={`url(#liquid-grad-${uid})`}
                      />
                    </g>
                  </>
                )}

                {/* Meniscus highlight line (warm amber glint when <20%) */}
                {visualLevel > 0 && (
                  <rect
                    x="18"
                    y="1"
                    width="124"
                    height={isLow ? 3.5 : 2.5}
                    rx="2"
                    fill={isLow ? `url(#amber-glint-${uid})` : "#ffffff"}
                    fillOpacity={isLow ? 0.95 : 0.42}
                  />
                )}
              </m.g>

              {/* Soft thumbnail label badge inside vessel when product image exists */}
              {imageUrl && imageUrl !== brokenImage && size !== "sm" && (
                <g opacity="0.92">
                  <rect
                    x="50"
                    y="88"
                    width="60"
                    height="60"
                    rx="14"
                    fill="var(--unmask-canvas, #ffffff)"
                    fillOpacity="0.88"
                  />
                  <image
                    href={imageUrl}
                    onError={() => setBrokenImage(imageUrl)}
                    x="54"
                    y="92"
                    width="52"
                    height="52"
                    preserveAspectRatio="xMidYMid slice"
                    clipPath={`inset(0 round 10px)`}
                  />
                </g>
              )}

              {/* Moving Specular Glass Reflection */}
              <m.rect
                x="44"
                y="46"
                width="16"
                height="150"
                rx="8"
                fill="#ffffff"
                fillOpacity="0.28"
                style={reducedMotion ? undefined : { x: sheenX }}
              />
            </g>

            {/* Outer Glass Rim & Depth Stroke */}
            <path
              d={vesselPath}
              fill={`url(#glass-grad-${uid})`}
              stroke="currentColor"
              strokeOpacity="0.22"
              strokeWidth="1.75"
            />
          </svg>

          {/* Subtle Percentage Pill Floating on Vessel */}
          <div className="pointer-events-none absolute inset-x-0 bottom-2 flex justify-center">
            <span
              className={`tabular-nums rounded-full px-2.5 py-0.5 text-xs font-semibold shadow-sm backdrop-blur-md transition-colors ${
                isEmpty
                  ? "bg-[var(--unmask-core)] text-white"
                  : isLow
                    ? "bg-amber-500/90 text-white"
                    : "bg-[var(--unmask-canvas)]/88 text-[var(--unmask-text)] ring-1 ring-[var(--unmask-divider)]"
              }`}
            >
              {(confirmOpen || isScrubbing ? draftPercent : displayPercent)}%
            </span>
          </div>
        </m.div>
      </div>

      {/* Low-quantity (<20%) gentle amber pill or 0% Bottle Emptied celebration */}
      <AnimatePresence mode="wait">
        {isEmpty ? (
          <m.div
            key="emptied"
            initial={{ opacity: 0, y: 6, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.96 }}
            transition={UNMASK_SPRINGS.bloom}
            className="mt-2.5 flex flex-col items-center gap-1.5 text-center"
          >
            <div className="inline-flex items-center gap-1 rounded-full bg-[var(--unmask-core)]/12 px-2.5 py-1 text-xs font-semibold text-[var(--unmask-core)] dark:bg-[var(--unmask-rose)]/20 dark:text-[#f3b0ba]">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Bottle Emptied!</span>
            </div>
            {onRefill && (
              <m.button
                type="button"
                whileTap={reducedMotion ? undefined : { scale: 0.96 }}
                onClick={() => {
                  triggerHaptic("refill", reducedMotion);
                  onRefill();
                }}
                className="inline-flex items-center gap-1.5 rounded-full bg-[var(--unmask-core)] px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[var(--unmask-rich)]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Refill (New Container)</span>
              </m.button>
            )}
          </m.div>
        ) : isLow ? (
          <m.div
            key="low"
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.24, ease: UNMASK_EASE.editorial }}
            className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-amber-500/12 px-2.5 py-0.5 text-[11px] font-medium text-amber-700 dark:bg-amber-400/15 dark:text-amber-300"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
            <span>Running low</span>
          </m.div>
        ) : null}
      </AnimatePresence>

      {/* Accessible Manual Scrubber (0–100%) */}
      {interactiveQuantity && onQuantityCommit && size !== "sm" && (
        <div className="mt-2.5 flex w-full max-w-[220px] flex-col gap-2">
          <input
            type="range"
            min={0}
            max={100}
            step={1}
            value={draftPercent}
            aria-label={`Adjust remaining quantity for ${productName}`}
            onChange={(e) => {
              setConfirmOpen(false);
              setDraftPercent(clampPercent(Number(e.target.value)));
            }}
            onPointerUp={openConfirmIfNeeded}
            onTouchEnd={openConfirmIfNeeded}
            className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-[var(--unmask-divider)] accent-[var(--unmask-core)]"
          />
          <AnimatePresence>
            {confirmOpen && draftPercent !== clamped && (
              <m.div
                initial={{ opacity: 0, y: 6, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 4 }}
                transition={UNMASK_SPRINGS.gentle}
                className={`rounded-2xl border p-3 text-center shadow-sm ${
                  confirmDirection === "up"
                    ? "border-emerald-200/80 bg-emerald-50/90 dark:border-emerald-900/50 dark:bg-emerald-950/40"
                    : "border-amber-200/80 bg-amber-50/90 dark:border-amber-900/50 dark:bg-amber-950/40"
                }`}
              >
                <p className="text-xs font-semibold text-[var(--unmask-text)]">
                  {confirmDirection === "up"
                    ? `Raise fill to ${draftPercent}%?`
                    : `Lower fill to ${draftPercent}%?`}
                </p>
                <p className="mt-0.5 text-[10px] text-[var(--unmask-muted)]">
                  {confirmDirection === "up"
                    ? "Refill or correct upward — saved only when you confirm."
                    : "Mistake-proof: confirm before we update your shelf level."}
                </p>
                <div className="mt-2.5 flex gap-2">
                  <button
                    type="button"
                    onClick={cancelQuantityConfirm}
                    className="flex-1 rounded-xl border border-[var(--unmask-divider)] bg-[var(--unmask-canvas)] px-2 py-2 text-[11px] font-semibold text-[var(--unmask-muted)]"
                  >
                    Keep {clamped}%
                  </button>
                  <button
                    type="button"
                    onClick={confirmQuantity}
                    className={`flex-1 rounded-xl px-2 py-2 text-[11px] font-semibold text-white ${
                      confirmDirection === "up"
                        ? "bg-emerald-600 hover:bg-emerald-700"
                        : "bg-[var(--unmask-core)] hover:bg-[var(--unmask-rich)]"
                    }`}
                  >
                    Save {draftPercent}%
                  </button>
                </div>
              </m.div>
            )}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}
