import { createContext, useContext } from "react";
import type { CameraPose } from "@/lib/starfield/project";
import type { SceneLine, SceneOrb } from "../scene/types";

export interface HomePayload {
  orbs: SceneOrb[];
  lines: SceneLine[];
}

/**
 * The shell owns the one world. The home page publishes orbs into it and reads the camera back so the
 * DOM stays on the meshes. Management pages leave the payload empty, so the sky stays and the orbs do not.
 */
export interface WorldBridgeValue {
  owned: true;
  pose: CameraPose;
  failed: boolean;
  setHome: (home: HomePayload | null) => void;
  setPaused: (paused: boolean) => void;
  retry: () => void;
}

export const WorldBridgeContext = createContext<WorldBridgeValue | null>(null);

export function useWorldBridge(): WorldBridgeValue | null {
  return useContext(WorldBridgeContext);
}
