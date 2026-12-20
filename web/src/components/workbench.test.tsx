import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import { I18nProvider } from "@/lib/i18n";
import { ICP_NUMBER } from "./IcpNotice";
import { PUBLIC_SECURITY_NUMBER } from "./PublicSecurityNotice";
import { LinkCard } from "./LinkCard";
import { LinksToolbar } from "./LinksToolbar";
import { MainFilings } from "./MainFilings";
import { Sidebar } from "./Sidebar";

function shell(node: ReactNode, path = "/dashboard") {
  return renderToStaticMarkup(
    <I18nProvider>
      <MemoryRouter initialEntries={[path]}>{node}</MemoryRouter>
    </I18nProvider>,
  );
}

const link = {
  id: 7,
  short_code: "abc",
  short_url: "https://kada.click/r/abc",
  original_url: "https://example.com",
  title: "Example",
  click_count: 3,
  is_active: true,
  created_at: "2026-12-01T00:00:00Z",
};

describe("workbench shell", () => {
  it("lists events and customers as their own rows, with no More section", () => {
    const html = shell(<Sidebar />, "/dashboard/customers");

    expect(html).not.toContain("更多");
    expect(html).toContain('href="/dashboard/analytics"');
    expect(html).toContain('href="/dashboard/events"');
    expect(html).toContain('href="/dashboard/customers"');
    expect(html).toContain('href="/dashboard/targets"');
    expect(html).toContain('href="/dashboard/folders"');
    expect(html).not.toContain("运营");
    expect(html).not.toContain("备案与隐私");

    const before = (href: string) => {
      const at = html.indexOf(`href="${href}"`);
      return html.slice(Math.max(0, at - 500), at);
    };
    expect(before("/dashboard/customers")).toContain('aria-current="page"');
    expect(before("/dashboard/customers")).toContain("bg-sidebar-accent");
    expect(before("/dashboard/analytics")).not.toContain('aria-current="page"');
    expect(before("/dashboard/events")).not.toContain('aria-current="page"');
  });

  it("sends a card's click count to that link's statistics", () => {
    const html = shell(
      <LinkCard link={link} onDelete={() => {}} />,
    );
    expect(html).toContain('href="/dashboard/analytics?link=7"');
    expect(html).toContain('href="/dashboard/links/7"');
  });

  it("names the export control", () => {
    const html = shell(
      <LinksToolbar
        search=""
        onSearchChange={() => {}}
        totalCount={2}
        folders={[]}
        tags={[]}
        selectedFolderId={0}
        onFolderChange={() => {}}
        selectedTagId={0}
        onTagChange={() => {}}
        sort="created_desc"
        onSortChange={() => {}}
        onExport={() => {}}
      />,
    );
    expect(html).toContain('aria-label="导出 CSV"');
    expect(html).not.toContain('href="/dashboard/links/new"');
  });

  it("shows both filing numbers in the main column without a click", () => {
    const html = shell(<MainFilings />);
    expect(html).toContain(ICP_NUMBER);
    expect(html).toContain(PUBLIC_SECURITY_NUMBER);
    expect(html).not.toContain("hidden");
    expect(html).toContain('href="https://beian.miit.gov.cn/"');
    expect(html).toContain("beian.mps.gov.cn");
    expect(html).not.toContain("border-t");
  });
});
