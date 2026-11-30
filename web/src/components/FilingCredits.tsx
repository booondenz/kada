import { motion } from "motion/react";
import { Link } from "react-router";
import { useT } from "@/lib/i18n";
import { IcpNotice } from "@/components/IcpNotice";
import { PublicSecurityNotice } from "@/components/PublicSecurityNotice";
import { motionDurationMs, usePrefersReducedMotion } from "@/lib/starfield/motion";

/**
 * Both filings, always visible.
 *
 * They sit on the bottom edge of the shell. Nothing has to be opened first: a filing number that is
 * one click away is not on the page. The numbers themselves stay the constants in the notice
 * components; this row only places them.
 */
export function FilingCredits() {
  const t = useT();
  const reduced = usePrefersReducedMotion();
  const duration = motionDurationMs(reduced) / 1000;
  const link = "text-faint hover:text-muted";

  return (
    <motion.footer
      initial={reduced ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration, ease: "easeOut" }}
      className="flex shrink-0 flex-wrap items-center justify-center gap-x-4 gap-y-1 border-t border-line bg-transparent px-4 py-2 text-xs"
    >
      <IcpNotice className={link} />
      <PublicSecurityNotice className={link} />
      <motion.span whileHover={reduced ? undefined : { y: -1 }} transition={{ duration }}>
        <Link to="/privacy" className="text-muted hover:text-strong">
          {t("隐私政策")}
        </Link>
      </motion.span>
      <motion.span whileHover={reduced ? undefined : { y: -1 }} transition={{ duration }}>
        <Link to="/report" className="text-muted hover:text-strong">
          {t("举报")}
        </Link>
      </motion.span>
    </motion.footer>
  );
}
