import { useEffect, useRef } from "react";
import { drawGlobe } from "./globeMath";
import { useT } from "@/lib/i18n";

export type CountryCount = { code: string; count: number };

/**
 * A sphere the visitor can spin.
 *
 * Countries in `counts` are painted in. An empty list is a bare earth, which
 * is what the analytics page has to show: clicks are not stored with a country.
 */
export function Globe({ counts }: { counts: CountryCount[] }) {
  const t = useT();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const yaw = useRef(-105);
  const pitch = useRef(-18);
  const drag = useRef<{ x: number; y: number; yaw: number; pitch: number } | null>(null);
  const key = counts.map((row) => `${row.code}:${row.count}`).join("|");

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const countMap = new Map<string, number>();
    for (const row of counts) {
      const code = row.code.trim().toUpperCase();
      if (!code || row.count <= 0) continue;
      countMap.set(code, (countMap.get(code) ?? 0) + row.count);
    }

    let frame = 0;
    let stopped = false;

    const paint = () => {
      const size = Math.max(Math.floor(wrap.clientWidth), 1);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const px = Math.round(size * dpr);
      if (canvas.width !== px || canvas.height !== px) {
        canvas.width = px;
        canvas.height = px;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const dark = document.documentElement.dataset.theme === "dark";
      drawGlobe(ctx, size, size, yaw.current, pitch.current, countMap, dark);
    };

    const loop = () => {
      if (stopped) return;
      if (!reduce && !drag.current) yaw.current -= 0.18;
      paint();
      frame = requestAnimationFrame(loop);
    };

    paint();
    frame = requestAnimationFrame(loop);
    return () => {
      stopped = true;
      cancelAnimationFrame(frame);
    };
    // `key` is the counts. The ref object itself is stable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const nudge = (dyaw: number, dpitch: number) => {
    yaw.current += dyaw;
    pitch.current = Math.max(-60, Math.min(60, pitch.current + dpitch));
  };

  return (
    <div ref={wrapRef} data-globe="true" className="mx-auto aspect-square w-full max-w-[280px]">
      <canvas
        ref={canvasRef}
        width={300}
        height={300}
        role="img"
        aria-label={t("拖动可旋转")}
        tabIndex={0}
        className="h-full w-full cursor-grab touch-none rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          drag.current = { x: event.clientX, y: event.clientY, yaw: yaw.current, pitch: pitch.current };
        }}
        onPointerMove={(event) => {
          const active = drag.current;
          if (!active) return;
          yaw.current = active.yaw + (event.clientX - active.x) * 0.45;
          pitch.current = Math.max(-60, Math.min(60, active.pitch + (event.clientY - active.y) * 0.35));
        }}
        onPointerUp={() => {
          drag.current = null;
        }}
        onPointerCancel={() => {
          drag.current = null;
        }}
        onKeyDown={(event) => {
          if (event.key === "ArrowLeft") nudge(-10, 0);
          else if (event.key === "ArrowRight") nudge(10, 0);
          else if (event.key === "ArrowUp") nudge(0, -8);
          else if (event.key === "ArrowDown") nudge(0, 8);
          else return;
          event.preventDefault();
        }}
      />
    </div>
  );
}
