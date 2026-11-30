/**
 * What a drop lands on.
 *
 * A lone orb is its centre plus its radius plus 24px. A group is the union of its visible members'
 * hit circles and the cluster box expanded by 24px, so a drop in a gap still joins the group.
 * The dragged orb is not a target: its circle follows the pointer, and counting it would make every
 * drop land on the orb being dragged.
 */

import { HIT_PADDING_PX } from "./model";

export interface HitOrb {
  id: number;
  x: number;
  y: number;
  r: number;
  folderId: number | null;
  grouped: boolean;
}

export type DropTarget =
  | { kind: "empty" }
  | { kind: "orb"; id: number }
  | { kind: "group"; folderId: number };

interface Candidate {
  target: DropTarget;
  /** Distance from the drop point to the candidate's centre. The nearest one wins. */
  distance: number;
}

function distance(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(ax - bx, ay - by);
}

function hitsCircle(x: number, y: number, orb: HitOrb): boolean {
  return distance(x, y, orb.x, orb.y) <= orb.r + HIT_PADDING_PX;
}

export function dropTarget(draggedId: number, x: number, y: number, orbs: HitOrb[]): DropTarget {
  const others = orbs.filter((orb) => orb.id !== draggedId);
  const candidates: Candidate[] = [];

  for (const orb of others) {
    if (orb.grouped) continue;
    if (!hitsCircle(x, y, orb)) continue;
    candidates.push({ target: { kind: "orb", id: orb.id }, distance: distance(x, y, orb.x, orb.y) });
  }

  const folderIds = [...new Set(others.filter((orb) => orb.grouped && orb.folderId != null).map((orb) => orb.folderId!))];
  for (const folderId of folderIds) {
    const members = others.filter((orb) => orb.folderId === folderId);
    if (members.length === 0) continue;
    const minX = Math.min(...members.map((orb) => orb.x - orb.r)) - HIT_PADDING_PX;
    const minY = Math.min(...members.map((orb) => orb.y - orb.r)) - HIT_PADDING_PX;
    const maxX = Math.max(...members.map((orb) => orb.x + orb.r)) + HIT_PADDING_PX;
    const maxY = Math.max(...members.map((orb) => orb.y + orb.r)) + HIT_PADDING_PX;
    const inBox = x >= minX && x <= maxX && y >= minY && y <= maxY;
    const inCircle = members.some((orb) => hitsCircle(x, y, orb));
    if (!inBox && !inCircle) continue;
    const cx = members.reduce((sum, orb) => sum + orb.x, 0) / members.length;
    const cy = members.reduce((sum, orb) => sum + orb.y, 0) / members.length;
    candidates.push({ target: { kind: "group", folderId }, distance: distance(x, y, cx, cy) });
  }

  if (candidates.length === 0) return { kind: "empty" };
  candidates.sort((a, b) => a.distance - b.distance);
  return candidates[0]!.target;
}
