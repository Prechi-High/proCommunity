/**
 * Choreography timings for the ritual player "use product" sequence.
 * Tuned so the drop + % drain read clearly before advancing.
 */
export const RITUAL_USE_DECREMENT_PERCENT = 4;

export const RITUAL_MOTION = {
  /** Hold-to-apply detent (ms) */
  holdMs: 380,
  /** Liquid drop + drain animation */
  dispenseMs: 720,
  /** Beat between drain settling and success badge */
  successBeatMs: 280,
  /** Warm success micro-moment before step advance */
  shineMs: 360,
  /** Total time from apply → onComplete (full motion path) */
  advanceAfterUseMs: 1_280,
  /** Reduced-motion apply → advance */
  advanceAfterUseReducedMs: 120,
  skipAdvanceMs: 380,
  skipAdvanceReducedMs: 60,
} as const;

export function ritualUseAdvanceDelay(reducedMotion: boolean): number {
  return reducedMotion ? RITUAL_MOTION.advanceAfterUseReducedMs : RITUAL_MOTION.advanceAfterUseMs;
}