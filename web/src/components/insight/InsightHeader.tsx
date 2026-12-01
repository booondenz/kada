import { Copy } from "lucide-react";
import { safeHref } from "@/lib/utils";
import { useT } from "@/lib/i18n";

export type InsightStat = { label: string; value: string };

/**
 * The strip across the top of an insight page: what the numbers belong to,
 * the totals, and when the subject was created.
 *
 * Every value is one the caller already has. A slot with no number is left
 * out rather than filled with a zero that stands in for a missing query.
 */
export function InsightHeader({
  title,
  linkUrl,
  stats,
  meta,
  onCopy,
}: {
  title: string;
  linkUrl?: string;
  stats: InsightStat[];
  meta?: InsightStat[];
  onCopy?: () => void;
}) {
  const t = useT();
  const href = linkUrl ? safeHref(linkUrl) : "";
  const openable = href.startsWith("http");

  return (
    <section className="rounded-xl border border-line bg-canvas px-4 py-4 sm:px-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center">
        <div className="flex min-w-0 items-center gap-2 lg:w-[32%] lg:pr-5">
          {openable ? (
            <a href={href} target="_blank" rel="noreferrer" title={title} className="truncate text-sm font-medium text-link">
              {title}
            </a>
          ) : (
            <p title={title} className="truncate text-sm font-medium text-link">
              {title}
            </p>
          )}
        </div>

        <div className="flex flex-1 flex-wrap gap-x-8 gap-y-3 border-line lg:border-l lg:px-6">
          {stats.map((stat) => (
            <div key={stat.label} data-kpi="true">
              <p className="text-xs text-muted">{stat.label}</p>
              <p className="text-2xl font-semibold tabular-nums tracking-tight text-strong">{stat.value}</p>
            </div>
          ))}
        </div>

        {meta && meta.length > 0 ? (
          <div className="flex flex-col gap-1.5 border-line lg:border-l lg:pl-6">
            {meta.map((item) => (
              <p key={item.label} className="text-xs text-muted">
                <span>{item.label}</span>
                <span className="ml-2 text-body">{item.value}</span>
              </p>
            ))}
          </div>
        ) : null}

        {onCopy ? (
          <div className="lg:border-l lg:border-line lg:pl-4">
            <button
              type="button"
              onClick={onCopy}
              aria-label={t("复制链接")}
              className="rounded-md p-2 text-muted transition hover:bg-muted-surface hover:text-body"
            >
              <Copy className="size-4" />
            </button>
          </div>
        ) : null}
      </div>
    </section>
  );
}
