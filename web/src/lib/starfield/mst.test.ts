import { describe, expect, it } from "vitest";
import { euclideanMst, groupLines, incompleteFolderIds } from "./mst";

describe("euclideanMst", () => {
  it("connects two points with one edge and three points with two", () => {
    expect(euclideanMst([{ id: 1, x: 0, y: 0 }, { id: 2, x: 10, y: 0 }])).toEqual([[1, 2]]);
    const three = euclideanMst([
      { id: 1, x: 0, y: 0 },
      { id: 2, x: 10, y: 0 },
      { id: 3, x: 5, y: 8 },
    ]);
    expect(three).toHaveLength(2);
  });

  it("draws no edge when a group has fewer than two points", () => {
    expect(euclideanMst([{ id: 1, x: 0, y: 0 }])).toEqual([]);
  });
});

describe("groupLines", () => {
  const orbs = [
    { id: 1, x: 0, y: 0, folderId: 10, linkCount: 3 },
    { id: 2, x: 10, y: 0, folderId: 10, linkCount: 3 },
    { id: 3, x: 4, y: 8, folderId: 10, linkCount: 3 },
    { id: 4, x: 80, y: 80, folderId: 20, linkCount: 2 },
    { id: 5, x: 90, y: 80, folderId: 20, linkCount: 2 },
    { id: 6, x: 40, y: 40, folderId: null, linkCount: 0 },
    { id: 7, x: 50, y: 10, folderId: 30, linkCount: 1 },
  ];

  it("links only visible members of the same folder, and only when at least two are drawn", () => {
    const lines = groupLines(orbs);
    const folders = new Set(lines.map((line) => line.folderId));
    expect(folders).toEqual(new Set([10, 20]));
    expect(lines.filter((line) => line.folderId === 10)).toHaveLength(2);
    expect(lines.filter((line) => line.folderId === 20)).toHaveLength(1);
    expect(lines.some((line) => line.from === 6 || line.to === 6 || line.from === 7 || line.to === 7)).toBe(false);
  });

  it("still connects a dimmed member when that member is still drawn", () => {
    const lines = groupLines([
      { id: 1, x: 0, y: 0, folderId: 10, linkCount: 2 },
      { id: 2, x: 12, y: 0, folderId: 10, linkCount: 2 },
    ]);
    expect(lines).toEqual([{ folderId: 10, from: 1, to: 2 }]);
  });

  it("does not invent a line to a member that was not drawn", () => {
    const visible = [
      { id: 1, x: 0, y: 0, folderId: 10, linkCount: 4 },
      { id: 2, x: 8, y: 0, folderId: 10, linkCount: 4 },
    ];
    expect(groupLines(visible)).toHaveLength(1);
    expect(incompleteFolderIds(visible)).toEqual([10]);
  });

  it("names a folder incomplete when its full count is larger than the drawn members", () => {
    expect(incompleteFolderIds([{ id: 1, x: 0, y: 0, folderId: 10, linkCount: 5 }])).toEqual([10]);
    expect(incompleteFolderIds([{ id: 1, x: 0, y: 0, folderId: 10, linkCount: 1 }])).toEqual([]);
  });
});
