import { useEffect, useRef, useState, type RefObject } from "react";
import {
  poseTarget,
  restingCamera,
  type CameraPose,
  type CameraSurface,
  type ScreenPoint,
} from "@/lib/starfield/project";
import { usePrefersReducedMotion } from "@/lib/starfield/motion";

function samePose(a: CameraPose, b: CameraPose): boolean {
  return (
    Math.abs(a.x - b.x) < 0.05 &&
    Math.abs(a.y - b.y) < 0.05 &&
    Math.abs(a.z - b.z) < 0.05 &&
    Math.abs(a.yaw - b.yaw) < 0.0002 &&
    Math.abs(a.pitch - b.pitch) < 0.0002
  );
}

function editing(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && target.matches("input, textarea, select, [contenteditable='true']");
}

/**
 * The camera for one surface.
 *
 * Pointer yaw and slide while the pointer is over `bounds` (or the window, when there is no bounds).
 * Leaving, typing, dragging, an open layer, a dialog, or reduced motion returns the straight pose and
 * stops the drift. Otherwise the pose drifts inside the same caps.
 */
export function useWorldPose(options: {
  width: number;
  height: number;
  surface: CameraSurface;
  paused: boolean;
  /** When false the loop stops. Used while the document is hidden or the canvas is unmounted. */
  enabled?: boolean;
  boundsRef: RefObject<HTMLElement | null> | null;
}): { pose: CameraPose; parallax: boolean; drift: boolean } {
  const reduced = usePrefersReducedMotion();
  const { width, height, surface, paused, boundsRef, enabled = true } = options;
  const [pose, setPose] = useState<CameraPose>(() => restingCamera(width, height));
  const [mode, setMode] = useState<"rest" | "pointer" | "drift">("rest");
  const pointerRef = useRef<ScreenPoint | null>(null);
  const focusedRef = useRef(false);

  useEffect(() => {
    const onFocus = (event: FocusEvent) => {
      focusedRef.current = editing(event.target);
    };
    const onBlur = () => {
      focusedRef.current = editing(document.activeElement);
    };
    document.addEventListener("focusin", onFocus);
    document.addEventListener("focusout", onBlur);
    return () => {
      document.removeEventListener("focusin", onFocus);
      document.removeEventListener("focusout", onBlur);
    };
  }, []);

  useEffect(() => {
    const inside = (clientX: number, clientY: number): ScreenPoint | null => {
      const bounds = boundsRef?.current;
      if (!bounds) {
        if (clientX < 0 || clientY < 0 || clientX > width || clientY > height) return null;
        return { x: clientX, y: clientY };
      }
      const rect = bounds.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      if (clientX < rect.left || clientX > rect.right || clientY < rect.top || clientY > rect.bottom) return null;
      return { x: clientX - rect.left, y: clientY - rect.top };
    };
    const onMove = (event: PointerEvent) => {
      pointerRef.current = inside(event.clientX, event.clientY);
    };
    const onLeave = () => {
      pointerRef.current = null;
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerleave", onLeave);
    document.addEventListener("mouseleave", onLeave);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerleave", onLeave);
      document.removeEventListener("mouseleave", onLeave);
    };
  }, [boundsRef, width, height]);

  useEffect(() => {
    let raf = 0;
    const tick = (now: number) => {
      const dialog = document.querySelector("[role='dialog']");
      const hold = paused || reduced || focusedRef.current || dialog != null;
      const pointer = hold ? null : pointerRef.current;
      const next = poseTarget({
        width,
        height,
        pointer,
        reduced,
        paused: hold,
        surface,
        timeMs: now,
      });
      setPose((current) => (samePose(current, next) ? current : next));
      const nextMode = hold ? "rest" : pointer ? "pointer" : "drift";
      setMode((current) => (current === nextMode ? current : nextMode));
      if (!reduced) raf = window.requestAnimationFrame(tick);
    };
    if (reduced || !enabled) {
      pointerRef.current = null;
      tick(0);
      return;
    }
    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, [width, height, surface, paused, reduced, enabled]);

  return { pose, parallax: mode === "pointer", drift: mode === "drift" };
}
