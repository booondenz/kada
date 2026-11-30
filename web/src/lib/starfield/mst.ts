/**
 * The line drawn through a group is a Euclidean minimum spanning tree of the orbs that are actually
 * on the canvas. Two orbs make one line, three make two, and a group never becomes a complete mesh.
 * Background stars are not in this input, and neither is a link from another folder.
 */

export interface MstPoint {
  id: number;
  x: number;
  y: number;
}

export function euclideanMst(points: MstPoint[]): Array<[number, number]> {
  if (points.length < 2) return [];

  const edges: Array<{ a: number; b: number; dist: number }> = [];
  for (let i = 0; i < points.length; i += 1) {
    for (let j = i + 1; j < points.length; j += 1) {
      const a = points[i]!;
      const b = points[j]!;
      const dx = a.x - b.x;
      const dy = a.y - b.y;
      edges.push({ a: a.id, b: b.id, dist: dx * dx + dy * dy });
    }
  }
  edges.sort((left, right) => left.dist - right.dist || left.a - right.a || left.b - right.b);

  const parent = new Map<number, number>();
  const find = (id: number): number => {
    const current = parent.get(id) ?? id;
    if (current === id) return id;
    const root = find(current);
    parent.set(id, root);
    return root;
  };
  const unite = (a: number, b: number) => {
    parent.set(find(a), find(b));
  };

  const chosen: Array<[number, number]> = [];
  for (const edge of edges) {
    if (find(edge.a) === find(edge.b)) continue;
    unite(edge.a, edge.b);
    chosen.push([edge.a, edge.b]);
    if (chosen.length === points.length - 1) break;
  }
  return chosen;
}

export interface LineOrb {
  id: number;
  x: number;
  y: number;
  folderId: number | null;
  /** Full folder size from GET /api/folders, not the number of orbs on the canvas. */
  linkCount: number;
}

export interface GroupLine {
  folderId: number;
  from: number;
  to: number;
}

/**
 * Lines among the orbs the caller passed. Dimmed orbs are included when the caller still draws them.
 * A folder with fewer than two drawn members gets nothing, even if the server knows of more.
 */
export function groupLines(orbs: LineOrb[]): GroupLine[] {
  const byFolder = new Map<number, LineOrb[]>();
  for (const orb of orbs) {
    if (orb.folderId == null || orb.linkCount < 2) continue;
    const members = byFolder.get(orb.folderId) ?? [];
    members.push(orb);
    byFolder.set(orb.folderId, members);
  }

  const lines: GroupLine[] = [];
  for (const [folderId, members] of byFolder) {
    if (members.length < 2) continue;
    for (const [from, to] of euclideanMst(members)) {
      lines.push({ folderId, from, to });
    }
  }
  return lines.sort((a, b) => a.folderId - b.folderId || a.from - b.from || a.to - b.to);
}

/** Folders whose server count is larger than the orbs currently drawn for them. */
export function incompleteFolderIds(orbs: LineOrb[]): number[] {
  const seen = new Map<number, { visible: number; total: number }>();
  for (const orb of orbs) {
    if (orb.folderId == null || orb.linkCount < 2) continue;
    const row = seen.get(orb.folderId) ?? { visible: 0, total: orb.linkCount };
    row.visible += 1;
    row.total = orb.linkCount;
    seen.set(orb.folderId, row);
  }
  return [...seen.entries()]
    .filter(([, row]) => row.total > row.visible)
    .map(([id]) => id)
    .sort((a, b) => a - b);
}
