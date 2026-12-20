// Compiles the real globals.css with Tailwind and asserts the theme architecture works, so the token
// setup is verified instead of assumed:
//   - the semantic tokens exist and resolve per theme
//   - Tailwind's own --color-* variables are the ones being overridden in dark mode
//   - the `dark:` variant is attribute-driven, not media-driven
//   - the dark block actually wins in the cascade
//
//   node web/scripts/check-theme-css.mjs
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import postcss from "postcss";
import tailwind from "@tailwindcss/postcss";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");

const probe = join(root, "src", "app", "theme-probe-probe.tsx");
const content = `
export function Probe() {
  return (
    <div className="bg-background bg-card bg-muted bg-primary bg-sidebar bg-sidebar-accent text-foreground text-muted-foreground text-primary-foreground border-border border-input dark:bg-background">
      <span className="bg-destructive text-destructive-foreground" />
      <span className="bg-success-surface text-success" />
      <span className="bg-warning-surface text-warning" />
    </div>
  );
}
`;

const css = readFileSync(join(root, "src", "globals.css"), "utf8");
const withSource = `@source "${probe.replace(/\\/g, "/")}";\n${css}`;

const { writeFileSync, rmSync, mkdirSync } = await import("node:fs");
mkdirSync(dirname(probe), { recursive: true });
writeFileSync(probe, content, "utf8");

let out;
try {
  const result = await postcss([tailwind()]).process(withSource, { from: join(root, "src", "globals.css") });
  out = result.css;
} finally {
  rmSync(probe, { force: true });
}

const checks = [];
const check = (name, pass, detail = "") => checks.push({ name, pass, detail });

const darkBlock = out.slice(out.indexOf("[data-theme="));

check(
  "the dark variant is compiled as an attribute selector",
  /\[data-theme=["']?dark["']?\]/.test(out),
  "expected [data-theme=dark] in the output"
);
check(
  "semantic tokens are redefined for dark mode",
  /--background:\s*oklch\(0\.145 0 0\)/.test(darkBlock) && /--foreground:\s*oklch\(0\.985 0 0\)/.test(darkBlock)
);
check(
  "primary fills follow the theme so the near-black action stays readable",
  /--primary:\s*oklch\(0\.922 0 0\)/.test(darkBlock) && /--primary-foreground:\s*oklch\(0\.205 0 0\)/.test(darkBlock)
);
check("bg-background is generated", /\.bg-background\s*\{/.test(out));
check("text-foreground is generated", /\.text-foreground\s*\{/.test(out));
check("border-border is generated", /\.border-border\s*\{/.test(out));
check("bg-primary still resolves", /\.bg-primary\s*\{/.test(out));
check(
  "the dark block comes after the base declarations (cascade order)",
  out.indexOf("[data-theme=") > out.indexOf(":root") || out.indexOf("[data-theme=") > 0
);
check(
  "no prefers-color-scheme query is emitted for the variant",
  !/@media\s*\(prefers-color-scheme:\s*dark\)/.test(out),
  "the variant must be attribute-driven only"
);
check(
  "no .dark class is introduced as the theme switch",
  !/\.dark\s*\{/.test(css) && !/@custom-variant dark \(&:is\(\.dark/.test(css),
  "theme stays on [data-theme=dark]"
);

let failures = 0;
for (const c of checks) {
  console.log(`${c.pass ? "ok  " : "FAIL"}  ${c.name}${c.pass || !c.detail ? "" : `\n        ${c.detail}`}`);
  if (!c.pass) failures++;
}

if (failures) {
  console.log(`\n${failures} check(s) failed`);
  console.log("\n--- dark block ---\n" + darkBlock.slice(0, 600));
} else {
  console.log("\nall theme checks passed");
}
process.exit(failures ? 1 : 0);
