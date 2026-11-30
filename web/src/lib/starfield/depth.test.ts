import { describe, expect, it } from "vitest";
import { GROUP_MEMBER_Z, SHALLOW_Z_LIMIT } from "./layout";
import {
  GLASS_LIFT,
  GLASS_THICKNESS,
  GLASS_Z,
  glassInFrontOfOrbs,
  maxOrbZ,
  STAR_LAYERS,
  starCount,
  starPositions,
  type GlassKind,
} from "./depth";

describe("star layers", () => {
  it("stacks far, mid, and a nearer working band, with size and opacity falling off", () => {
    expect(STAR_LAYERS.map((layer) => layer.id)).toEqual(["far", "mid", "near"]);
    for (let i = 0; i < STAR_LAYERS.length - 1; i += 1) {
      const far = STAR_LAYERS[i]!;
      const near = STAR_LAYERS[i + 1]!;
      expect(far.maxZ).toBeLessThan(near.minZ);
      expect(far.size).toBeLessThan(near.size);
      expect(far.opacity).toBeLessThan(near.opacity);
    }
    const nearestBackground = STAR_LAYERS[STAR_LAYERS.length - 1]!;
    expect(nearestBackground.maxZ).toBeLessThan(-SHALLOW_Z_LIMIT);
  });

  it("keeps every star inside its layer and under the point cap", () => {
    for (const layer of STAR_LAYERS) {
      const count = starCount(layer, 1440, 900);
      expect(count).toBeGreaterThan(40);
      expect(count).toBeLessThanOrEqual(520);
      const coords = starPositions(layer, 1440, 900);
      expect(coords.length / 3).toBe(count);
      for (let i = 0; i < count; i += 1) {
        const z = coords[i * 3 + 2]!;
        expect(z).toBeGreaterThanOrEqual(layer.minZ);
        expect(z).toBeLessThanOrEqual(layer.maxZ);
      }
    }
  });
});

describe("glass depth", () => {
  const kinds = Object.keys(GLASS_Z) as GlassKind[];

  it("puts every glass kind in front of the orbs, with measurable thickness", () => {
    expect(maxOrbZ()).toBe(SHALLOW_Z_LIMIT + GROUP_MEMBER_Z);
    for (const kind of kinds) {
      expect(glassInFrontOfOrbs(kind)).toBe(true);
      expect(GLASS_THICKNESS[kind]).toBeGreaterThanOrEqual(12);
    }
  });

  it("keeps the top bar nearer than the stage, and the create card and expand layer between the bar and the orbs", () => {
    expect(GLASS_Z.topbar).toBeGreaterThan(GLASS_Z.stage);
    expect(GLASS_Z.create).toBeGreaterThan(maxOrbZ());
    expect(GLASS_Z.expand).toBeGreaterThan(maxOrbZ());
    expect(GLASS_Z.create).toBeLessThan(GLASS_Z.topbar);
    expect(GLASS_Z.expand).toBeLessThan(GLASS_Z.topbar);
    expect(GLASS_Z.menu).toBeGreaterThan(GLASS_Z.stage);
    expect(GLASS_Z.modal).toBeGreaterThan(GLASS_Z.topbar);
    expect(GLASS_LIFT).toBeGreaterThan(0);
  });
});
