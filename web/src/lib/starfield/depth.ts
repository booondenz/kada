/**
 * How deep the world is.
 *
 * #72 kept orbs inside ±28px and one sheet of background points. This scale is the replacement: three
 * background layers far enough apart to read as a volume, a working band much deeper than that cap, and
 * near glass in front of the orbs. Same-group members stay a constellation because their z span is
 * smaller than the span between group centres.
 *
 * Nothing here is stored. z grows toward the camera, which sits on the positive side and looks down -Z.
 */

import { GROUP_MEMBER_Z, SHALLOW_Z_LIMIT } from "./layout";

export interface StarLayer {
  id: "far" | "mid" | "near";
  /** More negative is farther from the camera. */
  minZ: number;
  maxZ: number;
  size: number;
  opacity: number;
  /** Larger density means fewer points. One buffer per layer, never one mesh per star. */
  density: number;
}

/**
 * Far, mid, and the nearer working-band background.
 *
 * The near layer stays behind the orb band (`SHALLOW_Z_LIMIT`) so a background star cannot sit in
 * front of a short link. Sizes and opacity fall off with distance.
 */
export const STAR_LAYERS: readonly StarLayer[] = [
  // Sizes are world units. Perspective shrinks them, so a far point stays a speck and a nearer one stays
  // clearly larger. The numbers are big enough that the far layer is still a visible point, not a subpixel.
  { id: "far", minZ: -3600, maxZ: -1800, size: 22, opacity: 0.62, density: 7200 },
  { id: "mid", minZ: -1680, maxZ: -720, size: 30, opacity: 0.8, density: 12000 },
  { id: "near", minZ: -680, maxZ: -260, size: 38, opacity: 0.92, density: 20000 },
];

export const STAR_LAYER_CAP = 520;

/** Near-field glass, far to near. Every value is in front of the working band. */
export const GLASS_Z = {
  label: 240,
  expand: 320,
  create: 350,
  stage: 430,
  filing: 500,
  button: 540,
  menu: 590,
  topbar: 620,
  modal: 700,
  card: 460,
} as const;

export type GlassKind = keyof typeof GLASS_Z;

/** World-unit thickness. A plate of thickness 0 would be the flat skin this replaces. */
export const GLASS_THICKNESS: Record<GlassKind, number> = {
  label: 12,
  expand: 22,
  create: 26,
  stage: 40,
  filing: 16,
  button: 14,
  menu: 18,
  topbar: 18,
  modal: 22,
  card: 18,
};

/** How far a hovered or focused control steps toward the camera. A state, not a loop. */
export const GLASS_LIFT = 28;

/** The mesh is this many screen pixels larger than the DOM plate, so the rim is the glass. */
export const GLASS_RIM_PX = 8;

export function starCount(layer: StarLayer, width: number, height: number): number {
  const area = Math.max(1, width) * Math.max(1, height);
  return Math.min(STAR_LAYER_CAP, Math.max(40, Math.round(area / layer.density)));
}

/**
 * One buffer of background stars. Deterministic for a layer and a viewport. z stays inside the layer,
 * and the cloud is wider than the viewport so a small yaw does not show an empty edge.
 */
export function starPositions(layer: StarLayer, width: number, height: number): Float32Array {
  const count = starCount(layer, width, height);
  const coords = new Float32Array(count * 3);
  let seed = hashLayer(layer.id);
  const next = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  const span = layer.maxZ - layer.minZ;
  for (let i = 0; i < count; i += 1) {
    coords[i * 3] = (next() - 0.5) * width * 2.6;
    coords[i * 3 + 1] = (next() - 0.5) * height * 2.6;
    coords[i * 3 + 2] = layer.minZ + next() * span;
  }
  return coords;
}

function hashLayer(id: string): number {
  let hash = 2166136261;
  for (let i = 0; i < id.length; i += 1) {
    hash ^= id.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const mixed = (hash >>> 0) % 2147483646;
  return mixed + 1;
}

/** The nearest an orb can sit, including a group member's extra offset. */
export function maxOrbZ(): number {
  return SHALLOW_Z_LIMIT + GROUP_MEMBER_Z;
}

export function glassInFrontOfOrbs(kind: GlassKind): boolean {
  return GLASS_Z[kind] > maxOrbZ();
}
