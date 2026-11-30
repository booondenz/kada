import { describe, expect, it } from "vitest";
import { googleFaviconUrl, monogramFor, orbMark } from "./favicon";
import { linkMatchesQuery, linkPresence, normalizeLink, passedDragThreshold } from "./model";

describe("orb marks", () => {
  it("builds a grayscale-ready Google favicon for an http(s) host", () => {
    expect(googleFaviconUrl("https://www.example.com/a")).toBe(
      "https://www.google.com/s2/favicons?domain=www.example.com&sz=64",
    );
  });

  it("uses a file mark for an upload and a letter otherwise", () => {
    expect(orbMark({ upload_id: 12, original_url: "https://kada.click/f/12", short_code: "abcd" })).toEqual({
      kind: "file",
    });
    expect(orbMark({ upload_id: null, original_url: "ftp://example.com/a", short_code: "abcd" })).toEqual({
      kind: "monogram",
      text: "E",
    });
    expect(orbMark({ upload_id: null, original_url: "not a url", short_code: "k9" })).toEqual({
      kind: "monogram",
      text: "K",
    });
    expect(monogramFor("https://example.com/docs", "abcd")).toBe("E");
  });

  it("never returns a blank mark", () => {
    expect(monogramFor("", "")).toBe("?");
  });
});

describe("link facts", () => {
  it("treats a zero folder id as ungrouped", () => {
    expect(normalizeLink({ id: 1, folder_id: 0 }).folder_id).toBeNull();
    expect(normalizeLink({ id: 1, folder_id: 4 }).folder_id).toBe(4);
  });

  it("keeps taken-down, inactive, and expired links distinguishable without colour alone", () => {
    expect(linkPresence({ blocked_at: "2026-01-01T00:00:00Z", is_active: true, expires_at: null })).toBe("blocked");
    expect(linkPresence({ blocked_at: null, is_active: false, expires_at: null })).toBe("inactive");
    expect(linkPresence({ blocked_at: null, is_active: true, expires_at: "2020-01-01T00:00:00Z" }, Date.parse("2026-01-01T00:00:00Z"))).toBe("expired");
    expect(linkPresence({ blocked_at: null, is_active: true, expires_at: null })).toBe("active");
  });

  it("matches a query without removing the link from consideration", () => {
    const link = normalizeLink({
      id: 1,
      title: "Docs",
      original_url: "https://example.com",
      short_code: "abcd",
      short_url: "https://kada.click/r/abcd",
    });
    expect(linkMatchesQuery(link, "docs")).toBe(true);
    expect(linkMatchesQuery(link, "missing")).toBe(false);
    expect(linkMatchesQuery(link, "")).toBe(true);
  });

  it("does not start a drag inside the 8px click slop", () => {
    expect(passedDragThreshold(8, 0)).toBe(false);
  });
});
