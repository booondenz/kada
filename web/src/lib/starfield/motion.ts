import { useEffect, useState } from "react";

/**
 * How long a state change takes.
 *
 * The dashboard's 2D motion (the card, the expand layer, the bar, the menu) reads this instead of a CSS
 * transition. Reduced motion is zero: the element is at the next pose on the frame it changes.
 */
export function motionDurationMs(reduced: boolean): number {
  return reduced ? 0 : 200;
}

export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Keeps a closing layer mounted for `holdMs` so Motion can play the leave, then drops it.
 *
 * Opening is immediate: the active id wins on the same render. A drag passes `0`, because the plan
 * closes the expand layer the moment the gesture is a drag.
 */
export function useHeldId(active: number | null, holdMs: number): { id: number | null; closing: boolean } {
  const [held, setHeld] = useState<number | null>(active);

  useEffect(() => {
    if (active != null) {
      setHeld(active);
      return;
    }
    if (holdMs <= 0) {
      setHeld(null);
      return;
    }
    const timer = window.setTimeout(() => setHeld(null), holdMs);
    return () => window.clearTimeout(timer);
  }, [active, holdMs]);

  return { id: active ?? held, closing: active == null && held != null };
}

/** Same hold as `useHeldId`, for a menu or a disclosure that is either open or not. */
export function useHeldFlag(active: boolean, holdMs: number): { shown: boolean; closing: boolean } {
  const [held, setHeld] = useState(active);

  useEffect(() => {
    if (active) {
      setHeld(true);
      return;
    }
    if (holdMs <= 0) {
      setHeld(false);
      return;
    }
    const timer = window.setTimeout(() => setHeld(false), holdMs);
    return () => window.clearTimeout(timer);
  }, [active, holdMs]);

  return { shown: active || held, closing: !active && held };
}

export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(prefersReducedMotion);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => setReduced(query.matches);
    apply();
    query.addEventListener("change", apply);
    return () => query.removeEventListener("change", apply);
  }, []);

  return reduced;
}
