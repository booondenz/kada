import { useState } from "react";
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
import { MORE_NAV, OPERATOR_NAV, PRIMARY_NAV, primaryHrefFor } from "@/components/nav";
import useSWR from "swr";
import { adminAPI } from "@/lib/api";
import { getToken } from "@/lib/auth";
import { getAdminSecret } from "@/lib/adminSecret";
import { cn } from "@/lib/utils";
import { useT } from "@/lib/i18n";
import { FilingCredits } from "@/components/FilingCredits";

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
  const secret = getAdminSecret();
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

  const highlighted = primaryHrefFor(pathname);
  const moreCurrent = MORE_NAV.some((item) => pathname === item.href || pathname.startsWith(`${item.href}/`));
  const [moreOpen, setMoreOpen] = useState(moreCurrent);
  const [prevMore, setPrevMore] = useState(moreCurrent);
  if (moreCurrent !== prevMore) {
    setPrevMore(moreCurrent);
    if (moreCurrent) setMoreOpen(true);
  }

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
      {/* The wordmark alone. It used to sit next to a filled indigo tile holding the link glyph, which spent
          the one accent on a logo - the one place in the shell where the accent cannot mean anything. */}
      <div className="flex h-14 items-center justify-between px-4 border-b border-line">
        <span className="font-bold text-lg text-strong">Kada</span>
        {onCloseMobile && (
          <button onClick={onCloseMobile} className="lg:hidden p-1.5 rounded-lg text-faint hover:bg-muted-surface transition">
            <X className="size-4" />
          </button>
        )}
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto px-3 py-4">
        <div data-nav="primary" className="space-y-0.5">
          {PRIMARY_NAV.map((item) => {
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

        <details
          className="mt-6"
          open={moreOpen}
          onToggle={(event) => setMoreOpen((event.target as HTMLDetailsElement).open)}
        >
          <summary className="cursor-pointer list-none px-3 py-2 text-sm font-medium text-muted hover:text-strong [&::-webkit-details-marker]:hidden">
            {t("更多")}
          </summary>
          <div data-nav="more" className="mt-0.5 space-y-0.5">
            {MORE_NAV.map((item) => {
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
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
        </details>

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

      {/* The bottom of the sidebar is the one place every page reaches, so it is where the filings sit -
          the account row that used to be here named an identity the product no longer has. They are one
          control now and the rule above them is gone with the rows they used to fill: see FilingCredits. */}
      <div className="px-4 py-3">
        <FilingCredits />
      </div>
    </aside>
  );
}
