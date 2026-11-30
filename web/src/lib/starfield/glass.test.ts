import { describe, expect, it } from "vitest";
import { GLASS_LIFT, GLASS_THICKNESS, GLASS_Z, maxOrbZ } from "./depth";
import { glassBox, type GlassSample } from "./glass";
import { restingFrame } from "./project";

const frame = restingFrame(1200, 800);

function sample(partial: Partial<GlassSample> & Pick<GlassSample, "kind">): GlassSample {
  return {
    tone: "glass",
    x: 100,
    y: 80,
    width: 160,
    height: 40,
    lift: false,
    ...partial,
  };
}

describe("glass slabs", () => {
  it("gives every control a thickness and keeps the top bar nearer than the stage", () => {
    const top = glassBox(sample({ kind: "topbar" }), frame, false);
    const stage = glassBox(sample({ kind: "stage", y: 120, height: 480 }), frame, false);
    const create = glassBox(sample({ kind: "create", y: 280, height: 180 }), frame, false);
    expect(top.depth).toBe(GLASS_THICKNESS.topbar);
    expect(top.depth).toBeGreaterThanOrEqual(12);
    expect(stage.depth).toBeGreaterThanOrEqual(12);
    expect(top.z).toBeGreaterThan(stage.z);
    expect(create.z).toBeGreaterThan(maxOrbZ() - GLASS_THICKNESS.create);
    expect(create.z).toBeLessThan(top.z);
    expect(GLASS_Z.expand).toBeLessThan(GLASS_Z.topbar);
    expect(GLASS_Z.expand).toBeGreaterThan(maxOrbZ());
  });

  it("lifts toward the camera on hover and stays put when motion is reduced", () => {
    const rested = glassBox(sample({ kind: "button", tone: "brand" }), frame, false);
    const lifted = glassBox(sample({ kind: "button", tone: "brand", lift: true }), frame, false);
    const frozen = glassBox(sample({ kind: "button", tone: "brand", lift: true }), frame, true);
    expect(lifted.z - rested.z).toBeCloseTo(GLASS_LIFT, 4);
    expect(lifted.lift).toBe(GLASS_LIFT);
    expect(frozen.z).toBeCloseTo(rested.z, 4);
    expect(frozen.lift).toBe(0);
  });
});
