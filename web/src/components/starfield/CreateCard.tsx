import { useEffect, useRef, useState, type RefObject } from "react";
import { motion } from "motion/react";
import useSWR from "swr";
import { domainsAPI, linksAPI, tagsAPI, uploadsAPI, utmAPI } from "@/lib/api";
import { getToken } from "@/lib/auth";
import { buttonClass } from "@/components/ui/Button";
import { inputClass } from "@/components/ui/Field";
import { useT } from "@/lib/i18n";
import { motionDurationMs, useHeldFlag, usePrefersReducedMotion } from "@/lib/starfield/motion";

export interface CreateDraft {
  original_url: string;
  short_code?: string;
  title?: string;
  password?: string;
  expires_at?: string;
  domain?: string;
  folder_id?: number;
  tag_ids?: number[];
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_term?: string;
  utm_content?: string;
  upload_id?: number;
}

interface FolderOption {
  id: number;
  name: string;
}

interface Template {
  id: number;
  name: string;
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_term?: string;
  utm_content?: string;
}

/**
 * The glass card in the middle of the starfield.
 *
 * Creating a link waits only for POST /api/links. Preview may fill the title while the person is
 * typing; if that request fails, the link they submit is still created. A 429 leaves the typed URL
 * where it is.
 */
export function CreateCard({
  error,
  folders,
  onSubmit,
  onSearch,
  onFolderFilter,
  onTagFilter,
  folderFilter,
  tagFilter,
  cardRef,
}: {
  error: string | null;
  folders: FolderOption[];
  onSubmit: (draft: CreateDraft) => Promise<boolean>;
  onSearch: (query: string) => void;
  onFolderFilter: (folderId: number) => void;
  onTagFilter: (tagId: number) => void;
  folderFilter: number;
  tagFilter: number;
  cardRef: RefObject<HTMLDivElement | null>;
}) {
  const t = useT();
  const reduced = usePrefersReducedMotion();
  const duration = motionDurationMs(reduced) / 1000;
  const token = getToken();
  const [url, setUrl] = useState("");
  const [title, setTitle] = useState("");
  const [shortCode, setShortCode] = useState("");
  const [password, setPassword] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [domain, setDomain] = useState("");
  const [folderId, setFolderId] = useState(0);
  const [tagIds, setTagIds] = useState<number[]>([]);
  const [templateId, setTemplateId] = useState(0);
  const [uploadId, setUploadId] = useState<number | null>(null);
  const [uploadName, setUploadName] = useState("");
  const [more, setMore] = useState(false);
  const extras = useHeldFlag(more, motionDurationMs(reduced));
  const [submitting, setSubmitting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const titleTouched = useRef(false);

  const { data: domainData } = useSWR(token ? "domains" : null, () => domainsAPI.list(token!));
  const { data: tagData } = useSWR(token ? "tags" : null, () => tagsAPI.list(token!));
  const { data: utmData } = useSWR(token ? "utm-templates" : null, () => utmAPI.list(token!));

  const domains = ((domainData?.domains ?? []) as { name: string; verified: boolean }[]).filter((item) => item.verified);
  const tags = (tagData?.tags ?? []) as { id: number; name: string }[];
  const templates = (utmData?.templates ?? []) as Template[];

  useEffect(() => {
    if (!token || uploadId || !url.startsWith("http")) return;
    const timer = window.setTimeout(() => {
      linksAPI
        .preview(token, url)
        .then((res) => {
          const next = res.preview?.title ?? "";
          if (!titleTouched.current && next && next !== url) setTitle(next.slice(0, 200));
        })
        .catch(() => {
          // Preview is optional. The create that follows does not depend on it.
        });
    }, 800);
    return () => window.clearTimeout(timer);
  }, [url, token, uploadId]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!url.trim() && !uploadId) return;
    const template = templates.find((item) => item.id === templateId);
    setSubmitting(true);
    const ok = await onSubmit({
      original_url: url.trim(),
      short_code: shortCode.trim() || undefined,
      title: title.trim() || undefined,
      password: password || undefined,
      expires_at: expiresAt ? new Date(expiresAt).toISOString() : undefined,
      domain: domain || undefined,
      folder_id: folderId > 0 ? folderId : undefined,
      tag_ids: tagIds.length > 0 ? tagIds : undefined,
      utm_source: template?.utm_source || undefined,
      utm_medium: template?.utm_medium || undefined,
      utm_campaign: template?.utm_campaign || undefined,
      utm_term: template?.utm_term || undefined,
      utm_content: template?.utm_content || undefined,
      upload_id: uploadId ?? undefined,
    });
    setSubmitting(false);
    if (!ok) return;
    setUrl("");
    setTitle("");
    setShortCode("");
    setPassword("");
    setExpiresAt("");
    setUploadId(null);
    setUploadName("");
    titleTouched.current = false;
  };

  const upload = async (file: File) => {
    if (!token) return;
    setUploading(true);
    setUploadError(null);
    try {
      const data = await uploadsAPI.create(token, file);
      setUploadId(data.upload.id);
      setUploadName(data.upload.filename);
      setUrl(data.upload.url);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : t("上传失败"));
    } finally {
      setUploading(false);
    }
  };

  return (
    <motion.div
      ref={cardRef}
      initial={reduced ? { x: "-50%", y: "-50%" } : { opacity: 0, x: "-50%", y: "calc(-50% + 12px)" }}
      animate={{ opacity: 1, x: "-50%", y: "-50%" }}
      whileHover={reduced ? undefined : { y: "calc(-50% - 2px)" }}
      transition={{ duration, ease: "easeOut" }}
      className="glass absolute left-1/2 top-1/2 z-20 w-[min(28rem,calc(100%-2rem))] rounded-2xl p-4"
    >
      <form onSubmit={(event) => void submit(event)} className="space-y-3">
        <label className="block text-sm font-medium text-strong" htmlFor="starfield-url">
          {t("目标 URL")}
        </label>
        <div className="flex gap-2">
          <input
            id="starfield-url"
            type="url"
            value={url}
            required={!uploadId}
            placeholder="https://"
            onChange={(event) => {
              setUrl(event.target.value);
              setUploadId(null);
              setUploadName("");
            }}
            className={inputClass(false, "h-11 flex-1 rounded-xl")}
          />
          <button type="submit" disabled={submitting} className={buttonClass({ className: "h-11 rounded-xl" })}>
            {submitting ? t("创建中...") : t("创建")}
          </button>
        </div>
        {error ? (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        ) : null}

        <div className="flex flex-wrap items-center gap-2">
          <label className={buttonClass({ variant: "secondary", size: "sm", className: "cursor-pointer" })}>
            {uploading ? t("上传中...") : t("上传文件")}
            <input
              data-upload=""
              type="file"
              className="sr-only"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void upload(file);
                event.target.value = "";
              }}
            />
          </label>
          {uploadName ? <span className="truncate text-xs text-muted">{uploadName}</span> : null}
          <button
            type="button"
            aria-expanded={more}
            onClick={() => setMore((open) => !open)}
            className={buttonClass({ variant: "ghost", size: "sm" })}
          >
            {t("更多选项")}
          </button>
        </div>
        {uploadError ? <p className="text-sm text-danger">{uploadError}</p> : null}

        {extras.shown ? (
          <motion.div
            initial={reduced ? false : { opacity: 0, height: 0 }}
            animate={{ opacity: extras.closing ? 0 : 1, height: extras.closing ? 0 : "auto" }}
            transition={{ duration, ease: "easeOut" }}
            className="space-y-3 overflow-hidden border-t border-line pt-3"
          >
            <label className="block text-xs text-muted">
              {t("标题")}
              <input
                value={title}
                onChange={(event) => {
                  titleTouched.current = true;
                  setTitle(event.target.value);
                }}
                className={inputClass(false, "mt-1")}
              />
            </label>
            <label className="block text-xs text-muted">
              {t("自定义短码")}
              <input value={shortCode} onChange={(event) => setShortCode(event.target.value)} className={inputClass(false, "mt-1")} />
            </label>
            <label className="block text-xs text-muted">
              {t("密码")}
              <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} className={inputClass(false, "mt-1")} />
            </label>
            <label className="block text-xs text-muted">
              {t("过期时间")}
              <input type="datetime-local" value={expiresAt} onChange={(event) => setExpiresAt(event.target.value)} className={inputClass(false, "mt-1")} />
            </label>
            <label className="block text-xs text-muted">
              {t("域名")}
              <select value={domain} onChange={(event) => setDomain(event.target.value)} className={inputClass(false, "mt-1")}>
                <option value="">kada.click</option>
                {domains.map((item) => (
                  <option key={item.name} value={item.name}>
                    {item.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-xs text-muted">
              {t("文件夹")}
              <select value={folderId} onChange={(event) => setFolderId(Number(event.target.value))} className={inputClass(false, "mt-1")}>
                <option value={0}>{t("不分类")}</option>
                {folders.map((folder) => (
                  <option key={folder.id} value={folder.id}>
                    {folder.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-xs text-muted">
              {t("UTM 模板")}
              <select value={templateId} onChange={(event) => setTemplateId(Number(event.target.value))} className={inputClass(false, "mt-1")}>
                <option value={0}>{t("不使用模板")}</option>
                {templates.map((template) => (
                  <option key={template.id} value={template.id}>
                    {template.name}
                  </option>
                ))}
              </select>
            </label>
            {tags.length > 0 ? (
              <fieldset className="space-y-1">
                <legend className="text-xs text-muted">{t("标签")}</legend>
                {tags.map((tag) => (
                  <label key={tag.id} className="flex items-center gap-2 text-sm text-body">
                    <input
                      type="checkbox"
                      checked={tagIds.includes(tag.id)}
                      onChange={(event) => {
                        setTagIds((current) =>
                          event.target.checked ? [...current, tag.id] : current.filter((id) => id !== tag.id),
                        );
                      }}
                    />
                    {tag.name}
                  </label>
                ))}
              </fieldset>
            ) : null}
          </motion.div>
        ) : null}

        <div className="grid gap-2 sm:grid-cols-3">
          <input
            aria-label={t("搜索短链")}
            placeholder={t("搜索短链")}
            onChange={(event) => onSearch(event.target.value)}
            className={inputClass(false)}
          />
          <select
            aria-label={t("筛选分组")}
            value={folderFilter}
            onChange={(event) => onFolderFilter(Number(event.target.value))}
            className={inputClass(false)}
          >
            <option value={0}>{t("全部分组")}</option>
            {folders.map((folder) => (
              <option key={folder.id} value={folder.id}>
                {folder.name}
              </option>
            ))}
          </select>
          <select
            aria-label={t("筛选标签")}
            value={tagFilter}
            onChange={(event) => onTagFilter(Number(event.target.value))}
            className={inputClass(false)}
          >
            <option value={0}>{t("全部标签")}</option>
            {tags.map((tag) => (
              <option key={tag.id} value={tag.id}>
                {tag.name}
              </option>
            ))}
          </select>
        </div>
      </form>
    </motion.div>
  );
}
