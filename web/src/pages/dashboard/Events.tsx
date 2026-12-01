import { useState } from "react";
import useSWR from "swr";
import { ChevronLeft, ChevronRight, ExternalLink } from "lucide-react";
import { analyticsAPI } from "@/lib/api";
import { getToken } from "@/lib/auth";
import { useI18n, useT } from "@/lib/i18n";
import { localeTag } from "@/lib/localeFormat";
import { safeHref } from "@/lib/utils";
import { StatusRegion } from "@/components/StatusRegion";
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
              <section className="rounded-xl border border-line bg-canvas">
                <h2 className="px-5 pt-5 text-sm font-medium text-body">{t("类型")}</h2>
                <StatusRegion state="loading" />
              </section>
            ) : (
              <BreakdownCard title={t("类型")} rows={kindRows} empty={t("暂无点击事件")} />
            )}
          </div>
          <div className="overflow-hidden rounded-xl border border-line bg-canvas">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-line bg-subtle">
                      <th className="whitespace-nowrap px-4 py-3 text-left text-xs font-medium text-muted">{t("时间")}</th>
                      <th className="whitespace-nowrap px-4 py-3 text-left text-xs font-medium text-muted">{t("短链")}</th>
                      <th className="whitespace-nowrap px-4 py-3 text-left text-xs font-medium text-muted">{t("平台")}</th>
                      <th className="whitespace-nowrap px-4 py-3 text-left text-xs font-medium text-muted">{t("类型")}</th>
                      <th className="whitespace-nowrap px-4 py-3 text-left text-xs font-medium text-muted">{t("行为")}</th>
                      <th className="whitespace-nowrap px-4 py-3 text-left text-xs font-medium text-muted">{t("来源")}</th>
                      <th className="whitespace-nowrap px-4 py-3 text-left text-xs font-medium text-muted">IP</th>
                    </tr>
                  </thead>
                  <tbody>
                    {events.length === 0 ? (
                      <tr>
                        <td colSpan={7}>
                          <StatusRegion state="empty" empty={t("暂无点击事件")} />
                        </td>
                      </tr>
                    ) : (
                      events.map((event) => {
                        const parsed = parseReferer(event.referer);
                        const action = event.action || parsed.action;
                        const source = parsed.refererUrl;
                        return (
                          <tr key={event.id} className="border-b border-line last:border-0">
                            <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-muted">
                              {new Date(event.created_at).toLocaleString(localeName, {
                                month: "2-digit",
                                day: "2-digit",
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-1.5">
                                <code className="rounded bg-brand-soft px-1.5 py-0.5 font-mono text-xs text-brand-ink">
                                  {event.short_code}
                                </code>
                                <a
                                  href={safeHref(event.original_url)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-faint hover:text-muted"
                                  title={event.original_url}
                                >
                                  <ExternalLink className="size-3" />
                                </a>
                              </div>
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 text-body">{platformLabel(event.platform || "unknown", t)}</td>
                            <td className="whitespace-nowrap px-4 py-3 text-body">{kindLabel(event.kind, t)}</td>
                            <td className="whitespace-nowrap px-4 py-3 text-xs text-muted">
                              {action ? actionLabels[action] || action : "—"}
                            </td>
                            <td className="max-w-[160px] truncate px-4 py-3 text-xs text-muted" title={source}>
                              {source ? refererHost(source) : t("🔗 直接访问")}
                            </td>
                            <td className="px-4 py-3 font-mono text-xs text-faint">{event.ip || "—"}</td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
              {totalPages > 1 ? (
                <div className="flex items-center justify-between border-t border-line px-4 py-3">
                  <p className="text-xs text-muted">{t("共 {total} 条记录", { total })}</p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onPage(Math.max(1, page - 1))}
                      disabled={page <= 1}
                      className="rounded-lg p-1.5 text-muted hover:bg-muted-surface disabled:cursor-not-allowed disabled:opacity-30"
                    >
                      <ChevronLeft className="size-4" />
                    </button>
                    <span className="text-xs tabular-nums text-muted">
                      {page} / {totalPages}
                    </span>
                    <button
                      type="button"
                      onClick={() => onPage(Math.min(totalPages, page + 1))}
                      disabled={page >= totalPages}
                      className="rounded-lg p-1.5 text-muted hover:bg-muted-surface disabled:cursor-not-allowed disabled:opacity-30"
                    >
                      <ChevronRight className="size-4" />
                    </button>
                  </div>
                </div>
              ) : null}
            </div>
        </>
      ) : null}
    </div>
  );
}
