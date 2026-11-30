/**
 * What an orb draws in the middle.
 *
 * Ordinary URL links use the same Google favicon endpoint the preview path already uses. File links do
 * not: a stored file has no site icon, and a website icon there would be a lie. Anything that cannot
 * produce a host falls back to a letter, never an empty circle.
 */

export function googleFaviconUrl(originalUrl: string): string | null {
  let url: URL;
  try {
    url = new URL(originalUrl);
  } catch {
    return null;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return null;
  if (!url.hostname) return null;
  return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(url.hostname)}&sz=64`;
}

export function monogramFor(originalUrl: string, shortCode: string): string {
  try {
    const host = new URL(originalUrl).hostname.replace(/^www\./i, "");
    const letter = host[0];
    if (letter) return letter.toLocaleUpperCase();
  } catch {
    // Not a URL. The short code is the name the orb still has.
  }
  const letter = shortCode.trim()[0];
  return letter ? letter.toLocaleUpperCase() : "?";
}

export type OrbMark =
  | { kind: "file" }
  | { kind: "favicon"; url: string; fallback: string }
  | { kind: "monogram"; text: string };

export function orbMark(link: { upload_id?: number | null; original_url: string; short_code: string }): OrbMark {
  if (link.upload_id != null && link.upload_id > 0) return { kind: "file" };
  const fallback = monogramFor(link.original_url, link.short_code);
  const url = googleFaviconUrl(link.original_url);
  if (!url) return { kind: "monogram", text: fallback };
  return { kind: "favicon", url, fallback };
}
