/**
 * What the dashboard hands the scene.
 *
 * Positions are already in screen pixels (layout, or the pointer while dragging). The scene projects
 * them; it does not decide groups, and it does not import the API.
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
}

export interface StarfieldSceneProps {
  width: number;
  height: number;
  fovDeg: number;
  camera: SceneCamera;
  orbs: SceneOrb[];
  lines: SceneLine[];
  reduced: boolean;
  onContextLost: () => void;
}
