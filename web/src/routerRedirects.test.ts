import { describe, expect, it } from "vitest";
import { DASHBOARD_REDIRECTS, ENTRY_REDIRECTS } from "@/routerRedirects";

describe("legacy redirects", () => {
  it("keeps the public entry redirects", () => {
    expect(ENTRY_REDIRECTS).toEqual([
      { path: "/", to: "/dashboard" },
      { path: "/login", to: "/dashboard" },
      { path: "/register", to: "/dashboard" },
    ]);
  });

  it("keeps the retired dashboard redirects", () => {
    expect(DASHBOARD_REDIRECTS).toEqual([
      { path: "ai", to: "/dashboard" },
      { path: "settings", to: "/dashboard/api" },
    ]);
  });
});
