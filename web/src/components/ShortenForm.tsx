import { useState } from "react";
import { toast } from "sonner";
import useSWR from "swr";
import { Check, Copy, Info, SlidersHorizontal } from "lucide-react";
import { ApiError, domainsAPI, linksAPI, uploadsAPI } from "@/lib/api";
import { buildCreateLinkBody } from "@/lib/createLink";
import { localeTag } from "@/lib/localeFormat";
import { formatRetryAfter } from "@/lib/retryAfter";
import { useI18n, useT } from "@/lib/i18n";
import { buttonClass } from "@/components/ui/Button";
import { cn, safeHref } from "@/lib/utils";

/** The host a link uses when the owner has not picked one of their own. */
const DEFAULT_DOMAIN = "kada.click";

const controlClass =
  "h-9 w-full rounded-md border border-line bg-canvas px-3 text-sm text-body outline-none transition " +
  "placeholder:text-muted focus:border-brand disabled:cursor-not-allowed disabled:bg-subtle disabled:text-muted";

export interface CreatedLink {
  id: number;
  short_url: string;
  short_code: string;
  original_url: string;
}

/**
 * The centered shortener: a URL, a control that opens the options, and a shorten button.
 *
 * The rows are the create fields the API already stores. A custom code (and, when the account has one,
 * a domain), a password, an expiry, and a note kept on the link as its description. There is no
 * public/private analytics flag and no start date on a link, so those rows are not drawn. A file upload
 * stays available because a file link is created the same way; it sits under the card rather than as a
 * setting the product does not have.
 */
export function ShortenForm({
  token,
  initialUrl = "",
  onCreated,
  initialOptionsOpen = false,
}: {
  token: string | null;
  initialUrl?: string;
  onCreated?: (link: CreatedLink) => void;
  initialOptionsOpen?: boolean;
}) {
  const t = useT();
  const { locale } = useI18n();
  const [url, setUrl] = useState(initialUrl);
  const [optionsOpen, setOptionsOpen] = useState(initialOptionsOpen);
  const [customOn, setCustomOn] = useState(false);
  const [shortCode, setShortCode] = useState("");
  const [domain, setDomain] = useState("");
  const [passwordOn, setPasswordOn] = useState(false);
  const [password, setPassword] = useState("");
  const [expiresOn, setExpiresOn] = useState(false);
  const [expiresAt, setExpiresAt] = useState("");
  const [noteOn, setNoteOn] = useState(false);
  const [note, setNote] = useState("");
  const [uploadId, setUploadId] = useState<number | null>(null);
  const [uploadName, setUploadName] = useState("");
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<CreatedLink | null>(null);
  const [copied, setCopied] = useState(false);

  const { data: domainData } = useSWR(token ? "domains" : null, () => domainsAPI.list(token!));
  const verifiedDomains = (domainData?.domains ?? []).filter((item: { verified: boolean }) => item.verified);
  const activeDomain = domain || DEFAULT_DOMAIN;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!token || (!url && !uploadId)) return;
    setSubmitting(true);
    setError(null);
    try {
      const data = (await linksAPI.create(
        token,
        buildCreateLinkBody({
          originalUrl: url,
          uploadId,
          shortCode: customOn ? shortCode : "",
          domain: customOn ? domain : "",
          password: passwordOn ? password : "",
          expiresAt: expiresOn && expiresAt ? new Date(expiresAt).toISOString() : "",
          description: noteOn ? note : "",
        }),
      )) as { link?: CreatedLink };
      const link = data.link;
      if (!link?.short_url) {
        throw new Error(t("创建失败"));
      }
      setCreated(link);
      setCopied(false);
      setUrl("");
      setUploadId(null);
      setUploadName("");
      toast.success(t("短链接创建成功！"));
      onCreated?.(link);
    } catch (err) {
      const message = err instanceof Error ? err.message : t("创建失败");
      if (err instanceof ApiError && err.status === 429 && err.retryAfter) {
        const when = formatRetryAfter(err.retryAfter, locale);
        setError(when ? `${message} ${t("请在 {time} 后再试", { time: when })}` : message);
      } else {
        setError(message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const upload = async (file: File) => {
    if (!token) return;
    setUploading(true);
    setError(null);
    try {
      const data = await uploadsAPI.create(token, file);
      setUploadId(data.upload.id);
      setUploadName(data.upload.filename);
      setUrl(data.upload.url);
      toast.success(t("文件已上传"));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("上传失败"));
    } finally {
      setUploading(false);
    }
  };

  const copy = async () => {
    if (!created) return;
    try {
      await navigator.clipboard.writeText(created.short_url);
      setCopied(true);
      toast.success(t("已复制到剪贴板"));
    } catch {
      toast.error(t("复制失败"));
    }
  };

  return (
    <div className="w-full">
      <p className="mb-8 text-center text-5xl font-semibold tracking-tight text-strong sm:text-6xl">kada</p>

      <form id="shorten" onSubmit={submit}>
        <div className="rounded-xl border border-line bg-canvas shadow-sm">
          <div className="flex items-center gap-2 px-3 py-2">
            <label htmlFor="shorten-url" className="sr-only">
              {t("输入要缩短的URL")}
            </label>
            <input
              id="shorten-url"
              type="url"
              required={!uploadId}
              value={url}
              onChange={(event) => {
                setUrl(event.target.value);
                setUploadId(null);
                setUploadName("");
              }}
              placeholder={t("输入要缩短的URL")}
              className="h-11 min-w-0 flex-1 bg-transparent px-2 text-[15px] text-strong outline-none placeholder:text-rose-500"
            />
            <button
              type="button"
              aria-expanded={optionsOpen}
              aria-controls="link-options"
              aria-label={t("链接选项")}
              onClick={() => setOptionsOpen((open) => !open)}
              className={cn(
                "inline-flex size-11 shrink-0 items-center justify-center rounded-md border bg-canvas text-body transition-colors",
                optionsOpen ? "border-sky-500 text-sky-600" : "border-line-strong hover:bg-muted-surface",
              )}
            >
              <SlidersHorizontal className="size-4" />
            </button>
            <button
              type="submit"
              disabled={submitting || (!url && !uploadId)}
              className="inline-flex h-11 shrink-0 items-center justify-center rounded-md bg-strong px-5 text-sm font-medium text-canvas transition-opacity disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? t("缩短中...") : t("缩短")}
            </button>
          </div>

          {optionsOpen ? (
            <div id="link-options">
              <OptionRow
                option="custom-url"
                label={t("自定义URL")}
                hint={t("开启后填写短码；关闭则自动生成")}
                enabled={customOn}
                onEnabled={setCustomOn}
              >
                {customOn ? (
                  <div className="flex h-9 overflow-hidden rounded-md border border-line bg-canvas focus-within:border-brand">
                    {verifiedDomains.length > 0 ? (
                      <select
                        aria-label={t("域名")}
                        value={domain}
                        onChange={(event) => setDomain(event.target.value)}
                        className="max-w-28 shrink-0 border-r border-line bg-subtle px-2 text-xs text-muted outline-none"
                      >
                        <option value="">{DEFAULT_DOMAIN}</option>
                        {verifiedDomains.map((item: { id: number; name: string }) => (
                          <option key={item.id} value={item.name}>
                            {item.name}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <span className="flex shrink-0 items-center border-r border-line bg-subtle px-2 text-xs text-muted">
                        {`https://${activeDomain}/r/`}
                      </span>
                    )}
                    <input
                      type="text"
                      value={shortCode}
                      onChange={(event) => setShortCode(event.target.value.replace(/[^a-zA-Z0-9_-]/g, ""))}
                      placeholder={t("短码")}
                      maxLength={20}
                      className="min-w-0 flex-1 bg-transparent px-2 text-sm text-strong outline-none"
                    />
                  </div>
                ) : (
                  <input disabled value="" placeholder={`https://${DEFAULT_DOMAIN}/`} className={controlClass} />
                )}
              </OptionRow>

              <OptionRow
                option="password"
                label={t("密码保护")}
                hint={t("开启后访问短链需要密码")}
                enabled={passwordOn}
                onEnabled={setPasswordOn}
              >
                <input
                  type="text"
                  value={passwordOn ? password : ""}
                  disabled={!passwordOn}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder={passwordOn ? t("留空则不加密") : ""}
                  className={controlClass}
                />
              </OptionRow>

              <OptionRow
                option="expires"
                label={t("有效期")}
                hint={t("开启后到达该时间即失效")}
                enabled={expiresOn}
                onEnabled={setExpiresOn}
              >
                {expiresOn ? (
                  <input
                    type="datetime-local"
                    lang={localeTag(locale)}
                    value={expiresAt}
                    onChange={(event) => setExpiresAt(event.target.value)}
                    className={controlClass}
                  />
                ) : (
                  <input disabled value="" placeholder={t("无有效期")} className={controlClass} />
                )}
              </OptionRow>

              <OptionRow
                option="note"
                label={t("备注")}
                hint={t("保存在这条链接的描述里")}
                enabled={noteOn}
                onEnabled={setNoteOn}
              >
                <input
                  type="text"
                  value={noteOn ? note : ""}
                  disabled={!noteOn}
                  onChange={(event) => setNote(event.target.value)}
                  className={controlClass}
                />
              </OptionRow>
            </div>
          ) : null}
        </div>
        {error ? (
          <p role="alert" className="mt-3 text-sm text-danger">
            {error}
          </p>
        ) : null}
      </form>

      <div className="mt-2 flex items-center gap-2 px-1">
        <label className="cursor-pointer text-xs font-medium text-muted hover:text-strong">
          {uploading ? t("上传中...") : t("上传文件")}
          <input
            type="file"
            accept=".png,.jpg,.jpeg,.webp,.gif,.pdf,.docx,.xlsx,.pptx"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void upload(file);
              event.target.value = "";
            }}
          />
        </label>
        {uploadName ? <span className="truncate text-xs text-faint">{uploadName}</span> : null}
      </div>

      {created ? (
        <div data-created-link className="mt-4 rounded-xl border border-line bg-canvas p-5 shadow-sm">
          <p className="text-xs font-medium text-muted">{t("短链")}</p>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <a
              href={safeHref(created.short_url)}
              target="_blank"
              rel="noopener noreferrer"
              className="break-all text-lg font-semibold text-brand-ink"
            >
              {created.short_url}
            </a>
            <button type="button" onClick={() => void copy()} className={buttonClass({ variant: "secondary", size: "sm" })}>
              {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
              {t("复制")}
            </button>
          </div>
          <p className="mt-2 truncate text-sm text-muted">{created.original_url}</p>
        </div>
      ) : null}
    </div>
  );
}

function OptionRow({
  option,
  label,
  hint,
  enabled,
  onEnabled,
  children,
}: {
  option: string;
  label: string;
  hint: string;
  enabled: boolean;
  onEnabled: (value: boolean) => void;
  children: React.ReactNode;
}) {
  const labelId = `opt-${option}`;
  return (
    <div data-option={option} className="flex flex-col gap-2 border-t border-line px-4 py-3 sm:flex-row sm:items-center sm:gap-4">
      <div className="flex w-full shrink-0 items-center gap-1 text-sm text-body sm:w-36">
        <span id={labelId}>{label}</span>
        <span title={hint} className="inline-flex text-faint">
          <Info className="size-3.5" aria-hidden />
          <span className="sr-only">{hint}</span>
        </span>
      </div>
      <div className="flex min-w-0 flex-1 items-center gap-3 sm:justify-end">
        <button
          type="button"
          role="switch"
          aria-checked={enabled}
          aria-labelledby={labelId}
          onClick={() => onEnabled(!enabled)}
          className={cn(
            "relative h-6 w-11 shrink-0 rounded-full transition-colors",
            enabled ? "bg-green-500" : "bg-zinc-300 dark:bg-zinc-600",
          )}
        >
          <span
            className={cn(
              "absolute top-0.5 size-5 rounded-full bg-white shadow-sm transition-all",
              enabled ? "left-5" : "left-0.5",
            )}
          />
        </button>
        <div className="min-w-0 flex-1 sm:max-w-xs">{children}</div>
      </div>
    </div>
  );
}
