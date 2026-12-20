import { useState } from "react";
import { Plus, Trash2, Check, X, Info } from "lucide-react";
import useSWR from "swr";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/PageHeader";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusRegion } from "@/components/StatusRegion";
import { domainsAPI } from "@/lib/api";
import { getToken } from "@/lib/auth";
import { useT } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n/context";

interface DomainItem {
  id: number;
  name: string;
  verified: boolean;
  verified_at: string | null;
  created_at: string;
}

export default function DomainsPage() {
  const token = getToken();
  const t = useT();
  const { locale } = useI18n();
  const localeTag = locale === "en" ? "en-US" : "zh-CN";

  const { data, error, isLoading, mutate } = useSWR(
    token ? "domains" : null,
    () => domainsAPI.list(token!)
  );

  const domains: DomainItem[] = data?.domains ?? [];

  const [newDomain, setNewDomain] = useState("");
  const [creating, setCreating] = useState(false);
  const [verifyingId, setVerifyingId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [showGuide, setShowGuide] = useState(false);

  const handleCreate = async () => {
    if (!token || !newDomain.trim()) return;
    setCreating(true);
    try {
      await domainsAPI.create(token, newDomain.trim().toLowerCase());
      setNewDomain("");
      mutate();
      toast.success(t("域名已添加"));
    } catch {
      toast.error(t("添加失败，域名可能已存在"));
    } finally {
      setCreating(false);
    }
  };

  const handleVerify = async (id: number) => {
    if (!token) return;
    setVerifyingId(id);
    try {
      await domainsAPI.verify(token, id);
      mutate();
      toast.success(t("域名已验证"));
    } catch {
      toast.error(t("验证失败"));
    } finally {
      setVerifyingId(null);
    }
  };

  const handleDelete = async (id: number) => {
    if (!token) return;
    try {
      await domainsAPI.delete(token, id);
      setDeletingId(null);
      mutate();
      toast.success(t("已删除"));
    } catch {
      toast.error(t("删除失败"));
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={t("域名")}
        description={t("管理你的自定义域名")}
        actions={
          <Button type="button" variant="ghost" size="sm" onClick={() => setShowGuide(!showGuide)}>
            <Info className="size-4" />
            {t("如何配置？")}
          </Button>
        }
      />

      {showGuide && (
        <Card className="bg-muted p-5 shadow-none">
          <h3 className="mb-3 text-sm font-semibold text-foreground">{t("配置自定义域名")}</h3>
          <ol className="space-y-2 text-sm text-muted-foreground">
            <li className="flex gap-2">
              <span className="shrink-0 font-medium text-foreground">1.</span>
              <span>{t("CNAME 应指向主机名；指向 IP 请使用 A 记录（当前服务器 IP 为 47.122.124.48）。")}</span>
            </li>
            <li className="flex gap-2">
              <span className="shrink-0 font-medium text-foreground">2.</span>
              <span>{t("在下方添加你的域名（例如 ")}<code className="rounded-md bg-background px-1 font-mono text-xs">s.example.com</code>{t("）")}</span>
            </li>
            <li className="flex gap-2">
              <span className="shrink-0 font-medium text-foreground">3.</span>
              <span>{t("DNS 生效后点击「验证」确认域名所有权")}</span>
            </li>
            <li className="flex gap-2">
              <span className="shrink-0 font-medium text-foreground">4.</span>
              <span>{t("创建链接时即可选择已验证的域名")}</span>
            </li>
          </ol>
        </Card>
      )}

      <Card className="p-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleCreate();
          }}
          className="flex items-center gap-3"
        >
          <Input
            type="text"
            value={newDomain}
            onChange={(e) => setNewDomain(e.target.value)}
            placeholder="s.example.com"
            className="font-mono"
          />
          <Button type="submit" size="sm" disabled={!newDomain.trim() || creating} className="shrink-0">
            <Plus className="size-3.5" />
            {t("添加")}
          </Button>
        </form>
      </Card>

      {error ? (
        <StatusRegion state="error" onRetry={() => mutate()} />
      ) : isLoading ? (
        <div className="space-y-2" aria-busy="true">
          {Array.from({ length: 3 }).map((_, i) => (
            <Card key={i} className="flex items-center gap-4 p-4">
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-40" />
                <Skeleton className="h-3 w-24" />
              </div>
            </Card>
          ))}
        </div>
      ) : domains.length === 0 ? (
        <StatusRegion state="empty" empty={t("还没有自定义域名")} />
      ) : (
        <Card className="divide-y divide-border overflow-hidden p-0">
          {domains.map((d) => (
            <div key={d.id} className="flex items-center gap-4 p-4">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="truncate font-mono text-sm font-medium text-foreground">{d.name}</p>
                  {d.verified ? (
                    <Badge variant="success">{t("已验证")}</Badge>
                  ) : (
                    <Badge variant="warning">{t("待验证")}</Badge>
                  )}
                </div>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {d.verified
                    ? `${t("验证于 ")}${new Date(d.verified_at!).toLocaleDateString(localeTag)}`
                    : t("请将域名 CNAME 解析到服务器并点击验证")}
                </p>
              </div>

              <div className="flex items-center gap-1">
                {!d.verified && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => handleVerify(d.id)}
                    disabled={verifyingId === d.id}
                  >
                    {verifyingId === d.id ? t("验证中...") : t("验证")}
                  </Button>
                )}

                {deletingId === d.id ? (
                  <div className="flex items-center gap-1.5 rounded-md bg-destructive-surface px-2 py-1">
                    <span className="text-xs text-destructive">{t("删除？")}</span>
                    <Button type="button" variant="ghost" size="icon" className="size-7" onClick={() => handleDelete(d.id)} aria-label={t("确认删除")}>
                      <Check className="size-3" />
                    </Button>
                    <Button type="button" variant="ghost" size="icon" className="size-7" onClick={() => setDeletingId(null)} aria-label={t("取消")}>
                      <X className="size-3" />
                    </Button>
                  </div>
                ) : (
                  <Button type="button" variant="ghost" size="icon" onClick={() => setDeletingId(d.id)} aria-label={t("删除")}>
                    <Trash2 className="size-3.5" />
                  </Button>
                )}
              </div>
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}
