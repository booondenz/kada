import { Link } from "react-router";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export type InsightSection = "overview" | "events" | "customers";

/**
 * Statistics, events, and customers are one reading of the same clicks.
 *
 * The tabs are how you move between them. Routing stays a link of its own, reached from a link's page
 * and from here, because it is about where a link sends people rather than about the clicks themselves.
 */
export function InsightNav({
  current,
  linkId,
}: {
  current: InsightSection;
  linkId?: string | null;
}) {
  const t = useT();
  const overview = linkId ? `/dashboard/analytics?link=${linkId}` : "/dashboard/analytics";
  const routing = linkId ? `/dashboard/targets?link=${linkId}` : "/dashboard/targets";
  const tabs: { id: InsightSection; href: string; label: string }[] = [
    { id: "overview", href: overview, label: t("总览") },
    { id: "events", href: "/dashboard/events", label: t("事件") },
    { id: "customers", href: "/dashboard/customers", label: t("客户") },
  ];

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <nav aria-label={t("统计")} className="flex flex-wrap gap-1">
        {tabs.map((tab) => {
          const active = tab.id === current;
          return (
            <Link
              key={tab.id}
              to={tab.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                active ? "bg-brand-soft text-brand-ink" : "text-muted hover:bg-muted-surface hover:text-strong",
              )}
            >
              {tab.label}
            </Link>
          );
        })}
      </nav>
      <Link to={routing} className="text-sm font-medium text-brand-ink hover:text-brand">
        {t("分流")}
      </Link>
    </div>
  );
}
