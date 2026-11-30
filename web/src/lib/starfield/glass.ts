/**
 * A glass control is a thick slab in front of the orbs, aligned to a DOM rectangle.
 *
 * The DOM rectangle is the hit target and the contrast plate. The slab is a few pixels larger, so the
 * rim and the thickness belong to the scene. Hover and focus step the slab toward the camera; reduced
 * motion leaves it where it is.
 */

import { GLASS_LIFT, GLASS_RIM_PX, GLASS_THICKNESS, GLASS_Z, type GlassKind } from "./depth";
import { screenToWorld, type ProjectionFrame } from "./project";

export interface GlassSample {
  kind: GlassKind;
  tone: "brand" | "glass" | "neutral";
  x: number;
  y: number;
  width: number;
  height: number;
  lift: boolean;
}

export interface GlassBox {
  kind: GlassKind;
  tone: GlassSample["tone"];
  x: number;
  y: number;
  z: number;
  width: number;
  height: number;
  depth: number;
  lift: number;
}

export function glassBox(sample: GlassSample, frame: ProjectionFrame, reduced: boolean): GlassBox {
  const lift = sample.lift && !reduced ? GLASS_LIFT : 0;
  const frontZ = GLASS_Z[sample.kind] + lift;
  const x0 = sample.x - GLASS_RIM_PX;
  const y0 = sample.y - GLASS_RIM_PX;
  const x1 = sample.x + sample.width + GLASS_RIM_PX;
  const y1 = sample.y + sample.height + GLASS_RIM_PX;
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  const depth = GLASS_THICKNESS[sample.kind];
  const center = screenToWorld(cx, cy, frontZ, frame);
  const right = screenToWorld(x1, cy, frontZ, frame);
  const down = screenToWorld(cx, y1, frontZ, frame);
  return {
    kind: sample.kind,
    tone: sample.tone,
    x: center.x,
    y: center.y,
    z: center.z - depth / 2,
    width: Math.max(1, Math.hypot(right.x - center.x, right.y - center.y, right.z - center.z) * 2),
    height: Math.max(1, Math.hypot(down.x - center.x, down.y - center.y, down.z - center.z) * 2),
    depth,
    lift,
  };
}
