// Confirms the built initial graph does not contain three.js.
//
// The dashboard scene is a dynamic import. Privacy, the report form, the redirect interstitial, and the
// API page all share that initial graph, so a static import of three would make every one of them download
// the engine. Run this after `npm run build`, from `web/`:
//
//   node scripts/check-bundle-split.mjs
import { readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(root, "dist");
const marker = "THREE.WebGLRenderer";

function files(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return files(path);
    return path.endsWith(".js") ? [path] : [];
  });
}

function staticImports(code) {
  const text = code.replace(/import\s*\(/g, "dynamic(");
  const specs = new Set();
  for (const pattern of [/import\s*["'](\.[^"']+)["']/g, /from\s*["'](\.[^"']+)["']/g]) {
    for (const match of text.matchAll(pattern)) specs.add(match[1]);
  }
  return [...specs];
}

const html = readFileSync(join(dist, "index.html"), "utf8");
const entrySrc = html.match(/<script[^>]*type="module"[^>]*src="([^"]+)"/)?.[1];
if (!entrySrc) {
  console.error("check-bundle-split: dist/index.html has no module entry");
  process.exit(1);
}

const entry = resolve(dist, entrySrc.replace(/^\//, ""));
const seen = new Set();
const queue = [entry];
while (queue.length > 0) {
  const file = queue.pop();
  if (seen.has(file)) continue;
  seen.add(file);
  const code = readFileSync(file, "utf8");
  for (const spec of staticImports(code)) {
    queue.push(resolve(dirname(file), spec));
  }
}

const leaked = [...seen].filter((file) => readFileSync(file, "utf8").includes(marker));
if (leaked.length > 0) {
  console.error("check-bundle-split: three is in the initial graph:");
  for (const file of leaked) console.error(`  ${file}`);
  process.exit(1);
}

const asyncChunk = files(dist).find((file) => !seen.has(file) && readFileSync(file, "utf8").includes(marker));
if (!asyncChunk) {
  console.error("check-bundle-split: the world chunk does not contain three");
  process.exit(1);
}

// /r/:code is its own chunk. Walking that chunk, including the modules it actually imports, must not
// reach the world. The shell's dynamic import lives on the product routes, not on this one.
const redirectMarker = "data-redirect-route";
const redirectFile = files(dist).find((file) => readFileSync(file, "utf8").includes(redirectMarker));
if (!redirectFile) {
  console.error("check-bundle-split: the redirect chunk is missing data-redirect-route");
  process.exit(1);
}

function walk(start) {
  const reached = new Set();
  const queue = [start];
  while (queue.length > 0) {
    const file = queue.pop();
    if (reached.has(file)) continue;
    reached.add(file);
    let code;
    try {
      code = readFileSync(file, "utf8");
    } catch {
      continue;
    }
    const text = code.replace(/import\s*\(/g, "dynamic(");
    const specs = new Set();
    for (const pattern of [/import\s*["'](\.[^"']+)["']/g, /from\s*["'](\.[^"']+)["']/g, /dynamic\(\s*["'](\.[^"']+)["']/g]) {
      for (const match of text.matchAll(pattern)) specs.add(match[1]);
    }
    for (const spec of specs) queue.push(resolve(dirname(file), spec));
  }
  return reached;
}

const redirectGraph = walk(redirectFile);
const redirectLeak = [...redirectGraph].filter((file) => {
  try {
    return readFileSync(file, "utf8").includes(marker);
  } catch {
    return false;
  }
});
if (redirectLeak.length > 0 || redirectGraph.has(asyncChunk)) {
  console.error("check-bundle-split: /r/:code reaches the three chunk:");
  for (const file of redirectLeak) console.error(`  ${file}`);
  process.exit(1);
}

console.log(`check-bundle-split: initial graph has ${seen.size} files, three lives in ${asyncChunk}`);
console.log(`check-bundle-split: redirect graph has ${redirectGraph.size} files and does not reach three`);
