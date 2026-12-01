import { describe, expect, it } from "vitest";
import { CREATE_LINK_FIELDS, buildCreateLinkBody } from "./createLink";

describe("buildCreateLinkBody", () => {
  it("sends only the URL when that is all that was filled", () => {
    expect(buildCreateLinkBody({ originalUrl: "https://example.com/a" })).toEqual({
      original_url: "https://example.com/a",
    });
  });

  it("keeps the existing fields when the advanced section is filled", () => {
    const body = buildCreateLinkBody({
      originalUrl: "https://example.com/a",
      uploadId: 4,
      title: "Hello",
      description: "A page",
      domain: "s.example.com",
      shortCode: "hi",
      password: "secret",
      expiresAt: "2026-12-01T15:04",
      folderId: 2,
      tagIds: [7, 8],
      utmSource: "news",
      utmMedium: "email",
      utmCampaign: "spring",
      utmTerm: "kada",
      utmContent: "logo",
      iosUrl: "myapp://open",
      androidUrl: "myapp://open",
    });

    expect(body).toEqual({
      original_url: "https://example.com/a",
      upload_id: 4,
      title: "Hello",
      description: "A page",
      domain: "s.example.com",
      short_code: "hi",
      password: "secret",
      expires_at: "2026-12-01T15:04",
      folder_id: 2,
      tag_ids: [7, 8],
      utm_source: "news",
      utm_medium: "email",
      utm_campaign: "spring",
      utm_term: "kada",
      utm_content: "logo",
      ios_url: "myapp://open",
      android_url: "myapp://open",
    });
    for (const key of Object.keys(body)) {
      expect(CREATE_LINK_FIELDS).toContain(key);
    }
  });

  it("drops blank optional fields instead of sending them", () => {
    const body = buildCreateLinkBody({
      originalUrl: "https://example.com/a",
      title: "  ",
      shortCode: "",
      tagIds: [],
      folderId: null,
    });
    expect(body).toEqual({ original_url: "https://example.com/a" });
  });
});
