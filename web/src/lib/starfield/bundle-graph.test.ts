import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const webRoot = resolve(fileURLToPath(new URL("../../../", import.meta.url)));
const srcRoot = join(webRoot, "src");

const ENTRIES = [
  "main.tsx",
  "router.tsx",
  "pages/Privacy.tsx",
  "pages/Report.tsx",
  "pages/Redirect.tsx",
  "pages/dashboard/Api.tsx",
  "components/AppLayout.tsx",
  "components/starfield/world/SkyShell.tsx",
];

const FORBIDDEN = ["three", "@react-three/fiber", "@react-three/drei", "framer-motion"];

function runtimeSource(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|[^:])\/\/.*$/gm, "$1")
    .replace(/import\s*\(/g, "dynamic(");
}

function specifiers(source: string): string[] {
  const text = runtimeSource(source);
  const found: string[] = [];
  const patterns = [
    /(?:import|export)\s+(?!type\b)[^;]*?\sfrom\s*["']([^"']+)["']/g,
    /import\s+["']([^"']+)["']/g,
  ];
  for (const pattern of patterns) {
    for (const match of text.matchAll(pattern)) found.push(match[1]!);
  }
  return found;
}

function resolveSpecifier(fromFile: string, spec: string): string | null {
  const base = spec.startsWith("@/")
    ? join(srcRoot, spec.slice(2))
    : spec.startsWith(".")
      ? resolve(dirname(fromFile), spec)
      : null;
  if (!base) return null;
  const candidates = ["", ".ts", ".tsx", ".js", ".mjs"].map((ext) => base + ext);
  candidates.push(join(base, "index.ts"), join(base, "index.tsx"));
  return candidates.find((path) => existsSync(path) && statSync(path).isFile()) ?? null;
}

function staticGraph(entry: string): string[] {
  const start = join(srcRoot, entry);
  const seen = new Set<string>();
  const queue = [start];
  while (queue.length > 0) {
    const file = queue.pop()!;
    if (seen.has(file)) continue;
    seen.add(file);
    if (!file.endsWith(".ts") && !file.endsWith(".tsx") && !file.endsWith(".js") && !file.endsWith(".mjs")) continue;
    for (const spec of specifiers(readFileSync(file, "utf8"))) {
      if (FORBIDDEN.includes(spec)) seen.add(`forbidden:${spec}@${file}`);
      const next = resolveSpecifier(file, spec);
      if (next && !seen.has(next)) queue.push(next);
    }
  }
  return [...seen];
}

describe("route split", () => {
  it("keeps three and react-three-fiber out of the independent pages", () => {
    for (const entry of ENTRIES) {
      const files = staticGraph(entry);
      const forbidden = files.filter((file) => file.startsWith("forbidden:"));
      expect(forbidden, entry).toEqual([]);
      expect(files.some((file) => file.endsWith("scene/StarfieldScene.tsx")), entry).toBe(false);
    }
  });

  it("loads the scene through a dynamic import and does not depend on framer-motion", () => {
    const scene = readFileSync(join(srcRoot, "components/starfield/scene/StarfieldScene.tsx"), "utf8");
    expect(scene).toContain('from "three"');
    expect(scene).toContain('from "@react-three/fiber"');
    expect(scene).not.toContain("@react-three/drei");
    expect(scene).toContain("sphereGeometry");
    expect(scene).toContain("ambientLight");
    expect(scene).toContain("<points");
    expect(scene).toContain("STAR_LAYERS");
    expect(scene).toContain('"demand"');
    expect(scene).toContain('"always"');
    expect(scene).toContain("MAX_PIXEL_RATIO");
    const loader = readFileSync(join(srcRoot, "components/starfield/scene/load.ts"), "utf8");
    expect(loader).toContain('import("./StarfieldScene")');
    expect(specifiers(loader)).not.toContain("./StarfieldScene");
    const shell = staticGraph("components/starfield/world/SkyShell.tsx");
    expect(shell.some((file) => file.endsWith("scene/StarfieldScene.tsx"))).toBe(false);
    expect(shell.some((file) => file.endsWith("scene/load.ts"))).toBe(true);
    const api = staticGraph("pages/dashboard/Api.tsx");
    expect(api.some((file) => file.includes("Starfield") || file.includes("starfield/scene"))).toBe(false);
    const redirect = staticGraph("pages/Redirect.tsx");
    expect(redirect.some((file) => file.includes("starfield/scene") || file.includes("SkyShell"))).toBe(false);
    const router = readFileSync(join(srcRoot, "router.tsx"), "utf8");
    expect(router).toContain('import("@/pages/Redirect")');
    expect(specifiers(router)).not.toContain("@/pages/Redirect");
    const pkg = readFileSync(join(webRoot, "package.json"), "utf8");
    expect(pkg).toContain('"motion"');
    expect(pkg).not.toContain("framer-motion");
  });
});
