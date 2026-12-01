import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import { I18nProvider } from "@/lib/i18n";
import { ShortenForm } from "@/components/ShortenForm";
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
  it("starts with the options closed and the shorten control", () => {
    const html = render();

    expect(html).toContain("kada");
    expect(html).toContain("输入要缩短的URL");
    expect(html).toContain("缩短");
    expect(html).toContain('aria-expanded="false"');
    expect(html).not.toContain("自定义URL");
    expect(html).not.toContain("上传文件");
    expect(html).not.toContain('type="file"');
    expect(html).not.toContain("data-created-link");
    expect(html).not.toContain("访问分析");
    expect(html).not.toContain("开始日期");
    expect(html).not.toContain("mm/dd/yyyy");
  });

  it("can carry a URL that was already typed on the first screen", () => {
    const html = render("/dashboard/links/new?url=https%3A%2F%2Fexample.com%2Fa");
    expect(html).toContain('value="https://example.com/a"');
  });

  it("shows only the option rows the API already stores", () => {
    const html = renderToStaticMarkup(
      <I18nProvider>
        <MemoryRouter>
          <ShortenForm token={null} initialOptionsOpen />
        </MemoryRouter>
      </I18nProvider>,
    );

    expect(html).toContain('data-option="custom-url"');
    expect(html).toContain('data-option="password"');
    expect(html).toContain('data-option="expires"');
    expect(html).toContain('data-option="note"');
    expect(html).toContain('data-option="upload"');
    expect(html).toContain("自定义URL");
    expect(html).toContain("密码保护");
    expect(html).toContain("有效期");
    expect(html).toContain("备注");
    expect(html).toContain("上传文件");
    const options = html.slice(html.indexOf('id="link-options"'), html.indexOf("</form>"));
    expect(options.match(/type="file"/g)).toHaveLength(1);
    expect(html.match(/type="file"/g)).toHaveLength(1);
    expect(html).not.toContain("data-created-link");
    expect(html).toContain("无有效期");
    expect(html).not.toContain("访问分析");
    expect(html).not.toContain("开始日期");
    expect(html).not.toContain("公开");
    expect(html).not.toContain("私密");
  });
});
