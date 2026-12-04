import { useSyncExternalStore } from "react";
import { Link } from "react-router";
import { useLocation } from "react-router";
import {
  Link2,
  Globe,
  BarChart3,
  MousePointerClick,
  Users,
  Folder,
  Tag,
  ArrowRightLeft,
  Split,
  ShieldCheck,
  Braces,
  X,
  type LucideIcon,
} from "lucide-react";
import { NAV_SECTIONS, OPERATOR_NAV, navHrefFor } from "@/components/nav";
import useSWR from "swr";
import { adminAPI } from "@/lib/api";
import { getToken } from "@/lib/auth";
import { getAdminSecret, subscribeAdminSecret } from "@/lib/adminSecret";
import { cn } from "@/lib/utils";
import { useT } from "@/lib/i18n";

const ICONS: Record<string, LucideIcon> = {
  "/dashboard": Link2,
  "/dashboard/analytics": BarChart3,
  "/dashboard/domains": Globe,
  "/dashboard/api": Braces,
  "/dashboard/events": MousePointerClick,
  "/dashboard/customers": Users,
  "/dashboard/targets": Split,
  "/dashboard/folders": Folder,
  "/dashboard/tags": Tag,
  "/dashboard/utm": ArrowRightLeft,
  "/dashboard/moderation": ShieldCheck,
};

export function Sidebar({ onCloseMobile }: { onCloseMobile?: () => void }) {
  const pathname = useLocation().pathname;
  const t = useT();
  const token = getToken();

  // Whether this browser holds the operator secret. Without one the routes answer 403, so there is nothing
  // to ask; with one, the cheapest operator route is the check, and its answer is cached for the session.
  const secret = useSyncExternalStore(subscribeAdminSecret, getAdminSecret, () => "");
  const { data: isOperator } = useSWR(
    token && secret ? "admin-probe" : null,
    async () => {
      try {
        await adminAPI.reports(token!, 1);
        return true;
      } catch {
        return false;
      }
    },
    { revalidateOnFocus: false, shouldRetryOnError: false },
  );

  const highlighted = navHrefFor(pathname);

  const handleClick = () => {
    setTimeout(() => onCloseMobile?.(), 100);
  };

  const itemClass = (active: boolean) =>
    cn(
      "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
      active ? "bg-brand-soft text-brand-ink" : "text-muted hover:bg-muted-surface hover:text-strong",
    );

  return (
    <aside className="flex h-full w-[240px] shrink-0 flex-col border-r border-line bg-canvas">
      <div className="flex h-14 items-center justify-between border-b border-line px-4">
        <span className="text-lg font-bold text-strong">kada</span>
        {onCloseMobile && (
          <button onClick={onCloseMobile} className="rounded-lg p-1.5 text-faint transition hover:bg-muted-surface lg:hidden">
            <X className="size-4" />
          </button>
        )}
      </div>

      <nav data-nav="sidebar" className="flex-1 overflow-y-auto px-3 py-4">
        {NAV_SECTIONS.map((section, index) => (
          <div key={section.name ?? "home"} className={cn(index > 0 && "mt-6")}>
            {section.name ? (
              <p className="mb-1.5 px-3 text-xs font-medium uppercase tracking-wider text-faint">
                {t(section.name)}
              </p>
            ) : null}
            <div className="space-y-0.5">
              {section.items.map((item) => {
                const active = highlighted === item.href;
                const Icon = ICONS[item.href];
                return (
                  <Link
                    key={item.href}
                    to={item.href}
                    onClick={handleClick}
                    aria-current={active ? "page" : undefined}
                    className={itemClass(active)}
                  >
                    <Icon className={cn("size-4 shrink-0", active && "text-brand-ink")} />
                    <span>{t(item.name)}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        ))}

        {isOperator ? (
          <div data-nav="operator" className="mt-6">
            <Link
              to={OPERATOR_NAV.href}
              onClick={handleClick}
              aria-current={highlighted === OPERATOR_NAV.href ? "page" : undefined}
              className={itemClass(highlighted === OPERATOR_NAV.href)}
            >
              <ShieldCheck className="size-4 shrink-0" />
              <span>{t(OPERATOR_NAV.name)}</span>
            </Link>
          </div>
        ) : null}
      </nav>
    </aside>
  );
}
