// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { SWRConfig } from "swr";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "@/lib/i18n";
import { ApiError, domainsAPI, foldersAPI, linksAPI, tagsAPI, utmAPI } from "@/lib/api";
import { Starfield } from "./Starfield";

const glProbe = vi.hoisted(() => ({ ok: true }));

vi.mock("./scene/webgl", () => ({
  MAX_PIXEL_RATIO: 2,
  webglAvailable: () => glProbe.ok,
}));

vi.mock("./scene/load", () => ({
  loadStarfieldScene: () => Promise.resolve({ default: () => null }),
}));

vi.mock("@/lib/api", () => {
  class ApiError extends Error {
    status: number;
    retryAfter: string | null;
    constructor(message: string, status: number, retryAfter: string | null) {
      super(message);
      this.name = "ApiError";
      this.status = status;
      this.retryAfter = retryAfter;
    }
  }
  return {
    ApiError,
    linksAPI: {
      list: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
      preview: vi.fn(),
      export: vi.fn(),
    },
    foldersAPI: { list: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn() },
    tagsAPI: { list: vi.fn() },
    domainsAPI: { list: vi.fn() },
    utmAPI: { list: vi.fn() },
    uploadsAPI: { create: vi.fn() },
    adminAPI: { reports: vi.fn() },
  };
});

vi.mock("@/lib/auth", () => ({ getToken: () => "tok" }));

function link(partial: Record<string, unknown>) {
  return {
    short_code: "code",
    short_url: "https://kada.click/r/code",
    original_url: "https://example.com",
    title: "Link",
    click_count: 0,
    is_active: true,
    ...partial,
  };
}

function renderField() {
  return render(
    <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
      <I18nProvider>
        <MemoryRouter>
          <Starfield />
        </MemoryRouter>
      </I18nProvider>
    </SWRConfig>,
  );
}

function orbs() {
  return [...document.querySelectorAll<HTMLButtonElement>("[data-orb]")];
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  Object.defineProperty(document, "hidden", { configurable: true, get: () => false });
});

beforeEach(() => {
  glProbe.ok = true;
  vi.clearAllMocks();
  vi.mocked(linksAPI.list).mockResolvedValue({ links: [], total_count: 0, page: 1, page_size: 100 });
  vi.mocked(foldersAPI.list).mockResolvedValue({ folders: [] });
  vi.mocked(tagsAPI.list).mockResolvedValue({ tags: [] });
  vi.mocked(domainsAPI.list).mockResolvedValue({ domains: [] });
  vi.mocked(utmAPI.list).mockResolvedValue({ templates: [] });
  vi.mocked(linksAPI.preview).mockRejectedValue(new Error("preview down"));
  vi.mocked(linksAPI.update).mockResolvedValue({ link: {} });
  vi.mocked(linksAPI.delete).mockResolvedValue({});
  vi.mocked(foldersAPI.create).mockResolvedValue({ folder: { id: 50, name: "未命名分组" } });
  vi.mocked(foldersAPI.delete).mockResolvedValue({});
  vi.mocked(foldersAPI.update).mockResolvedValue({ folder: { id: 9, name: "北" } });
});

describe("starfield states", () => {
  it("shows a loading indicator instead of an empty list", async () => {
    vi.mocked(linksAPI.list).mockReturnValue(new Promise(() => {}));
    renderField();
    expect(await screen.findByText("加载中...")).toBeTruthy();
    expect(screen.queryByText("还没有链接")).toBeNull();
  });

  it("shows a retryable failure instead of an empty list", async () => {
    vi.mocked(linksAPI.list).mockRejectedValue(new Error("offline"));
    renderField();
    expect(await screen.findByText("加载失败，请检查网络后重试。")).toBeTruthy();
    expect(screen.getByRole("button", { name: "重新加载" })).toBeTruthy();
    expect(screen.queryByText("还没有链接")).toBeNull();
  });

  it("shows an empty list without a second create button", async () => {
    renderField();
    expect(await screen.findByText("还没有链接")).toBeTruthy();
    expect(screen.getAllByRole("button", { name: "创建" })).toHaveLength(1);
  });

  it("does not call preview while the list loads", async () => {
    renderField();
    await screen.findByText("还没有链接");
    expect(linksAPI.preview).not.toHaveBeenCalled();
    expect(linksAPI.list).toHaveBeenCalledWith("tok", 1, 100, "", 0, 0, "created_desc");
  });

  it("adds the created orb immediately and keeps it when preview fails", async () => {
    vi.mocked(linksAPI.create).mockResolvedValue({
      link: link({ id: 9, title: "Example", original_url: "https://example.com/docs", short_code: "ex" }),
    });
    renderField();
    const input = await screen.findByLabelText("目标 URL");
    fireEvent.change(input, { target: { value: "https://example.com/docs" } });
    fireEvent.click(screen.getByRole("button", { name: "创建" }));
    const orb = await screen.findByRole("button", { name: "Example" });
    expect(orb.querySelector("[data-monogram]")).toBeTruthy();
    expect(orb.getAttribute("data-grouped")).toBe("false");
    expect(screen.queryByText("还没有链接")).toBeNull();
  });

  it("keeps the typed URL when creation is rate limited", async () => {
    vi.mocked(linksAPI.create).mockRejectedValue(new ApiError("limited", 429, "30"));
    renderField();
    const input = await screen.findByLabelText("目标 URL");
    fireEvent.change(input, { target: { value: "https://example.com/stay" } });
    fireEvent.click(screen.getByRole("button", { name: "创建" }));
    expect((await screen.findByRole("alert")).textContent).toContain("30");
    expect((input as HTMLInputElement).value).toBe("https://example.com/stay");
    expect(screen.queryByRole("button", { name: "https://example.com/stay" })).toBeNull();
  });

  it("draws at most 100 orbs and says how many remain", async () => {
    const rows = Array.from({ length: 100 }, (_, index) =>
      link({ id: index + 1, title: `L${index + 1}`, short_code: `c${index + 1}`, original_url: `https://example.com/${index}` }),
    );
    vi.mocked(linksAPI.list).mockResolvedValue({ links: rows, total_count: 140, page: 1, page_size: 100 });
    renderField();
    await screen.findByRole("button", { name: "L1" });
    expect(orbs()).toHaveLength(100);
    expect(screen.getByText(/还有 40 条/)).toBeTruthy();
  });
});

describe("starfield orbs", () => {
  it("keeps background stars out of the tab order and only joins short-link orbs", async () => {
    vi.mocked(linksAPI.list).mockResolvedValue({
      links: [
        link({ id: 1, title: "A", folder_id: 9 }),
        link({ id: 2, title: "B", folder_id: 9 }),
        link({ id: 3, title: "C" }),
      ],
      total_count: 3,
    });
    vi.mocked(foldersAPI.list).mockResolvedValue({ folders: [{ id: 9, name: "北", link_count: 2 }] });
    renderField();
    await screen.findByRole("button", { name: "A" });
    const stars = document.querySelector("[data-stars]");
    expect(stars?.getAttribute("aria-hidden")).toBe("true");
    expect(stars?.getAttribute("tabindex")).toBeNull();
    const lines = [...document.querySelectorAll("[data-constellation] [data-line]")];
    expect(lines).toHaveLength(1);
    expect(lines[0]?.getAttribute("data-from")).toBe("1");
    expect(lines[0]?.getAttribute("data-to")).toBe("2");
    expect(document.querySelector("[data-constellation]")?.getAttribute("aria-hidden")).toBe("true");
    expect(document.querySelector("[data-group-label='9']")?.textContent).toContain("北");
    expect(document.querySelectorAll("[data-group-label]")).toHaveLength(1);
  });

  it("marks a file link with a file glyph instead of a site icon", async () => {
    vi.mocked(linksAPI.list).mockResolvedValue({
      links: [link({ id: 4, title: "Notes", upload_id: 12, original_url: "https://kada.click/f/12" })],
      total_count: 1,
    });
    renderField();
    const orb = await screen.findByRole("button", { name: "Notes" });
    expect(orb.getAttribute("data-mark")).toBe("file");
    expect(orb.querySelector("[data-file-mark]")).toBeTruthy();
    expect(orb.querySelector("img")).toBeNull();
  });

  it("keeps a taken-down orb and names the status in words", async () => {
    vi.mocked(linksAPI.list).mockResolvedValue({
      links: [link({ id: 5, title: "Stopped", blocked_at: "2026-01-01T00:00:00Z" })],
      total_count: 1,
    });
    renderField();
    const orb = await screen.findByRole("button", { name: /Stopped/ });
    expect(orb.getAttribute("aria-label")).toContain("已下架");
    expect(orb.textContent).toContain("已下架");
    expect(orb.getAttribute("data-status")).toBe("blocked");
  });

  it("opens from the keyboard and sends the click count to that link's analytics", async () => {
    vi.mocked(linksAPI.list).mockResolvedValue({
      links: [link({ id: 8, title: "Docs", click_count: 4, short_url: "https://kada.click/r/docs" })],
      total_count: 1,
    });
    renderField();
    const orb = await screen.findByRole("button", { name: "Docs" });
    orb.focus();
    fireEvent.keyDown(orb, { key: "Enter" });
    const clicks = await screen.findByRole("link", { name: /点击数/ });
    expect(clicks.getAttribute("href")).toBe("/dashboard/analytics?link=8");
    fireEvent.keyDown(clicks, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("link", { name: /点击数/ })).toBeNull());
  });

  it("dims a search miss and still draws the group line", async () => {
    vi.mocked(linksAPI.list).mockResolvedValue({
      links: [
        link({ id: 1, title: "Alpha", folder_id: 9 }),
        link({ id: 2, title: "Beta", folder_id: 9 }),
      ],
      total_count: 2,
    });
    vi.mocked(foldersAPI.list).mockResolvedValue({ folders: [{ id: 9, name: "北", link_count: 2 }] });
    renderField();
    await screen.findByRole("button", { name: "Alpha" });
    fireEvent.change(screen.getByLabelText("搜索短链"), { target: { value: "alpha" } });
    expect(screen.getByRole("button", { name: "Beta" }).getAttribute("data-dimmed")).toBe("true");
    expect(document.querySelectorAll("[data-constellation] [data-line]")).toHaveLength(1);
    fireEvent.change(screen.getByLabelText("搜索短链"), { target: { value: "zzzz" } });
    expect(screen.getByText("没有匹配的链接")).toBeTruthy();
    expect(screen.queryByText("还没有链接")).toBeNull();
    expect(orbs()).toHaveLength(2);
  });

  it("explains a group that is only partly on the canvas and can filter to it", async () => {
    vi.mocked(linksAPI.list).mockResolvedValue({
      links: [link({ id: 1, title: "Only", folder_id: 9 })],
      total_count: 1,
    });
    vi.mocked(foldersAPI.list).mockResolvedValue({ folders: [{ id: 9, name: "北", link_count: 4 }] });
    renderField();
    await screen.findByRole("button", { name: "Only" });
    expect(document.querySelectorAll("[data-constellation] [data-line]")).toHaveLength(0);
    expect(screen.getByText("组内还有未显示的链接")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "按此分组筛选" }));
    await waitFor(() => expect(linksAPI.list).toHaveBeenCalledWith("tok", 1, 100, "", 9, 0, "created_desc"));
  });

  it("asks the tag filter of the server and still lines up only folder mates", async () => {
    vi.mocked(linksAPI.list).mockImplementation(async (_token?: string, _page?: number, _size?: number, _search?: string, _folder?: number, tagId?: number) => {
      if (tagId === 3) {
        return {
          links: [
            link({ id: 1, title: "A", folder_id: 9 }),
            link({ id: 2, title: "B", folder_id: 9 }),
            link({ id: 3, title: "C", folder_id: 8 }),
          ],
          total_count: 3,
        };
      }
      return { links: [], total_count: 0 };
    });
    vi.mocked(foldersAPI.list).mockResolvedValue({
      folders: [
        { id: 9, name: "北", link_count: 2 },
        { id: 8, name: "南", link_count: 1 },
      ],
    });
    vi.mocked(tagsAPI.list).mockResolvedValue({ tags: [{ id: 3, name: "新闻" }] });
    renderField();
    await screen.findByLabelText("筛选标签");
    fireEvent.change(screen.getByLabelText("筛选标签"), { target: { value: "3" } });
    await screen.findByRole("button", { name: "A" });
    const lines = [...document.querySelectorAll("[data-constellation] [data-line]")];
    expect(lines).toHaveLength(1);
    expect(lines.some((line) => line.getAttribute("data-from") === "3" || line.getAttribute("data-to") === "3")).toBe(false);
  });
});

describe("grouping gestures", () => {
  async function drag(fromName: string, toName: string) {
    const from = await screen.findByRole("button", { name: fromName });
    const to = screen.getByRole("button", { name: toName });
    const endX = Number(to.getAttribute("data-x"));
    const endY = Number(to.getAttribute("data-y"));
    fireEvent.pointerDown(from, { clientX: Number(from.getAttribute("data-x")), clientY: Number(from.getAttribute("data-y")), pointerId: 1, pointerType: "mouse" });
    fireEvent.pointerMove(window, { clientX: endX, clientY: endY, pointerId: 1, pointerType: "mouse" });
    fireEvent.pointerUp(window, { clientX: endX, clientY: endY, pointerId: 1, pointerType: "mouse" });
  }

  it("does not group a movement of 8px or less", async () => {
    vi.mocked(linksAPI.list).mockResolvedValue({
      links: [link({ id: 1, title: "A" }), link({ id: 2, title: "B" })],
      total_count: 2,
    });
    renderField();
    const from = await screen.findByRole("button", { name: "A" });
    const x = Number(from.getAttribute("data-x"));
    const y = Number(from.getAttribute("data-y"));
    fireEvent.pointerDown(from, { clientX: x, clientY: y, pointerId: 1, pointerType: "mouse" });
    fireEvent.pointerMove(window, { clientX: x + 8, clientY: y, pointerId: 1, pointerType: "mouse" });
    fireEvent.pointerUp(window, { clientX: x + 8, clientY: y, pointerId: 1, pointerType: "mouse" });
    expect(foldersAPI.create).not.toHaveBeenCalled();
    expect(await screen.findByRole("region", { name: "A" })).toBeTruthy();
  });

  it("creates 未命名分组 when two ungrouped orbs are dropped together", async () => {
    vi.mocked(linksAPI.list).mockResolvedValue({
      links: [link({ id: 1, title: "A" }), link({ id: 2, title: "B" })],
      total_count: 2,
    });
    renderField();
    await drag("A", "B");
    await waitFor(() => expect(foldersAPI.create).toHaveBeenCalledWith("tok", "未命名分组"));
    expect(linksAPI.update).toHaveBeenCalledWith("tok", 1, { folder_id: 50 });
    expect(linksAPI.update).toHaveBeenCalledWith("tok", 2, { folder_id: 50 });
    await waitFor(() => expect(document.querySelectorAll("[data-constellation] [data-line]").length).toBe(1));
  });

  it("joins a third orb when it is dropped on an existing group", async () => {
    vi.mocked(linksAPI.list).mockResolvedValue({
      links: [
        link({ id: 1, title: "A", folder_id: 9 }),
        link({ id: 2, title: "B", folder_id: 9 }),
        link({ id: 3, title: "C" }),
      ],
      total_count: 3,
    });
    vi.mocked(foldersAPI.list).mockResolvedValue({ folders: [{ id: 9, name: "北", link_count: 2 }] });
    renderField();
    await drag("C", "A");
    await waitFor(() => expect(linksAPI.update).toHaveBeenCalledWith("tok", 3, { folder_id: 9 }));
    expect(foldersAPI.create).not.toHaveBeenCalled();
  });

  it("patches folder_id 0 when a grouped orb is dragged to empty space", async () => {
    vi.mocked(linksAPI.list).mockResolvedValue({
      links: [
        link({ id: 1, title: "A", folder_id: 9 }),
        link({ id: 2, title: "B", folder_id: 9 }),
      ],
      total_count: 2,
    });
    vi.mocked(foldersAPI.list)
      .mockResolvedValueOnce({ folders: [{ id: 9, name: "北", link_count: 2 }] })
      .mockResolvedValue({ folders: [{ id: 9, name: "北", link_count: 3 }] });
    renderField();
    const from = await screen.findByRole("button", { name: "A" });
    const x = Number(from.getAttribute("data-x"));
    const y = Number(from.getAttribute("data-y"));
    fireEvent.pointerDown(from, { clientX: x, clientY: y, pointerId: 1, pointerType: "mouse" });
    fireEvent.pointerMove(window, { clientX: 8, clientY: 8, pointerId: 1, pointerType: "mouse" });
    fireEvent.pointerUp(window, { clientX: 8, clientY: 8, pointerId: 1, pointerType: "mouse" });
    await waitFor(() => expect(linksAPI.update).toHaveBeenCalledWith("tok", 1, { folder_id: 0 }));
    expect(linksAPI.update).not.toHaveBeenCalledWith("tok", 1, { folder_id: null });
  });

  it("matches the expand-layer leave, dissolve, join, and rename actions", async () => {
    vi.mocked(linksAPI.list).mockResolvedValue({
      links: [
        link({ id: 1, title: "A", folder_id: 9 }),
        link({ id: 2, title: "B", folder_id: 9 }),
      ],
      total_count: 2,
    });
    vi.mocked(foldersAPI.list).mockResolvedValue({
      folders: [
        { id: 9, name: "北", link_count: 2 },
        { id: 4, name: "南", link_count: 2 },
      ],
    });
    renderField();
    fireEvent.keyDown(await screen.findByRole("button", { name: "B" }), { key: "Enter" });
    fireEvent.click(await screen.findByRole("button", { name: "重命名分组" }));
    fireEvent.change(screen.getByLabelText("分组名称"), { target: { value: "东" } });
    fireEvent.click(screen.getByRole("button", { name: "保存" }));
    await waitFor(() => expect(foldersAPI.update).toHaveBeenCalledWith("tok", 9, "东"));

    fireEvent.keyDown(screen.getByRole("button", { name: "A" }), { key: "Enter" });
    fireEvent.click(await screen.findByRole("button", { name: "移出分组" }));
    await waitFor(() => expect(linksAPI.update).toHaveBeenCalledWith("tok", 1, { folder_id: 0 }));

    fireEvent.keyDown(screen.getByRole("button", { name: "A" }), { key: "Enter" });
    fireEvent.click(await screen.findByRole("button", { name: "加入分组" }));
    fireEvent.click(await screen.findByRole("button", { name: "南" }));
    await waitFor(() => expect(linksAPI.update).toHaveBeenCalledWith("tok", 1, { folder_id: 4 }));

    fireEvent.keyDown(screen.getByRole("button", { name: "B" }), { key: "Enter" });
    fireEvent.click(await screen.findByRole("button", { name: "解散分组" }));
    fireEvent.click(await screen.findByRole("button", { name: "确认解散" }));
    await waitFor(() => expect(foldersAPI.delete).toHaveBeenCalledWith("tok", 9));
  });

  it("announces keyboard move mode and can leave a group without a pointer", async () => {
    vi.mocked(linksAPI.list).mockResolvedValue({
      links: [link({ id: 1, title: "A", folder_id: 9 }), link({ id: 2, title: "B", folder_id: 9 })],
      total_count: 2,
    });
    vi.mocked(foldersAPI.list).mockResolvedValue({ folders: [{ id: 9, name: "北", link_count: 2 }] });
    renderField();
    fireEvent.keyDown(await screen.findByRole("button", { name: "A" }), { key: "Enter" });
    fireEvent.click(await screen.findByRole("button", { name: "移动" }));
    expect(document.querySelector("[data-move-status]")?.textContent).toContain("正在移动");
    fireEvent.keyDown(window, { key: "Escape" });
    await waitFor(() => expect(document.querySelector("[data-move-status]")?.textContent).not.toContain("正在移动"));
    expect(linksAPI.update).not.toHaveBeenCalled();
  });

  it("picks an orb up after a long press on touch", async () => {
    vi.mocked(linksAPI.list).mockResolvedValue({
      links: [link({ id: 1, title: "A" })],
      total_count: 1,
    });
    renderField();
    const orb = await screen.findByRole("button", { name: "A" });
    fireEvent.pointerDown(orb, { clientX: 100, clientY: 100, pointerId: 1, pointerType: "touch" });
    await new Promise((resolve) => setTimeout(resolve, 450));
    expect(document.querySelector("[data-orb]")?.getAttribute("data-dragging")).toBe("true");
  });

  it("merges the dragged group into the group that was dropped on and deletes the source", async () => {
    const rows = [
      link({ id: 1, title: "A", folder_id: 9 }),
      link({ id: 2, title: "B", folder_id: 9 }),
      link({ id: 4, title: "D", folder_id: 4 }),
      link({ id: 5, title: "E", folder_id: 4 }),
    ];
    vi.mocked(linksAPI.list).mockImplementation(async (_token?: string, _page?: number, _size?: number, _search?: string, folderId?: number) => {
      if (folderId === 4) return { links: [{ id: 4 }, { id: 5 }], total_count: 2 };
      return { links: rows, total_count: 4 };
    });
    vi.mocked(foldersAPI.list).mockResolvedValue({
      folders: [
        { id: 9, name: "北", link_count: 2 },
        { id: 4, name: "南", link_count: 2 },
      ],
    });
    renderField();
    await drag("D", "A");
    await waitFor(() => expect(linksAPI.update).toHaveBeenCalledWith("tok", 4, { folder_id: 9 }));
    expect(linksAPI.update).toHaveBeenCalledWith("tok", 5, { folder_id: 9 });
    expect(foldersAPI.delete).toHaveBeenCalledWith("tok", 4);
  });
});

function setReduced(reduced: boolean) {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    value: (query: string) => ({
      matches: reduced && query.includes("prefers-reduced-motion"),
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }),
  });
}

describe("presentation", () => {
  it("explains a missing WebGL context instead of showing an empty field", async () => {
    glProbe.ok = false;
    vi.mocked(linksAPI.list).mockResolvedValue({
      links: [link({ id: 1, title: "A" })],
      total_count: 1,
    });
    renderField();
    expect(await screen.findByText(/三维星空/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "重新尝试显示" })).toBeTruthy();
    expect(screen.queryByText("还没有链接")).toBeNull();
    expect(screen.queryByRole("button", { name: "A" })).toBeNull();
    expect(document.querySelector("[data-webgl-canvas]")).toBeNull();
  });

  it("turns pointer parallax off and snaps motion when reduced motion is requested", async () => {
    setReduced(true);
    vi.mocked(linksAPI.list).mockResolvedValue({
      links: [link({ id: 1, title: "A" })],
      total_count: 1,
    });
    renderField();
    const field = await screen.findByRole("button", { name: "A" }).then(() => document.querySelector("[data-starfield]")!);
    field.getBoundingClientRect = () =>
      ({
        x: 0,
        y: 0,
        top: 0,
        left: 0,
        right: 960,
        bottom: 640,
        width: 960,
        height: 640,
        toJSON() {
          return {};
        },
      }) as DOMRect;
    fireEvent.pointerMove(window, { clientX: 12, clientY: 12 });
    await waitFor(() => expect(field.getAttribute("data-parallax")).toBe("off"));
    expect(field.getAttribute("data-reduced-motion")).toBe("true");
    expect(field.getAttribute("data-motion-ms")).toBe("0");
    expect(field.getAttribute("data-drift")).toBe("off");
    expect(field.getAttribute("data-yaw")).toBe("0.0000");
    expect(field.getAttribute("data-frameloop")).toBeNull();
    expect(document.querySelector("[data-webgl-canvas]")?.getAttribute("data-frameloop")).toBe("demand");
  });

  it("unmounts the canvas when the document is hidden", async () => {
    setReduced(false);
    let hidden = false;
    Object.defineProperty(document, "hidden", { configurable: true, get: () => hidden });
    vi.mocked(linksAPI.list).mockResolvedValue({
      links: [link({ id: 1, title: "A" })],
      total_count: 1,
    });
    renderField();
    await screen.findByRole("button", { name: "A" });
    expect(document.querySelector("[data-webgl-canvas]")?.getAttribute("data-frameloop")).toBe("always");
    expect(document.querySelector("[data-starfield]")?.getAttribute("data-drift")).toBe("on");
    hidden = true;
    document.dispatchEvent(new Event("visibilitychange"));
    await waitFor(() => expect(document.querySelector("[data-webgl-canvas]")).toBeNull());
  });

  it("follows the pointer when motion is allowed", async () => {
    setReduced(false);
    vi.mocked(linksAPI.list).mockResolvedValue({ links: [], total_count: 0 });
    renderField();
    const field = (await screen.findByText("还没有链接")).closest("[data-starfield]")!;
    field.getBoundingClientRect = () =>
      ({
        x: 0,
        y: 0,
        top: 0,
        left: 0,
        right: 960,
        bottom: 640,
        width: 960,
        height: 640,
        toJSON() {
          return {};
        },
      }) as DOMRect;
    fireEvent.pointerMove(window, { clientX: 8, clientY: 320 });
    await waitFor(() => expect(field.getAttribute("data-parallax")).toBe("on"));
    expect(field.getAttribute("data-motion-ms")).toBe("200");
  });
});
