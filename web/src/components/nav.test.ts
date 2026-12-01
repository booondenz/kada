import { describe, expect, it } from "vitest";
import { MORE_NAV, PRIMARY_NAV, primaryHrefFor } from "./nav";

describe("primary navigation", () => {
  it("lists links, statistics, domains, and API", () => {
    expect(PRIMARY_NAV.map((item) => item.name)).toEqual(["链接", "统计", "域名", "API"]);
    expect(PRIMARY_NAV.map((item) => item.href)).toEqual([
      "/dashboard",
      "/dashboard/analytics",
      "/dashboard/domains",
      "/dashboard/api",
    ]);
  });

  it("keeps the demoted pages out of that list", () => {
    const hrefs = PRIMARY_NAV.map((item) => item.href);
    for (const item of MORE_NAV) {
      expect(hrefs).not.toContain(item.href);
    }
    expect(MORE_NAV.map((item) => item.href)).toEqual([
      "/dashboard/events",
      "/dashboard/customers",
      "/dashboard/targets",
      "/dashboard/folders",
      "/dashboard/tags",
      "/dashboard/utm",
    ]);
  });

  it("highlights statistics for the events and customers pages", () => {
    expect(primaryHrefFor("/dashboard/events")).toBe("/dashboard/analytics");
    expect(primaryHrefFor("/dashboard/customers")).toBe("/dashboard/analytics");
    expect(primaryHrefFor("/dashboard/analytics")).toBe("/dashboard/analytics");
  });

  it("highlights links for the list and the link pages", () => {
    expect(primaryHrefFor("/dashboard")).toBe("/dashboard");
    expect(primaryHrefFor("/dashboard/links/new")).toBe("/dashboard");
    expect(primaryHrefFor("/dashboard/links/12")).toBe("/dashboard");
  });

  it("does not pretend a More page is one of the primary pages", () => {
    expect(primaryHrefFor("/dashboard/folders")).toBeNull();
    expect(primaryHrefFor("/dashboard/tags")).toBeNull();
    expect(primaryHrefFor("/dashboard/utm")).toBeNull();
    expect(primaryHrefFor("/dashboard/targets")).toBeNull();
  });
});
