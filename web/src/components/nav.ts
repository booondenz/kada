/**
 * Sidebar entries, back as their own rows.
 *
 * Events, customers, and routing used to sit with statistics under one highlight and a More disclosure.
 * They are separate pages again: each row highlights itself, and nothing is tucked under 更多.
 */

export interface NavEntry {
  name: string;
  href: string;
}

export interface NavSection {
  name?: string;
  items: readonly NavEntry[];
}

export const NAV_SECTIONS: readonly NavSection[] = [
  {
    items: [
      { name: "链接", href: "/dashboard" },
      { name: "域名", href: "/dashboard/domains" },
    ],
  },
  {
    name: "洞察",
    items: [
      { name: "统计", href: "/dashboard/analytics" },
      { name: "事件", href: "/dashboard/events" },
      { name: "客户", href: "/dashboard/customers" },
      { name: "分流", href: "/dashboard/targets" },
    ],
  },
  {
    name: "资源管理",
    items: [
      { name: "文件夹", href: "/dashboard/folders" },
      { name: "标签", href: "/dashboard/tags" },
      { name: "UTM 模板", href: "/dashboard/utm" },
      { name: "API", href: "/dashboard/api" },
    ],
  },
];

export const OPERATOR_NAV: NavEntry = { name: "运营", href: "/dashboard/moderation" };

/** The row that should look selected, or null when the path is not in the sidebar. */
export function navHrefFor(pathname: string): string | null {
  if (pathname === "/dashboard" || pathname.startsWith("/dashboard/links")) return "/dashboard";
  for (const section of NAV_SECTIONS) {
    for (const item of section.items) {
      if (item.href === "/dashboard") continue;
      if (pathname === item.href || pathname.startsWith(`${item.href}/`)) return item.href;
    }
  }
  if (pathname === OPERATOR_NAV.href || pathname.startsWith(`${OPERATOR_NAV.href}/`)) {
    return OPERATOR_NAV.href;
  }
  return null;
}
