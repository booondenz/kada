import { useState } from "react";
import useSWR from "swr";
import { ChevronLeft, ChevronRight, ExternalLink } from "lucide-react";
import { analyticsAPI } from "@/lib/api";
import { getToken } from "@/lib/auth";
import { useI18n, useT } from "@/lib/i18n";
import { localeTag } from "@/lib/localeFormat";
import { safeHref } from "@/lib/utils";
import { StatusRegion } from "@/components/StatusRegion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/PageHeader";
import { ScrollTable } from "@/components/ui/scroll-table";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { BreakdownCard } from "@/components/insight/BreakdownCard";
import { InsightHeader } from "@/components/insight/InsightHeader";
import { platformLabel } from "@/components/insight/labels";

type ClickEvent = {
  id: number;
  short_code: string;
  original_url: string;
  platform: string | null;
  kind: string;
  action: string | null;
  ip: string | null;
  referer: string | null;
  created_at: string;
};

type Phase = "loading" | "error" | "empty" | "ready";

function parseReferer(referer: string | null): { action?: string; refererUrl?: string } {
  if (!referer) return {};
  if (referer.startsWith("action:")) return { action: referer.slice(7) };
  return { refererUrl: referer };
}

function refererHost(url: string): string {
  try {
    return new URL(url).host || url;
  } catch {
    return url;
  }
}

/**
 * The click log.
 *
 * Totals are the counts the events endpoint already returns, including one
 * call per kind so 访问 / 请求 / 行为 are the whole log and not the page on
 * screen. There is no daily series for events, and no language, device,
 * browser or network on a row, so those cards are not here.
 */
export default function EventsPage() {
  const token = getToken();
  const { locale } = useI18n();
  const [page, setPage] = useState(1);

  const { data, error, mutate } = useSWR(
    token ? ["analytics-events", page] : null,
    () => analyticsAPI.events(token!, page, 20),
    { keepPreviousData: true },
  );
  const { data: visits, error: visitError } = useSWR(
    token ? "analytics-events-visit-count" : null,
    () => analyticsAPI.events(token!, 1, 1, "visit"),
  );
  const { data: requests, error: requestError } = useSWR(
    token ? "analytics-events-request-count" : null,
    () => analyticsAPI.events(token!, 1, 1, "request"),
  );
  const { data: actions, error: actionError } = useSWR(
    token ? "analytics-events-action-count" : null,
    () => analyticsAPI.events(token!, 1, 1, "action"),
  );

  const events: ClickEvent[] = data?.events ?? [];
  const total = data?.total ?? 0;
  const phase: Phase = error ? "error" : !data ? "loading" : total === 0 ? "empty" : "ready";
  // An empty log is empty of every kind. Showing a dash there would pretend the count failed.
  const kindCount = (failed: boolean, payload: { total?: number } | undefined): number | null => {
    if (phase === "empty") return 0;
    if (failed || !payload || typeof payload.total !== "number") return null;
    return payload.total;
  };
  const kindsPending =
    phase !== "empty" &&
    ((!visits && !visitError) || (!requests && !requestError) || (!actions && !actionError));

  return (
    <EventsView
      phase={phase}
      total={total}
      visits={kindCount(Boolean(visitError), visits)}
      requests={kindCount(Boolean(requestError), requests)}
      actions={kindCount(Boolean(actionError), actions)}
      kindsPending={kindsPending}
      events={events}
      page={page}
      locale={locale}
      onPage={setPage}
      onRetry={() => mutate()}
    />
  );
}

function kindLabel(kind: string, t: (source: string) => string): string {
  if (kind === "visit") return t("访问");
  if (kind === "request") return t("请求");
  if (kind === "action") return t("行为");
  return kind;
}

function countText(count: number | null): string {
  return count === null ? "—" : count.toLocaleString();
}

export function EventsView({
  phase,
  total,
  visits,
  requests,
  actions,
  kindsPending = false,
  events,
  page,
  locale,
  onPage,
  onRetry,
}: {
  phase: Phase;
  total: number;
  visits: number | null;
  requests: number | null;
  actions: number | null;
  kindsPending?: boolean;
  events: ClickEvent[];
  page: number;
  locale: "zh" | "en";
  onPage: (page: number) => void;
  onRetry: () => void;
}) {
  const t = useT();
  const localeName = localeTag(locale);
  const totalPages = Math.max(1, Math.ceil(total / 20));
  const showBoard = phase === "ready" || phase === "empty";

  const actionLabels: Record<string, string> = {
    copy_link: t("📋 复制链接"),
    qr_view: t("📱 查看二维码"),
    open_browser: t("🚀 浏览器打开"),
    deeplink_try: t("📲 DeepLink 尝试"),
    open_link: t("🔗 直接打开"),
  };

  const kindRows = [
    visits === null ? null : { key: "visit", label: t("访问"), count: visits },
    requests === null ? null : { key: "request", label: t("请求"), count: requests },
    actions === null ? null : { key: "action", label: t("行为"), count: actions },
  ].filter((row): row is { key: string; label: string; count: number } => row !== null);

  return (
    <div className="space-y-4" data-state={phase === "empty" ? "empty" : undefined}>
      <PageHeader title={t("事件")} />
      {phase === "loading" ? <StatusRegion state="loading" /> : null}
      {phase === "error" ? <StatusRegion state="error" onRetry={onRetry} /> : null}
      {showBoard ? (
        <>
          <InsightHeader
            title={t("事件")}
            stats={[
              { label: t("总计"), value: total.toLocaleString() },
              { label: t("访问"), value: countText(visits) },
              { label: t("请求"), value: countText(requests) },
              { label: t("行为"), value: countText(actions) },
            ]}
          />
          <div className="lg:max-w-md">
            {kindsPending ? (
              <Card>
                <h2 className="px-5 pt-5 text-sm font-medium text-foreground">{t("类型")}</h2>
                <StatusRegion state="loading" />
              </Card>
            ) : (
              <BreakdownCard title={t("类型")} rows={kindRows} empty={t("暂无点击事件")} />
            )}
          </div>
          <Card className="overflow-hidden p-0">
              <EventStack events={events} localeName={localeName} actionLabels={actionLabels} />
              <EventTable events={events} localeName={localeName} actionLabels={actionLabels} />
              {totalPages > 1 ? (
                <div className="flex items-center justify-between border-t border-border px-4 py-3">
                  <p className="text-xs text-muted-foreground">{t("共 {total} 条记录", { total })}</p>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={t("上一页")}
                      onClick={() => onPage(Math.max(1, page - 1))}
                      disabled={page <= 1}
                    >
                      <ChevronLeft className="size-4" />
                    </Button>
                    <span className="text-xs tabular-nums text-muted-foreground">
                      {page} / {totalPages}
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={t("下一页")}
                      onClick={() => onPage(Math.min(totalPages, page + 1))}
                      disabled={page >= totalPages}
                    >
                      <ChevronRight className="size-4" />
                    </Button>
                  </div>
                </div>
              ) : null}
            </Card>
        </>
      ) : null}
    </div>
  );
}

function eventFields(event: ClickEvent, actionLabels: Record<string, string>) {
  const parsed = parseReferer(event.referer);
  const action = event.action || parsed.action;
  return {
    action: action ? actionLabels[action] || action : "—",
    source: parsed.refererUrl,
  };
}

function formatEventTime(value: string, localeName: string) {
  return new Date(value).toLocaleString(localeName, {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function EventStack({
  events,
  localeName,
  actionLabels,
}: {
  events: ClickEvent[];
  localeName: string;
  actionLabels: Record<string, string>;
}) {
  const t = useT();
  return (
    <div className="divide-y divide-border md:hidden">
      {events.length === 0 ? (
        <StatusRegion state="empty" empty={t("暂无点击事件")} />
      ) : (
        events.map((event) => {
          const { action, source } = eventFields(event, actionLabels);
          return (
            <article key={event.id} className="space-y-2 px-4 py-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-mono text-xs text-muted-foreground">{formatEventTime(event.created_at, localeName)}</p>
                <Badge variant="outline">{kindLabel(event.kind, t)}</Badge>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <code className="rounded-md bg-muted px-1.5 py-0.5 font-mono text-xs text-foreground">{event.short_code}</code>
                <a
                  href={safeHref(event.original_url)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-muted-foreground hover:text-foreground"
                  title={event.original_url}
                >
                  <ExternalLink className="size-3" />
                </a>
                <span className="text-sm text-foreground">{platformLabel(event.platform || "unknown", t)}</span>
              </div>
              <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
                <dt className="text-muted-foreground">{t("行为")}</dt>
                <dd className="min-w-0 break-words text-foreground">{action}</dd>
                <dt className="text-muted-foreground">{t("来源")}</dt>
                <dd className="min-w-0 break-words text-foreground">{source ? refererHost(source) : t("🔗 直接访问")}</dd>
                <dt className="text-muted-foreground">IP</dt>
                <dd className="min-w-0 break-all font-mono text-foreground">{event.ip || "—"}</dd>
              </dl>
            </article>
          );
        })
      )}
    </div>
  );
}

function EventTable({
  events,
  localeName,
  actionLabels,
}: {
  events: ClickEvent[];
  localeName: string;
  actionLabels: Record<string, string>;
}) {
  const t = useT();
  return (
    <div className="hidden md:block">
      <ScrollTable>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("时间")}</TableHead>
              <TableHead>{t("短链")}</TableHead>
              <TableHead>{t("平台")}</TableHead>
              <TableHead>{t("类型")}</TableHead>
              <TableHead>{t("行为")}</TableHead>
              <TableHead>{t("来源")}</TableHead>
              <TableHead>IP</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {events.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7}>
                  <StatusRegion state="empty" empty={t("暂无点击事件")} />
                </TableCell>
              </TableRow>
            ) : (
              events.map((event) => {
                const { action, source } = eventFields(event, actionLabels);
                return (
                  <TableRow key={event.id}>
                    <TableCell className="whitespace-nowrap font-mono text-xs text-muted-foreground">
                      {formatEventTime(event.created_at, localeName)}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1.5">
                        <code className="rounded-md bg-muted px-1.5 py-0.5 font-mono text-xs text-foreground">
                          {event.short_code}
                        </code>
                        <a
                          href={safeHref(event.original_url)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-muted-foreground hover:text-foreground"
                          title={event.original_url}
                        >
                          <ExternalLink className="size-3" />
                        </a>
                      </div>
                    </TableCell>
                    <TableCell className="whitespace-nowrap">{platformLabel(event.platform || "unknown", t)}</TableCell>
                    <TableCell className="whitespace-nowrap">
                      <Badge variant="outline">{kindLabel(event.kind, t)}</Badge>
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-xs text-muted-foreground">{action}</TableCell>
                    <TableCell className="max-w-[160px] truncate text-xs text-muted-foreground" title={source}>
                      {source ? refererHost(source) : t("🔗 直接访问")}
                    </TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">{event.ip || "—"}</TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </ScrollTable>
    </div>
  );
}
