import { Link } from "react-router";
import { useT } from "@/lib/i18n";
import { IcpNotice } from "@/components/IcpNotice";
import { PublicSecurityNotice } from "@/components/PublicSecurityNotice";

export function MainFilings() {
  const t = useT();
  return (
    <footer className="flex shrink-0 flex-wrap items-center justify-center gap-x-3 gap-y-1 px-4 py-3 text-xs sm:px-6">
      <IcpNotice className="text-muted-foreground transition-colors hover:text-foreground" />
      <PublicSecurityNotice className="text-muted-foreground transition-colors hover:text-foreground" />
      <Link to="/privacy" className="text-muted-foreground transition-colors hover:text-foreground">
        {t("隐私政策")}
      </Link>
      <Link to="/report" className="text-muted-foreground transition-colors hover:text-foreground">
        {t("举报")}
      </Link>
    </footer>
  );
}
