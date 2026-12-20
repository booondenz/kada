import useSWR from "swr";
import { Link, useSearchParams } from "react-router";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { analyticsAPI, linksAPI } from "@/lib/api";
import { getToken } from "@/lib/auth";
import { useI18n, useT } from "@/lib/i18n";
import { formatWhen } from "@/lib/localeFormat";
import { StatusRegion } from "@/components/StatusRegion";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/PageHeader";
import { BreakdownBars, BreakdownCard } from "@/components/insight/BreakdownCard";
import { ClicksChart } from "@/components/insight/ClicksChart";
import { Globe, type CountryCount } from "@/components/insight/Globe";
import { InsightHeader } from "@/components/insight/InsightHeader";
import { platformLabel, regionName } from "@/components/insight/labels";
import { countOn } from "@/components/insight/series";
import { analyticsPhase, type AnalyticsPhase } from "@/pages/dashboard/screenState";

/**
 * Statistics for every link, or for the one named by `?link=`.
 *
 * The shape follows a link-analytics page: totals, a daily line, then one card
 * per breakdown the API actually returns. Country, language, device, browser
 * and network are not among those, so they are not drawn. The globe stands
 * where a country map would, and it highlights only countries passed in —
 * today that list is empty, because a click is stored without a country.
 */
export default function AnalyticsPage() {
  const t = useT();
  const { locale } = useI18n();
  const token = getToken();
  const [searchParams] = useSearchParams();
  const requested = searchParams.get("link");
  const linkId = requested && /^\d+$/.test(requested) ? requested : null;

  const { data: linkData, error: linkError } = useSWR(
    token && linkId ? ["analytics-link", linkId] : null,
    () => linksAPI.get(token!, linkId!),
  );
  const link = linkId ? linkData?.link ?? linkData : null;

  const {
    data: overview,
    error: overviewError,
    isLoading: overviewLoading,
    mutate: mutateOverview,
  } = useSWR(token && !linkId ? "analytics-overview" : null, () => analyticsAPI.overview(token!));

  const {
    data: platformsData,
    error: platformsError,
    isLoading: platformsLoading,
    mutate: mutatePlatforms,
  } = useSWR(
    token ? ["analytics-platforms", linkId ?? "all"] : null,
    () => (linkId ? analyticsAPI.platformsForLink(token!, Number(linkId)) : analyticsAPI.platforms(token!)),
  );

  const {
    data: dailyData,
    error: dailyError,
    isLoading: dailyLoading,
    mutate: mutateDaily,
  } = useSWR(
    token ? ["analytics-daily", linkId ?? "all"] : null,
    () => (linkId ? analyticsAPI.dailyForLink(token!, Number(linkId)) : analyticsAPI.daily(token!)),
  );

  const platforms: Array<{ platform: string; count: number }> = platformsData?.platforms ?? [];
  const daily: Array<{ date: string; count: number }> = dailyData?.daily ?? [];
  const recentClicks = daily.reduce((sum, day) => sum + day.count, 0);
  const failed = Boolean(overviewError || platformsError || dailyError || (linkId && linkError));
  const loaded = linkId
    ? Boolean(linkData) && platformsData !== undefined && dailyData !== undefined
    : overview !== undefined && platformsData !== undefined && dailyData !== undefined;
  const waiting = linkId
    ? !linkData && !linkError && (platformsLoading || dailyLoading || !platformsData || !dailyData)
    : overviewLoading || platformsLoading || dailyLoading;
  const totalClicks = linkId ? (link?.click_count ?? 0) : (overview?.total_clicks ?? 0);
  const hasActivity = linkId
    ? totalClicks > 0 || recentClicks > 0 || platforms.length > 0
    : totalClicks > 0 || (overview?.total_links ?? 0) > 0 || platforms.length > 0 || daily.length > 0;

  const phase = analyticsPhase({
    error: failed,
    loaded: loaded && !waiting,
    hasActivity,
  });

  const retry = () => {
    void mutateOverview();
    void mutatePlatforms();
    void mutateDaily();
  };

  const copy = () => {
    const url = link?.short_url;
    if (!url) return;
    navigator.clipboard.writeText(url).then(
      () => toast.success(t("已复制")),
      () => toast.error(t("复制失败")),
    );
  };

  return (
    <AnalyticsView
      phase={phase}
      linkId={linkId}
      linkTitle={link ? link.short_url || link.title || link.short_code : linkError ? t("链接不存在") : ""}
      linkUrl={link?.short_url}
      linkMissing={Boolean(linkError)}
      totalClicks={totalClicks}
      today={countOn(daily, 0)}
      yesterday={countOn(daily, -1)}
      totalLinks={overview?.total_links ?? 0}
      createdAt={link?.created_at}
      updatedAt={link?.updated_at}
      platforms={platforms}
      daily={daily}
      countries={[]}
      locale={locale}
      onRetry={retry}
      onCopy={link?.short_url ? copy : undefined}
    />
  );
}

export function AnalyticsView({
  phase,
  linkId,
  linkTitle,
  linkUrl,
  linkMissing,
  totalClicks,
  today,
  yesterday,
  totalLinks,
  createdAt,
  updatedAt,
  platforms,
  daily,
  countries,
  locale,
  onRetry,
  onCopy,
}: {
  phase: AnalyticsPhase;
  linkId: string | null;
  linkTitle: string;
  linkUrl?: string;
  linkMissing: boolean;
  totalClicks: number;
  today: number;
  yesterday: number;
  totalLinks: number;
  createdAt?: string;
  updatedAt?: string;
  platforms: Array<{ platform: string; count: number }>;
  daily: Array<{ date: string; count: number }>;
  countries: CountryCount[];
  locale: "zh" | "en";
  onRetry: () => void;
  onCopy?: () => void;
}) {
  const t = useT();
  const showBoard = phase === "ready" || phase === "empty";
  const meta = linkId
    ? [
        createdAt ? { label: t("已创建"), value: formatWhen(createdAt, locale) } : null,
        updatedAt ? { label: t("最后更新"), value: formatWhen(updatedAt, locale) } : null,
      ].filter((item): item is { label: string; value: string } => item !== null)
    : [{ label: t("链接数"), value: totalLinks.toLocaleString() }];

  return (
    <div className="space-y-4" data-state={phase === "empty" ? "empty" : undefined}>
      <PageHeader title={t("统计")} />
      {linkId ? (
        <Link
          to="/dashboard/analytics"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="size-4" /> {t("全部统计")}
        </Link>
      ) : null}
      {linkMissing ? <p className="text-sm text-muted-foreground">{t("这条链接的统计读不出来。")}</p> : null}
      {phase === "loading" ? <StatusRegion state="loading" /> : null}
      {phase === "error" ? <StatusRegion state="error" onRetry={onRetry} /> : null}
      {showBoard ? (
        <>
          <InsightHeader
            title={linkTitle || t("全部链接")}
            linkUrl={linkUrl}
            onCopy={onCopy}
            stats={[
              { label: t("总计"), value: totalClicks.toLocaleString() },
              { label: t("今天"), value: today.toLocaleString() },
              { label: t("昨天"), value: yesterday.toLocaleString() },
            ]}
            meta={meta}
          />
          <ClicksChart daily={daily} quiet={phase === "empty" ? t("暂无点击数据") : undefined} />
          <div className="grid gap-4 lg:grid-cols-3">
            <Card className="p-5 lg:col-span-2">
              <h2 className="text-sm font-medium text-foreground">{t("国家 / 地区")}</h2>
              <div className="mt-4 grid items-center gap-4 sm:grid-cols-2">
                <Globe counts={countries} />
                {countries.length === 0 ? (
                  <p className="text-sm leading-6 text-muted-foreground">{t("点击没有记录国家或地区")}</p>
                ) : (
                  <BreakdownBars
                    rows={countries.map((country) => ({
                      key: country.code,
                      label: regionName(country.code, locale),
                      count: country.count,
                    }))}
                  />
                )}
              </div>
            </Card>
            <BreakdownCard
              title={t("平台")}
              empty={t("暂无平台数据")}
              rows={platforms.map((row) => ({
                key: row.platform,
                label: platformLabel(row.platform, t),
                count: row.count,
              }))}
            />
          </div>
        </>
      ) : null}
    </div>
  );
}
