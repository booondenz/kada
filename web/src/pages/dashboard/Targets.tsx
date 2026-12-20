import { useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import useSWR from "swr";
import { linksAPI } from "@/lib/api";
import { TargetPool } from "@/components/TargetPool";
import { Card } from "@/components/ui/card";
import { NativeSelect } from "@/components/ui/select";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatusRegion } from "@/components/StatusRegion";
import { getToken } from "@/lib/auth";
import { useT } from "@/lib/i18n";
import type { LinkItem } from "@/components/LinkCard";

export default function TargetsPage() {
  const t = useT();
  const token = getToken();
  const [searchParams] = useSearchParams();
  const requested = searchParams.get("link");
  const wanted = requested && /^\d+$/.test(requested) ? requested : "";
  const [selected, setSelected] = useState(wanted);

  const { data, error, mutate } = useSWR(token ? "routing-links" : null, () => linksAPI.list(token!, 1, 100));

  const links: LinkItem[] = data?.links ?? [];
  const total: number = data?.total_count ?? 0;

  useEffect(() => {
    if (wanted) setSelected(wanted);
  }, [wanted]);

  const current = links.find((link) => String(link.id) === selected);

  return (
    <div className="space-y-5">
      <PageHeader
        title={t("分流")}
        description={t("把一条短链的访客按权重分给多个目标；没有目标时，链接直接跳到原地址。")}
      />

      {error ? <StatusRegion state="error" onRetry={() => mutate()} /> : null}
      {!data && !error ? <StatusRegion state="loading" /> : null}
      {data && links.length === 0 ? (
        <StatusRegion state="empty" empty={t("还没有链接")} />
      ) : data ? (
        <Card className="overflow-hidden p-0">
          <div className="flex flex-wrap items-center gap-3 border-b border-border px-5 py-4">
            <label htmlFor="routing-link" className="text-sm font-medium text-foreground">
              {t("链接")}
            </label>
            <NativeSelect
              id="routing-link"
              value={selected}
              onChange={(e) => setSelected(e.target.value)}
              className="max-w-md"
            >
              <option value="">{t("选择链接")}</option>
              {links.map((link) => (
                <option key={link.id} value={link.id}>
                  {link.title || t("未命名链接")} · {link.short_code}
                </option>
              ))}
              {selected && !current && (
                <option value={selected}>
                  {t("链接")} #{selected}
                </option>
              )}
            </NativeSelect>
            {current && <code className="truncate font-mono text-xs text-muted-foreground">{current.short_url}</code>}
          </div>

          <div className="p-5">
            {token && selected ? (
              <TargetPool key={selected} token={token} linkId={Number(selected)} />
            ) : (
              <p className="text-sm text-muted-foreground">{t("选择一条链接，编辑它的分流目标。")}</p>
            )}
          </div>

          {total > links.length && (
            <p className="border-t border-border px-5 py-3 text-xs text-muted-foreground">
              {t("只列出最近的 {n} 条链接", { n: links.length })}
            </p>
          )}
        </Card>
      ) : null}
    </div>
  );
}
