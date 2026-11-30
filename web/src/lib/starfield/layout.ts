/**
 * Where an orb sits.
 *
 * Nothing here is stored. An ungrouped link hashes `link.id` into the area that is not the top bar,
 * the create card, or the footer. A group hashes `folder.id` to one centre and seats its members
 * around it in `link.id` order. The same ids in the same viewport always land in the same place,
 * which is what keeps a group together after a refresh without remembering the drop point.
 */

export interface Point {
  x: number;
  y: number;
}

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface LayoutLink {
  id: number;
  folderId: number | null;
  clicks: number;
}

export interface LayoutFolder {
  id: number;
  linkCount: number;
}

export interface PlacedOrb {
  id: number;
  x: number;
  y: number;
  /** Working-band depth, in the same pixel units as x and y. A group stays one constellation. */
  z: number;
  r: number;
  folderId: number | null;
  grouped: boolean;
}

/**
 * How far an orb may sit off the working plane.
 *
 * The old scene capped this at ±28px, which read as a sticker on the glass. The working band is now deep
 * enough to separate from the background layers, and a group member only adds `GROUP_MEMBER_Z`, which is
 * much smaller than the distance between two group centres, so the constellation does not twist apart.
 */
export const SHALLOW_Z_LIMIT = 180;
export const GROUP_MEMBER_Z = 14;

/** Depth from the same hash the x/y layout uses. Nothing here is stored. */
export function shallowZ(seed: string, limit = SHALLOW_Z_LIMIT): number {
  return (unit(`${seed}:z`) - 0.5) * 2 * limit;
}

const SEPARATION_PASSES = 8;

/** A small click-count difference, capped so a popular link does not jump the layout. */
export function orbRadius(clicks: number): number {
  const extra = Math.min(4, Math.log10(Math.max(0, clicks) + 1) * 2);
  return 22 + extra;
}

export function hash32(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function unit(seed: string): number {
  return hash32(seed) / 4294967296;
}

export function isGroupedFolder(linkCount: number): boolean {
  return linkCount >= 2;
}

function usableRegions(viewport: Box, card: Box, margin: number): Box[] {
  const regions: Box[] = [
    { x: margin, y: margin, width: viewport.width - margin * 2, height: card.y - margin * 2 },
    {
      x: margin,
      y: card.y + card.height + margin,
      width: viewport.width - margin * 2,
      height: viewport.height - (card.y + card.height + margin) - margin,
    },
    { x: margin, y: card.y, width: card.x - margin * 2, height: card.height },
    {
      x: card.x + card.width + margin,
      y: card.y,
      width: viewport.width - (card.x + card.width + margin) - margin,
      height: card.height,
    },
  ];
  return regions.filter((region) => region.width >= 56 && region.height >= 56);
}

function pointInRegion(seed: string, region: Box): Point {
  return {
    x: region.x + unit(`${seed}:x`) * region.width,
    y: region.y + unit(`${seed}:y`) * region.height,
  };
}

function hashedPoint(seed: string, viewport: Box, card: Box, margin: number): Point {
  const regions = usableRegions(viewport, card, margin);
  if (regions.length === 0) {
    return pointInRegion(seed, {
      x: margin,
      y: margin,
      width: Math.max(1, viewport.width - margin * 2),
      height: Math.max(1, viewport.height - margin * 2),
    });
  }
  const index = Math.floor(unit(`${seed}:region`) * regions.length) % regions.length;
  return pointInRegion(seed, regions[index]!);
}

function clamp(value: number, min: number, max: number): number {
  if (max < min) return (min + max) / 2;
  return Math.min(max, Math.max(min, value));
}

function pushOutOfCard(point: Point, radius: number, card: Box): Point {
  const left = card.x - radius;
  const right = card.x + card.width + radius;
  const top = card.y - radius;
  const bottom = card.y + card.height + radius;
  if (point.x < left || point.x > right || point.y < top || point.y > bottom) return point;
  const toLeft = point.x - left;
  const toRight = right - point.x;
  const toTop = point.y - top;
  const toBottom = bottom - point.y;
  const nearest = Math.min(toLeft, toRight, toTop, toBottom);
  if (nearest === toLeft) return { x: left, y: point.y };
  if (nearest === toRight) return { x: right, y: point.y };
  if (nearest === toTop) return { x: point.x, y: top };
  return { x: point.x, y: bottom };
}

function clampToViewport(point: Point, radius: number, viewport: Box, margin: number): Point {
  return {
    x: clamp(point.x, margin + radius, viewport.width - margin - radius),
    y: clamp(point.y, margin + radius, viewport.height - margin - radius),
  };
}

function separate(orbs: PlacedOrb[], viewport: Box, card: Box, margin: number): void {
  for (let pass = 0; pass < SEPARATION_PASSES; pass += 1) {
    const ordered = [...orbs].sort((a, b) => a.id - b.id);
    for (let i = 0; i < ordered.length; i += 1) {
      for (let j = i + 1; j < ordered.length; j += 1) {
        const a = ordered[i]!;
        const b = ordered[j]!;
        const sameGroup = a.grouped && b.grouped && a.folderId != null && a.folderId === b.folderId;
        const min = a.r + b.r + (sameGroup ? 4 : 12);
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy) || 0.01;
        if (dist >= min) continue;
        const push = (min - dist) / 2;
        const ux = dx / dist;
        const uy = dy / dist;
        a.x -= ux * push;
        a.y -= uy * push;
        b.x += ux * push;
        b.y += uy * push;
      }
    }

    const groupIds = [...new Set(ordered.filter((orb) => orb.grouped && orb.folderId != null).map((orb) => orb.folderId!))].sort(
      (a, b) => a - b,
    );
    for (let i = 0; i < groupIds.length; i += 1) {
      for (let j = i + 1; j < groupIds.length; j += 1) {
        const aMembers = ordered.filter((orb) => orb.folderId === groupIds[i]);
        const bMembers = ordered.filter((orb) => orb.folderId === groupIds[j]);
        if (boxesOverlap(boundsOf(aMembers), boundsOf(bMembers), 8)) {
          const aCenter = centroid(aMembers);
          const bCenter = centroid(bMembers);
          const dx = bCenter.x - aCenter.x || 1;
          const dy = bCenter.y - aCenter.y || 0;
          const dist = Math.hypot(dx, dy) || 1;
          const push = 6;
          for (const orb of aMembers) {
            orb.x -= (dx / dist) * push;
            orb.y -= (dy / dist) * push;
          }
          for (const orb of bMembers) {
            orb.x += (dx / dist) * push;
            orb.y += (dy / dist) * push;
          }
        }
      }
    }

    for (const orb of orbs) {
      const pushed = pushOutOfCard(orb, orb.r, card);
      const clamped = clampToViewport(pushed, orb.r, viewport, margin);
      orb.x = clamped.x;
      orb.y = clamped.y;
    }
  }
}

function boundsOf(orbs: PlacedOrb[]): Box {
  const minX = Math.min(...orbs.map((orb) => orb.x - orb.r));
  const minY = Math.min(...orbs.map((orb) => orb.y - orb.r));
  const maxX = Math.max(...orbs.map((orb) => orb.x + orb.r));
  const maxY = Math.max(...orbs.map((orb) => orb.y + orb.r));
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}

function boxesOverlap(a: Box, b: Box, padding: number): boolean {
  return a.x - padding < b.x + b.width + padding && a.x + a.width + padding > b.x - padding && a.y - padding < b.y + b.height + padding && a.y + a.height + padding > b.y - padding;
}

function centroid(orbs: PlacedOrb[]): Point {
  const x = orbs.reduce((sum, orb) => sum + orb.x, 0) / orbs.length;
  const y = orbs.reduce((sum, orb) => sum + orb.y, 0) / orbs.length;
  return { x, y };
}

/**
 * Places every link. `viewport` is the starfield itself, already inset from the top bar and the footer.
 * `card` is the create card measured in that same space.
 */
export function layoutOrbs(
  links: LayoutLink[],
  folders: LayoutFolder[],
  viewport: Box,
  card: Box,
  margin = 16,
): PlacedOrb[] {
  const counts = new Map(folders.map((folder) => [folder.id, folder.linkCount]));
  const groupedIds = new Map<number, number[]>();
  const loose: LayoutLink[] = [];

  for (const link of links) {
    const count = link.folderId == null ? 0 : (counts.get(link.folderId) ?? 0);
    if (link.folderId != null && isGroupedFolder(count)) {
      const members = groupedIds.get(link.folderId) ?? [];
      members.push(link.id);
      groupedIds.set(link.folderId, members);
    } else {
      loose.push(link);
    }
  }

  const byId = new Map(links.map((link) => [link.id, link]));
  const placed: PlacedOrb[] = [];

  for (const link of loose) {
    const point = hashedPoint(`link:${link.id}`, viewport, card, margin);
    placed.push({
      id: link.id,
      x: point.x,
      y: point.y,
      z: shallowZ(`link:${link.id}`),
      r: orbRadius(link.clicks),
      folderId: link.folderId,
      grouped: false,
    });
  }

  for (const [folderId, memberIds] of groupedIds) {
    const center = hashedPoint(`folder:${folderId}`, viewport, card, margin);
    const ordered = [...memberIds].sort((a, b) => a - b);
    const ring = 30 + Math.max(0, ordered.length - 2) * 6;
    ordered.forEach((id, index) => {
      const link = byId.get(id);
      const angle = (Math.PI * 2 * index) / ordered.length + unit(`link:${id}:angle`) * 0.2;
      const radius = ordered.length === 1 ? 0 : ring;
      placed.push({
        id,
        x: center.x + Math.cos(angle) * radius,
        y: center.y + Math.sin(angle) * radius,
        z: shallowZ(`folder:${folderId}`) + shallowZ(`link:${id}:member`, GROUP_MEMBER_Z),
        r: orbRadius(link?.clicks ?? 0),
        folderId,
        grouped: true,
      });
    });
  }

  separate(placed, viewport, card, margin);
  return placed.sort((a, b) => a.id - b.id);
}

/** The create card's reserved rectangle before it has been measured. */
export function defaultCardBox(viewport: { width: number; height: number }): Box {
  const width = Math.min(440, Math.max(280, viewport.width - 48));
  const height = Math.min(240, Math.max(160, viewport.height * 0.36));
  return {
    x: (viewport.width - width) / 2,
    y: (viewport.height - height) / 2,
    width,
    height,
  };
}
