import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import { ThemeProvider } from "@/lib/theme";
import { I18nProvider } from "@/lib/i18n";
import PrivacyPage, { ChinesePolicy, EnglishPolicy } from "./Privacy";

const banned = ["手机", "短信", "阿里云", "设置", "phone", "SMS", "Aliyun", "Settings"];

function renderPage() {
  return renderToStaticMarkup(
    <ThemeProvider>
      <I18nProvider>
        <MemoryRouter>
          <PrivacyPage />
        </MemoryRouter>
      </I18nProvider>
    </ThemeProvider>,
  );
}

describe("privacy policy", () => {
  it("describes the guest session and dates the rewrite 2026-12-01", () => {
    const html = renderPage();
    expect(html).toContain("2026-12-01");
    expect(html).toContain("游客会话");
    expect(html).toContain("本地存储");
    expect(html).toContain('aria-label="切换到深色模式"');
    expect(html).toContain('aria-label="Language"');
    for (const word of ["手机", "短信", "阿里云", "设置"]) {
      expect(html).not.toContain(word);
    }
  });

  it("says the same thing in English without the retired product", () => {
    const html = renderToStaticMarkup(<EnglishPolicy />);
    expect(html).toContain("guest");
    expect(html).toContain("local storage");
    expect(html.toLowerCase()).not.toContain("phone");
    expect(html.toLowerCase()).not.toContain("sms");
    expect(html.toLowerCase()).not.toContain("aliyun");
    expect(html).not.toContain("Settings");
  });

  it("keeps the Chinese policy free of the same retired words", () => {
    const html = renderToStaticMarkup(<ChinesePolicy />);
    for (const word of banned) {
      expect(html).not.toContain(word);
    }
  });
});
