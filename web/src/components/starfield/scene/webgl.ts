/** The scene never asks the GPU for more than this many device pixels per CSS pixel. */
export const MAX_PIXEL_RATIO = 2;

/**
 * Whether this document can host the starfield.
 *
 * A missing context is a failed scene, not a cue to draw the old flat field. The probe uses its own
 * canvas so a later context loss on the visible one can be told apart from a browser that has no WebGL.
 */
export function webglAvailable(): boolean {
  if (typeof document === "undefined") return false;
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2") ?? canvas.getContext("webgl");
    return gl != null;
  } catch {
    return false;
  }
}
