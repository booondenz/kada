import { Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { safeHref } from "@/lib/utils";
import { useT } from "@/lib/i18n";

export type InsightStat = { label: string; value: string };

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
    <Card className="px-4 py-4 sm:px-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center">
        <div className="flex min-w-0 items-center gap-2 lg:w-[32%] lg:pr-5">
          {openable ? (
            <a href={href} target="_blank" rel="noreferrer" title={title} className="truncate text-sm font-medium text-foreground underline-offset-4 hover:underline">
              {title}
            </a>
          ) : (
            <p title={title} className="truncate text-sm font-medium text-foreground">
              {title}
            </p>
          )}
        </div>

        <div className="flex flex-1 flex-wrap gap-x-8 gap-y-3 border-border lg:border-l lg:px-6">
          {stats.map((stat) => (
            <div key={stat.label} data-kpi="true">
              <p className="text-xs text-muted-foreground">{stat.label}</p>
              <p className="text-2xl font-semibold tabular-nums tracking-tight text-foreground">{stat.value}</p>
            </div>
          ))}
        </div>

        {meta && meta.length > 0 ? (
          <div className="flex flex-col gap-1.5 border-border lg:border-l lg:pl-6">
            {meta.map((item) => (
              <p key={item.label} className="text-xs text-muted-foreground">
                <span>{item.label}</span>
                <span className="ml-2 text-foreground">{item.value}</span>
              </p>
            ))}
          </div>
        ) : null}

        {onCopy ? (
          <div className="lg:border-l lg:border-border lg:pl-4">
            <Button type="button" variant="ghost" size="icon" onClick={onCopy} aria-label={t("复制链接")}>
              <Copy className="size-4" />
            </Button>
          </div>
        ) : null}
      </div>
    </Card>
  );
}
