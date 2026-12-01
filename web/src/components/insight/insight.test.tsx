import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { I18nProvider } from "@/lib/i18n";
import { MemoryRouter } from "react-router";
import { AnalyticsView } from "@/pages/dashboard/Analytics";
import { CustomersView } from "@/pages/dashboard/Customers";
import { EventsView } from "@/pages/dashboard/Events";
import { drawGlobe, LAND, rotate } from "./globeMath";
import { countOn, fillDays, utcDay } from "./series";

const now = new Date("2026-12-01T15:00:00Z");

describe("click series", () => {
  it("treats a missing day as zero and fills the window", () => {
    expect(utcDay(0, now)).toBe("2026-12-01");
    expect(utcDay(-1, now)).toBe("2026-11-30");
    expect(countOn([{ date: "2026-12-01", count: 4 }], 0, now)).toBe(4);
    expect(countOn([], -1, now)).toBe(0);

    const filled = fillDays([{ date: "2026-11-30", count: 2 }], 3, now);
    expect(filled.map((day) => day.date)).toEqual(["2026-11-29", "2026-11-30", "2026-12-01"]);
    expect(filled.map((day) => day.count)).toEqual([0, 2, 0]);
  });
});

describe("globe", () => {
  it("faces China at the opening yaw and keeps the far side hidden", () => {
    const front = rotate(105, 35, -105, 0);
    expect(front.z).toBeGreaterThan(0.5);
    expect(Math.abs(front.x)).toBeLessThan(0.2);
    expect(rotate(105, 35, 75, 0).z).toBeLessThan(0);
  });

  it("has land to highlight, and drawing an empty or highlighted earth does not throw", () => {
    const china = LAND.countries.find((country) => country.code === "CN");
    expect(china?.dots.length).toBeGreaterThan(10);

    const ctx = mockContext();
    expect(() => drawGlobe(ctx, 240, 240, -105, -18, new Map(), false)).not.toThrow();
    expect(() => drawGlobe(ctx, 240, 240, -105, -18, new Map([["CN", 8], ["US", 2]]), true)).not.toThrow();
    expect(() => drawGlobe(ctx, 0, 0, 0, 0, new Map(), false)).not.toThrow();
  });
});

describe("insight pages", () => {
  it("names countries that have clicks and stays quiet when none do", () => {
    const highlighted = render(
      <AnalyticsView
        phase="ready"
        linkId="7"
        linkTitle="https://kada.click/abc"
        linkUrl="https://kada.click/abc"
        linkMissing={false}
        totalClicks={12}
        today={3}
        yesterday={1}
        totalLinks={0}
        createdAt="2026-02-28T00:00:00Z"
        updatedAt="2026-03-01T00:00:00Z"
        platforms={[{ platform: "wechat", count: 9 }, { platform: "browser", count: 3 }]}
        daily={[{ date: "2026-12-01", count: 3 }]}
        countries={[{ code: "CN", count: 9 }, { code: "US", count: 3 }]}
        locale="zh"
        onRetry={() => {}}
      />,
    );
    expect(highlighted).toContain("https://kada.click/abc");
    expect(highlighted).toContain("中国");
    expect(highlighted).toContain("美国");
    expect(highlighted).toContain("微信");
    expect(highlighted).toContain("75.0%");
    expect(highlighted).toContain('data-globe="true"');
    expect(highlighted).toContain("已创建");

    const bare = render(
      <AnalyticsView
        phase="empty"
        linkId={null}
        linkTitle="全部链接"
        linkMissing={false}
        totalClicks={0}
        today={0}
        yesterday={0}
        totalLinks={0}
        platforms={[]}
        daily={[]}
        countries={[]}
        locale="zh"
        onRetry={() => {}}
      />,
    );
    expect(bare).toContain("点击没有记录国家或地区");
    expect(bare).not.toContain("中国");
    expect(bare).toContain('data-globe="true"');
  });

  it("renders events and customers when there is nothing to count", () => {
    const events = render(
      <EventsView
        phase="empty"
        total={0}
        visits={0}
        requests={0}
        actions={0}
        events={[]}
        page={1}
        locale="zh"
        onPage={() => {}}
        onRetry={() => {}}
      />,
    );
    expect(events).toContain("暂无点击事件");
    expect(events).toContain("data-kpi");
    expect(events).not.toContain("data-globe");

    const failed = render(
      <EventsView
        phase="error"
        total={0}
        visits={null}
        requests={null}
        actions={null}
        events={[]}
        page={1}
        locale="zh"
        onPage={() => {}}
        onRetry={() => {}}
      />,
    );
    expect(failed).toContain('data-state="error"');
    expect(failed).not.toContain("data-kpi");

    const customers = render(
      <CustomersView phase="empty" customers={[]} onRetry={() => {}} />,
    );
    expect(customers).toContain("暂无访客数据");
    expect(customers).toContain("data-kpi");

    const customersFailed = render(
      <CustomersView phase="error" customers={[]} onRetry={() => {}} />,
    );
    expect(customersFailed).toContain('data-state="error"');
    expect(customersFailed).not.toContain("data-kpi");
  });
});

function render(node: ReactNode) {
  return renderToStaticMarkup(
    <I18nProvider>
      <MemoryRouter>{node}</MemoryRouter>
    </I18nProvider>,
  );
}

function mockContext(): CanvasRenderingContext2D {
  const gradient = { addColorStop: () => {} };
  return {
    clearRect() {},
    beginPath() {},
    arc() {},
    fill() {},
    stroke() {},
    moveTo() {},
    lineTo() {},
    save() {},
    restore() {},
    clip() {},
    fillRect() {},
    setTransform() {},
    createRadialGradient: () => gradient,
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 1,
    lineJoin: "round",
  } as unknown as CanvasRenderingContext2D;
}
