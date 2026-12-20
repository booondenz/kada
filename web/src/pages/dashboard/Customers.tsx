import useSWR from "swr";
import { analyticsAPI } from "@/lib/api";
import { getToken } from "@/lib/auth";
import { useI18n, useT } from "@/lib/i18n";
import { formatWhen } from "@/lib/localeFormat";
import { StatusRegion } from "@/components/StatusRegion";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/PageHeader";
import { ScrollTable } from "@/components/ui/scroll-table";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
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
      <PageHeader title={t("客户")} />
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
            <Card className="overflow-hidden p-0">
              <ScrollTable>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t("IP 地址")}</TableHead>
                      <TableHead>{t("点击次数")}</TableHead>
                      <TableHead>{t("独立链接")}</TableHead>
                      <TableHead>{t("最近访问")}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {customers.map((customer) => (
                      <TableRow key={customer.ip}>
                        <TableCell>
                          <code className="font-mono text-xs text-foreground">{customer.ip}</code>
                        </TableCell>
                        <TableCell className="font-medium tabular-nums">{customer.click_count}</TableCell>
                        <TableCell className="tabular-nums text-muted-foreground">{customer.unique_links}</TableCell>
                        <TableCell className="text-xs text-muted-foreground">{formatWhen(customer.last_seen, locale)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </ScrollTable>
            </Card>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
