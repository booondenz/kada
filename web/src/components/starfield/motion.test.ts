import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? files(path) : [path];
  });
}

describe("starfield motion", () => {
  it("does not loop an animation", () => {
    const sources = files(new URL(".", import.meta.url).pathname).filter(
      (path) => (path.endsWith(".tsx") || path.endsWith(".ts")) && !path.includes(".test."),
    );
    const offenders = sources.filter((path) => /animate-spin|animate-pulse|infinite/.test(readFileSync(path, "utf8")));
    expect(offenders).toEqual([]);
  });

  it("drives the card, the expand layer, the bar, and the menu with Motion", () => {
    const paths = [
      new URL("./CreateCard.tsx", import.meta.url),
      new URL("./OrbPanel.tsx", import.meta.url),
      new URL("../TopBar.tsx", import.meta.url),
      new URL("../FilingCredits.tsx", import.meta.url),
    ];
    for (const path of paths) {
      const source = readFileSync(path, "utf8");
      expect(source).toContain('from "motion/react"');
      expect(source).not.toContain("framer-motion");
      expect(source).not.toMatch(/transition-(transform|all|opacity)/);
    }
  });

  it("is immediate when the reader prefers reduced motion", () => {
    const source = readFileSync(new URL("../../lib/starfield/motion.ts", import.meta.url), "utf8");
    expect(source).toContain("prefers-reduced-motion");
    expect(source).toMatch(/reduced \? 0 : 200/);
  });
});
