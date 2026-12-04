#!/usr/bin/env bun
/**
 * Checks the DATA block of a filled-in visual.html before it is handed over.
 *
 *   bun scripts/check-data.ts VISUAL_DIR/visual.html     exit 1 on any problem
 *
 * The template is copied and only DATA is edited; this reads DATA back out of the page and
 * checks it against the shape templates/visual.html draws.
 */
import { readFileSync } from "node:fs";
import { ROLES, lookNames, readTokens, tileNames } from "./lib/brand.ts";

const LAYOUTS = ["page", "image"];
const TYPES = ["columns", "bars", "line"];

/** The object literal after `const DATA =` in a page, evaluated on its own. */
export function readData(html: string): any {
  const start = html.indexOf("const DATA = {");
  if (start < 0) throw new Error("no `const DATA = {` block in this page");
  let depth = 0;
  let i = html.indexOf("{", start);
  const from = i;
  let quote: string | null = null;
  for (; i < html.length; i++) {
    const c = html[i];
    if (quote) {
      if (c === "\\") i++;
      else if (c === quote) quote = null;
    } else if (c === '"' || c === "'" || c === "`") quote = c;
    else if (c === "/" && html[i + 1] === "/") i = html.indexOf("\n", i);
    else if (c === "{") depth++;
    else if (c === "}" && --depth === 0) break;
  }
  return new Function(`return (${html.slice(from, i + 1)});`)();
}

export function checkData(d: any): string[] {
  const out: string[] = [];
  const tokens = readTokens();
  const LOOKS = lookNames(tokens);
  const TINTS = tileNames(tokens);
  const need = (ok: boolean, msg: string) => ok || out.push(msg);
  const text = (v: unknown) => typeof v === "string" && v.trim() !== "";
  need(LAYOUTS.includes(d.layout), `layout must be ${LAYOUTS.join(" or ")}`);
  need(LOOKS.includes(d.look), `look must be one of ${LOOKS.join(", ")}`);
  need(typeof d.mockup === "boolean", "mockup must be true or false");
  for (const k of ["eyebrow", "title", "sub", "source"])
    need(text(d[k]), `${k} is empty`);
  need(
    !/Name the dashboard|One line that states|Team name/.test(
      `${d.title} ${d.source} ${d.eyebrow}`,
    ),
    "the template's placeholder text is still there",
  );
  need(Array.isArray(d.stats), "stats must be a list (it may be empty)");
  for (const [i, s] of (d.stats ?? []).entries()) {
    need(text(s.n) && text(s.l), `stat ${i + 1} needs n and l`);
    if (s.tint !== undefined)
      need(
        TINTS.includes(s.tint),
        `stat ${i + 1} tint must be ${TINTS.join(", ")}`,
      );
  }
  const c = d.chart ?? {};
  need(TYPES.includes(c.type), `chart.type must be ${TYPES.join(", ")}`);
  need(text(c.title), "chart.title is empty");
  const series = c.series ?? [];
  need(series.length > 0, "chart needs at least one series");
  for (const s of series)
    need(
      (ROLES as readonly string[]).includes(s.role),
      `series "${s.name}" role must be ${ROLES.join(", ")}`,
    );
  need(
    series.filter((s: any) => s.role === "point").length <= 1,
    'use role "point" (the accent) once at most',
  );
  for (const r of c.rows ?? [])
    need(
      Array.isArray(r.values) &&
        r.values.length === series.length &&
        r.values.every((v: unknown) => typeof v === "number" && isFinite(v)),
      `row "${r.label}" needs ${series.length} numbers, one per series`,
    );
  need((c.rows ?? []).length > 0, "chart needs at least one row");
  // The template draws from a zero baseline up, so a negative value would draw no bar.
  for (const r of c.rows ?? [])
    if (
      Array.isArray(r.values) &&
      r.values.some((v: unknown) => typeof v === "number" && v < 0)
    )
      need(
        false,
        `row "${r.label}" has a negative value; the visual draws 0 and up only`,
      );
  if (c.share) need(c.type === "bars", "share works with bars only");
  // bars() draws one series; a second would show in the legend and table but not the chart.
  if (c.type === "bars")
    need(series.length <= 1, "bars draw one series; use columns for two");
  // The 16:9 image fits about 14 bars before the labels crowd; past that, group the tail.
  if (c.type === "bars")
    need(
      (c.rows ?? []).length <= 14,
      'bars fit 14 rows at most; keep the top 13 and group the rest as "Other"',
    );
  return out;
}

if (import.meta.main) {
  const page = Bun.argv[2];
  if (!page) {
    console.error("usage: bun scripts/check-data.ts VISUAL_DIR/visual.html");
    process.exit(2);
  }
  const problems = checkData(readData(readFileSync(page, "utf8")));
  for (const p of problems) console.error(`FAIL ${p}`);
  if (problems.length) process.exit(1);
  console.log("data ok");
}
