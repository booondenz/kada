import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router";
import {
  Copy, ExternalLink, Pencil, Save, X, Check, QrCode, Download,
  BarChart3, ArrowLeft, Folder,
} from "lucide-react";
import { toast } from "sonner";
import useSWR from "swr";
import { getToken } from "@/lib/auth";
import { ApiError, linksAPI, foldersAPI, tagsAPI, domainsAPI } from "@/lib/api";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatusRegion } from "@/components/StatusRegion";
import { localeTag } from "@/lib/localeFormat";
import { safeHref, tagInk } from "@/lib/utils";
import { useT, useI18n } from "@/lib/i18n";

interface TagInfo {
  id: number;
  name: string;
  color: string;
}

interface LinkDetail {
  id: number;
  short_code: string;
  short_url: string;
  original_url: string;
  title: string;
  description: string;
  domain: string;
  click_count: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_term?: string;
  utm_content?: string;
  ios_url?: string;
  android_url?: string;
  has_password?: boolean;
  expires_at?: string;
  blocked_at?: string | null;
  blocked_reason?: string | null;
  folder_id?: number;
  folder_name?: string;
  tags?: TagInfo[];
}

export default function LinkDetailPage() {
  const { id = "" } = useParams<{ id: string }>();
  const t = useT();
  const { locale } = useI18n();
  const dateLocale = locale === "en" ? "en-US" : "zh-CN";

  const [link, setLink] = useState<LinkDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(false);
  const [copied, setCopied] = useState(false);

  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editOriginalUrl, setEditOriginalUrl] = useState("");
  const [editShortCode, setEditShortCode] = useState("");
  const [editDomain, setEditDomain] = useState("");
  const [editPassword, setEditPassword] = useState("");
  const [editExpiresAt, setEditExpiresAt] = useState("");
  const [editFolderId, setEditFolderId] = useState<number | null>(null);
  const [editTagIds, setEditTagIds] = useState<number[]>([]);
  const [editUtmSource, setEditUtmSource] = useState("");
  const [editUtmMedium, setEditUtmMedium] = useState("");
  const [editUtmCampaign, setEditUtmCampaign] = useState("");
  const [editUtmTerm, setEditUtmTerm] = useState("");
  const [editUtmContent, setEditUtmContent] = useState("");
  const [editIosUrl, setEditIosUrl] = useState("");
  const [editAndroidUrl, setEditAndroidUrl] = useState("");
  const [editShowAdvanced, setEditShowAdvanced] = useState(false);

  const [showQR, setShowQR] = useState(false);
  const [qrURL, setQrURL] = useState<string | null>(null);

  const token = getToken();
  const { data: folderData } = useSWR(token ? "folders" : null, () => foldersAPI.list(token!));
  const { data: tagData } = useSWR(token ? "tags" : null, () => tagsAPI.list(token!));
  const { data: domainData } = useSWR(token ? "domains" : null, () => domainsAPI.list(token!));
  const folders = folderData?.folders ?? [];
  const allTags = tagData?.tags ?? [];
  const verifiedDomains = (domainData?.domains ?? []).filter((d: { verified: boolean }) => d.verified);

  const requestId = useRef(0);

  const applyLink = (l: LinkDetail) => {
    setLink(l);
    setEditTitle(l.title || "");
    setEditDescription(l.description || "");
    setEditOriginalUrl(l.original_url || "");
    setEditShortCode(l.short_code || "");
    setEditDomain(l.domain || "");
    setEditExpiresAt(l.expires_at ? l.expires_at.slice(0, 16) : "");
    setEditFolderId(l.folder_id ?? null);
    setEditTagIds((l.tags ?? []).map((tag: TagInfo) => tag.id));
    setEditUtmSource(l.utm_source || "");
    setEditUtmMedium(l.utm_medium || "");
    setEditUtmCampaign(l.utm_campaign || "");
    setEditUtmTerm(l.utm_term || "");
    setEditUtmContent(l.utm_content || "");
    setEditIosUrl(l.ios_url || "");
    setEditAndroidUrl(l.android_url || "");
  };

  const fetchLink = useCallback(() => {
    if (!token) return;
    const current = ++requestId.current;
    setLoading(true);
    setLoadFailed(false);
    linksAPI.get(token, id)
      .then((data) => {
        if (current !== requestId.current) return;
        setLoadFailed(false);
        applyLink(data.link || data);
      })
      .catch((err: unknown) => {
        if (current !== requestId.current) return;
        if (err instanceof ApiError && err.status === 404) {
          setLink(null);
          setLoadFailed(false);
          return;
        }
        setLoadFailed(true);
      })
      .finally(() => {
        if (current === requestId.current) setLoading(false);
      });
  }, [id, token]);

  useEffect(() => {
    setLink(null);
    setEditing(false);
    setShowQR(false);
    setQrURL(null);
    setCopied(false);
    fetchLink();
    return () => {
      requestId.current += 1;
    };
  }, [fetchLink]);

  useEffect(() => {
    if (showQR && link && !qrURL) {
      import("qrcode").then((QRCode) => {
        const canvas = document.createElement("canvas");
        QRCode.toCanvas(canvas, link.short_url, {
          width: 256, margin: 2,
          color: { dark: "#000000", light: "#ffffff" },
          errorCorrectionLevel: "M",
        });
        setQrURL(canvas.toDataURL("image/png"));
      });
    }
  }, [showQR, link, qrURL]);

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    toast.success(t("已复制"));
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSave = async () => {
    if (!token || !link) return;
    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        title: editTitle,
        description: editDescription,
        original_url: editOriginalUrl,
        folder_id: editFolderId,
        tag_ids: editTagIds,
        short_code: editShortCode || undefined,
        domain: editDomain || undefined,
        utm_source: editUtmSource || undefined,
        utm_medium: editUtmMedium || undefined,
        utm_campaign: editUtmCampaign || undefined,
        utm_term: editUtmTerm || undefined,
        utm_content: editUtmContent || undefined,
        ios_url: editIosUrl || undefined,
        android_url: editAndroidUrl || undefined,
      };
      if (editPassword) payload.password = editPassword;
      if (editExpiresAt) payload.expires_at = new Date(editExpiresAt).toISOString();
      const updated = await linksAPI.update(token, link.id, payload);
      const next = (updated.link || updated) as LinkDetail;
      applyLink({ ...link, ...next });
      setQrURL(null);
      setEditing(false);
      toast.success(t("已更新"));
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : t("更新失败"));
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async () => {
    if (!token || !link) return;
    try {
      await linksAPI.update(token, link.id, { is_active: !link.is_active });
      setLink({ ...link, is_active: !link.is_active });
      toast.success(link.is_active ? t("已停用") : t("已启用"));
    } catch {
      toast.error(t("状态更新失败"));
    }
  };

  if (loading) {
    return <StatusRegion state="loading" />;
  }

  if (loadFailed) {
    return <StatusRegion state="error" onRetry={fetchLink} />;
  }

  if (!link) {
    return (
      <div>
        <StatusRegion state="empty" empty={t("链接不存在")} />
        <p className="text-center">
          <Link to="/dashboard" className="text-sm text-foreground underline-offset-4 hover:underline">{t("返回列表")}</Link>
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Link to="/dashboard" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> {t("返回链接列表")}
      </Link>

      <PageHeader title={t("链接详情")} />

      <Card className="overflow-hidden p-0">
        <div className="border-b border-border p-5">
          <div className="flex items-center justify-between gap-4">
            {editing ? (
              <Input
                type="text"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                className="text-lg font-semibold"
                placeholder={t("链接标题")}
                autoFocus
              />
            ) : (
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <h1 className="truncate text-xl font-semibold tracking-tight text-foreground">{link.title || t("未命名链接")}</h1>
                <Badge variant={link.is_active ? "success" : "secondary"}>
                  {link.is_active ? t("启用中") : t("已停用")}
                </Badge>
              </div>
            )}
            {editing ? (
              <div className="flex shrink-0 items-center gap-2">
                <Button type="button" variant="ghost" size="icon" onClick={() => setEditing(false)} disabled={saving} aria-label={t("取消")}>
                  <X className="size-4" />
                </Button>
                <Button type="button" size="sm" onClick={handleSave} disabled={saving}>
                  <Save className="size-3.5" /> {saving ? t("保存中...") : t("保存")}
                </Button>
              </div>
            ) : (
              <div className="flex shrink-0 items-center gap-2">
                <Switch checked={link.is_active} onCheckedChange={() => void handleToggleActive()} aria-label={link.is_active ? t("启用中") : t("已停用")} />
                <Button type="button" variant="ghost" size="icon" onClick={() => setEditing(true)} aria-label={t("编辑")}>
                  <Pencil className="size-4" />
                </Button>
              </div>
            )}
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-2">
            {link.folder_name && (
              <Badge variant="outline">
                <Folder className="size-3" />
                {link.folder_name}
              </Badge>
            )}
            {(link.tags ?? []).map((tag) => (
              <span
                key={tag.id}
                className="rounded-md px-2 py-0.5 text-xs"
                style={{ backgroundColor: tag.color, color: tagInk(tag.color) }}
              >
                {tag.name}
              </span>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2 border-b border-border bg-muted px-5 py-3">
          <code className="min-w-0 flex-1 truncate font-mono text-sm font-medium text-foreground">{link.short_url}</code>
          <Button type="button" variant="ghost" size="icon" aria-label={t("复制链接")} onClick={() => copyToClipboard(link.short_url)}>
            {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
          </Button>
          <Button type="button" variant="ghost" size="icon" aria-label={t("二维码")} onClick={() => setShowQR(true)}>
            <QrCode className="size-3.5" />
          </Button>
          <Button asChild variant="ghost" size="icon">
            <a href={link.short_url} target="_blank" rel="noopener noreferrer" aria-label={t("打开链接")}>
              <ExternalLink className="size-3.5" />
            </a>
          </Button>
        </div>

        {link.blocked_at && (
          <div className="border-b border-border p-4">
            <Alert variant="destructive">
              <AlertTitle>{t("该链接已被停止访问")}</AlertTitle>
              {link.blocked_reason ? <AlertDescription>{link.blocked_reason}</AlertDescription> : null}
            </Alert>
          </div>
        )}

        <div className="grid grid-cols-3 divide-x divide-border border-b border-border">
          <Link to={`/dashboard/analytics?link=${link.id}`} className="p-4 text-center transition-colors hover:bg-accent">
            <p className="text-2xl font-semibold tabular-nums text-foreground">{link.click_count.toLocaleString()}</p>
            <p className="mt-0.5 text-xs text-muted-foreground">{t("总点击")}</p>
          </Link>
          <div className="p-4 text-center">
            <p className="text-sm font-semibold text-foreground">{new Date(link.created_at).toLocaleDateString(dateLocale)}</p>
            <p className="mt-0.5 text-xs text-muted-foreground">{t("创建日期")}</p>
          </div>
          <div className="p-4 text-center">
            <Link
              to={`/dashboard/analytics?link=${link.id}`}
              className="inline-flex items-center text-sm font-semibold text-foreground hover:underline"
            >
              <BarChart3 className="mr-1 size-4" />
              {t("查看统计")}
            </Link>
            <p className="mt-0.5 text-xs text-muted-foreground">{t("点击详情")}</p>
          </div>
        </div>

        {editing && (
          <div className="space-y-4 border-b border-border bg-muted/40 p-5">
            <Field id="edit-url" label={t("目标 URL")}>
              <Input id="edit-url" type="url" value={editOriginalUrl} onChange={(e) => setEditOriginalUrl(e.target.value)} />
            </Field>
            <Field id="edit-description" label={t("描述")}>
              <Textarea id="edit-description" value={editDescription} onChange={(e) => setEditDescription(e.target.value)} rows={2} />
            </Field>

            <Button type="button" variant="link" className="h-auto px-0" onClick={() => setEditShowAdvanced(!editShowAdvanced)}>
              {editShowAdvanced ? t("隐藏高级选项 ▲") : t("展开高级选项 ▼")}
            </Button>

            {editShowAdvanced && (
              <div className="space-y-4 pt-2">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field id="edit-folder" label={t("文件夹")}>
                    <NativeSelect
                      id="edit-folder"
                      value={editFolderId ?? ""}
                      onChange={(e) => setEditFolderId(e.target.value ? Number(e.target.value) : null)}
                    >
                      <option value="">{t("不分类")}</option>
                      {folders.map((f: { id: number; name: string }) => (
                        <option key={f.id} value={f.id}>{f.name}</option>
                      ))}
                    </NativeSelect>
                  </Field>
                  <Field id="edit-tags" label={t("标签")}>
                    <NativeSelect
                      id="edit-tags"
                      value=""
                      onChange={(e) => {
                        const next = Number(e.target.value);
                        if (next && !editTagIds.includes(next)) {
                          setEditTagIds(prev => [...prev, next]);
                        }
                      }}
                    >
                      <option value="">{t("添加标签...")}</option>
                      {allTags.filter((tag: { id: number }) => !editTagIds.includes(tag.id)).map((tag: { id: number; name: string }) => (
                        <option key={tag.id} value={tag.id}>{tag.name}</option>
                      ))}
                    </NativeSelect>
                    {editTagIds.length > 0 && (
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {allTags.filter((tag: { id: number }) => editTagIds.includes(tag.id)).map((tag: { id: number; name: string; color: string }) => (
                          <span
                            key={tag.id}
                            className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs"
                            style={{ backgroundColor: tag.color, color: tagInk(tag.color) }}
                          >
                            {tag.name}
                            <button
                              type="button"
                              onClick={() => setEditTagIds(prev => prev.filter(id => id !== tag.id))}
                              className="rounded-sm p-0.5"
                              aria-label={t("删除标签")}
                            >
                              <X className="size-2.5" />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </Field>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field id="edit-password" label={t("密码保护")}>
                    <Input id="edit-password" type="text" value={editPassword} onChange={(e) => setEditPassword(e.target.value)} placeholder={t("留空则不加密")} />
                  </Field>
                  <Field id="edit-expires" label={t("过期时间")}>
                    <Input id="edit-expires" type="datetime-local" lang={localeTag(locale)} value={editExpiresAt} onChange={(e) => setEditExpiresAt(e.target.value)} />
                  </Field>
                </div>
                <Field id="edit-code" label={t("短码")}>
                  <Input id="edit-code" type="text" value={editShortCode} onChange={(e) => setEditShortCode(e.target.value.replace(/[^a-zA-Z0-9_-]/g, ""))} className="font-mono" placeholder={t("修改短码")} />
                </Field>
                <Field id="edit-domain" label={t("域名")}>
                  <NativeSelect id="edit-domain" value={editDomain} onChange={(e) => setEditDomain(e.target.value)}>
                    <option value="">kada.click</option>
                    {verifiedDomains.map((d: { id: number; name: string }) => (
                      <option key={d.id} value={d.name}>{d.name}</option>
                    ))}
                  </NativeSelect>
                </Field>
                <div className="grid gap-4 sm:grid-cols-2">
                  {[["utm_source", t("来源"), editUtmSource, setEditUtmSource],
                    ["utm_medium", t("媒介"), editUtmMedium, setEditUtmMedium],
                    ["utm_campaign", t("活动"), editUtmCampaign, setEditUtmCampaign],
                    ["utm_term", t("关键词"), editUtmTerm, setEditUtmTerm],
                    ["utm_content", t("内容"), editUtmContent, setEditUtmContent],
                  ].map(([key, label, value, setter]) => (
                    <Field key={key as string} id={`edit-${key as string}`} label={`UTM ${label as string}`}>
                      <Input
                        id={`edit-${key as string}`}
                        type="text"
                        value={value as string}
                        onChange={(e) => (setter as (v: string) => void)(e.target.value)}
                        className="font-mono"
                      />
                    </Field>
                  ))}
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field id="edit-ios" label={t("iOS 深度链接")}>
                    <Input id="edit-ios" type="text" value={editIosUrl} onChange={(e) => setEditIosUrl(e.target.value)} className="font-mono" />
                  </Field>
                  <Field id="edit-android" label={t("Android 深度链接")}>
                    <Input id="edit-android" type="text" value={editAndroidUrl} onChange={(e) => setEditAndroidUrl(e.target.value)} className="font-mono" />
                  </Field>
                </div>
              </div>
            )}
          </div>
        )}

        <div className="space-y-2 p-5">
          {[
            { label: t("短码"), value: link.short_code, mono: true },
            { label: t("域名"), value: link.domain },
            { label: t("描述"), value: link.description },
            { label: t("创建时间"), value: new Date(link.created_at).toLocaleString(dateLocale) },
            { label: t("更新时间"), value: new Date(link.updated_at).toLocaleString(dateLocale) },
            { label: t("过期时间"), value: link.expires_at ? new Date(link.expires_at).toLocaleString(dateLocale) : t("永不过期") },
            { label: t("密码保护"), value: link.has_password ? t("已设置") : t("未设置") },
          ].filter(({ value }) => value).map(({ label, value, mono }) => (
            <div key={label} className="flex items-center justify-between py-1.5 text-sm">
              <span className="text-muted-foreground">{label}</span>
              <span className={`text-foreground ${mono ? "font-mono" : ""}`}>{value}</span>
            </div>
          ))}

          <div className="flex items-center justify-between border-t border-border pt-3 text-sm">
            <span className="text-muted-foreground">{t("分流目标")}</span>
            <Link to={`/dashboard/targets?link=${link.id}`} className="text-foreground underline-offset-4 hover:underline">
              {t("在分流里编辑")}
            </Link>
          </div>

          {[link.utm_source, link.utm_medium, link.utm_campaign, link.utm_term, link.utm_content].some(Boolean) && (
            <div className="mt-3 border-t border-border pt-3">
              <p className="mb-2 text-xs font-medium text-muted-foreground">{t("UTM 参数")}</p>
              {[
                [t("来源"), link.utm_source], [t("媒介"), link.utm_medium], [t("活动"), link.utm_campaign],
                [t("关键词"), link.utm_term], [t("内容"), link.utm_content],
              ].filter(([, v]) => v).map(([k, v]) => (
                <div key={k} className="flex items-center justify-between py-1 text-sm">
                  <span className="text-xs text-muted-foreground">{k}</span>
                  <code className="font-mono text-xs text-foreground">{v}</code>
                </div>
              ))}
            </div>
          )}

          {(link.ios_url || link.android_url) && (
            <div className="mt-3 border-t border-border pt-3">
              <p className="mb-2 text-xs font-medium text-muted-foreground">{t("深度链接")}</p>
              {link.ios_url && <div className="flex justify-between py-1 text-sm"><span className="text-xs text-muted-foreground">iOS</span><code className="text-xs text-foreground">{link.ios_url}</code></div>}
              {link.android_url && <div className="flex justify-between py-1 text-sm"><span className="text-xs text-muted-foreground">Android</span><code className="text-xs text-foreground">{link.android_url}</code></div>}
            </div>
          )}

          <div className="mt-3 border-t border-border pt-3">
            <p className="mb-1 text-xs font-medium text-muted-foreground">{t("目标 URL")}</p>
            <a href={safeHref(link.original_url)} target="_blank" rel="noopener noreferrer" className="break-all text-sm text-foreground underline-offset-4 hover:underline">
              {link.original_url}
            </a>
          </div>
        </div>
      </Card>

      <Dialog open={showQR} onOpenChange={(open) => { setShowQR(open); if (!open) setQrURL(null); }}>
        <DialogContent closeLabel={t("关闭")}>
          <DialogHeader>
            <DialogTitle>{t("二维码")}</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col items-center gap-4">
            <div className="rounded-xl border border-border bg-background p-3">
              {qrURL ? <img src={qrURL} alt="QR" width={224} height={224} />
                : <div className="flex size-56 items-center justify-center">
                  <div className="size-8 animate-spin rounded-full border-2 border-primary border-t-transparent" /></div>}
            </div>
            <p className="text-center font-mono text-sm break-all text-muted-foreground">{link.short_url}</p>
            {qrURL && (
              <Button asChild>
                <a href={qrURL} download={`kada-${link.short_code}.png`}>
                  <Download className="size-3.5" />{t("下载 PNG")}
                </a>
              </Button>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
