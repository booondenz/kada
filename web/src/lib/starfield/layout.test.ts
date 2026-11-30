import { describe, expect, it } from "vitest";
import { defaultCardBox, GROUP_MEMBER_Z, layoutOrbs, SHALLOW_Z_LIMIT, shallowZ, type Box } from "./layout";

const viewport: Box = { x: 0, y: 0, width: 1200, height: 800 };

function place(links: { id: number; folderId: number | null; clicks?: number }[], folders: { id: number; linkCount: number }[], view = viewport) {
  return layoutOrbs(
    links.map((link) => ({ id: link.id, folderId: link.folderId, clicks: link.clicks ?? 0 })),
    folders,
    view,
    defaultCardBox(view),
  );
}

describe("layoutOrbs", () => {
  it("puts the same link in the same place every time", () => {
    const first = place([{ id: 7, folderId: null }, { id: 8, folderId: null }], []);
    const second = place([{ id: 8, folderId: null }, { id: 7, folderId: null }], []);
    expect(first).toEqual(second);
  });

  it("keeps a folder of two or more links clustered, and leaves a singleton loose", () => {
    const placed = place(
      [
        { id: 1, folderId: 10 },
        { id: 2, folderId: 10 },
        { id: 3, folderId: 11 },
        { id: 4, folderId: null },
      ],
      [
        { id: 10, linkCount: 2 },
        { id: 11, linkCount: 1 },
      ],
    );
    const a = placed.find((orb) => orb.id === 1)!;
    const b = placed.find((orb) => orb.id === 2)!;
    const loose = placed.find((orb) => orb.id === 3)!;
    expect(a.grouped).toBe(true);
    expect(b.grouped).toBe(true);
    expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeLessThan(160);
    expect(loose.grouped).toBe(false);
    expect(loose.folderId).toBe(11);
  });

  it("recomputes inside a resized viewport instead of keeping the old pixels", () => {
    const wide = place([{ id: 4, folderId: null }], []);
    const narrow = place([{ id: 4, folderId: null }], [], { x: 0, y: 0, width: 700, height: 500 });
    const left = wide[0]!;
    const right = narrow[0]!;
    expect(left.x === right.x && left.y === right.y).toBe(false);
  });

  it("keeps orbs out of the create card", () => {
    const card = defaultCardBox(viewport);
    const placed = place(
      Array.from({ length: 12 }, (_, index) => ({ id: index + 1, folderId: null })),
      [],
    );
    for (const orb of placed) {
      const inside =
        orb.x > card.x - orb.r &&
        orb.x < card.x + card.width + orb.r &&
        orb.y > card.y - orb.r &&
        orb.y < card.y + card.height + orb.r;
      expect(inside).toBe(false);
    }
  });

  it("spreads the working band much farther than ±28px and keeps a group tighter than that", () => {
    expect(SHALLOW_Z_LIMIT).toBeGreaterThan(28 * 4);
    expect(GROUP_MEMBER_Z * 2).toBeLessThan(SHALLOW_Z_LIMIT);
    let spread = 0;
    for (let i = 1; i <= 48; i += 1) {
      for (let j = i + 1; j <= 48; j += 1) {
        spread = Math.max(spread, Math.abs(shallowZ(`folder:${i}`) - shallowZ(`folder:${j}`)));
      }
    }
    expect(spread).toBeGreaterThan(GROUP_MEMBER_Z * 2);
    expect(spread).toBeGreaterThan(28);
  });

  it("gives every orb a shallow z and keeps a group on one plane", () => {
    const placed = place(
      [
        { id: 1, folderId: 10 },
        { id: 2, folderId: 10 },
        { id: 3, folderId: 10 },
        { id: 4, folderId: null },
      ],
      [{ id: 10, linkCount: 3 }],
    );
    const loose = placed.find((orb) => orb.id === 4)!;
    expect(loose.z).toBe(shallowZ("link:4"));
    expect(Math.abs(loose.z)).toBeLessThanOrEqual(SHALLOW_Z_LIMIT);
    const members = placed.filter((orb) => orb.grouped && orb.folderId === 10);
    const zs = members.map((orb) => orb.z);
    expect(Math.max(...zs) - Math.min(...zs)).toBeLessThanOrEqual(GROUP_MEMBER_Z * 2 + 0.001);
    for (const z of zs) expect(Math.abs(z)).toBeLessThanOrEqual(SHALLOW_Z_LIMIT + GROUP_MEMBER_Z);
  });

  it("separates orbs so they do not stack on one point", () => {
    const placed = place(
      Array.from({ length: 8 }, (_, index) => ({ id: index + 1, folderId: null })),
      [],
    );
    for (let i = 0; i < placed.length; i += 1) {
      for (let j = i + 1; j < placed.length; j += 1) {
        const a = placed[i]!;
        const b = placed[j]!;
        expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(a.r + b.r - 1);
      }
    }
  });
});
