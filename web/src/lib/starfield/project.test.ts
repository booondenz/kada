import { describe, expect, it } from "vitest";
import { GLASS_Z } from "./depth";
import { dropTarget } from "./hit";
import { defaultCardBox, layoutOrbs } from "./layout";
import {
  cameraForPointer,
  idlePose,
  MAX_PITCH_RAD,
  MAX_YAW_RAD,
  PARALLAX_PX,
  poseTarget,
  poseWithinCaps,
  restingCamera,
  restingFrame,
  screenToWorld,
  STAGE_PULLBACK,
  stageCamera,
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

  it("slides farther than the old 14px cap and yaws at most about 8 degrees", () => {
    expect(PARALLAX_PX).toBeGreaterThan(14);
    const pose = cameraForPointer(1200, 800, { x: 0, y: 400 }, false);
    expect(Math.abs(pose.x)).toBeGreaterThan(14);
    expect(Math.abs(pose.yaw)).toBeGreaterThan(0);
    expect(Math.abs(pose.yaw)).toBeLessThanOrEqual(MAX_YAW_RAD + 1e-9);
    expect(Math.abs(pose.pitch)).toBeLessThanOrEqual(MAX_PITCH_RAD + 1e-9);
    expect(poseWithinCaps(pose, restingCamera(1200, 800))).toBe(true);
  });

  it("round-trips a pixel while the camera is yawed and pitched", () => {
    const camera = cameraForPointer(1200, 800, { x: 80, y: 140 }, false);
    const frame = { width: 1200, height: 800, fovDeg: 32, camera };
    for (const z of [-180, 0, 40, 180, GLASS_Z.topbar]) {
      const world = screenToWorld(220, 160, z, frame);
      const screen = worldToScreen(world, frame);
      expect(screen.x).toBeCloseTo(220, 3);
      expect(screen.y).toBeCloseTo(160, 3);
      expect(world.z).toBeCloseTo(z, 3);
    }
  });

  it("separates far stars, orbs, and near glass when the pointer moves the camera", () => {
    const pose = cameraForPointer(1200, 800, { x: 30, y: 400 }, false);
    const frame = { width: 1200, height: 800, fovDeg: 32, camera: pose };
    const sample = { x: 220, y: 40 };
    const far = worldToScreen({ ...sample, z: -2500 }, frame);
    const orb = worldToScreen({ ...sample, z: 0 }, frame);
    const glass = worldToScreen({ ...sample, z: GLASS_Z.topbar }, frame);
    expect(Math.abs(far.x - orb.x)).toBeGreaterThan(18);
    expect(Math.abs(glass.x - orb.x)).toBeGreaterThan(12);
    expect(Math.abs(glass.x - far.x)).toBeGreaterThan(Math.abs(orb.x - far.x));
  });

  it("keeps idle drift inside the caps and snaps it off when motion is reduced or paused", () => {
    const rest = restingCamera(1200, 800);
    const samples = [0, 1400, 8000, 22000, 64000].map((time) => idlePose(rest, time));
    expect(new Set(samples.map((pose) => pose.x.toFixed(4))).size).toBeGreaterThan(1);
    for (const pose of samples) expect(poseWithinCaps(pose, rest)).toBe(true);
    const reduced = poseTarget({
      width: 1200,
      height: 800,
      pointer: { x: 10, y: 10 },
      reduced: true,
      paused: false,
      surface: "home",
      timeMs: 8000,
    });
    const paused = poseTarget({
      width: 1200,
      height: 800,
      pointer: null,
      reduced: false,
      paused: true,
      surface: "home",
      timeMs: 8000,
    });
    expect(reduced).toEqual(rest);
    expect(paused).toEqual(rest);
    expect(reduced.yaw).toBe(0);
    expect(reduced.pitch).toBe(0);
  });

  it("pulls the management camera back once and keeps it aimed at the stage", () => {
    const home = restingCamera(1200, 800);
    const stage = stageCamera(1200, 800);
    expect(stage.z - home.z).toBe(STAGE_PULLBACK);
    expect(stage.yaw).toBe(0);
    expect(stage.pitch).toBe(0);
    expect(stage.x).toBe(0);
    const aimed = poseTarget({
      width: 1200,
      height: 800,
      pointer: null,
      reduced: true,
      paused: false,
      surface: "stage",
      timeMs: 0,
    });
    expect(aimed).toEqual(stage);
  });
});
