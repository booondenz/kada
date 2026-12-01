/**
 * Bookmarked URLs that are no longer pages.
 *
 * They stay redirects. The shell does not list them, and nothing here is a new path.
 */
export const ENTRY_REDIRECTS = [
  { path: "/", to: "/dashboard" },
  { path: "/login", to: "/dashboard" },
  { path: "/register", to: "/dashboard" },
] as const;

export const DASHBOARD_REDIRECTS = [
  { path: "ai", to: "/dashboard" },
  { path: "settings", to: "/dashboard/api" },
] as const;
