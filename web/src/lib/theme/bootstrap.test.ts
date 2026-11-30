import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { themeBootstrapScript } from "./bootstrap";

const webRoot = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");

describe("first paint is dark", () => {
  const html = readFileSync(join(webRoot, "index.html"), "utf8");
  const script = themeBootstrapScript();
  const css = readFileSync(join(webRoot, "src", "globals.css"), "utf8");

  it("writes data-theme=dark and color-scheme dark into the HTML source", () => {
    expect(html).toContain('data-theme="dark"');
    expect(html).toMatch(/color-scheme:\s*dark/);
  });

  it("forces dark without reading a stored theme or the system preference", () => {
    expect(script).toContain('setAttribute("data-theme","dark")');
    expect(script).not.toContain("kada.theme");
    expect(script).not.toContain("localStorage");
    expect(script).not.toContain("matchMedia");
    expect(script).not.toContain("prefers-color-scheme");
    expect(script).not.toContain("light");
  });

  it("keeps the default CSS dark, with no light fallback", () => {
    expect(css).toMatch(/--color-canvas:\s*#232324/);
    expect(css).not.toMatch(/--color-canvas:\s*#ffffff/);
    expect(css).not.toMatch(/\[data-theme=["']?light["']?\]/);
    expect(css).toMatch(/color-scheme:\s*dark/);
    expect(css).not.toMatch(/@media\s*\(\s*prefers-color-scheme/);
  });
});
