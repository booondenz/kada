import { useState } from "react";
import { Link } from "react-router";
import { toast } from "sonner";
import { linksAPI, uploadsAPI, ApiError } from "@/lib/api";
import { buildCreateLinkBody } from "@/lib/createLink";
import { formatRetryAfter } from "@/lib/retryAfter";
import { useI18n, useT } from "@/lib/i18n";
import { buttonClass } from "@/components/ui/Button";

/**
 * The first thing an empty account sees: a URL, and a button that shortens it.
 *
 * Title, code, and the rest stay on the full form. This posts the same `POST /api/links` body, with only
 * the fields that were actually filled.
 */
export function QuickCreate({
  token,
  onCreated,
}: {
  token: string | null;
  onCreated: () => void;
}) {
  const t = useT();
  const { locale } = useI18n();
  const [url, setUrl] = useState("");
  const [uploadId, setUploadId] = useState<number | null>(null);
  const [uploadName, setUploadName] = useState("");
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!token || (!url && !uploadId)) return;
    setSubmitting(true);
    setError(null);
    try {
      await linksAPI.create(
        token,
        buildCreateLinkBody({ originalUrl: url, uploadId }),
      );
      toast.success(t("短链接创建成功！"));
      setUrl("");
      setUploadId(null);
      setUploadName("");
      onCreated();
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
    <form onSubmit={submit} className="mx-auto max-w-xl space-y-4 pt-6 sm:pt-10">
      <p className="text-sm text-muted">{t("贴上目标网址，立即得到短链。")}</p>
      <div>
        <label htmlFor="quick-url" className="mb-1.5 block text-sm font-medium text-body">
          {t("目标 URL")}
        </label>
        <input
          id="quick-url"
          type="url"
          required={!uploadId}
          value={url}
          onChange={(event) => {
            setUrl(event.target.value);
            setUploadId(null);
            setUploadName("");
          }}
          placeholder="https://example.com/your-long-url"
          className="w-full rounded-md border border-line-strong bg-canvas px-3 py-2 text-sm text-body focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
        />
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <label className={buttonClass({ variant: "secondary", size: "sm", className: "cursor-pointer" })}>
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
          {uploadName ? <span className="truncate text-xs text-muted">{uploadName}</span> : null}
        </div>
      </div>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <button
          type="submit"
          disabled={submitting || (!url && !uploadId)}
          className={buttonClass({ className: "w-full sm:w-auto" })}
        >
          {submitting ? t("创建中...") : t("生成短链")}
        </button>
        <Link
          to={url ? `/dashboard/links/new?url=${encodeURIComponent(url)}` : "/dashboard/links/new"}
          className="text-sm font-medium text-muted hover:text-strong"
        >
          {t("更多选项")}
        </Link>
      </div>
    </form>
  );
}
