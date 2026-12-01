import type { Locale } from "@/lib/i18n";
import { localeTag } from "@/lib/localeFormat";

/**
 * When a 429 says the caller may try again, as a locale-formatted clock time.
 *
 * `Retry-After` is either a delay in seconds or an HTTP date. This only reads the header the server
 * already sends; it does not change the quota.
 */
export function formatRetryAfter(header: string, locale: Locale, now = Date.now()): string | null {
  const trimmed = header.trim();
  if (!trimmed) return null;
  const seconds = Number(trimmed);
  const when =
    Number.isFinite(seconds) && /^\d+$/.test(trimmed)
      ? new Date(now + seconds * 1000)
      : new Date(trimmed);
  if (Number.isNaN(when.getTime())) return null;
  return when.toLocaleString(localeTag(locale));
}
