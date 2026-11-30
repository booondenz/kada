// @vitest-environment happy-dom
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { I18nProvider } from "@/lib/i18n";
import { ensureSession } from "@/lib/session";
import { AppLayout } from "./AppLayout";

vi.mock("@/lib/session", () => ({ ensureSession: vi.fn() }));
vi.mock("@/lib/api", () => ({
  ApiError: class ApiError extends Error {},
  linksAPI: { export: vi.fn() },
  adminAPI: { reports: vi.fn() },
  foldersAPI: { list: vi.fn() },
}));
vi.mock("@/lib/auth", () => ({ getToken: () => null }));

beforeEach(() => {
  vi.clearAllMocks();
});

describe("guest session", () => {
  it("shows a retryable error and never the empty-link state when the session cannot open", async () => {
    vi.mocked(ensureSession).mockRejectedValue(new Error("down"));
    render(
      <I18nProvider>
        <MemoryRouter>
          <AppLayout>
            <p>还没有链接</p>
          </AppLayout>
        </MemoryRouter>
      </I18nProvider>,
    );
    expect(await screen.findByText("暂时无法打开会话，请稍后重试。")).toBeTruthy();
    expect(screen.queryByText("还没有链接")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "重试" }));
    expect(ensureSession).toHaveBeenCalledTimes(2);
  });
});
