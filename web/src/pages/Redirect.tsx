import { useEffect } from "react";
import { useParams } from "react-router";
import { useT } from "@/lib/i18n";

export default function RedirectPage() {
  const { code } = useParams<{ code: string }>();
  const t = useT();

  useEffect(() => {
    if (!code) return;

    window.location.href = `/r/${code}`;
  }, [code]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background">
      <div className="text-center">
        <div className="mx-auto mb-4 size-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        <p className="text-foreground">{t("正在跳转...")}</p>
        <p className="mt-2 font-mono text-xs text-muted-foreground">{t("短码: {code}", { code: code ?? "" })}</p>
      </div>
    </div>
  );
}
