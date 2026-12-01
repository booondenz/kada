import { describe, expect, it } from "vitest";
import { LANGUAGES } from "@/pages/dashboard/Api";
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

  it("uses a translated title inside the API examples", () => {
    for (const language of LANGUAGES) {
      const example = language.example("https://kada.click", "Example");
      expect(example).toContain("Example");
      expect(example).not.toContain("示例");
    }
  });
});
