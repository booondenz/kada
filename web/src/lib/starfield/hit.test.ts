import { describe, expect, it } from "vitest";
import { dropTarget, type HitOrb } from "./hit";
import { passedDragThreshold } from "./model";

const lone = (id: number, x: number, y: number): HitOrb => ({
  id,
  x,
  y,
  r: 22,
  folderId: null,
  grouped: false,
});

describe("passedDragThreshold", () => {
  it("stays a click at 8px and becomes a drag only past it", () => {
    expect(passedDragThreshold(8, 0)).toBe(false);
    expect(passedDragThreshold(0, 8)).toBe(false);
    expect(passedDragThreshold(6, 6)).toBe(true);
    expect(passedDragThreshold(4, 0)).toBe(false);
  });
});

describe("dropTarget", () => {
  it("hits a lone orb inside its radius plus 24px and misses just outside", () => {
    const orbs = [lone(1, 0, 0), lone(2, 80, 0)];
    expect(dropTarget(1, 80 - (22 + 24), 0, orbs)).toEqual({ kind: "orb", id: 2 });
    expect(dropTarget(1, 80 + 22 + 24 + 1, 0, orbs)).toEqual({ kind: "empty" });
  });

  it("hits a group from the gap between its members", () => {
    const orbs: HitOrb[] = [
      { id: 1, x: 0, y: 0, r: 22, folderId: 9, grouped: true },
      { id: 2, x: 80, y: 0, r: 22, folderId: 9, grouped: true },
      lone(3, 400, 400),
    ];
    expect(dropTarget(3, 40, 0, orbs)).toEqual({ kind: "group", folderId: 9 });
  });

  it("picks the nearest centre when two targets overlap", () => {
    const orbs = [lone(1, 0, 0), lone(2, 30, 0), lone(3, 400, 0)];
    expect(dropTarget(3, 8, 0, orbs)).toEqual({ kind: "orb", id: 1 });
  });

  it("does not treat the dragged orb as a target", () => {
    expect(dropTarget(1, 0, 0, [lone(1, 0, 0)])).toEqual({ kind: "empty" });
  });
});
