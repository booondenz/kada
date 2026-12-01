import useSWR from "swr";
import { analyticsAPI } from "@/lib/api";
import { getToken } from "@/lib/auth";
import { InsightNav } from "@/components/InsightNav";
import { StatusRegion } from "@/components/StatusRegion";
import { useT } from "@/lib/i18n";
// `useI18n` is not re-exported from the "@/lib/i18n" barrel, so it is imported
// from the context module it is defined in.
import { useI18n } from "@/lib/i18n/context";

export default function CustomersPage() {
  const t = useT();
  const { locale } = useI18n();
  const token = getToken();

  const { data, error, mutate } = useSWR(
    token ? "analytics-customers" : null,
    () => analyticsAPI.customers(token!)
  );

  const customers = data?.customers ?? [];

  return (
    <div className="space-y-5">
      <InsightNav current="customers" />
      <div>
        <h1 className="text-2xl font-bold text-strong">{t("独立访客统计（按 IP）")}</h1>
      </div>

      {error ? <StatusRegion state="error" onRetry={() => mutate()} /> : null}
      {!data && !error ? <StatusRegion state="loading" /> : null}
      {data && customers.length === 0 ? <StatusRegion state="empty" empty={t("暂无访客数据")} /> : null}

      {data && customers.length > 0 ? (
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
        <div className="rounded-xl border border-line bg-canvas p-5 shadow-sm">
          <p className="text-2xl font-bold text-strong tabular-nums">
            {customers.length.toLocaleString()}
          </p>
          <p className="mt-0.5 text-sm text-muted">{t("独立 IP 数")}</p>
        </div>
        <div className="rounded-xl border border-line bg-canvas p-5 shadow-sm">
          <p className="text-2xl font-bold text-strong tabular-nums">
            {customers.reduce((sum: number, c: { click_count: number }) => sum + c.click_count, 0).toLocaleString()}
          </p>
          <p className="mt-0.5 text-sm text-muted">{t("总点击次数")}</p>
        </div>
      </div>
      ) : null}

      {data && customers.length > 0 ? (
      <div className="overflow-hidden rounded-md border border-line bg-canvas">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-line bg-subtle">
                <th className="text-left px-5 py-3 text-xs font-medium text-muted uppercase">{t("IP 地址")}</th>
                <th className="text-left px-5 py-3 text-xs font-medium text-muted uppercase">{t("点击次数")}</th>
                <th className="text-left px-5 py-3 text-xs font-medium text-muted uppercase">{t("独立链接")}</th>
                <th className="text-left px-5 py-3 text-xs font-medium text-muted uppercase">{t("最近访问")}</th>
              </tr>
            </thead>
            <tbody>
              {customers.map((c: {
                ip: string;
                click_count: number;
                unique_links: number;
                last_seen: string;
              }) => (
                <tr key={c.ip} className="border-b border-line hover:bg-subtle">
                  <td className="px-5 py-3">
                    <code className="font-mono text-xs text-body">{c.ip}</code>
                  </td>
                  <td className="px-5 py-3">
                    <span className="font-medium tabular-nums text-strong">{c.click_count}</span>
                  </td>
                  <td className="px-5 py-3 tabular-nums text-muted">{c.unique_links}</td>
                  <td className="px-5 py-3 text-xs text-muted">
                    {new Date(c.last_seen).toLocaleString(locale === "en" ? "en-US" : "zh-CN")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      ) : null}
    </div>
  );
}
