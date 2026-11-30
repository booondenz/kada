import type { ComponentType } from "react";
import type { StarfieldSceneProps } from "./types";

/** The only door into the 3D chunk. Callers keep this dynamic so three stays off the initial graph. */
export function loadStarfieldScene(): Promise<{ default: ComponentType<StarfieldSceneProps> }> {
  return import("./StarfieldScene");
}
