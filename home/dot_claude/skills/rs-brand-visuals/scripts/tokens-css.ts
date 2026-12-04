#!/usr/bin/env bun
/**
 * Writes tokens.css into the active brand pack: every color in tokens.json as a CSS variable,
 * plus --font-head and --font-body. Pages the scripts build use var(--name), so tokens.json
 * stays the only place a color is typed.
 *
 *   bun scripts/tokens-css.ts            write PACK/tokens.css
 *   bun scripts/tokens-css.ts --check    exit 1 if it is out of date
 *
 * Names: colors.accent -> --accent, colors.line -> --line, tints.base -> --tint-base,
 * tiles.base.fill -> --tile-base-fill, patternColors.stepA -> --pattern-step-a, plus --white
 * from theme.lt1.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { readTokens, resolvePack, tokensCss } from "./lib/brand.ts";

export { colorVars, lookNames, tokensCss } from "./lib/brand.ts";
export { readTokens };

export const tokensCssPath = (dir = resolvePack().dir) =>
  join(dir, "tokens.css");

if (import.meta.main) {
  const pack = resolvePack();
  const want = tokensCss(readTokens(pack));
  const p = tokensCssPath(pack.dir);
  if (Bun.argv.includes("--check")) {
    if (!existsSync(p) || readFileSync(p, "utf8") !== want) {
      console.error(`${p} is out of date: run bun scripts/tokens-css.ts`);
      process.exit(1);
    }
    console.log("tokens.css ok");
  } else {
    writeFileSync(p, want);
    console.log(p);
  }
}
