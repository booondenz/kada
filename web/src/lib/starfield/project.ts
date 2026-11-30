/**
 * Screen pixels and the shallow world the scene draws.
 *
 * Layout still decides where an orb sits in the safe area. This module only turns that pixel, plus the
 * shallow z from the same hash, into a point on the plane the camera faces — and back again. Hit testing
 * stays in the pixels this returns. A world-space neighbour that perspective pulls apart is not a hit.
 */

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface ScreenPoint {
  x: number;
  y: number;
}

export interface ProjectionFrame {
  width: number;
  height: number;
  /** Vertical field of view, in degrees. The scene camera uses the same number. */
  fovDeg: number;
  /** Camera in world units. It looks straight down -Z; it does not orbit. */
  camera: Vec3;
}

/** A short lens: enough perspective to read depth, not enough to walk into the field. */
export const STARFIELD_FOV_DEG = 32;

/** The most the camera may slide toward the pointer, in world units (one unit is one pixel at rest). */
export const PARALLAX_PX = 14;

export function restingCamera(width: number, height: number, fovDeg = STARFIELD_FOV_DEG): Vec3 {
  const fov = (fovDeg * Math.PI) / 180;
  const safeHeight = Math.max(height, 1);
  return { x: 0, y: 0, z: safeHeight / (2 * Math.tan(fov / 2)) };
}

export function restingFrame(width: number, height: number, fovDeg = STARFIELD_FOV_DEG): ProjectionFrame {
  return { width, height, fovDeg, camera: restingCamera(width, height, fovDeg) };
}

/**
 * Pointer parallax.
 *
 * A small slide, and only while the pointer is actually over the field. Reduced motion, a pointer that
 * has left, and keyboard control all return the straight-on pose with no in-between.
 */
export function cameraForPointer(
  width: number,
  height: number,
  pointer: ScreenPoint | null,
  reduced: boolean,
  fovDeg = STARFIELD_FOV_DEG,
): Vec3 {
  const rest = restingCamera(width, height, fovDeg);
  if (reduced || pointer == null || width <= 0 || height <= 0) return rest;
  const nx = clamp(pointer.x / width, 0, 1) * 2 - 1;
  const ny = clamp(pointer.y / height, 0, 1) * 2 - 1;
  return { x: nx * PARALLAX_PX, y: -ny * PARALLAX_PX, z: rest.z };
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function lens(frame: ProjectionFrame): { tan: number; aspect: number; relZ: (z: number) => number } {
  const fov = (frame.fovDeg * Math.PI) / 180;
  const tan = Math.tan(fov / 2);
  const aspect = frame.width / Math.max(frame.height, 1);
  return {
    tan,
    aspect,
    relZ: (z: number) => frame.camera.z - z,
  };
}

/**
 * The world point that projects to this pixel at the given depth.
 *
 * `z` is the shallow depth from the layout hash, in the same units as the resting camera (one pixel at
 * the plane). Dragging passes the pointer pixel so the orb stays under the cursor.
 */
export function screenToWorld(x: number, y: number, z: number, frame: ProjectionFrame): Vec3 {
  const { tan, aspect, relZ } = lens(frame);
  const depth = relZ(z);
  const ndcX = (x / Math.max(frame.width, 1)) * 2 - 1;
  const ndcY = 1 - (y / Math.max(frame.height, 1)) * 2;
  return {
    x: ndcX * depth * tan * aspect + frame.camera.x,
    y: ndcY * depth * tan + frame.camera.y,
    z,
  };
}

/** Where a world point lands in the frame. Origin is the top-left, y grows downward, matching the DOM. */
export function worldToScreen(world: Vec3, frame: ProjectionFrame): ScreenPoint {
  const { tan, aspect, relZ } = lens(frame);
  const depth = relZ(world.z);
  if (depth <= 0.001) {
    return { x: frame.width / 2, y: frame.height / 2 };
  }
  const ndcX = (world.x - frame.camera.x) / (depth * tan * aspect);
  const ndcY = (world.y - frame.camera.y) / (depth * tan);
  return {
    x: ((ndcX + 1) / 2) * frame.width,
    y: ((1 - ndcY) / 2) * frame.height,
  };
}
