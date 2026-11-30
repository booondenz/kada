import { useEffect, useRef } from "react";

/**
 * Decorative stars.
 *
 * One canvas, drawn when the size changes and then left alone. It is not a control, not in the tab
 * order, and not part of any line. There is no animation loop: a star that twinkles would be motion
 * the person did not ask for.
 */
export function BackgroundStars() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const parent = canvas?.parentElement;
    if (!canvas || !parent) return;

    const draw = () => {
      const width = parent.clientWidth;
      const height = parent.clientHeight;
      if (width < 1 || height < 1) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      const context = canvas.getContext("2d");
      if (!context) return;
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
      context.clearRect(0, 0, width, height);

      let seed = 1;
      const next = () => {
        seed = (seed * 16807) % 2147483647;
        return (seed - 1) / 2147483646;
      };
      const count = Math.max(24, Math.round((width * height) / 14000));
      for (let i = 0; i < count; i += 1) {
        const x = next() * width;
        const y = next() * height;
        const radius = next() * 1.1 + 0.35;
        context.fillStyle = `rgba(255,255,255,${0.28 + next() * 0.5})`;
        context.beginPath();
        context.arc(x, y, radius, 0, Math.PI * 2);
        context.fill();
      }
    };

    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(parent);
    return () => observer.disconnect();
  }, []);

  return (
    <canvas
      ref={ref}
      data-stars=""
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full"
    />
  );
}
