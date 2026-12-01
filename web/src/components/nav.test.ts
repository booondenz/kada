import { describe, expect, it } from "vitest";
import { NAV_SECTIONS, navHrefFor } from "./nav";

describe("sidebar navigation", () => {
  it("lists statistics, events, and customers as their own rows", () => {
    expect(NAV_SECTIONS.flatMap((section) => section.items.map((item) => item.name))).toEqual([
      "链接",
      "域名",
      "统计",
      "事件",
      "客户",
      "分流",
      "文件夹",
      "标签",
      "UTM 模板",
      "API",
    ]);
    expect(NAV_SECTIONS.map((section) => section.name ?? "")).toEqual(["", "洞察", "资源管理"]);
  });

  it("highlights each of those pages on its own row", () => {
    expect(navHrefFor("/dashboard/analytics")).toBe("/dashboard/analytics");
    expect(navHrefFor("/dashboard/events")).toBe("/dashboard/events");
    expect(navHrefFor("/dashboard/customers")).toBe("/dashboard/customers");
    expect(navHrefFor("/dashboard/targets")).toBe("/dashboard/targets");
    expect(navHrefFor("/dashboard/folders")).toBe("/dashboard/folders");
    expect(navHrefFor("/dashboard/tags")).toBe("/dashboard/tags");
    expect(navHrefFor("/dashboard/utm")).toBe("/dashboard/utm");
    expect(navHrefFor("/dashboard/domains")).toBe("/dashboard/domains");
    expect(navHrefFor("/dashboard/api")).toBe("/dashboard/api");
  });

  it("highlights links for the list and the link pages", () => {
    expect(navHrefFor("/dashboard")).toBe("/dashboard");
    expect(navHrefFor("/dashboard/links/new")).toBe("/dashboard");
    expect(navHrefFor("/dashboard/links/12")).toBe("/dashboard");
  });

  it("highlights the operator row only on the operator page", () => {
    expect(navHrefFor("/dashboard/moderation")).toBe("/dashboard/moderation");
    expect(navHrefFor("/somewhere")).toBeNull();
  });
});
