#!/usr/bin/env bun
/**
 * Prints @font-face CSS for the active brand pack's fonts. Prints nothing when the pack uses
 * system fonts.
 *
 *   bun scripts/font-face.ts            url("assets/fonts/...") form, for HyperFrames projects
 *                                       (stage-assets.ts copies the font files into the project)
 *   bun scripts/font-face.ts --embed    base64 data URIs, for a single HTML file you will share
 */
import { fontFaceCss } from "./lib/brand.ts";

export { fontFaceCss };

if (import.meta.main) {
  process.stdout.write(
    fontFaceCss({ mode: Bun.argv.includes("--embed") ? "embed" : "relative" }),
  );
}
