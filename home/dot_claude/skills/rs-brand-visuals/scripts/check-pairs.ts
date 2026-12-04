#!/usr/bin/env bun
/**
 * Checks that every text and background pair the visual template draws, in every look and
 * layout, is readable, and, when the brand pack has a deck-pairs.json, that the template deck
 * sets the same pair.
 *
 *   bun scripts/check-pairs.ts            check the visual page built from the active brand pack
 *   bun scripts/check-pairs.ts PAGE.html  check another page that supports the #pairs flag
 *
 * With deck-pairs.json (written by import-pptx.ts): a pair passes when the deck sets that text
 * color on that background (colors within a few steps of each other count as the same), and it
 * reaches 4.5:1, or 3:1 for large text (24px, or 18.7px bold).
 *
 * Without it (the bundled pack, or a hand-made one): only the contrast rule runs, and the
 * script says so. A deliberate exception goes in tokens.json "pairsAllowed" with the reason.
 */
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { contrast } from "./contrast.ts";
import { findChrome } from "./snapshot.ts";
import type { Pair } from "./deck-pairs.ts";
import { lookNames, readTokens, resolvePack, visualPage } from "./lib/brand.ts";

export type Drawn = {
  text: string;
  bg: string;
  px: number;
  weight: number;
  where: string[];
};
export type Problem = Drawn & { look: string; layout: string; problem: string };

export const LAYOUTS = ["page", "image", "video"];

const rgb = (h: string) => {
  const n = parseInt(h.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
};
/** Two colors count as the same when no channel differs by more than 4. */
export const same = (a: string, b: string) =>
  a.startsWith("#") &&
  b.startsWith("#") &&
  rgb(a).every((c, i) => Math.abs(c - rgb(b)[i]) <= 4);

export const isLarge = (px: number, weight: number) =>
  px >= 24 || (weight >= 700 && px >= 18.66);

/** The problem with one drawn pair, or null. deck is null when the pack has no deck-pairs.json. */
export function classify(
  d: Drawn,
  deck: Pair[] | null,
  allowed: { text: string; bg: string }[] = [],
): string | null {
  const need = isLarge(d.px, d.weight) ? 3 : 4.5;
  const r = contrast(d.text, d.bg);
  if (r < need)
    return `contrast ${r.toFixed(2)} < ${need} at ${d.px}px/${d.weight}`;
  if (!deck) return null;
  if (allowed.some((a) => same(a.text, d.text) && same(a.bg, d.bg)))
    return null;
  if (deck.some((p) => same(p.text, d.text) && same(p.bg, d.bg))) return null;
  const onBg = deck.filter((p) => same(p.bg, d.bg)).map((p) => p.text);
  return onBg.length
    ? `the deck never sets ${d.text} on ${d.bg}; it uses ${[...new Set(onBg)].join(", ")}`
    : `the deck never sets text on ${d.bg}`;
}

/** Renders PAGE in one look and layout and returns what it reports with #pairs. */
export function drawn(page: string, look: string, layout: string): Drawn[] {
  const flags = [
    "export",
    ...(layout === "page" ? [] : [layout]),
    `look-${look}`,
    "pairs",
  ];
  const url = `${pathToFileURL(resolve(page)).href}#${flags.join(",")}`;
  const size =
    layout === "page"
      ? "1000,1400"
      : layout === "image"
        ? "1600,900"
        : "1920,1080";
  const r = Bun.spawnSync([
    findChrome(),
    "--headless=new",
    "--disable-gpu",
    "--no-first-run",
    `--window-size=${size}`,
    "--virtual-time-budget=2000",
    "--dump-dom",
    url,
  ]);
  const m = /<pre id="pairs-out"[^>]*>([\s\S]*?)<\/pre>/.exec(
    r.stdout.toString(),
  );
  if (!m)
    throw new Error(`${page} printed no #pairs output for ${look} ${layout}`);
  const json = m[1]
    .replaceAll("&quot;", '"')
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&amp;", "&");
  return JSON.parse(json);
}

/** The deck's pairs from the pack, or null when it has none. */
export function deckPairsOf(dir: string): Pair[] | null {
  const f = join(dir, "deck-pairs.json");
  return existsSync(f) ? JSON.parse(readFileSync(f, "utf8")) : null;
}

export function checkPage(page: string): Problem[] {
  const pack = resolvePack();
  const deck = deckPairsOf(pack.dir);
  const tokens = readTokens(pack);
  const out: Problem[] = [];
  for (const look of lookNames(tokens))
    for (const layout of LAYOUTS)
      for (const d of drawn(page, look, layout)) {
        const problem = classify(d, deck, tokens.pairsAllowed ?? []);
        if (problem) out.push({ ...d, look, layout, problem });
      }
  return out;
}

if (import.meta.main) {
  const pack = resolvePack();
  let page = Bun.argv[2];
  if (!page) {
    // The template holds no colors, so build it from the pack first.
    page = join(mkdtempSync(join(tmpdir(), "rs-brand-pairs-")), "visual.html");
    writeFileSync(page, visualPage({ fonts: "embed" }, pack));
  }
  const problems = checkPage(page);
  for (const p of problems)
    console.error(
      `FAIL ${p.look} ${p.layout} ${p.where.join(",")}: ${p.problem}`,
    );
  if (problems.length) process.exit(1);
  const looks = lookNames(readTokens(pack)).length;
  console.log(
    deckPairsOf(pack.dir)
      ? `pairs ok: ${looks} looks x ${LAYOUTS.length} layouts, all in the deck`
      : `pairs ok: ${looks} looks x ${LAYOUTS.length} layouts, contrast only (this brand pack has no deck-pairs.json, so deck pairs were not checked)`,
  );
}
