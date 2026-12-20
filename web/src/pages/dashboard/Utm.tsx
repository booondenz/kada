import { useState } from "react";
import { Plus, Trash2, Check, X, Copy } from "lucide-react";
import useSWR from "swr";
import { toast } from "sonner";
import { utmAPI } from "@/lib/api";
import { getToken } from "@/lib/auth";
import { useT } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/PageHeader";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusRegion } from "@/components/StatusRegion";

interface UTMTemplate {
  id: number;
  name: string;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  utm_term: string | null;
  utm_content: string | null;
}

export default function UTMPage() {
  const token = getToken();
  const t = useT();

  const UTM_FIELDS = [
    { key: "utm_source", label: t("来源 (source)"), placeholder: "wechat, qq, weibo..." },
    { key: "utm_medium", label: t("媒介 (medium)"), placeholder: "social, cpc, email..." },
    { key: "utm_campaign", label: t("活动 (campaign)"), placeholder: "spring-sale, launch..." },
    { key: "utm_term", label: t("关键词 (term)"), placeholder: "running+shoes..." },
    { key: "utm_content", label: t("内容 (content)"), placeholder: "banner-a, button-1..." },
  ];

  const { data, error, isLoading, mutate } = useSWR(
    token ? "utm-templates" : null,
    () => utmAPI.list(token!)
  );

  const templates: UTMTemplate[] = data?.templates ?? [];

  const [showForm, setShowForm] = useState(false);
  const [formName, setFormName] = useState("");
  const [formValues, setFormValues] = useState<Record<string, string>>({});
  const [creating, setCreating] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [expandedId, setExpandedId] = useState<number | null>(null);

  const resetForm = () => {
    setFormName("");
    setFormValues({});
    setShowForm(false);
  };

  const handleCreate = async () => {
    if (!token || !formName.trim()) return;
    setCreating(true);
    try {
      await utmAPI.create(token, {
        name: formName.trim(),
        ...(formValues.utm_source && { utm_source: formValues.utm_source }),
        ...(formValues.utm_medium && { utm_medium: formValues.utm_medium }),
        ...(formValues.utm_campaign && { utm_campaign: formValues.utm_campaign }),
        ...(formValues.utm_term && { utm_term: formValues.utm_term }),
        ...(formValues.utm_content && { utm_content: formValues.utm_content }),
      });
      resetForm();
      mutate();
      toast.success(t("模板已创建"));
    } catch {
      toast.error(t("创建失败"));
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!token) return;
    try {
      await utmAPI.delete(token, id);
      setDeletingId(null);
      mutate();
      toast.success(t("已删除"));
    } catch {
      toast.error(t("删除失败"));
    }
  };

  const buildPreviewURL = (tpl: UTMTemplate) => {
    const params = new URLSearchParams();
    if (tpl.utm_source) params.set("utm_source", tpl.utm_source);
    if (tpl.utm_medium) params.set("utm_medium", tpl.utm_medium);
    if (tpl.utm_campaign) params.set("utm_campaign", tpl.utm_campaign);
    if (tpl.utm_term) params.set("utm_term", tpl.utm_term);
    if (tpl.utm_content) params.set("utm_content", tpl.utm_content);
    return `?${params.toString()}`;
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={t("UTM 模板")}
        description={t("管理 UTM 参数模板，创建链接时快速复用")}
        actions={
          <Button onClick={() => setShowForm(true)}>
            <Plus className="size-4" />
            {t("新建模板")}
          </Button>
        }
      />

      {showForm && (
        <Card className="p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-semibold text-foreground">{t("新建 UTM 模板")}</h2>
            <Button type="button" variant="ghost" size="icon" onClick={resetForm} aria-label={t("取消")}>
              <X className="size-4" />
            </Button>
          </div>

          <div className="space-y-4">
            <Field id="utm-name" label={t("模板名称 *")}>
              <Input
                id="utm-name"
                type="text"
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                placeholder={t("春季推广活动")}
              />
            </Field>

            <div className="grid gap-4 sm:grid-cols-2">
              {UTM_FIELDS.map(({ key, label, placeholder }) => (
                <Field key={key} id={key} label={label}>
                  <Input
                    id={key}
                    type="text"
                    value={formValues[key] || ""}
                    onChange={(e) =>
                      setFormValues((prev) => ({ ...prev, [key]: e.target.value }))
                    }
                    placeholder={placeholder}
                    className="font-mono"
                  />
                </Field>
              ))}
            </div>

            <div className="flex items-center gap-3 pt-2">
              <Button onClick={handleCreate} disabled={!formName.trim() || creating}>
                {creating ? t("创建中...") : t("创建模板")}
              </Button>
              <Button type="button" variant="ghost" onClick={resetForm}>
                {t("取消")}
              </Button>
            </div>
          </div>
        </Card>
      )}

      {error ? (
        <StatusRegion state="error" onRetry={() => mutate()} />
      ) : isLoading ? (
        <div className="space-y-2" aria-busy="true">
          {Array.from({ length: 3 }).map((_, i) => (
            <Card key={i} className="space-y-3 p-5">
              <Skeleton className="h-5 w-32" />
              <Skeleton className="h-4 w-64" />
            </Card>
          ))}
        </div>
      ) : templates.length === 0 ? (
        <StatusRegion state="empty" empty={t("还没有 UTM 模板")} />
      ) : (
        <div className="space-y-2">
          {templates.map((tpl) => {
            const fieldsFilled = [
              tpl.utm_source,
              tpl.utm_medium,
              tpl.utm_campaign,
              tpl.utm_term,
              tpl.utm_content,
            ].filter(Boolean).length;

            return (
              <Card key={tpl.id} className="overflow-hidden p-0">
                <div
                  className="flex cursor-pointer items-center gap-4 p-4"
                  onClick={() => setExpandedId(expandedId === tpl.id ? null : tpl.id)}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-medium text-foreground">{tpl.name}</p>
                      <span className="text-xs text-muted-foreground">
                        {t("{fieldsFilled} 个参数", { fieldsFilled })}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate font-mono text-xs text-muted-foreground">
                      {buildPreviewURL(tpl)}
                    </p>
                  </div>

                  <div className="flex items-center gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={t("复制参数")}
                      title={t("复制参数")}
                      onClick={(e) => {
                        e.stopPropagation();
                        navigator.clipboard.writeText(buildPreviewURL(tpl));
                        toast.success(t("已复制参数到剪贴板"));
                      }}
                    >
                      <Copy className="size-3.5" />
                    </Button>

                    {deletingId === tpl.id ? (
                      <div className="flex items-center gap-1.5 rounded-md bg-destructive-surface px-2 py-1">
                        <span className="text-xs text-destructive">{t("删除？")}</span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="size-7"
                          aria-label={t("确认删除")}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDelete(tpl.id);
                          }}
                        >
                          <Check className="size-3" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="size-7"
                          aria-label={t("取消")}
                          onClick={(e) => {
                            e.stopPropagation();
                            setDeletingId(null);
                          }}
                        >
                          <X className="size-3" />
                        </Button>
                      </div>
                    ) : (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={t("删除")}
                        title={t("删除")}
                        onClick={(e) => {
                          e.stopPropagation();
                          setDeletingId(tpl.id);
                        }}
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    )}
                  </div>
                </div>

                {expandedId === tpl.id && (
                  <div className="border-t border-border px-4 py-3">
                    <div className="grid gap-2 sm:grid-cols-2">
                      {[
                        { label: t("来源"), value: tpl.utm_source },
                        { label: t("媒介"), value: tpl.utm_medium },
                        { label: t("活动"), value: tpl.utm_campaign },
                        { label: t("关键词"), value: tpl.utm_term },
                        { label: t("内容"), value: tpl.utm_content },
                      ]
                        .filter((f) => f.value)
                        .map(({ label, value }) => (
                          <div key={label} className="flex items-center gap-2 text-sm">
                            <span className="shrink-0 text-muted-foreground">{label}</span>
                            <code className="rounded-md bg-muted px-1.5 py-0.5 font-mono text-xs text-foreground">
                              {value}
                            </code>
                          </div>
                        ))}
                    </div>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
