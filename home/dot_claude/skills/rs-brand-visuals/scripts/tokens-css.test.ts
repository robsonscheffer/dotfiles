import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { readTokens, resolvePack, tokensCss, visualPage } from "./lib/brand.ts";

const skill = join(import.meta.dir, "..");
const templates = join(skill, "templates");
const read = (p: string) => readFileSync(join(templates, p), "utf8");
const HEX = /#[0-9a-f]{6}\b|#[0-9a-f]{3}\b/gi;

describe("colors come from the brand pack only", () => {
  test("the bundled pack's tokens.css is up to date", () => {
    const pack = resolvePack();
    expect(readFileSync(join(pack.dir, "tokens.css"), "utf8")).toBe(
      tokensCss(readTokens(pack)),
    );
  });

  test("no template or page shell types a color", () => {
    const files = [
      "visual.html",
      "title-card.html",
      "end-card.html",
      ...readdirSync(join(templates, "pages")).map((f) => `pages/${f}`),
    ];
    for (const f of files) {
      const hexes = read(f).match(HEX) ?? [];
      expect({ f, hexes }).toEqual({ f, hexes: [] });
    }
  });

  test("every var(--name) a template uses is a token variable or one the page defines itself", () => {
    const pack = resolvePack();
    const css = tokensCss(readTokens(pack)) + visualPage({ fonts: "embed" });
    const defined = new Set([...css.matchAll(/--([a-z0-9-]+):/g)].map((m) => m[1]));
    const own = new Set(["tile", "tile-edge", "tile-ink"]);
    for (const f of readdirSync(join(templates, "pages"))) {
      const used = [...read(`pages/${f}`).matchAll(/var\(--([a-z0-9-]+)\)/g)].map((m) => m[1]);
      expect({ f, missing: used.filter((n) => !defined.has(n)) }).toEqual({ f, missing: [] });
    }
    for (const f of ["visual.html", "title-card.html", "end-card.html"]) {
      const used = [...read(f).matchAll(/var\(--([a-z0-9-]+)\)/g)].map((m) => m[1]);
      expect({
        f,
        missing: used.filter((n) => !defined.has(n) && !own.has(n)),
      }).toEqual({ f, missing: [] });
    }
  });

  test("the visual page has every role color for the light palette and each other palette", () => {
    const page = visualPage({ fonts: "embed" });
    for (const r of ["context", "point", "third", "fourth", "eighth"])
      expect(page).toContain(`--${r}:`);
    expect(page).toContain("html.chart-dark {");
    expect(page).toContain("html.look-deep {");
    expect(page).toContain(".stat.accent {");
  });
});
