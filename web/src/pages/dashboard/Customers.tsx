import useSWR from "swr";
import { analyticsAPI } from "@/lib/api";
import { getToken } from "@/lib/auth";
import { useI18n, useT } from "@/lib/i18n";
import { formatWhen } from "@/lib/localeFormat";
import { StatusRegion } from "@/components/StatusRegion";
import { BreakdownCard } from "@/components/insight/BreakdownCard";
import { InsightHeader } from "@/components/insight/InsightHeader";

type Customer = {
  ip: string;
  click_count: number;
  unique_links: number;
  last_seen: string;
};

type Phase = "loading" | "error" | "empty" | "ready";

/**
 * Visitors, one row per IP.
 *
 * The list is what `/analytics/customers` returns (at most 50). The header
 * counts that list; it does not invent a total the endpoint left off, and it
 * has no today or yesterday because a visitor row only carries the last time
 * it was seen.
 */
export default function CustomersPage() {
  const token = getToken();
  const { data, error, mutate } = useSWR(
    token ? "analytics-customers" : null,
    () => analyticsAPI.customers(token!),
  );
  const customers: Customer[] = data?.customers ?? [];
  const phase: Phase = error ? "error" : !data ? "loading" : customers.length === 0 ? "empty" : "ready";

  return <CustomersView phase={phase} customers={customers} onRetry={() => mutate()} />;
}

/** Bars for the returned visitors. Past a dozen, the tail is one "其他" row so the shares still add up. */
function visitorBars(customers: Customer[], restLabel: string) {
  const listed = customers.length <= 12 ? customers : customers.slice(0, 8);
  const rest = customers.length <= 12 ? [] : customers.slice(8);
  const rows = listed.map((customer) => ({
    key: customer.ip,
    label: customer.ip,
    count: customer.click_count,
  }));
  if (rest.length > 0) {
    rows.push({
      key: "rest",
      label: restLabel,
      count: rest.reduce((sum, customer) => sum + customer.click_count, 0),
    });
  }
  return rows;
}

export function CustomersView({
  phase,
  customers,
  onRetry,
}: {
  phase: Phase;
  customers: Customer[];
  onRetry: () => void;
}) {
  const t = useT();
  const { locale } = useI18n();
  const showBoard = phase === "ready" || phase === "empty";
  const clicks = customers.reduce((sum, customer) => sum + customer.click_count, 0);

  return (
    <div className="space-y-4" data-state={phase === "empty" ? "empty" : undefined}>
      {phase === "loading" ? <StatusRegion state="loading" /> : null}
      {phase === "error" ? <StatusRegion state="error" onRetry={onRetry} /> : null}
      {showBoard ? (
        <>
          <InsightHeader
            title={t("客户")}
            stats={[
              { label: t("独立 IP 数"), value: customers.length.toLocaleString() },
              { label: t("总点击次数"), value: clicks.toLocaleString() },
            ]}
          />
          <BreakdownCard
            title={t("点击次数")}
            empty={t("暂无访客数据")}
            rows={visitorBars(customers, t("其他"))}
          />
          {customers.length > 0 ? (
            <div className="overflow-hidden rounded-xl border border-line bg-canvas">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-line bg-subtle">
                      <th className="px-5 py-3 text-left text-xs font-medium text-muted">{t("IP 地址")}</th>
                      <th className="px-5 py-3 text-left text-xs font-medium text-muted">{t("点击次数")}</th>
                      <th className="px-5 py-3 text-left text-xs font-medium text-muted">{t("独立链接")}</th>
                      <th className="px-5 py-3 text-left text-xs font-medium text-muted">{t("最近访问")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {customers.map((customer) => (
                      <tr key={customer.ip} className="border-b border-line last:border-0">
                        <td className="px-5 py-3">
                          <code className="font-mono text-xs text-body">{customer.ip}</code>
                        </td>
                        <td className="px-5 py-3 font-medium tabular-nums text-strong">{customer.click_count}</td>
                        <td className="px-5 py-3 tabular-nums text-muted">{customer.unique_links}</td>
                        <td className="px-5 py-3 text-xs text-muted">{formatWhen(customer.last_seen, locale)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
