import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import { ThemeProvider } from "@/lib/theme";
import { I18nProvider } from "@/lib/i18n";
import { ICP_NUMBER } from "@/components/IcpNotice";
import { PUBLIC_SECURITY_NUMBER } from "@/components/PublicSecurityNotice";
import ReportPage from "./Report";

describe("report page", () => {
  it("shows both filing numbers and the same theme and language controls", () => {
    const html = renderToStaticMarkup(
      <ThemeProvider>
        <I18nProvider>
          <MemoryRouter>
            <ReportPage />
          </MemoryRouter>
        </I18nProvider>
      </ThemeProvider>,
    );

    expect(html).toContain(ICP_NUMBER);
    expect(html).toContain(PUBLIC_SECURITY_NUMBER);
    expect(html).toContain('aria-label="切换到深色模式"');
    expect(html).toContain('aria-label="Language"');
    expect(html).toContain("bg-primary");
  });
});
