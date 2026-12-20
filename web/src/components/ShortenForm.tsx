import { useState } from "react";
import { toast } from "sonner";
import useSWR from "swr";
import { Info, SlidersHorizontal } from "lucide-react";
import { ApiError, domainsAPI, linksAPI, uploadsAPI } from "@/lib/api";
import { buildCreateLinkBody } from "@/lib/createLink";
import { localeTag } from "@/lib/localeFormat";
import { formatRetryAfter } from "@/lib/retryAfter";
import { useI18n, useT } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";

const DEFAULT_DOMAIN = "kada.click";

export interface CreatedLink {
  id: number;
  short_url: string;
  short_code: string;
  original_url: string;
}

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

  return (
    <div className="mx-auto w-full max-w-xl">
      <p className="mb-6 text-center text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">kada</p>

      <form id="shorten" onSubmit={submit}>
        <Card className="overflow-hidden p-0 shadow-sm">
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
              className="h-11 min-w-0 flex-1 bg-transparent px-2 text-[15px] text-foreground outline-none placeholder:text-muted-foreground"
            />
            <Button
              type="button"
              variant={optionsOpen ? "secondary" : "outline"}
              size="icon"
              aria-expanded={optionsOpen}
              aria-controls="link-options"
              aria-label={t("链接选项")}
              onClick={() => setOptionsOpen((open) => !open)}
              className="size-11"
            >
              <SlidersHorizontal className="size-4" />
            </Button>
            <Button type="submit" disabled={submitting || (!url && !uploadId)} className="h-11 px-5">
              {submitting ? t("缩短中...") : t("缩短")}
            </Button>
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
                  <div className="flex h-9 overflow-hidden rounded-md border border-input bg-background focus-within:border-ring focus-within:ring-ring/50 focus-within:ring-[3px]">
                    {verifiedDomains.length > 0 ? (
                      <NativeSelect
                        aria-label={t("域名")}
                        value={domain}
                        onChange={(event) => setDomain(event.target.value)}
                        className="h-9 max-w-28 shrink-0 rounded-none border-0 border-r border-input bg-muted px-2 text-xs"
                      >
                        <option value="">{DEFAULT_DOMAIN}</option>
                        {verifiedDomains.map((item: { id: number; name: string }) => (
                          <option key={item.id} value={item.name}>
                            {item.name}
                          </option>
                        ))}
                      </NativeSelect>
                    ) : (
                      <span className="flex shrink-0 items-center border-r border-input bg-muted px-2 text-xs text-muted-foreground">
                        {`https://${activeDomain}/r/`}
                      </span>
                    )}
                    <input
                      type="text"
                      value={shortCode}
                      onChange={(event) => setShortCode(event.target.value.replace(/[^a-zA-Z0-9_-]/g, ""))}
                      placeholder={t("短码")}
                      maxLength={20}
                      className="min-w-0 flex-1 bg-transparent px-2 text-sm text-foreground outline-none"
                    />
                  </div>
                ) : (
                  <Input disabled value="" placeholder={`https://${DEFAULT_DOMAIN}/`} />
                )}
              </OptionRow>

              <OptionRow
                option="password"
                label={t("密码保护")}
                hint={t("开启后访问短链需要密码")}
                enabled={passwordOn}
                onEnabled={setPasswordOn}
              >
                <Input
                  type="text"
                  value={passwordOn ? password : ""}
                  disabled={!passwordOn}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder={passwordOn ? t("留空则不加密") : ""}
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
                  <Input
                    type="datetime-local"
                    lang={localeTag(locale)}
                    value={expiresAt}
                    onChange={(event) => setExpiresAt(event.target.value)}
                  />
                ) : (
                  <Input disabled value="" placeholder={t("无有效期")} />
                )}
              </OptionRow>

              <OptionRow
                option="note"
                label={t("备注")}
                hint={t("保存在这条链接的描述里")}
                enabled={noteOn}
                onEnabled={setNoteOn}
              >
                <Input
                  type="text"
                  value={noteOn ? note : ""}
                  disabled={!noteOn}
                  onChange={(event) => setNote(event.target.value)}
                />
              </OptionRow>

              <div data-option="upload" className="flex flex-wrap items-center gap-2 border-t border-border px-4 py-3">
                <label className="cursor-pointer text-sm font-medium text-foreground hover:underline">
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
                {uploadName ? <span className="truncate text-xs text-muted-foreground">{uploadName}</span> : null}
              </div>
            </div>
          ) : null}
        </Card>
        {error ? (
          <p role="alert" className="mt-3 text-sm text-destructive">
            {error}
          </p>
        ) : null}
      </form>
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
    <div data-option={option} className="flex flex-col gap-2 border-t border-border px-4 py-3 sm:flex-row sm:items-center sm:gap-4">
      <div className="flex w-full shrink-0 items-center gap-1 text-sm text-foreground sm:w-36">
        <span id={labelId}>{label}</span>
        <span title={hint} className="inline-flex text-muted-foreground">
          <Info className="size-3.5" aria-hidden />
          <span className="sr-only">{hint}</span>
        </span>
      </div>
      <div className="flex min-w-0 flex-1 items-center gap-3 sm:justify-end">
        <Switch checked={enabled} onCheckedChange={onEnabled} aria-labelledby={labelId} />
        <div className="min-w-0 flex-1 sm:max-w-xs">{children}</div>
      </div>
    </div>
  );
}
