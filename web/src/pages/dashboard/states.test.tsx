import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import { I18nProvider } from "@/lib/i18n";
import { LinksResults } from "@/pages/dashboard/Links";
import { AnalyticsView } from "@/pages/dashboard/Analytics";
import { showListSkeletons } from "@/pages/dashboard/screenState";

function page(node: ReactNode) {
  return renderToStaticMarkup(<I18nProvider><MemoryRouter>{node}</MemoryRouter></I18nProvider>);
}

describe("link list states", () => {
  it("does not render list skeletons when the total is 0", () => {
    expect(showListSkeletons("create", 0)).toBe(false);
    expect(showListSkeletons("nomatch", 0)).toBe(false);
    expect(showListSkeletons("loading", 0)).toBe(false);

    const empty = page(
      <LinksResults mode="create" total={0} toolbar={null} create={<p>生成短链</p>} onRetry={() => {}} empty="没有匹配的链接">
        <div data-skeleton="list" />
      </LinksResults>,
    );
    expect(empty).toContain("生成短链");
    expect(empty).not.toContain("data-skeleton");

    const unmatched = page(
      <LinksResults mode="nomatch" total={0} toolbar={<p>0 条链接</p>} create={null} onRetry={() => {}} empty="没有匹配的链接">
        <div data-skeleton="list" />
      </LinksResults>,
    );
    expect(unmatched).toContain("没有匹配的链接");
    expect(unmatched).toContain("0 条链接");
    expect(unmatched).not.toContain("data-skeleton");
  });

  it("keeps loading, empty, and failure apart", () => {
    const loading = page(
      <LinksResults mode="loading" total={null} toolbar={null} create={null} onRetry={() => {}} empty="">
        <div data-skeleton="list" />
      </LinksResults>,
    );
    const failure = page(
      <LinksResults mode="error" total={null} toolbar={null} create={null} onRetry={() => {}} empty="">
        {null}
      </LinksResults>,
    );

    expect(loading).toContain('data-state="loading"');
    expect(loading).not.toContain("data-skeleton");
    expect(failure).toContain('data-state="error"');
    expect(failure).toContain("重新加载");
    expect(loading).not.toContain('data-state="error"');
    expect(failure).not.toContain('data-state="loading"');
  });
});

const cards = [{ label: "总点击数", value: "0" }];

describe("analytics states", () => {
  it("does not render zero KPIs when the request failed", () => {
    const html = page(
      <AnalyticsView
        phase="error"
        linkId={null}
        linkTitle=""
        linkMissing={false}
        cards={cards}
        platforms={[]}
        daily={[]}
        onRetry={() => {}}
      />,
    );

    expect(html).toContain('data-state="error"');
    expect(html).toContain("重新加载");
    expect(html).not.toContain("data-kpi");
    expect(html).not.toContain(">0<");
  });

  it("uses a sentence for an empty result and a different marker while loading", () => {
    const empty = page(
      <AnalyticsView
        phase="empty"
        linkId={null}
        linkTitle=""
        linkMissing={false}
        cards={cards}
        platforms={[]}
        daily={[]}
        onRetry={() => {}}
      />,
    );
    const loading = page(
      <AnalyticsView
        phase="loading"
        linkId={null}
        linkTitle=""
        linkMissing={false}
        cards={cards}
        platforms={[]}
        daily={[]}
        onRetry={() => {}}
      />,
    );

    expect(empty).toContain('data-state="empty"');
    expect(empty).toContain("暂无点击数据");
    expect(empty).not.toContain("data-kpi");
    expect(loading).toContain('data-state="loading"');
    expect(loading).not.toContain("暂无点击数据");
    expect(loading).not.toContain("data-kpi");
  });
});
