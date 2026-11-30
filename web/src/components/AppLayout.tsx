import { useEffect, useState } from "react";
import { MotionConfig } from "motion/react";
import { useLocation } from "react-router";
import { FilingCredits } from "./FilingCredits";
import { TopBar } from "./TopBar";
import { buttonClass } from "./ui/Button";
import { useT } from "@/lib/i18n";
import { ensureSession } from "@/lib/session";
import { useHydrated } from "@/lib/useHydrated";

/**
 * The shell: sidebar, top bar, and the session every page inside it runs on.
 *
 * This used to guard the door - no token, no dashboard, off to /login you go. There is no door any more:
 * the shell opens a guest session on the first load (see `lib/session.ts`) and renders the app once it has
 * one, so a visitor is inside the product before they have told it anything about themselves. A shell that
 * cannot open a session says so and offers a retry, because a failed first request is a blank page
 * otherwise, and neither cause - the API being down, or the limiter refusing a new session - is the
 * visitor's mistake.
 */
type Boot = "opening" | "ready" | "failed";

export function AppLayout({ children }: { children: React.ReactNode }) {
  const pathname = useLocation().pathname;
  const t = useT();
  // localStorage does not exist while the server renders, and reading the stored token directly would make
  // the server's output (the spinner) disagree with the client's first render, which React throws the tree
  // away for. Gating on `hydrated` keeps the two in step - and keeps the session request on the client.
  const hydrated = useHydrated();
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
        // The reason belongs in the console: the screen can only say "try again" without turning into a
        // debug console, and the last investigation looked exactly here and found nothing.
        console.error("kada: could not open a session", err);
        if (!cancelled) setBoot("failed");
      });

    return () => {
      cancelled = true;
    };
  }, [hydrated, attempt]);

  if (boot !== "ready") {
    return (
      <div className="flex h-screen items-center justify-center bg-transparent px-6 text-strong">
        {boot === "failed" ? (
          <div data-glass-kind="modal" className="glass-copy max-w-sm rounded-xl px-4 py-4 text-center">
            <p className="text-sm text-body">{t("暂时无法打开会话，请稍后重试。")}</p>
            <button
              type="button"
              onClick={() => setAttempt((n) => n + 1)}
              className={buttonClass({ size: "sm", className: "mt-4" })}
            >
              {t("重试")}
            </button>
          </div>
        ) : (
          <p className="text-sm text-faint">{t("加载中...")}</p>
        )}
      </div>
    );
  }

  const home = pathname === "/dashboard";

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex h-screen flex-col overflow-hidden bg-transparent text-strong">
        <TopBar />
        <main className={home ? "relative min-h-0 flex-1" : "relative min-h-0 flex-1 overflow-hidden"}>
          {home ? (
            children
          ) : (
            <div data-glass-kind="stage" className="h-full overflow-y-auto px-4 py-6 sm:px-6">
              <div className="glass-copy mx-auto max-w-5xl rounded-2xl px-4 py-4">{children}</div>
            </div>
          )}
        </main>
        <FilingCredits />
      </div>
    </MotionConfig>
  );
}
