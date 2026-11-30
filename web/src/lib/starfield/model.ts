/**
 * The numbers the starfield gestures are built on.
 *
 * They are the plan's, not a tuning set: a drag starts only after the pointer has moved more than 8px,
 * a long-press of about 400ms picks an orb up on touch, and a drop hits a circle expanded by 24px.
 */

export const DRAG_THRESHOLD_PX = 8;
export const HIT_PADDING_PX = 24;
export const LONG_PRESS_MS = 400;
export const MOVE_STEP_PX = 24;
export const STARFIELD_PAGE_SIZE = 100;

/** Default folder name when two ungrouped orbs are dropped together. Translated per locale at the call. */
export const UNNAMED_GROUP_SOURCE = "未命名分组";

/** True once the pointer has moved far enough that the gesture is a drag, not a click. */
export function passedDragThreshold(dx: number, dy: number): boolean {
  return dx * dx + dy * dy > DRAG_THRESHOLD_PX * DRAG_THRESHOLD_PX;
}

/**
 * How an orb is reached from the keyboard.
 *
 * A short list stays in the tab order. A long one is one tab stop plus arrow keys, so tabbing never
 * walks a hundred nodes before it reaches the create card.
 */
export function orbTabIndex(index: number, activeIndex: number, count: number): number {
  if (count <= 12) return 0;
  return index === activeIndex ? 0 : -1;
}

export interface StarLink {
  id: number;
  short_code: string;
  short_url: string;
  original_url: string;
  title: string;
  click_count: number;
  is_active: boolean;
  expires_at: string | null;
  blocked_at: string | null;
  folder_id: number | null;
  upload_id: number | null;
}

interface RawLink {
  id: number;
  short_code?: string;
  short_url?: string;
  original_url?: string;
  title?: string | null;
  click_count?: number;
  is_active?: boolean;
  expires_at?: string | null;
  blocked_at?: string | null;
  folder_id?: number | null;
  upload_id?: number | null;
}

/** A missing folder and a zero folder are the same fact: the link is not in a folder. */
export function normalizeFolderId(folderId: number | null | undefined): number | null {
  if (folderId == null || folderId <= 0) return null;
  return folderId;
}

export function normalizeLink(raw: RawLink): StarLink {
  return {
    id: raw.id,
    short_code: raw.short_code ?? "",
    short_url: raw.short_url ?? "",
    original_url: raw.original_url ?? "",
    title: raw.title ?? "",
    click_count: raw.click_count ?? 0,
    is_active: raw.is_active !== false,
    expires_at: raw.expires_at ?? null,
    blocked_at: raw.blocked_at ?? null,
    folder_id: normalizeFolderId(raw.folder_id),
    upload_id: raw.upload_id != null && raw.upload_id > 0 ? raw.upload_id : null,
  };
}

export type LinkPresence = "blocked" | "inactive" | "expired" | "active";

/** Status is a word the orb can say. Colour is added beside it, never instead of it. */
export function linkPresence(link: Pick<StarLink, "blocked_at" | "is_active" | "expires_at">, now = Date.now()): LinkPresence {
  if (link.blocked_at) return "blocked";
  if (!link.is_active) return "inactive";
  if (link.expires_at) {
    const at = Date.parse(link.expires_at);
    if (!Number.isNaN(at) && at <= now) return "expired";
  }
  return "active";
}

export function linkLabel(link: Pick<StarLink, "title" | "original_url" | "short_code">): string {
  if (link.title.trim()) return link.title.trim();
  try {
    const host = new URL(link.original_url).hostname;
    if (host) return host;
  } catch {
    // A file link or a bare code has no host to name.
  }
  return link.short_code || String(link.title);
}

/** Client-side search. Unmatched orbs stay drawn, so a group's line is not cut by the query. */
export function linkMatchesQuery(link: StarLink, query: string): boolean {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  return [link.title, link.original_url, link.short_code, link.short_url].some((value) =>
    value.toLowerCase().includes(needle),
  );
}
