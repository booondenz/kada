import type { Locale } from "@/lib/i18n";

/** The BCP 47 tag the current UI language formats dates with. */
export function localeTag(locale: Locale): string {
  return locale === "en" ? "en-US" : "zh-CN";
}

/**
 * A date or timestamp as the active locale writes it.
 *
 * The control must not carry a hardcoded `mm/dd/yyyy` mask: a Chinese session and an English session
 * format the same stored value differently, and the literal mask is neither of those formats.
 */
export function formatWhen(value: string, locale: Locale): string {
  const tag = localeTag(locale);
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [year, month, day] = value.split("-").map(Number);
    return new Intl.DateTimeFormat(tag, { dateStyle: "medium" }).format(new Date(year, month - 1, day));
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(tag, { dateStyle: "medium", timeStyle: "short" }).format(date);
}
