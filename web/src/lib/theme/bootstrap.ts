// The page is dark before the first frame, which means before any bundle. The attribute is also written
// on the HTML element itself; this script repeats it unconditionally so a cached document that predates
// that attribute still paints dark. It does not read kada.theme or the system preference. A stored light
// value is ignored.

/**
 * The script that runs before the bundle, as source text.
 *
 * It is deliberately tiny: it runs while the HTML is still being parsed, and the only thing it is
 * allowed to do is force the dark theme.
 */
export function themeBootstrapScript(): string {
  return `(function(){document.documentElement.setAttribute("data-theme","dark");document.documentElement.style.colorScheme="dark";})();`;
}
