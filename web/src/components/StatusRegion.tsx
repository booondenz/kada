import { AlertCircle } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Empty, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { useT } from "@/lib/i18n";

export function StatusRegion({
  state,
  empty,
  message,
  onRetry,
}: {
  state: "loading" | "empty" | "error";
  empty?: string;
  message?: string;
  onRetry?: () => void;
}) {
  const t = useT();
  if (state === "loading") {
    return (
      <div data-state="loading" aria-busy="true" className="space-y-3 py-8">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-3/4" />
        <p className="text-center text-sm text-muted-foreground">{t("加载中...")}</p>
      </div>
    );
  }
  if (state === "error") {
    return (
      <div data-state="error" className="py-8">
        <Alert variant="destructive">
          <AlertCircle />
          <AlertDescription className="flex flex-col items-start gap-3 text-destructive">
            <span>{message ?? t("加载失败，请检查网络后重试。")}</span>
            {onRetry ? (
              <Button type="button" variant="outline" size="sm" onClick={onRetry}>
                {t("重新加载")}
              </Button>
            ) : null}
          </AlertDescription>
        </Alert>
      </div>
    );
  }
  return (
    <Empty data-state="empty">
      <EmptyTitle>{empty}</EmptyTitle>
    </Empty>
  );
}
