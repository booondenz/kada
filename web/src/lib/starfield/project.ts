/**
 * Screen pixels and the deep world the scene draws.
 *
 * Layout still decides where an orb sits in the safe area. This module turns that pixel, plus the working
 * depth from the same hash, into a point the camera can see — and back again. The camera may yaw and pitch
 * a little, and it may slide farther than the old 14px cap, so near glass, orbs, and far stars separate.
 * Hit testing stays in the pixels this returns. A world-space neighbour that perspective pulls apart is not
 * a hit.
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
  /** Camera in world units. At rest it looks straight down -Z. Yaw and pitch stay inside a few degrees. */
  camera: Vec3 & Partial<Pick<CameraPose, "yaw" | "pitch">>;
}

/** A short lens: enough perspective to read depth, not enough to walk into the field. */
export const STARFIELD_FOV_DEG = 32;

/**
 * How far the camera may slide toward the pointer, in world units (one unit is one pixel at the working
 * plane). Larger than the old scene's 14 so near glass and far stars actually part company.
 */
export const PARALLAX_PX = 72;

/** The most the camera may turn. About ±8°, enough to show the side of a thick pane. */
export const MAX_YAW_RAD = (8 * Math.PI) / 180;
export const MAX_PITCH_RAD = (8 * Math.PI) / 180;

/**
 * How far the management camera steps back from the home rest pose.
 * One state change, then it stays there. Not a fly-through.
 */
export const STAGE_PULLBACK = 240;

/** Idle drift uses a fraction of the caps so the motion stays almost still. */
export const IDLE_FRACTION = 0.16;

export interface CameraPose extends Vec3 {
  /** Radians. Positive yaw turns the camera toward +X. Zero looks straight down -Z. */
  yaw: number;
  /** Radians. Positive pitch turns the camera toward +Y. */
  pitch: number;
}

export type CameraSurface = "home" | "stage";

export function restingCamera(width: number, height: number, fovDeg = STARFIELD_FOV_DEG): CameraPose {
  const fov = (fovDeg * Math.PI) / 180;
  const safeHeight = Math.max(height, 1);
  return { x: 0, y: 0, z: safeHeight / (2 * Math.tan(fov / 2)), yaw: 0, pitch: 0 };
}

/** The management pose: the same aim, pulled back so the glass stage sits in the field, then held. */
export function stageCamera(width: number, height: number, fovDeg = STARFIELD_FOV_DEG): CameraPose {
  const rest = restingCamera(width, height, fovDeg);
  return { ...rest, z: rest.z + STAGE_PULLBACK };
}

export function restingFrame(width: number, height: number, fovDeg = STARFIELD_FOV_DEG): ProjectionFrame {
  return { width, height, fovDeg, camera: restingCamera(width, height, fovDeg) };
}

export function asPose(camera: Vec3 & Partial<Pick<CameraPose, "yaw" | "pitch">>): CameraPose {
  return { x: camera.x, y: camera.y, z: camera.z, yaw: camera.yaw ?? 0, pitch: camera.pitch ?? 0 };
}

/**
 * Pointer parallax.
 *
 * A slide plus a small yaw and pitch, and only while the pointer is actually over the field. Reduced
 * motion, a pointer that has left, and keyboard control all return the straight-on pose with no in-between.
 */
export function cameraForPointer(
  width: number,
  height: number,
  pointer: ScreenPoint | null,
  reduced: boolean,
  fovDeg = STARFIELD_FOV_DEG,
): CameraPose {
  const rest = restingCamera(width, height, fovDeg);
  if (reduced || pointer == null || width <= 0 || height <= 0) return rest;
  return offsetPose(rest, width, height, pointer);
}

/**
 * Where the camera should be.
 *
 * Home faces the working plane. A management page uses the pulled-back pose. Reduced motion, a focused
 * field, a drag, an open layer, or a modal snap to that pose with drift and parallax both off. Otherwise
 * a pointer steers inside the caps, and an empty field drifts inside the same caps.
 */
export function poseTarget(input: {
  width: number;
  height: number;
  pointer: ScreenPoint | null;
  reduced: boolean;
  paused: boolean;
  surface: CameraSurface;
  timeMs: number;
  fovDeg?: number;
}): CameraPose {
  const fovDeg = input.fovDeg ?? STARFIELD_FOV_DEG;
  const rest = input.surface === "stage" ? stageCamera(input.width, input.height, fovDeg) : restingCamera(input.width, input.height, fovDeg);
  if (input.reduced || input.paused || input.width <= 0 || input.height <= 0) return rest;
  if (input.pointer) return offsetPose(rest, input.width, input.height, input.pointer);
  return idlePose(rest, input.timeMs);
}

/** Very slow motion locked inside the yaw and translation caps. Not a revolution and not a tour. */
export function idlePose(rest: CameraPose, timeMs: number): CameraPose {
  const t = timeMs / 1000;
  return {
    x: rest.x + Math.sin(t * 0.105) * PARALLAX_PX * IDLE_FRACTION,
    y: rest.y + Math.sin(t * 0.083 + 1.7) * PARALLAX_PX * IDLE_FRACTION,
    z: rest.z,
    yaw: rest.yaw + Math.sin(t * 0.07 + 0.4) * MAX_YAW_RAD * IDLE_FRACTION,
    pitch: rest.pitch + Math.sin(t * 0.061 + 2.2) * MAX_PITCH_RAD * IDLE_FRACTION,
  };
}

export function poseWithinCaps(pose: CameraPose, rest: CameraPose): boolean {
  return (
    Math.abs(pose.x - rest.x) <= PARALLAX_PX + 1e-6 &&
    Math.abs(pose.y - rest.y) <= PARALLAX_PX + 1e-6 &&
    Math.abs(pose.yaw - rest.yaw) <= MAX_YAW_RAD + 1e-6 &&
    Math.abs(pose.pitch - rest.pitch) <= MAX_PITCH_RAD + 1e-6 &&
    pose.z === rest.z
  );
}

function offsetPose(rest: CameraPose, width: number, height: number, pointer: ScreenPoint): CameraPose {
  const nx = clamp(pointer.x / width, 0, 1) * 2 - 1;
  const ny = clamp(pointer.y / height, 0, 1) * 2 - 1;
  return {
    x: rest.x + nx * PARALLAX_PX,
    y: rest.y - ny * PARALLAX_PX,
    z: rest.z,
    yaw: rest.yaw + nx * MAX_YAW_RAD,
    pitch: rest.pitch - ny * MAX_PITCH_RAD,
  };
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function lens(frame: ProjectionFrame): { tan: number; aspect: number } {
  const fov = (frame.fovDeg * Math.PI) / 180;
  return {
    tan: Math.tan(fov / 2),
    aspect: frame.width / Math.max(frame.height, 1),
  };
}

/** Camera axes. At yaw = pitch = 0 the camera looks down -Z, +X right, +Y up. */
export function cameraBasis(pose: CameraPose): { right: Vec3; up: Vec3; forward: Vec3 } {
  const cy = Math.cos(pose.yaw);
  const sy = Math.sin(pose.yaw);
  const cp = Math.cos(pose.pitch);
  const sp = Math.sin(pose.pitch);
  return {
    right: { x: cy, y: 0, z: -sy },
    up: { x: sy * sp, y: cp, z: cy * sp },
    forward: { x: -sy * cp, y: sp, z: -cy * cp },
  };
}

function dot(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

function addScaled(base: Vec3, dir: Vec3, scale: number): Vec3 {
  return { x: base.x + dir.x * scale, y: base.y + dir.y * scale, z: base.z + dir.z * scale };
}

/**
 * The world point that projects to this pixel at the given depth.
 *
 * `z` is the working depth from the layout hash, in the same units as the resting camera (one pixel at
 * the plane when the camera is straight on). Dragging passes the pointer pixel so the orb stays under
 * the cursor. Yaw and pitch tilt the ray; at zero they disappear and the old straight projection remains.
 */
export function screenToWorld(x: number, y: number, z: number, frame: ProjectionFrame): Vec3 {
  const pose = asPose(frame.camera);
  const { tan, aspect } = lens(frame);
  const { right, up, forward } = cameraBasis(pose);
  const ndcX = (x / Math.max(frame.width, 1)) * 2 - 1;
  const ndcY = 1 - (y / Math.max(frame.height, 1)) * 2;
  const dir = {
    x: right.x * ndcX * tan * aspect + up.x * ndcY * tan + forward.x,
    y: right.y * ndcX * tan * aspect + up.y * ndcY * tan + forward.y,
    z: right.z * ndcX * tan * aspect + up.z * ndcY * tan + forward.z,
  };
  if (Math.abs(dir.z) < 1e-8) return { x: pose.x, y: pose.y, z };
  const distance = (z - pose.z) / dir.z;
  return addScaled(pose, dir, distance);
}

/** Where a world point lands in the frame. Origin is the top-left, y grows downward, matching the DOM. */
export function worldToScreen(world: Vec3, frame: ProjectionFrame): ScreenPoint {
  const pose = asPose(frame.camera);
  const { tan, aspect } = lens(frame);
  const { right, up, forward } = cameraBasis(pose);
  const rel = { x: world.x - pose.x, y: world.y - pose.y, z: world.z - pose.z };
  const depth = dot(rel, forward);
  if (depth <= 0.001) {
    return { x: frame.width / 2, y: frame.height / 2 };
  }
  const ndcX = dot(rel, right) / (depth * tan * aspect);
  const ndcY = dot(rel, up) / (depth * tan);
  return {
    x: ((ndcX + 1) / 2) * frame.width,
    y: ((1 - ndcY) / 2) * frame.height,
  };
}
