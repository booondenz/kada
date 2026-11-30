/**
 * What the page hands the scene.
 *
 * Positions are already in the canvas's screen pixels (layout, or the pointer while dragging). The scene
 * projects them; it does not decide groups, and it does not import the API.
 */

export interface SceneOrb {
  id: number;
  x: number;
  y: number;
  z: number;
  r: number;
  dimmed: boolean;
  dragging: boolean;
  uploadId: number | null;
  originalUrl: string;
  shortCode: string;
}

export interface SceneLine {
  from: number;
  to: number;
  hot: boolean;
}

export interface SceneCamera {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
}

export interface StarfieldSceneProps {
  width: number;
  height: number;
  fovDeg: number;
  camera: SceneCamera;
  orbs: SceneOrb[];
  lines: SceneLine[];
  reduced: boolean;
  /** Idle or pointer motion. Reduced motion forces the demand loop and a snapped pose. */
  drift: boolean;
  onContextLost: () => void;
}
