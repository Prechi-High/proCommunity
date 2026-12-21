import { useEffect, useRef, useState } from "react";
import { useUnmaskReducedMotion } from "@/components/motion/MotionProvider";

const FULL_MS = 2500;
const REDUCED_MS = 300;

/** Advances 0→1 for door/light/camera reveal; replays when `playKey` changes. */
export function useShelfCinematic(playKey: number, enabled = true) {
  const reducedMotion = useUnmaskReducedMotion();
  const [progress, setProgress] = useState(reducedMotion ? 1 : 0);
  const [fadeOpacity, setFadeOpacity] = useState(reducedMotion ? 0 : 1);
  const raf = useRef<number | null>(null);
  const start = useRef<number | null>(null);

  useEffect(() => {
    if (!enabled) {
      setProgress(1);
      setFadeOpacity(0);
      return;
    }

    if (reducedMotion) {
      setProgress(0);
      setFadeOpacity(1);
      const t0 = window.setTimeout(() => setProgress(1), 40);
      const t1 = window.setTimeout(() => setFadeOpacity(0), REDUCED_MS);
      return () => {
        window.clearTimeout(t0);
        window.clearTimeout(t1);
      };
    }

    setProgress(0);
    setFadeOpacity(1);
    start.current = null;

    const duration = FULL_MS;
    const tick = (now: number) => {
      if (start.current === null) start.current = now;
      const elapsed = now - start.current;
      const p = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - p, 2.4);
      setProgress(eased);
      if (p < 0.12) setFadeOpacity(1 - p / 0.12);
      else setFadeOpacity(0);
      if (p < 1) raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => {
      if (raf.current !== null) cancelAnimationFrame(raf.current);
    };
  }, [playKey, reducedMotion, enabled]);

  return { progress, fadeOpacity, reducedMotion };
}