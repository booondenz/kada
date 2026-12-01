/**
 * Which of the three list states is on screen.
 *
 * Loading is unknown, not zero. A known total of zero is empty (or a filter that matched nothing), and a
 * failed request is its own state. Row skeletons are only for a load whose total is still unknown, so a
 * settled "0" never sits on top of skeleton rows.
 */

export type ScreenMode = "loading" | "error" | "create" | "nomatch" | "list";

export function linkScreenMode(input: {
  error: boolean;
  loaded: boolean;
  total: number;
  filtering: boolean;
}): ScreenMode {
  if (input.error) return "error";
  if (!input.loaded) return "loading";
  if (input.total === 0 && input.filtering) return "nomatch";
  if (input.total === 0) return "create";
  return "list";
}

/**
 * Whether the link list may draw row skeletons.
 *
 * A known total of zero never does: that is the "0 links" state, and skeleton rows under it read as a
 * load that has not finished. Loading itself is a labeled state, not those rows.
 */
export function showListSkeletons(mode: ScreenMode, total: number | null): boolean {
  return mode === "loading" && total !== 0 && total !== null;
}

export type AnalyticsPhase = "loading" | "error" | "empty" | "ready";

export function analyticsPhase(input: {
  error: boolean;
  loaded: boolean;
  hasActivity: boolean;
}): AnalyticsPhase {
  if (input.error) return "error";
  if (!input.loaded) return "loading";
  if (!input.hasActivity) return "empty";
  return "ready";
}
