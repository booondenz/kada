import { useEffect } from "react";
import { LOCALE_LABELS, LOCALES, useI18n, type Locale } from "@/lib/i18n";

const SEGMENT_LABELS: Record<Locale, string> = { zh: "中", en: "EN" };

export function LanguageSwitcher({ className = "" }: { className?: string }) {
  const { locale, setLocale } = useI18n();
  const activeIndex = Math.max(0, LOCALES.indexOf(locale));

  const segment = (active: boolean) => (active ? "text-primary-foreground" : "text-muted-foreground hover:text-foreground");

  return (
    <div
      role="group"
      aria-label="Language"
      className={`relative inline-grid grid-cols-2 items-center rounded-full border border-border bg-muted p-0.5 ${className}`}
    >
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-y-0.5 left-0.5 w-[calc(50%-0.125rem)] rounded-full bg-primary transition-transform duration-200 ease-out motion-reduce:transition-none ${
          activeIndex === 1 ? "translate-x-full" : "translate-x-0"
        }`}
      />
      {LOCALES.map((loc) => (
        <button
          key={loc}
          type="button"
          onClick={() => setLocale(loc)}
          aria-pressed={locale === loc}
          aria-label={LOCALE_LABELS[loc]}
          title={LOCALE_LABELS[loc]}
          className={`relative min-w-9 rounded-full px-2.5 py-1.5 text-xs font-semibold transition-colors ${segment(
            locale === loc
          )}`}
        >
          {SEGMENT_LABELS[loc]}
        </button>
      ))}
    </div>
  );
}

export function LocaleHtmlLang() {
  const { locale } = useI18n();

  useEffect(() => {
    document.documentElement.lang = locale === "en" ? "en" : "zh-CN";
  }, [locale]);

  return null;
}
