import { useState, useEffect, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { toast } from "sonner";
import { Globe, Clock, Shield, Smartphone, Tags, Link2, Folder, X, ExternalLink } from "lucide-react";
import useSWR from "swr";
import { linksAPI, domainsAPI, utmAPI, foldersAPI, tagsAPI, uploadsAPI } from "@/lib/api";
import { buttonClass } from "@/components/ui/Button";
import { getToken } from "@/lib/auth";
import { buildCreateLinkBody } from "@/lib/createLink";
import { formatWhen, localeTag } from "@/lib/localeFormat";
import { safeHref } from "@/lib/utils";
import { useI18n, useT } from "@/lib/i18n";

export default function CreateLinkPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const t = useT();
  const { locale } = useI18n();
  const token = getToken();

  const [originalUrl, setOriginalUrl] = useState(searchParams.get("url") ?? "");
  const [advanced, setAdvanced] = useState(false);
  const [shortCode, setShortCode] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [domain, setDomain] = useState("");
  const [password, setPassword] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [utmTemplateId, setUtmTemplateId] = useState<number | null>(null);
  const [folderId, setFolderId] = useState<number | null>(null);
  const [selectedTagIds, setSelectedTagIds] = useState<number[]>([]);
  const [iosUrl, setIosUrl] = useState("");
  const [androidUrl, setAndroidUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  // The upload makes this a file link: the target becomes the stored file, and the URL field is filled in
  // for the owner to see rather than typed by them.
  const [uploadId, setUploadId] = useState<number | null>(null);
  const [uploadName, setUploadName] = useState("");
  const [previewing, setPreviewing] = useState(false);
  const [preview, setPreview] = useState<{ title: string; description: string; image_url: string; favicon_url: string } | null>(null);
  const previewTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  // Latest field values, read by the preview effect below. Keeping them in refs (instead of in the
  // effect's dependency list) is what stops a keystroke in the title from cancelling the debounce.
  const titleRef = useRef("");
  const descriptionRef = useRef("");

  // Debounced URL preview fetch
  useEffect(() => {
    if (!originalUrl || !token || !originalUrl.startsWith("http")) {
      return;
    }
    clearTimeout(previewTimer.current);
    previewTimer.current = setTimeout(async () => {
      setPreviewing(true);
      try {
        const res = await linksAPI.preview(token, originalUrl);
        setPreview(res.preview);
        // Auto-fill only the fields the user has not typed into yet.
        if (!titleRef.current && res.preview.title && res.preview.title !== originalUrl) {
          setTitle(res.preview.title.slice(0, 200));
        }
        if (!descriptionRef.current && res.preview.description) {
          setDescription(res.preview.description.slice(0, 500));
        }
      } catch {
        setPreview(null);
      } finally {
        setPreviewing(false);
      }
    }, 800);
    return () => clearTimeout(previewTimer.current);
  }, [originalUrl, token]);

  const { data: domainData } = useSWR(token ? "domains" : null, () => domainsAPI.list(token!));
  const { data: utmData } = useSWR(token ? "utm-templates" : null, () => utmAPI.list(token!));
  const { data: folderData } = useSWR(token ? "folders" : null, () => foldersAPI.list(token!));
  const { data: tagData } = useSWR(token ? "tags" : null, () => tagsAPI.list(token!));

  const verifiedDomains = (domainData?.domains ?? []).filter((d: { verified: boolean }) => d.verified);
  const utmTemplates = utmData?.templates ?? [];
  const selectedTemplate = utmTemplates.find((t: { id: number }) => t.id === utmTemplateId);
  const folders = folderData?.folders ?? [];
  const allTags = tagData?.tags ?? [];

  const activeDomain = domain || "kada.click";
  const previewURL = `https://${activeDomain}/r/${shortCode || "abc123"}`;

  const handleUpload = async (file: File) => {
    if (!token) return;
    setUploading(true);
    try {
      const data = await uploadsAPI.create(token, file);
      setUploadId(data.upload.id);
      setUploadName(data.upload.filename);
      setOriginalUrl(data.upload.url);
      setPreview(null);
      toast.success(t("文件已上传"));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("上传失败"));
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    // A narrowing, not a flow: the shell opens a session before this page renders, so the token exists by
    // the time a form can be submitted. There is no sign-in page to send anyone to any more.
    if (!token) return;
    setLoading(true);
    try {
      await linksAPI.create(
        token,
        buildCreateLinkBody({
          originalUrl,
          uploadId,
          shortCode,
          title,
          description,
          domain,
          password,
          expiresAt,
          folderId,
          tagIds: selectedTagIds,
          utmSource: selectedTemplate?.utm_source,
          utmMedium: selectedTemplate?.utm_medium,
          utmCampaign: selectedTemplate?.utm_campaign,
          utmTerm: selectedTemplate?.utm_term,
          utmContent: selectedTemplate?.utm_content,
          iosUrl,
          androidUrl,
        }),
      );
      toast.success(t("短链接创建成功！"));
      navigate("/dashboard");
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : t("创建失败"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl">
      <form onSubmit={handleSubmit}>
        <div className="space-y-5 rounded-md border border-line bg-canvas p-6 sm:p-8">
            <p className="text-sm text-muted">{t("贴上目标网址，立即得到短链。")}</p>

              <div>
                <label className="block text-sm font-medium text-body mb-1.5">
                  {t("目标 URL")} <span className="text-red-500">*</span>
                </label>
                <input
                  type="url"
                  value={originalUrl}
                  onChange={(e) => {
                    setOriginalUrl(e.target.value);
                    // Editing the target by hand turns this back into an ordinary link; the upload stays
                    // unclaimed and the sweep removes it.
                    setUploadId(null);
                    setUploadName("");
                    setPreview(null);
                  }}
                  className="w-full rounded-xl border border-line px-4 py-3 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 transition"
                  placeholder="https://example.com/your-long-url"
                  required={!uploadId}
                />
                <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                  <label className={buttonClass({ variant: "secondary", size: "sm", className: "cursor-pointer" })}>
                    {uploading ? t("上传中...") : t("上传文件")}
                    <input
                      type="file"
                      accept=".png,.jpg,.jpeg,.webp,.gif,.pdf,.docx,.xlsx,.pptx"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) void handleUpload(file);
                        e.target.value = "";
                      }}
                    />
                  </label>
                  {uploadId ? (
                    <span className="truncate text-muted">{uploadName}</span>
                  ) : (
                    <span className="text-muted">{t("图片或文档，上传后得到一个短链")}</span>
                  )}
                </div>
                {/* Preview card */}
                {(previewing || preview) && (
                  <div className="mt-3 rounded-xl border border-line bg-subtle overflow-hidden">
                    {previewing ? (
                      <div className="flex items-center gap-3 p-3">
                        <div className="size-10 rounded-lg bg-raised animate-pulse shrink-0" />
                        <div className="flex-1 space-y-2">
                          <div className="h-4 w-48 bg-raised rounded animate-pulse" />
                          <div className="h-3 w-64 bg-muted-surface rounded animate-pulse" />
                        </div>
                      </div>
                    ) : preview ? (
                      <div className="p-3">
                        <div className="flex items-start gap-3">
                          {preview.image_url && (
                            // The image host comes from whatever page the user linked, so remotePatterns
                            // cannot be pinned to it and an <img> would add an unoptimized passthrough.
                            <img src={preview.image_url} alt=""
                              className="size-16 rounded-lg object-cover border border-line shrink-0"
                              onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }} />
                          )}
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              {preview.favicon_url && (
                                // Same as the preview image above: the favicon host is not knowable here.
                                <img src={preview.favicon_url} alt=""
                                  className="size-4 rounded shrink-0"
                                  onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }} />
                              )}
                              <p className="text-sm font-medium text-strong truncate">
                                {preview.title || originalUrl}
                              </p>
                            </div>
                            {preview.description && (
                              <p className="text-xs text-muted mt-0.5 line-clamp-2">{preview.description}</p>
                            )}
                            <a href={safeHref(originalUrl)} target="_blank" rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-xs text-brand-ink hover:text-brand mt-1">
                              <ExternalLink className="size-3" />
                              {new URL(originalUrl).hostname}
                            </a>
                          </div>
                        </div>
                      </div>
                    ) : null}
                  </div>
                )}
              </div>

              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <button
                  type="submit"
                  disabled={loading || (!originalUrl && !uploadId)}
                  className={buttonClass({ className: "w-full sm:w-auto" })}
                >
                  {loading ? t("创建中...") : t("生成短链")}
                </button>
                <button
                  type="button"
                  onClick={() => navigate("/dashboard")}
                  className={buttonClass({ variant: "secondary", className: "w-full sm:w-auto" })}
                >
                  {t("取消")}
                </button>
              </div>

              <div>
                <label className="block text-sm font-medium text-body mb-1.5">{t("标题")}</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => { titleRef.current = e.target.value; setTitle(e.target.value); }}
                  className="w-full rounded-xl border border-line px-4 py-3 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 transition"
                  placeholder={t("我的推广链接")}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-body mb-1.5">{t("描述")}</label>
                <textarea
                  value={description}
                  onChange={(e) => { descriptionRef.current = e.target.value; setDescription(e.target.value); }}
                  className="w-full rounded-xl border border-line px-4 py-3 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 transition resize-none"
                  placeholder={t("简短描述")}
                  rows={3}
                />
              </div>

              <button
                type="button"
                aria-expanded={advanced}
                onClick={() => setAdvanced((open) => !open)}
                className="text-sm font-medium text-brand-ink hover:text-brand"
              >
                {advanced ? t("隐藏高级选项 ▲") : t("展开高级选项 ▼")}
              </button>

              {advanced ? (
              <div className="space-y-6 border-t border-line pt-5">

              {/* Folder, Workspace & Tags */}
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-body mb-1.5">
                    <span className="inline-flex items-center gap-1.5">
                      <Folder className="size-3.5 text-faint" />
                      {t("文件夹")}
                    </span>
                  </label>
                  <select
                    value={folderId ?? ""}
                    onChange={(e) => setFolderId(e.target.value ? Number(e.target.value) : null)}
                    className="w-full rounded-xl border border-line px-4 py-3 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 transition bg-canvas"
                  >
                    <option value="">{t("不分类")}</option>
                    {folders.map((f: { id: number; name: string }) => (
                      <option key={f.id} value={f.id}>{f.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                    <label className="block text-sm font-medium text-body mb-1.5">
                      <span className="inline-flex items-center gap-1.5">
                        <Tags className="size-3.5 text-faint" />
                        {t("标签")}
                      </span>
                    </label>
                    <select
                      value=""
                      onChange={(e) => {
                        const id = Number(e.target.value);
                        if (id && !selectedTagIds.includes(id)) {
                          setSelectedTagIds(prev => [...prev, id]);
                        }
                      }}
                      className="w-full rounded-xl border border-line px-4 py-3 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 transition bg-canvas"
                    >
                      <option value="">{t("添加标签...")}</option>
                      {allTags.filter((t: { id: number }) => !selectedTagIds.includes(t.id)).map((t: { id: number; name: string; color: string }) => (
                        <option key={t.id} value={t.id}>{t.name}</option>
                      ))}
                    </select>
                    {selectedTagIds.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {allTags.filter((t: { id: number }) => selectedTagIds.includes(t.id)).map((t: { id: number; name: string; color: string }) => (
                          <span key={t.id}
                            className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full text-white"
                            style={{ backgroundColor: t.color }}
                          >
                            {t.name}
                            <button type="button" onClick={() => setSelectedTagIds(prev => prev.filter(id => id !== t.id))}
                              className="hover:bg-white/20 rounded-full p-0.5 -mr-1">
                              <X className="size-2.5" />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-body mb-1.5">
                  <span className="inline-flex items-center gap-1.5">
                    <Smartphone className="size-3.5 text-faint" />
                    {t("App 深度链接")}
                  </span>
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <input type="text" value={iosUrl} onChange={(e) => setIosUrl(e.target.value)}
                    className="w-full rounded-xl border border-line px-4 py-3 text-sm font-mono focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 transition"
                    placeholder="iOS URL" />
                  <input type="text" value={androidUrl} onChange={(e) => setAndroidUrl(e.target.value)}
                    className="w-full rounded-xl border border-line px-4 py-3 text-sm font-mono focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 transition"
                    placeholder="Android URL" />
                </div>
              </div>
              {/* Domain */}
              <div>
                <label className="block text-sm font-medium text-body mb-1.5">
                  <span className="inline-flex items-center gap-1.5">
                    <Globe className="size-3.5 text-faint" />
                    {t("域名")}
                  </span>
                </label>
                <select
                  value={domain}
                  onChange={(e) => setDomain(e.target.value)}
                  className="w-full rounded-xl border border-line px-4 py-3 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 transition bg-canvas"
                >
                  <option value="">kada.click</option>
                  {verifiedDomains.map((d: { id: number; name: string }) => (
                    <option key={d.id} value={d.name}>{d.name}</option>
                  ))}
                </select>
              </div>

              {/* Short Code */}
              <div>
                <label className="block text-sm font-medium text-body mb-1.5">
                  <span className="inline-flex items-center gap-1.5">
                    <Link2 className="size-3.5 text-faint" />
                    {t("自定义短码")}
                  </span>
                </label>
                <div className="flex items-center rounded-xl border border-line bg-canvas overflow-hidden focus-within:border-indigo-500 focus-within:ring-2 focus-within:ring-indigo-500/20 transition">
                  <span className="pl-4 pr-1 py-3 text-sm text-faint font-mono select-none">
                    {activeDomain}/r/
                  </span>
                  <input
                    type="text"
                    value={shortCode}
                    onChange={(e) => setShortCode(e.target.value.replace(/[^a-zA-Z0-9_-]/g, ""))}
                    className="flex-1 py-3 pr-4 text-sm font-mono focus:outline-none min-w-0"
                    placeholder={t("留空自动生成")}
                    maxLength={20}
                  />
                </div>
                {shortCode && (
                  <p className="mt-1.5 text-xs text-indigo-500 font-mono truncate">
                    {previewURL}
                  </p>
                )}
                {!shortCode && (
                  <p className="mt-1.5 text-xs text-faint">
                    {t("留空则自动生成 8 位随机短码")}
                  </p>
                )}
              </div>

              {/* Password */}
              <div>
                <label className="block text-sm font-medium text-body mb-1.5">
                  <span className="inline-flex items-center gap-1.5">
                    <Shield className="size-3.5 text-faint" />
                    {t("密码保护")}
                  </span>
                </label>
                <input
                  type="text"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl border border-line px-4 py-3 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 transition"
                  placeholder={t("留空则不加密")}
                />
              </div>

              {/* Expiration */}
              <div>
                <label className="block text-sm font-medium text-body mb-1.5">
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="size-3.5 text-faint" />
                    {t("过期时间")}
                  </span>
                </label>
                <input
                  type="datetime-local"
                  lang={localeTag(locale)}
                  value={expiresAt}
                  onChange={(e) => setExpiresAt(e.target.value)}
                  className="w-full rounded-xl border border-line px-4 py-3 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 transition"
                />
                {expiresAt ? (
                  <p className="mt-1.5 text-xs text-muted">{formatWhen(expiresAt, locale)}</p>
                ) : null}
              </div>

              {/* UTM Template */}
              <div>
                <label className="block text-sm font-medium text-body mb-1.5">
                  <span className="inline-flex items-center gap-1.5">
                    <Tags className="size-3.5 text-faint" />
                    {t("UTM 模板")}
                  </span>
                </label>
                {utmTemplates.length > 0 ? (
                  <div className="space-y-2">
                    <select
                      value={utmTemplateId ?? ""}
                      onChange={(e) => setUtmTemplateId(e.target.value ? Number(e.target.value) : null)}
                      className="w-full rounded-xl border border-line px-4 py-3 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 transition bg-canvas"
                    >
                      <option value="">{t("不使用模板")}</option>
                      {utmTemplates.map((t: { id: number; name: string }) => (
                        <option key={t.id} value={t.id}>{t.name}</option>
                      ))}
                    </select>
                    {selectedTemplate && (
                      <div className="flex flex-wrap gap-1.5">
                        {[
                          ["source", selectedTemplate.utm_source],
                          ["medium", selectedTemplate.utm_medium],
                          ["campaign", selectedTemplate.utm_campaign],
                          ["term", selectedTemplate.utm_term],
                          ["content", selectedTemplate.utm_content],
                        ].filter(([, v]) => v).map(([k, v]) => (
                          <span key={k} className="text-[10px] bg-violet-50 text-violet-600 px-2 py-0.5 rounded-full font-mono">
                            {k}={v}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="text-xs text-faint py-2">
                    {t("还没有 UTM 模板")}{" "}
                    <a href="/dashboard/utm" className="text-brand-ink hover:underline">{t("去 UTM 模板页创建")}</a>
                  </p>
                )}
              </div>
              </div>
              ) : null}
        </div>
      </form>
    </div>
  );
}
