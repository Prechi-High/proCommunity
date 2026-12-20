import { useEffect } from "react";
import { m } from "motion/react";
import { Award, Camera, Check, Sparkles } from "lucide-react";
import { UNMASK_EASE, UNMASK_SPRINGS, triggerHaptic, useUnmaskReducedMotion } from "./MotionProvider";

export interface EarnedMilestoneBadge {
  id: string;
  label: string;
  subtitle?: string;
}

export interface SessionFinaleCardProps {
  /** e.g. "Morning" | "Night" */
  sectionLabel?: string;
  /** Current unbroken journey day count */
  dayCount: number;
  /** Shame-free rolling consistency, e.g. 12 of last 14 days */
  rollingCompletedDays?: number;
  rollingWindowDays?: number;
  /** Optional earned milestone badges (Day 1, 3, 7, 14, 30, 66, First Empty) */
  milestones?: EarnedMilestoneBadge[];
  /** Immediate 1-tap handoff into the progress camera capture flow */
  onOpenProgressCamera: () => void;
  /** Low-pressure secondary action */
  onDismiss: () => void;
  className?: string;
}

const RING_RADIUS = 44;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

/**
 * Peak-End Session Completion beat:
 * - ~600ms blooming burgundy-to-rose SVG completion ring
 * - Day count + shame-free rolling consistency ("X of last 14 days")
 * - Spring-popping Milestone Badges beside the completion stats
 * - Immediate 1-tap "Document today's progress" camera CTA
 */
export function SessionFinaleCard({
  sectionLabel = "Morning",
  dayCount,
  rollingCompletedDays,
  rollingWindowDays = 14,
  milestones = [],
  onOpenProgressCamera,
  onDismiss,
  className = "",
}: SessionFinaleCardProps) {
  const reducedMotion = useUnmaskReducedMotion();

  useEffect(() => {
    triggerHaptic("finale", reducedMotion);
  }, [reducedMotion]);

  return (
    <m.section
      initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 18, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={UNMASK_SPRINGS.ritual}
      className={`relative overflow-hidden rounded-3xl border border-[var(--unmask-divider)] bg-[var(--unmask-surface-warm)] p-6 text-center shadow-sm ${className}`}
    >
      {/* Subtle warm top glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-16 left-1/2 h-40 w-64 -translate-x-1/2 rounded-full blur-3xl"
        style={{
          background:
            "radial-gradient(circle, rgba(198,87,103,0.28) 0%, transparent 72%)",
        }}
      />

      {/* Blooming SVG Completion Ring (~600ms) */}
      <div className="relative mx-auto flex h-28 w-28 items-center justify-center">
        <svg viewBox="0 0 108 108" className="h-full w-full -rotate-90" aria-hidden="true">
          <defs>
            <linearGradient id="unmask-finale-ring" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#690719" />
              <stop offset="55%" stopColor="#a2233a" />
              <stop offset="100%" stopColor="#e78796" />
            </linearGradient>
          </defs>
          <circle
            cx="54"
            cy="54"
            r={RING_RADIUS}
            fill="none"
            stroke="var(--unmask-divider)"
            strokeWidth="6"
          />
          <m.circle
            cx="54"
            cy="54"
            r={RING_RADIUS}
            fill="none"
            stroke="url(#unmask-finale-ring)"
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={RING_CIRCUMFERENCE}
            initial={{ strokeDashoffset: reducedMotion ? 0 : RING_CIRCUMFERENCE }}
            animate={{ strokeDashoffset: 0 }}
            transition={{ duration: reducedMotion ? 0.01 : 0.62, ease: UNMASK_EASE.editorial }}
          />
        </svg>

        <m.div
          initial={reducedMotion ? { opacity: 1 } : { scale: 0.6, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ ...UNMASK_SPRINGS.bloom, delay: reducedMotion ? 0 : 0.24 }}
          className="absolute flex h-12 w-12 items-center justify-center rounded-full bg-[var(--unmask-core)] text-white shadow-md"
        >
          <Check className="h-6 w-6 stroke-[2.5]" />
        </m.div>
      </div>

      {/* Editorial Heading & Day Count */}
      <m.div
        initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.34, delay: reducedMotion ? 0 : 0.2, ease: UNMASK_EASE.editorial }}
        className="mt-4"
      >
        <p className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wide uppercase text-[var(--unmask-rose)]">
          <Sparkles className="h-3.5 w-3.5" />
          <span>{sectionLabel} Ritual Complete</span>
        </p>
        <h2 className="font-editorial mt-1 text-2xl font-medium text-[var(--unmask-text)]">
          Day {Math.max(1, dayCount)} Logged
        </h2>
        {typeof rollingCompletedDays === "number" && (
          <p className="mt-1 text-xs text-[var(--unmask-muted)] tabular-nums">
            {rollingCompletedDays} of last {rollingWindowDays} days consistent
          </p>
        )}
      </m.div>

      {/* Earned Milestone Badges (Day 1, 3, 7, 14, 30, 66, First Empty) */}
      {milestones.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          {milestones.map((badge, index) => (
            <m.div
              key={badge.id}
              initial={reducedMotion ? { opacity: 1 } : { opacity: 0, scale: 0.8, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{
                ...UNMASK_SPRINGS.bloom,
                delay: reducedMotion ? 0 : 0.35 + index * 0.08,
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--unmask-rose)]/25 bg-[var(--unmask-core)]/8 px-3 py-1 text-xs font-semibold text-[var(--unmask-core)] dark:bg-[var(--unmask-rose)]/20 dark:text-[#f5c0c8]"
            >
              <Award className="h-3.5 w-3.5" />
              <span>{badge.label}</span>
            </m.div>
          ))}
        </div>
      )}

      {/* Immediate Progress Camera Handoff (Peak-End Prompt) */}
      <m.div
        initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.38, delay: reducedMotion ? 0 : 0.32, ease: UNMASK_EASE.editorial }}
        className="mt-6 rounded-2xl border border-[var(--unmask-divider)] bg-[var(--unmask-canvas)] p-4 text-left"
      >
        <p className="text-sm font-semibold text-[var(--unmask-text)]">
          Document today&apos;s progress
        </p>
        <p className="mt-0.5 text-xs text-[var(--unmask-muted)]">
          Your future self will love comparing Day 1 to Day 30.
        </p>

        <div className="mt-3.5 flex flex-col gap-2 sm:flex-row">
          <m.button
            type="button"
            whileTap={reducedMotion ? undefined : { scale: 0.98 }}
            transition={UNMASK_SPRINGS.detent}
            onClick={onOpenProgressCamera}
            className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-[var(--unmask-core)] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[var(--unmask-rich)]"
          >
            <Camera className="h-4 w-4" />
            <span>Open Progress Camera</span>
          </m.button>

          <button
            type="button"
            onClick={onDismiss}
            className="inline-flex h-11 items-center justify-center rounded-xl px-4 text-xs font-medium text-[var(--unmask-muted)] transition hover:bg-[var(--unmask-surface)] hover:text-[var(--unmask-text)]"
          >
            Not today
          </button>
        </div>
      </m.div>
    </m.section>
  );
}
