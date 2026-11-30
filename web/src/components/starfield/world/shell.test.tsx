// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PublicLayout } from "@/components/PublicLayout";
import { I18nProvider } from "@/lib/i18n";
import { SkyShell } from "./SkyShell";

const glProbe = vi.hoisted(() => ({ ok: true }));

vi.mock("../scene/webgl", () => ({
  MAX_PIXEL_RATIO: 2,
  webglAvailable: () => glProbe.ok,
}));

vi.mock("../scene/load", () => ({
  loadStarfieldScene: () => Promise.resolve({ default: () => null }),
}));

function mount(path: string) {
  const router = createMemoryRouter(
    [
      {
        element: <SkyShell />,
        children: [
          { path: "/dashboard", element: <p>首页星空</p> },
          { path: "/dashboard/api", element: <p>接口文档</p> },
          { path: "/privacy", element: <PublicLayout><article>隐私政策正文</article></PublicLayout> },
          { path: "/report", element: <form><label htmlFor="code">短链代码</label><input id="code" /><button type="submit">提交举报</button></form> },
        ],
      },
      { path: "/r/:code", element: <p data-redirect-route="">正在跳转</p> },
    ],
    { initialEntries: [path] },
  );
  render(
    <I18nProvider>
      <RouterProvider router={router} />
    </I18nProvider>,
  );
  return router;
}

afterEach(() => {
  cleanup();
  glProbe.ok = true;
});

describe("shared world", () => {
  it("keeps one world mounted across dashboard child routes", async () => {
    const router = mount("/dashboard");
    const world = await screen.findByText("首页星空").then(() => document.querySelector("[data-starfield-world]"));
    expect(world).toBeTruthy();
    expect(world?.getAttribute("data-surface")).toBe("home");
    await router.navigate("/dashboard/api");
    expect(await screen.findByText("接口文档")).toBeTruthy();
    const next = document.querySelector("[data-starfield-world]");
    expect(next).toBe(world);
    expect(next?.getAttribute("data-surface")).toBe("stage");
    expect(document.querySelectorAll("[data-webgl-canvas]")).toHaveLength(1);
  });

  it("draws privacy without a session and does not mount the world on the redirect route", async () => {
    const router = mount("/privacy");
    expect(await screen.findByText("隐私政策正文")).toBeTruthy();
    expect(document.querySelector("[data-starfield-world]")).toBeTruthy();
    expect(document.querySelector("[data-glass-kind='stage']")).toBeTruthy();
    await router.navigate("/r/abc");
    expect(await screen.findByText("正在跳转")).toBeTruthy();
    expect(document.querySelector("[data-starfield-world]")).toBeNull();
    expect(document.querySelector("[data-webgl-canvas]")).toBeNull();
  });

  it("keeps the report form usable when WebGL cannot start, with a retry", async () => {
    glProbe.ok = false;
    mount("/report");
    expect(await screen.findByRole("button", { name: "提交举报" })).toBeTruthy();
    expect(screen.getByLabelText("短链代码")).toBeTruthy();
    expect(screen.getByText(/星空无法绘制/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "重新尝试显示" })).toBeTruthy();
    expect(document.querySelector("[data-webgl-canvas]")).toBeNull();
    expect(document.querySelector("[data-glass-quality]")?.textContent).toContain("雾面厚度");
    glProbe.ok = true;
    fireEvent.click(screen.getByRole("button", { name: "重新尝试显示" }));
    expect(await screen.findByText("提交举报")).toBeTruthy();
    expect(document.querySelector("[data-webgl-canvas]")).toBeTruthy();
  });
});
