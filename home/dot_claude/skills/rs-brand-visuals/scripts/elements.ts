#!/usr/bin/env bun
/**
 * Builds elements.html in the output folder: the active brand pack's fonts, colors, chart
 * palette, logos and backgrounds on one page, and opens it.
 *
 *   bun elements.ts
 *
 * Set BRAND_VISUALS_NO_OPEN=1 to print the page path instead of opening it.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { CMD, resolveRoot } from "./lib/config.ts";
import {
  backgroundFiles,
  fontFaceCss,
  logoFiles,
  readTokens,
  resolvePack,
  ROLES,
  type Pack,
} from "./lib/brand.ts";
import { fileUrl as url, html, raw } from "./lib/html.ts";
import { page } from "./lib/pages.ts";
import { openPath } from "./lib/sys.ts";

/** The elements page: everything the active brand pack provides. */
export function elementsHtml(tokens: any, pack: Pack = resolvePack()): string {
  // prettier-ignore
  const swatch = (name: string, hex: string) =>
    html`<div class="sw panel small"><i style="background:${hex}"></i><b>${name}</b><code>${hex}</code></div>`;
  const colors = Object.entries(tokens.colors).map(([k, v]) => swatch(k, v as string));
  const tints = Object.entries(tokens.tints ?? {})
    .filter(([, v]) => typeof v === "string" && String(v).startsWith("#"))
    .map(([k, v]) => swatch(k, v as string));
  const chart = tokens.chart.light.categorical.map((h: string, i: number) =>
    swatch(ROLES[i] ?? `series ${i + 1}`, h),
  );
  // prettier-ignore
  const logo = (f: string) =>
    html`<figure class="panel small${f.includes("light") ? " on-dark" : ""}"><img src="${url(join(pack.dir, "logos", f))}" alt=""><figcaption><code>logos/${f}</code></figcaption></figure>`;
  // prettier-ignore
  const bg = (f: string) =>
    html`<figure class="panel small"><img class="wide" src="${url(join(pack.dir, "backgrounds", f))}" alt=""><figcaption><code>backgrounds/${f}</code></figcaption></figure>`;
  const logos = logoFiles(pack).map(logo);
  const backgrounds = backgroundFiles(pack).map(bg);
  return page("elements", {
    fonts: raw(fontFaceCss({ mode: "file" }, pack)),
    cmd: CMD,
    pack: `${pack.dir} (from ${pack.from})`,
    colors,
    tints,
    chart,
    logos: logos.length ? logos : html`<p>This pack has no logos.</p>`,
    backgrounds: backgrounds.length
      ? backgrounds
      : html`<p>This pack has no backgrounds. Cards use solid and gradient grounds from the colors above.</p>`,
  });
}

if (import.meta.main) {
  const pack = resolvePack();
  const { root } = resolveRoot();
  mkdirSync(root, { recursive: true });
  const out = join(root, "elements.html");
  writeFileSync(out, elementsHtml(readTokens(pack), pack));
  await openPath(out);
  console.log("elements.html built");
}
