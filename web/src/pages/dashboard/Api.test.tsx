import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { I18nProvider } from "@/lib/i18n";
import ApiPage, {
  FAILURE_FIELDS,
  REQUEST_FIELDS,
  SHORTEN_METHOD,
  SHORTEN_PATH,
  STATUS_CODES,
  SUCCESS_FIELDS,
} from "./Api";

// Names from the reference layout that this API does not have. Documenting them would invent a contract.
const ABSENT = ["url", "shortid", "analytics", "filterbots", "key", "shorturl", "originalurl", "message", "status"];

const names = [...REQUEST_FIELDS, ...SUCCESS_FIELDS, ...FAILURE_FIELDS].map((field) => field.name);

describe("shorten API docs", () => {
  it("documents POST /api/links", () => {
    expect(SHORTEN_METHOD).toBe("POST");
    expect(SHORTEN_PATH).toBe("/api/links");
  });

  it("lists the create fields the handler accepts", () => {
    expect(REQUEST_FIELDS.map((field) => field.name)).toEqual([
      "Authorization",
      "Content-Type",
      "original_url",
      "upload_id",
      "short_code",
      "title",
      "description",
      "image_url",
      "domain",
      "password",
      "expires_at",
      "folder_id",
      "tag_ids",
      "utm_source",
      "utm_medium",
      "utm_campaign",
      "utm_term",
      "utm_content",
      "ios_url",
      "android_url",
    ]);
    expect(REQUEST_FIELDS.filter((field) => field.required).map((field) => field.name)).toEqual([
      "Authorization",
      "Content-Type",
      "original_url",
    ]);
  });

  it("lists the body the handler returns on success and on failure", () => {
    expect(SUCCESS_FIELDS.map((field) => field.name)).toContain("link.short_url");
    expect(SUCCESS_FIELDS.map((field) => field.name)).toContain("link.original_url");
    expect(FAILURE_FIELDS.map((field) => field.name)).toEqual(["error", "retry_after_seconds"]);
  });

  it("lists only the status codes the create path returns", () => {
    expect(STATUS_CODES.map((status) => status.code)).toEqual([201, 400, 401, 429, 500]);
  });

  it("does not invent fields the reference showed and this API lacks", () => {
    for (const name of ABSENT) {
      expect(names).not.toContain(name);
    }
  });

  it("renders the tables in order and no call sample", () => {
    const html = renderToStaticMarkup(
      <I18nProvider>
        <ApiPage />
      </I18nProvider>,
    );

    const request = html.indexOf('data-section="api-request"');
    const success = html.indexOf('data-section="api-success"');
    const failure = html.indexOf('data-section="api-failure"');
    const status = html.indexOf('data-section="api-status"');
    expect(request).toBeGreaterThan(-1);
    expect(success).toBeGreaterThan(request);
    expect(failure).toBeGreaterThan(success);
    expect(status).toBeGreaterThan(failure);

    expect(html).toContain('data-method="POST"');
    expect(html).toContain('data-path="/api/links"');
    expect(html).toContain("https://kada.click/api/links");
    expect(html).toContain('data-field="original_url"');
    expect(html).toContain('data-field="link.short_url"');
    expect(html).toContain('data-field="error"');
    expect(html).toContain('data-status="201"');
    expect(html).toContain('data-status="500"');
    expect(html).toContain("API 令牌");

    expect(html).not.toContain("<pre");
    expect(html).not.toContain("curl");
    expect(html).not.toContain('data-field="analytics"');
    expect(html).not.toContain('data-field="filterbots"');
    expect(html).not.toContain('data-field="key"');
    expect(html).not.toContain('data-status="200"');
    expect(html).not.toContain('data-status="403"');
    expect(html).not.toContain('data-status="409"');
    expect(html).not.toContain('data-status="503"');
  });
});
