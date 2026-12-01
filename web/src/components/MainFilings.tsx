import { Link } from "react-router";
import { useT } from "@/lib/i18n";
import { IcpNotice } from "@/components/IcpNotice";
import { PublicSecurityNotice } from "@/components/PublicSecurityNotice";

/**
 * Both filing numbers, in the main column, with no extra click.
 *
 * The sidebar may still tuck a copy behind its own control. This one is the copy a visitor sees by
 * scrolling the page they are already on.
 */
export function MainFilings() {
  const t = useT();
  return (
    <footer className="mt-10 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 border-t border-line pt-4 text-xs">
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
