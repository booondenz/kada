// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { SWRConfig } from "swr";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, adminAPI } from "@/lib/api";
import { I18nProvider } from "@/lib/i18n";
import { TopBar } from "./TopBar";
import Analytics from "@/pages/dashboard/Analytics";

vi.mock("@/lib/api", () => {
  class ApiError extends Error {
    status: number;
    retryAfter: string | null;
    constructor(message: string, status: number, retryAfter: string | null) {
      super(message);
      this.status = status;
      this.retryAfter = retryAfter;
    }
  }
  return {
    ApiError,
    linksAPI: { list: vi.fn(), export: vi.fn(), get: vi.fn() },
    adminAPI: { reports: vi.fn() },
    analyticsAPI: { overview: vi.fn(), platforms: vi.fn(), daily: vi.fn(), platformsForLink: vi.fn(), dailyForLink: vi.fn() },
  };
});

vi.mock("@/lib/auth", () => ({ getToken: () => "tok" }));

function renderBar() {
  return render(
    <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
      <I18nProvider>
        <MemoryRouter>
          <TopBar />
        </MemoryRouter>
      </I18nProvider>
    </SWRConfig>,
  );
}

afterEach(() => cleanup());

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
});

describe("top bar", () => {
  it("shows GitHub, domains, API, language, and More, and no theme toggle", async () => {
    renderBar();
    expect(screen.getByRole("link", { name: "GitHub" }).getAttribute("href")).toBe("https://github.com/booondenz/kada");
    expect(screen.getByRole("link", { name: "GitHub" }).getAttribute("target")).toBe("_blank");
    expect(screen.getByRole("link", { name: "GitHub" }).getAttribute("rel")).toContain("noreferrer");
    expect(screen.getByRole("link", { name: "域名" }).getAttribute("href")).toBe("/dashboard/domains");
    expect(screen.getByRole("link", { name: "API" }).getAttribute("href")).toBe("/dashboard/api");
    expect(screen.getByRole("group", { name: "语言" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "切换到浅色模式" })).toBeNull();
    expect(screen.queryByRole("button", { name: "切换到深色模式" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "更多" }));
    for (const [name, href] of [
      ["统计", "/dashboard/analytics"],
      ["文件夹", "/dashboard/folders"],
      ["标签", "/dashboard/tags"],
      ["UTM 模板", "/dashboard/utm"],
      ["分流", "/dashboard/targets"],
      ["隐私政策", "/privacy"],
      ["举报", "/report"],
    ] as const) {
      expect(screen.getByRole("menuitem", { name }).getAttribute("href")).toBe(href);
    }
    expect(screen.getByRole("menuitem", { name: "导出 CSV" })).toBeTruthy();
    expect(screen.queryByRole("menuitem", { name: "运营" })).toBeNull();
  });

  it("shows moderation only when the secret probe is not a 403", async () => {
    localStorage.setItem("kada_admin_secret", "secret");
    vi.mocked(adminAPI.reports).mockRejectedValue(new ApiError("no", 403, null));
    const hidden = renderBar();
    fireEvent.click(screen.getByRole("button", { name: "更多" }));
    expect(await screen.findByRole("menuitem", { name: "导出 CSV" })).toBeTruthy();
    expect(screen.queryByRole("menuitem", { name: "运营" })).toBeNull();
    hidden.unmount();

    vi.mocked(adminAPI.reports).mockResolvedValue({ reports: [] });
    renderBar();
    fireEvent.click(screen.getByRole("button", { name: "更多" }));
    expect((await screen.findByRole("menuitem", { name: "运营" })).getAttribute("href")).toBe("/dashboard/moderation");
  });
});

describe("analytics reaches events and customers", () => {
  it("links the overview to both pages", async () => {
    const { analyticsAPI } = await import("@/lib/api");
    vi.mocked(analyticsAPI.overview).mockResolvedValue({ total_links: 0, total_clicks: 0 });
    vi.mocked(analyticsAPI.platforms).mockResolvedValue({ platforms: [] });
    vi.mocked(analyticsAPI.daily).mockResolvedValue({ daily: [] });
    render(
      <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
        <I18nProvider>
          <MemoryRouter>
            <Analytics />
          </MemoryRouter>
        </I18nProvider>
      </SWRConfig>,
    );
    expect((await screen.findByRole("link", { name: "事件" })).getAttribute("href")).toBe("/dashboard/events");
    expect(screen.getByRole("link", { name: "客户" }).getAttribute("href")).toBe("/dashboard/customers");
  });
});
