import { describe, expect, it } from "vitest";
import { formatWhen, localeTag } from "./localeFormat";

describe("formatWhen", () => {
  it("formats an expiry in the active locale and never as a hardcoded mask", () => {
    const zh = formatWhen("2026-12-01", "zh");
    const en = formatWhen("2026-12-01", "en");

    expect(zh).not.toBe(en);
    expect(zh).not.toContain("mm/dd/yyyy");
    expect(en).not.toContain("mm/dd/yyyy");
    expect(localeTag("zh")).toBe("zh-CN");
    expect(localeTag("en")).toBe("en-US");
  });
});
