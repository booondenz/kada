import { useEffect, useState } from "react";
import { useLocation } from "react-router";
import { Menu } from "lucide-react";
import { MainFilings } from "./MainFilings";
import { Sidebar } from "./Sidebar";
import { TopBarControls } from "./TopBarControls";
import { TOP_BAR_GUTTER, TOP_BAR_HEIGHT } from "./topBar";
import { Button } from "./ui/button";
import { Sheet, SheetContent, SheetTitle } from "./ui/sheet";
import { useT } from "@/lib/i18n";
import { ensureSession } from "@/lib/session";
import { useHydrated } from "@/lib/useHydrated";
import { StatusRegion } from "./StatusRegion";

type Boot = "opening" | "ready" | "failed";

function isFormPage(pathname: string): boolean {
  return (
    pathname.startsWith("/dashboard/links/new") ||
    /^\/dashboard\/links\/\d+$/.test(pathname) ||
    pathname === "/dashboard/moderation"
  );
}

export function AppLayout({ children }: { children: React.ReactNode }) {
  const pathname = useLocation().pathname;
  const t = useT();
  const hydrated = useHydrated();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [boot, setBoot] = useState<Boot>("opening");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!hydrated) return;

    let cancelled = false;
    setBoot("opening");
    ensureSession()
      .then(() => {
        if (!cancelled) setBoot("ready");
      })
      .catch((err: unknown) => {
        console.error("kada: could not open a session", err);
        if (!cancelled) setBoot("failed");
      });

    return () => {
      cancelled = true;
    };
  }, [hydrated, attempt]);

  const [prevPath, setPrevPath] = useState(pathname);
  if (prevPath !== pathname) {
    setPrevPath(pathname);
    setSidebarOpen(false);
  }

  if (boot !== "ready") {
    return (
      <div className="flex h-screen items-center justify-center bg-background px-6">
        {boot === "failed" ? (
          <div className="w-full max-w-sm space-y-4">
            <StatusRegion state="error" message={t("暂时无法打开会话，请稍后重试。")} />
            <div className="flex justify-center">
              <Button type="button" size="sm" onClick={() => setAttempt((n) => n + 1)}>
                {t("重试")}
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-3" aria-busy="true">
            <div className="size-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
            <p className="text-sm text-muted-foreground">{t("加载中...")}</p>
          </div>
        )}
      </div>
    );
  }

  const pageTitle = (() => {
    if (pathname === "/dashboard") return t("链接");
    if (pathname.startsWith("/dashboard/links/new")) return t("创建链接");
    if (pathname.match(/^\/dashboard\/links\/\d+$/)) return t("链接详情");
    if (pathname === "/dashboard/analytics") return t("统计");
    if (pathname === "/dashboard/domains") return t("域名");
    if (pathname === "/dashboard/api") return t("API");
    if (pathname === "/dashboard/events") return t("事件");
    if (pathname === "/dashboard/customers") return t("客户");
    if (pathname === "/dashboard/folders") return t("文件夹");
    if (pathname === "/dashboard/moderation") return t("运营");
    if (pathname === "/dashboard/tags") return t("标签");
    if (pathname === "/dashboard/targets") return t("分流");
    if (pathname === "/dashboard/utm") return t("UTM 模板");
    return "";
  })();

  const widthClass = isFormPage(pathname) ? "max-w-3xl" : "max-w-6xl";

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      <div className="hidden lg:block">
        <Sidebar />
      </div>

      <Sheet open={sidebarOpen} onOpenChange={setSidebarOpen}>
        <SheetContent side="left" closeLabel={t("关闭导航")} className="w-64 p-0">
          <SheetTitle className="sr-only">{t("打开导航")}</SheetTitle>
          <Sidebar onCloseMobile={() => setSidebarOpen(false)} />
        </SheetContent>
      </Sheet>

      <div className="flex min-w-0 flex-1 flex-col">
        <header
          className={`flex ${TOP_BAR_HEIGHT} items-center justify-between border-b border-border bg-background ${TOP_BAR_GUTTER} shrink-0`}
        >
          <div className="flex items-center gap-3">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="lg:hidden"
              aria-label={t("打开导航")}
              onClick={() => setSidebarOpen(true)}
            >
              <Menu className="size-4" />
            </Button>
            <h2 className="text-sm font-medium text-foreground">{pageTitle}</h2>
          </div>
          <TopBarControls />
        </header>

        <main className="flex-1 overflow-y-auto">
          <div className={`mx-auto ${widthClass} px-4 py-6 sm:px-6`}>{children}</div>
        </main>
        <MainFilings />
      </div>
    </div>
  );
}
