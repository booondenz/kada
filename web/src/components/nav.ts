/**
 * Primary navigation for the tool-first shell.
 *
 * The route table does not change. Demoted pages stay at their old URLs and are reached from More, from
 * the statistics tabs, or from a link's own page. The highlight follows the primary item that owns the
 * page: events and customers belong with statistics, because that is the hub they were taken out of.
 */

export interface NavEntry {
  name: string;
  href: string;
}

export const PRIMARY_NAV: readonly NavEntry[] = [
  { name: "链接", href: "/dashboard" },
  { name: "统计", href: "/dashboard/analytics" },
  { name: "域名", href: "/dashboard/domains" },
  { name: "API", href: "/dashboard/api" },
];

export const MORE_NAV: readonly NavEntry[] = [
  { name: "事件", href: "/dashboard/events" },
  { name: "客户", href: "/dashboard/customers" },
  { name: "分流", href: "/dashboard/targets" },
  { name: "文件夹", href: "/dashboard/folders" },
  { name: "标签", href: "/dashboard/tags" },
  { name: "UTM 模板", href: "/dashboard/utm" },
];

export const OPERATOR_NAV: NavEntry = { name: "运营", href: "/dashboard/moderation" };

/** The primary item that should look selected, or null when the page lives only under More. */
export function primaryHrefFor(pathname: string): string | null {
  if (pathname === "/dashboard" || pathname.startsWith("/dashboard/links")) return "/dashboard";
  if (
    pathname === "/dashboard/analytics" ||
    pathname.startsWith("/dashboard/events") ||
    pathname.startsWith("/dashboard/customers")
  ) {
    return "/dashboard/analytics";
  }
  if (pathname.startsWith("/dashboard/domains")) return "/dashboard/domains";
  if (pathname.startsWith("/dashboard/api")) return "/dashboard/api";
  if (pathname.startsWith("/dashboard/moderation")) return OPERATOR_NAV.href;
  return null;
}
