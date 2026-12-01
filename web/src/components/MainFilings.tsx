import { Link } from "react-router";
import { useT } from "@/lib/i18n";
import { IcpNotice } from "@/components/IcpNotice";
import { PublicSecurityNotice } from "@/components/PublicSecurityNotice";

/**
 * Both filing numbers, with the privacy policy and the report form.
 *
 * The row is the page footer. It sits under the scrolling column, so it stays at the bottom of the
 * viewport on every page in the shell.
 */
export function MainFilings() {
  const t = useT();
  return (
    <footer className="flex shrink-0 flex-wrap items-center justify-center gap-x-3 gap-y-1 px-4 py-3 text-xs sm:px-6">
      <IcpNotice className="text-faint transition-colors hover:text-muted" />
      <PublicSecurityNotice className="text-faint transition-colors hover:text-muted" />
      <Link to="/privacy" className="text-muted transition-colors hover:text-strong">
        {t("隐私政策")}
      </Link>
      <Link to="/report" className="text-muted transition-colors hover:text-strong">
        {t("举报")}
      </Link>
    </footer>
  );
}
