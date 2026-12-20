import { Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTheme } from "@/lib/theme";
import { useT } from "@/lib/i18n";
import { useHydrated } from "@/lib/useHydrated";

export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const t = useT();
  const hydrated = useHydrated();

  const isDark = hydrated && theme === "dark";
  const next = isDark ? "light" : "dark";
  const label = isDark ? t("切换到浅色模式") : t("切换到深色模式");

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      onClick={() => setTheme(next)}
      disabled={!hydrated}
      aria-label={label}
      title={label}
    >
      {isDark ? <Sun className="size-4" /> : <Moon className="size-4" />}
    </Button>
  );
}
