import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const conf = readFileSync(new URL("../../deploy/nginx/nginx-prod.conf", import.meta.url), "utf8");

describe("production nginx", () => {
  it("serves the app shell only for known paths", () => {
    expect(conf).toContain("location = /");
    expect(conf).toContain("location ~ ^/(dashboard|privacy|report|login|register|settings)(/|$)");
    expect(conf).toMatch(/location \/ \{\s*try_files \$uri =404;/);
  });

  it("does not fall every unknown path through to index.html", () => {
    expect(conf).not.toContain("try_files $uri /index.html");
  });
});
