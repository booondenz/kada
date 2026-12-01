import landData from "./land.json";

/**
 * Orthographic earth.
 *
 * A click log can name a country, and the globe paints those countries in. The
 * analytics API does not return that breakdown today — nothing writes the
 * column — so the page passes an empty list and the sphere stays unhighlighted.
 * The geometry is still here, because a highlight with no earth under it is
 * just a number.
 */

export type LandCountry = {
  code: string;
  rings: number[][][];
  dots: number[][];
};

export const LAND = landData as { countries: LandCountry[] };

export type Vec3 = { x: number; y: number; z: number };

/**
 * Rotate a geographic point into view.
 *
 * `yaw` and `pitch` are degrees. Positive z faces the camera. Longitude 0 at
 * yaw 0 sits on the meridian facing the viewer, which is the prime meridian.
 */
export function rotate(lonDeg: number, latDeg: number, yaw: number, pitch: number): Vec3 {
  const λ = ((lonDeg + yaw) * Math.PI) / 180;
  const φ = (latDeg * Math.PI) / 180;
  const cosφ = Math.cos(φ);
  const x = cosφ * Math.sin(λ);
  const y = Math.sin(φ);
  const z = cosφ * Math.cos(λ);
  const cp = Math.cos((pitch * Math.PI) / 180);
  const sp = Math.sin((pitch * Math.PI) / 180);
  return { x, y: y * cp - z * sp, z: y * sp + z * cp };
}

/**
 * Draw one frame. `counts` maps an ISO 3166-1 alpha-2 code to clicks.
 * Codes the land set does not know are skipped here; the legend still lists them.
 */
export function drawGlobe(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  yaw: number,
  pitch: number,
  counts: Map<string, number>,
  dark: boolean,
) {
  ctx.clearRect(0, 0, width, height);
  const cx = width / 2;
  const cy = height / 2;
  const r = Math.min(width, height) * 0.46;
  if (r < 2) return;

  const ocean = ctx.createRadialGradient(cx - r * 0.28, cy - r * 0.32, r * 0.15, cx, cy, r);
  if (dark) {
    ocean.addColorStop(0, "#2a5d86");
    ocean.addColorStop(1, "#102433");
  } else {
    ocean.addColorStop(0, "#e7f3fc");
    ocean.addColorStop(1, "#8eb6d8");
  }
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = ocean;
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r - 0.5, 0, Math.PI * 2);
  ctx.clip();

  let max = 1;
  for (const count of counts.values()) {
    if (count > max) max = count;
  }

  const ordered = [...LAND.countries].sort((a, b) => {
    const ah = (counts.get(a.code) ?? 0) > 0 ? 1 : 0;
    const bh = (counts.get(b.code) ?? 0) > 0 ? 1 : 0;
    return ah - bh;
  });

  for (const country of ordered) {
    paintCountry(ctx, country, cx, cy, r, yaw, pitch, counts.get(country.code) ?? 0, max, dark);
  }

  const shade = ctx.createRadialGradient(cx - r * 0.15, cy - r * 0.2, r * 0.55, cx, cy, r);
  shade.addColorStop(0, "rgba(0,0,0,0)");
  shade.addColorStop(1, dark ? "rgba(0,0,0,0.5)" : "rgba(18, 48, 78, 0.28)");
  ctx.fillStyle = shade;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  const spec = ctx.createRadialGradient(cx - r * 0.36, cy - r * 0.4, r * 0.02, cx - r * 0.22, cy - r * 0.26, r * 0.62);
  spec.addColorStop(0, dark ? "rgba(255,255,255,0.18)" : "rgba(255,255,255,0.55)");
  spec.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = spec;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.strokeStyle = dark ? "rgba(255,255,255,0.2)" : "rgba(90, 130, 168, 0.55)";
  ctx.lineWidth = 1;
  ctx.stroke();
}

function paintCountry(
  ctx: CanvasRenderingContext2D,
  country: LandCountry,
  cx: number,
  cy: number,
  r: number,
  yaw: number,
  pitch: number,
  count: number,
  max: number,
  dark: boolean,
) {
  const highlighted = count > 0;
  const alpha = highlighted ? 0.55 + 0.45 * (count / max) : 1;
  ctx.fillStyle = highlighted
    ? `rgba(37, 99, 235, ${alpha})`
    : dark
      ? "#9aafc2"
      : "#f8fafc";

  // Two degrees of latitude is the dot spacing. The square is a little larger
  // than that step so neighbouring dots meet and read as land, not confetti.
  const step = ((2 * Math.PI) / 180) * r * 1.35;
  for (const pair of country.dots) {
    const lon = pair[0];
    const lat = pair[1];
    if (lon === undefined || lat === undefined) continue;
    const p = rotate(lon, lat, yaw, pitch);
    if (p.z <= 0.02) continue;
    const sx = cx + p.x * r;
    const sy = cy - p.y * r;
    const s = step * (0.35 + 0.75 * p.z);
    ctx.fillRect(sx - s / 2, sy - s / 2, s, s);
  }

  ctx.strokeStyle = highlighted
    ? "rgba(30, 64, 175, 0.95)"
    : dark
      ? "rgba(16, 24, 32, 0.35)"
      : "rgba(148, 163, 184, 0.95)";
  ctx.lineWidth = highlighted ? 1.25 : 0.7;
  ctx.lineJoin = "round";
  ctx.beginPath();
  for (const ring of country.rings) {
    let open = false;
    for (const pair of ring) {
      const lon = pair[0];
      const lat = pair[1];
      if (lon === undefined || lat === undefined) continue;
      const p = rotate(lon, lat, yaw, pitch);
      if (p.z <= 0) {
        open = false;
        continue;
      }
      const sx = cx + p.x * r;
      const sy = cy - p.y * r;
      if (!open) {
        ctx.moveTo(sx, sy);
        open = true;
      } else {
        ctx.lineTo(sx, sy);
      }
    }
  }
  ctx.stroke();
}
