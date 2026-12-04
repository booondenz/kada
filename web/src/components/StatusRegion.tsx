import { useT } from "@/lib/i18n";

/**
 * Loading, empty, and failure, as three different sentences.
 *
 * A skeleton row is not used here. Empty is a reason, failure is a reason plus a retry, and neither is a
 * zero painted where a number failed to arrive.
 */
export function StatusRegion({
  state,
  empty,
  message,
  onRetry,
}: {
  state: "loading" | "empty" | "error";
  empty?: string;
  /** Replaces the generic failure sentence when the caller already knows a more specific one. */
  message?: string;
  onRetry?: () => void;
}) {
  const t = useT();
  if (state === "loading") {
    return (
      <p data-state="loading" className="py-16 text-center text-sm text-muted">
        {t("加载中...")}
      </p>
    );
  }
  if (state === "error") {
    return (
      <div data-state="error" className="py-16 text-center">
        <p className="text-sm text-muted">{message ?? t("加载失败，请检查网络后重试。")}</p>
        {onRetry ? (
          <button
            type="button"
            onClick={onRetry}
            className="mt-4 text-sm font-medium text-brand-ink hover:text-brand"
          >
            {t("重新加载")}
          </button>
        ) : null}
      </div>
    );
  }
  return (
    <p data-state="empty" className="py-16 text-center text-sm text-muted">
      {empty}
    </p>
  );
}
