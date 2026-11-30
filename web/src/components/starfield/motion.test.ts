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
});
