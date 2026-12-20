import { useState } from "react";
import useSWR from "swr";
import { toast } from "sonner";
import { linksAPI, uploadsAPI } from "@/lib/api";
import type { LinkTarget } from "@/lib/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/select";
import { StatusRegion } from "@/components/StatusRegion";
import { useT } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n/context";
import { formatWhen, localeTag } from "@/lib/localeFormat";

interface Draft {
  url: string;
  weight: number;
  dailyQuota: number;
  enabled: boolean;
  clicks: number;
  kind: "url" | "wechat_group";
  expiresAt: string;
}

function toDraft(target: LinkTarget): Draft {
  return {
    url: target.url,
    weight: target.weight,
    dailyQuota: target.daily_quota,
    enabled: target.enabled,
    clicks: target.clicks,
    kind: target.kind === "wechat_group" ? "wechat_group" : "url",
    expiresAt: target.expires_at ? target.expires_at.slice(0, 10) : "",
  };
}

const BLANK_TARGET: Draft = {
  url: "",
  weight: 1,
  dailyQuota: 0,
  enabled: true,
  clicks: 0,
  kind: "url",
  expiresAt: "",
};

const expired = (date: string) => new Date(`${date}T23:59:59Z`).getTime() <= Date.now();
const expiresWithin = (date: string, days: number) =>
  !expired(date) && new Date(`${date}T23:59:59Z`).getTime() - Date.now() <= days * 86_400_000;

export function TargetPool({ token, linkId }: { token: string; linkId: number }) {
  const t = useT();
  const { locale } = useI18n();
  const { data, error, isLoading, mutate } = useSWR<{ targets?: LinkTarget[] }>(
    ["link-targets", linkId],
    () => linksAPI.targets(token, linkId),
  );

  const [draft, setDraft] = useState<Draft[] | null>(null);
  const [saving, setSaving] = useState(false);

  const targets = (data?.targets ?? []).map(toDraft);

  const update = (index: number, patch: Partial<Draft>) => {
    setDraft((prev) => prev && prev.map((target, i) => (i === index ? { ...target, ...patch } : target)));
  };

  const uploadImage = async (index: number, file: File) => {
    try {
      const uploaded = await uploadsAPI.create(token, file);
      update(index, { url: uploaded.upload.url, kind: "wechat_group" });
      toast.success(t("文件已上传"));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("上传失败"));
    }
  };

  const save = async () => {
    if (!draft) return;
    const filled = draft.filter((target) => target.url.trim() !== "");
    setSaving(true);
    try {
      await linksAPI.replaceTargets(
        token,
        linkId,
        filled.map((target) => ({
          url: target.url.trim(),
          weight: target.weight,
          daily_quota: target.dailyQuota,
          enabled: target.enabled,
          kind: target.kind,
          expires_at: target.expiresAt ? `${target.expiresAt}T23:59:59Z` : undefined,
        })),
      );
      toast.success(t("分流目标已保存"));
      setDraft(null);
      await mutate();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("保存分流失败"));
    } finally {
      setSaving(false);
    }
  };

  if (error) {
    return <StatusRegion state="error" onRetry={() => mutate()} />;
  }

  if (isLoading || !data) {
    return <StatusRegion state="loading" />;
  }

  if (draft) {
    return (
      <div className="space-y-2">
        {draft.map((target, index) => (
          <div key={index} className="space-y-2 rounded-md border border-border p-3">
            <div className="flex gap-2">
              <Input
                value={target.url}
                onChange={(e) => update(index, { url: e.target.value })}
                placeholder="https://"
                className="min-w-0 flex-1 font-mono text-xs"
              />
              <label className="inline-flex h-8 shrink-0 cursor-pointer items-center rounded-md border border-input bg-background px-3 text-sm hover:bg-accent">
                {t("上传二维码")}
                <input
                  type="file"
                  accept=".png,.jpg,.jpeg"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void uploadImage(index, file);
                    e.target.value = "";
                  }}
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <NativeSelect
                value={target.kind}
                onChange={(e) => update(index, { kind: e.target.value as "url" | "wechat_group" })}
                className="w-auto"
                title={t("目标类型")}
              >
                <option value="url">{t("普通链接")}</option>
                <option value="wechat_group">{t("微信群二维码")}</option>
              </NativeSelect>
              <Input
                type="number"
                min={0}
                value={target.weight}
                onChange={(e) => update(index, { weight: Number(e.target.value) })}
                title={t("权重")}
                className="w-20"
              />
              <Input
                type="number"
                min={0}
                value={target.dailyQuota}
                onChange={(e) => update(index, { dailyQuota: Number(e.target.value) })}
                title={t("每日上限")}
                className="w-24"
              />
              <Input
                type="date"
                lang={localeTag(locale)}
                value={target.expiresAt}
                onChange={(e) => update(index, { expiresAt: e.target.value })}
                title={t("有效期")}
                className="w-auto"
              />
              <label className="flex items-center gap-1">
                <Checkbox
                  checked={target.enabled}
                  onCheckedChange={(value) => update(index, { enabled: value === true })}
                />
                {t("启用")}
              </label>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="ml-auto text-destructive"
                onClick={() => setDraft((prev) => prev && prev.filter((_, i) => i !== index))}
              >
                {t("删除")}
              </Button>
            </div>
          </div>
        ))}

        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => setDraft((prev) => [...(prev ?? []), BLANK_TARGET])}>
            {t("添加目标")}
          </Button>
          <Button type="button" size="sm" onClick={save} disabled={saving}>
            {saving ? t("保存中...") : t("保存分流")}
          </Button>
          <Button type="button" variant="ghost" size="sm" onClick={() => setDraft(null)}>
            {t("取消")}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs text-muted-foreground">
          {t("设置多个目标后，访客会按权重被分流；全部停用或满额时链接不再跳转")}
        </p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="shrink-0"
          onClick={() => setDraft(targets.length > 0 ? targets : [BLANK_TARGET])}
        >
          {targets.length > 0 ? t("编辑") : t("添加目标")}
        </Button>
      </div>

      {targets.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("没有分流目标，访客会直接跳到原目标地址")}</p>
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-md border border-border">
          {targets.map((target, index) => (
            <li key={index} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 text-sm">
              <span className={`size-1.5 shrink-0 rounded-full ${target.enabled ? "bg-success" : "bg-muted"}`} />
              <span className="min-w-0 flex-1 truncate font-mono text-xs text-foreground">{target.url}</span>
              {target.kind === "wechat_group" && (
                <Badge variant="secondary">{t("微信群二维码")}</Badge>
              )}
              {target.expiresAt && (
                <span
                  className={`shrink-0 text-xs tabular-nums ${
                    expiresWithin(target.expiresAt, 3) ? "font-medium text-warning" : "text-muted-foreground"
                  }`}
                >
                  {expired(target.expiresAt) ? t("已过期") : `${t("有效期至")} ${formatWhen(target.expiresAt, locale)}`}
                </span>
              )}
              <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                {t("权重")} {target.weight}
              </span>
              {target.dailyQuota > 0 && (
                <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                  {t("每日上限")} {target.dailyQuota}
                </span>
              )}
              <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                {target.clicks.toLocaleString()} {t("点击")}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
