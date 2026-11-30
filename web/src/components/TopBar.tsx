import { useState } from "react";
import { motion } from "motion/react";
import { Link } from "react-router";
import useSWR from "swr";
import { ApiError, adminAPI, linksAPI } from "@/lib/api";
import { getAdminSecret } from "@/lib/adminSecret";
import { getToken } from "@/lib/auth";
import { useT } from "@/lib/i18n";
import { motionDurationMs, useHeldFlag, usePrefersReducedMotion } from "@/lib/starfield/motion";
import { GitHubLink } from "./GitHubLink";
import { LanguageSwitcher } from "./LanguageSwitcher";

/**
 * The five primary items: GitHub, domains, API, language, and More.
 *
 * Everything else that used to live in the sidebar is inside More, except events and customers, which
 * the analytics page links to. The operator entry is present only when the secret probe is not refused.
 */
export function TopBar() {
  const t = useT();
  const reduced = usePrefersReducedMotion();
  const duration = motionDurationMs(reduced) / 1000;
  const token = getToken();
  const secret = getAdminSecret();
  const [open, setOpen] = useState(false);
  const menu = useHeldFlag(open, motionDurationMs(reduced));
  const [exportError, setExportError] = useState<string | null>(null);

  const { data: operator } = useSWR(
    token && secret ? "admin-probe" : null,
    async () => {
      try {
        await adminAPI.reports(token!, 1);
        return true;
      } catch (err) {
        if (err instanceof ApiError && err.status !== 403) return true;
        return false;
      }
    },
    { revalidateOnFocus: false, shouldRetryOnError: false },
  );

  const exportLinks = async () => {
    if (!token) return;
    try {
      const csv = await linksAPI.export(token);
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "kada-links.csv";
      anchor.click();
      URL.revokeObjectURL(url);
      setExportError(null);
    } catch (err) {
      setExportError(err instanceof Error ? err.message : t("导出失败"));
    }
  };

  const item = "rounded-lg px-2.5 py-1.5 text-sm text-body hover:bg-muted-surface hover:text-strong";
  const hover = reduced ? undefined : { y: -1 };

  return (
    <motion.header
      initial={reduced ? false : { opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration, ease: "easeOut" }}
      className="glass relative z-40 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-line px-3 sm:px-4"
    >
      <Link to="/dashboard" className="shrink-0 font-semibold text-strong">
        Kada
      </Link>
      <nav aria-label={t("主导航")} className="flex flex-wrap items-center justify-end gap-1">
        <GitHubLink labeled />
        <motion.div whileHover={hover} transition={{ duration }}>
          <Link to="/dashboard/domains" className={item}>
            {t("域名")}
          </Link>
        </motion.div>
        <motion.div whileHover={hover} transition={{ duration }}>
          <Link to="/dashboard/api" className={item}>
            {t("API")}
          </Link>
        </motion.div>
        <LanguageSwitcher />
        <motion.button
          type="button"
          aria-expanded={open}
          aria-haspopup="menu"
          onClick={() => setOpen((value) => !value)}
          whileHover={hover}
          transition={{ duration }}
          className={item}
        >
          {t("更多")}
        </motion.button>
      </nav>
      {menu.shown ? (
        <motion.div
          role="menu"
          initial={reduced ? false : { opacity: 0, y: -6 }}
          animate={{ opacity: menu.closing ? 0 : 1, y: menu.closing ? -6 : 0 }}
          transition={{ duration, ease: "easeOut" }}
          className={`glass absolute right-3 top-12 z-50 min-w-44 rounded-xl p-1 text-sm ${menu.closing ? "pointer-events-none" : ""}`}
        >
          <MenuLink to="/dashboard/analytics" onClick={() => setOpen(false)}>{t("统计")}</MenuLink>
          <MenuLink to="/dashboard/folders" onClick={() => setOpen(false)}>{t("文件夹")}</MenuLink>
          <MenuLink to="/dashboard/tags" onClick={() => setOpen(false)}>{t("标签")}</MenuLink>
          <MenuLink to="/dashboard/utm" onClick={() => setOpen(false)}>{t("UTM 模板")}</MenuLink>
          <MenuLink to="/dashboard/targets" onClick={() => setOpen(false)}>{t("分流")}</MenuLink>
          <button type="button" role="menuitem" className={`${item} block w-full text-left`} onClick={() => void exportLinks()}>
            {t("导出 CSV")}
          </button>
          <MenuLink to="/privacy" onClick={() => setOpen(false)}>{t("隐私政策")}</MenuLink>
          <MenuLink to="/report" onClick={() => setOpen(false)}>{t("举报")}</MenuLink>
          {operator ? <MenuLink to="/dashboard/moderation" onClick={() => setOpen(false)}>{t("运营")}</MenuLink> : null}
          {exportError ? <p className="px-2 py-1 text-xs text-danger">{exportError}</p> : null}
        </motion.div>
      ) : null}
    </motion.header>
  );
}

function MenuLink({ to, onClick, children }: { to: string; onClick: () => void; children: string }) {
  return (
    <Link role="menuitem" to={to} onClick={onClick} className="block rounded-lg px-2.5 py-1.5 text-body hover:bg-muted-surface hover:text-strong">
      {children}
    </Link>
  );
}
