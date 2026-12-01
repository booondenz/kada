import type { Locale } from "@/lib/i18n";

type Translate = (source: string) => string;

/** The platform stored on a click, in the same words the rest of the app uses. */
export function platformLabel(platform: string, t: Translate): string {
  switch (platform) {
    case "browser":
      return t("浏览器");
    case "wechat":
      return t("微信");
    case "qq":
      return "QQ";
    case "weibo":
      return t("微博");
    case "xiaohongshu":
      return t("小红书");
    case "sms":
      return t("短信");
    case "unknown":
      return t("其他");
    default:
      return platform;
  }
}

/** ISO region code as the active locale writes the country name. */
export function regionName(code: string, locale: Locale): string {
  const tag = locale === "en" ? "en" : "zh-CN";
  try {
    return new Intl.DisplayNames([tag], { type: "region" }).of(code.toUpperCase()) ?? code;
  } catch {
    return code;
  }
}
