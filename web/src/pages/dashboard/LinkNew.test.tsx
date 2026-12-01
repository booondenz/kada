import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import { I18nProvider } from "@/lib/i18n";
import CreateLinkPage from "./LinkNew";

function render(path = "/dashboard/links/new") {
  return renderToStaticMarkup(
    <I18nProvider>
      <MemoryRouter initialEntries={[path]}>
        <CreateLinkPage />
      </MemoryRouter>
    </I18nProvider>,
  );
}

describe("create form", () => {
  it("starts with the advanced section collapsed and a solid submit button", () => {
    const html = render();

    expect(html).toContain("生成短链");
    expect(html).toContain("bg-brand");
    expect(html).toContain('aria-expanded="false"');
    expect(html).not.toContain("自定义短码");
    expect(html).not.toContain("mm/dd/yyyy");
    expect(html).not.toContain("templatesCreate");
    expect(html).not.toContain("去UTM");
  });

  it("can carry a URL that was already typed on the first screen", () => {
    const html = render("/dashboard/links/new?url=https%3A%2F%2Fexample.com%2Fa");
    expect(html).toContain('value="https://example.com/a"');
  });
});
