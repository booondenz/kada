import { describe, expect, it } from "vitest";
import { dropTarget } from "./hit";
import { defaultCardBox, layoutOrbs } from "./layout";
import {
  cameraForPointer,
  PARALLAX_PX,
  restingFrame,
  screenToWorld,
  worldToScreen,
} from "./project";

const frame = restingFrame(1200, 800);

describe("screen projection", () => {
  it("round-trips a pixel through shallow depth", () => {
    for (const z of [-28, 0, 12, 28]) {
      const world = screenToWorld(400, 260, z, frame);
      const screen = worldToScreen(world, frame);
      expect(screen.x).toBeCloseTo(400, 4);
      expect(screen.y).toBeCloseTo(260, 4);
    }
  });

  it("round-trips while the camera has slid toward the pointer", () => {
    const shifted = { ...frame, camera: cameraForPointer(1200, 800, { x: 0, y: 0 }, false) };
    const world = screenToWorld(640, 400, 10, shifted);
    const screen = worldToScreen(world, shifted);
    expect(screen.x).toBeCloseTo(640, 4);
    expect(screen.y).toBeCloseTo(400, 4);
    expect(Math.abs(shifted.camera.x)).toBeCloseTo(PARALLAX_PX, 5);
  });

  it("returns the straight-on camera when motion is reduced or the pointer is gone", () => {
    const moved = cameraForPointer(1200, 800, { x: 0, y: 400 }, false);
    const reduced = cameraForPointer(1200, 800, { x: 0, y: 400 }, true);
    const gone = cameraForPointer(1200, 800, null, false);
    expect(moved.x).not.toBe(0);
    expect(reduced).toEqual(gone);
    expect(reduced.x).toBe(0);
    expect(reduced.y).toBe(0);
  });

  it("hits on projected screen pixels, not on world-space neighbours", () => {
    const placed = layoutOrbs(
      [{ id: 7, folderId: null, clicks: 0 }],
      [],
      { x: 0, y: 0, width: 1200, height: 800 },
      defaultCardBox({ width: 1200, height: 800 }),
    );
    const orb = placed[0]!;
    const world = screenToWorld(orb.x, orb.y, orb.z, frame);
    const screen = worldToScreen(world, frame);
    const hit = dropTarget(999, screen.x, screen.y, [
      { id: 7, x: screen.x, y: screen.y, r: orb.r, folderId: null, grouped: false },
    ]);
    const missed = dropTarget(999, world.x, world.y, [
      { id: 7, x: screen.x, y: screen.y, r: orb.r, folderId: null, grouped: false },
    ]);
    expect(hit).toEqual({ kind: "orb", id: 7 });
    expect(missed).toEqual({ kind: "empty" });
    expect(Math.hypot(world.x - screen.x, world.y - screen.y)).toBeGreaterThan(orb.r + 24);
  });
});
