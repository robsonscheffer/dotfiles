/** The page shells in templates/pages/, filled with renderPage. Each gets the pack's variables, then page.css. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { SKILL_DIR } from "./config.ts";
import { readTokens, tokensCss } from "./brand.ts";
import { raw, renderPage } from "./html.ts";

const pagesDir = join(SKILL_DIR, "templates", "pages");

export function page(
  name: "gallery" | "looks" | "elements",
  slots: Parameters<typeof renderPage>[1],
): string {
  const template = readFileSync(join(pagesDir, `${name}.html`), "utf8");
  const pageCss = readFileSync(join(pagesDir, "page.css"), "utf8");
  const out = renderPage(template, {
    page_css: raw(pageCss.trimEnd()),
    ...slots,
  });
  // Only the brand variables this page uses, from the pack's tokens, ahead of everything else.
  const used = new Set(
    [...out.matchAll(/var\(--([a-z0-9-]+)\)/g)].map((m) => m[1]),
  );
  const vars = tokensCss(readTokens())
    .split("\n")
    .filter((l) => used.has(/^\s*--([a-z0-9-]+):/.exec(l)?.[1] ?? ""));
  return out.replace("<style>", `<style>\n:root {\n${vars.join("\n")}\n}`);
}
