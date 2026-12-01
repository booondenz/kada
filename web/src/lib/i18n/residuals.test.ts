import { describe, expect, it } from "vitest";
import { en, zh } from "./dictionary";
import { translate } from "./index";

describe("i18n residuals", () => {
  it("translates the API token heading", () => {
    expect(en["API 令牌"]).toBe("API tokens");
    expect(translate("en", "API 令牌")).not.toContain("令牌");
    expect(zh["API 令牌"]).toBe("API 令牌");
  });

  it("does not call a platform count 'types'", () => {
    expect(en["{n} 个平台"]).toBe("{n} platforms");
    expect(translate("en", "{n} 个平台")).not.toMatch(/types/);
    expect(Object.values(en).join("\n")).not.toMatch(/\btypes\b/);
  });

  it("does not glue the UTM empty state into one word", () => {
    expect(en["去 UTM 模板页创建"]).toBe("Create one on the UTM templates page");
    expect(en["去 UTM 模板页创建"]).not.toContain("templatesCreate");
    expect(zh["去 UTM 模板页创建"]).not.toContain("去UTM");
  });

  it("translates the shorten API intro without leaving the token word in Chinese", () => {
    const intro = "从你自己的程序创建短链。每个请求在 Authorization 头里带上 Bearer 令牌，令牌在下面创建。";
    expect(en[intro]).not.toContain("令牌");
    expect(translate("en", intro)).toContain("Bearer");
    expect(zh[intro]).toContain("令牌");
  });
});
