import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import { I18nProvider } from "@/lib/i18n";
import { FilingCredits } from "./FilingCredits";
import { ICP_NUMBER, ICP_QUERY_URL } from "./IcpNotice";
import { PUBLIC_SECURITY_NUMBER, PUBLIC_SECURITY_QUERY_URL } from "./PublicSecurityNotice";

// Both filings are on the page. Nothing is collapsed, and neither number is hidden until a click.
const html = renderToStaticMarkup(
  <I18nProvider>
    <MemoryRouter>
      <FilingCredits />
    </MemoryRouter>
  </I18nProvider>,
);

describe("FilingCredits", () => {
  it("shows both filings without a disclosure", () => {
    expect(html).not.toContain("aria-expanded");
    expect(html).not.toContain("hidden");
    expect(html).toContain(ICP_NUMBER);
    expect(html).toContain(PUBLIC_SECURITY_NUMBER);
  });

  it("links each filing to its office and keeps privacy and report beside them", () => {
    expect(html).toContain(`href="${ICP_QUERY_URL}"`);
    expect(html).toContain(`href="${PUBLIC_SECURITY_QUERY_URL}"`);
    expect(html).toContain('target="_blank"');
    expect(html).toContain('href="/privacy"');
    expect(html).toContain('href="/report"');
  });
});
