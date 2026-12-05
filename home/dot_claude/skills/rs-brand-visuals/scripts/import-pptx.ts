#!/usr/bin/env bun
/**
 * Builds a brand pack from any .pptx template deck (File > Download > Microsoft PowerPoint in
 * most slide tools).
 *
 *   bun scripts/import-pptx.ts <deck.pptx | unzipped-dir> [--out DIR] [--extract-assets DIR]
 *
 * --out is the pack folder; the default is SKILL_DIR/local/brand/, which the skill picks up
 * first and which is never committed.
 *
 * - Writes tokens.json. With no tokens.json in the pack yet, it derives one from the deck's
 *   theme colors and fonts (lib/derive.ts). With one, it keeps your chart palette, looks and
 *   tiles, and only replaces "theme" and reports what changed.
 * - Writes tokens.css and deck-pairs.json: every text and background pair the slides use
 *   (deck-pairs.ts), which check-pairs.ts compares what the skill draws against.
 * - Copies the images the slide layouts and master use into backgrounds/ (large ones) and
 *   logos/ (small ones and SVG). Rename a logo to wordmark-dark or wordmark-light so cards find it.
 * - With --extract-assets, also copies every image the slides use into DIR (not into the pack).
 * - Prints what it did as CHECK lines, so a person can fix the rest by hand.
 */
import { cp, mkdir, mkdtemp, readdir, rm, stat } from "node:fs/promises";
import { existsSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { extname, join } from "node:path";
import { $ } from "bun";
import { deckPairs } from "./deck-pairs.ts";
import { parseTheme as parseDeckTheme } from "./deck-shapes.ts";
import { tokensCss } from "./lib/brand.ts";
import { SKILL_DIR } from "./lib/config.ts";
import { deriveTokens } from "./lib/derive.ts";

const read = (p: string) => Bun.file(p).text();

/** The theme's color scheme. Same reader as deck-shapes and deck-pairs, so all three agree. */
export function parseTheme(xml: string): Record<string, string> {
  if (!/<a:clrScheme[\s>]/.test(xml))
    throw new Error("no <a:clrScheme> in theme1.xml");
  return parseDeckTheme(xml);
}

/** The theme's heading and body typefaces (majorFont and minorFont), when it names them. */
export function themeFonts(xml: string): { major?: string; minor?: string } {
  const face = (tag: string) =>
    new RegExp(`<a:${tag}>\\s*<a:latin typeface="([^"]+)"`).exec(xml)?.[1];
  const ok = (f?: string) => (f && !f.startsWith("+") ? f : undefined);
  return { major: ok(face("majorFont")), minor: ok(face("minorFont")) };
}

/** Counts typeface="..." uses across slide XML, most used first. */
export function countFonts(xmls: string[]): [string, number][] {
  const counts = new Map<string, number>();
  for (const xml of xmls) {
    for (const m of xml.matchAll(/typeface="([^"]+)"/g))
      counts.set(m[1], (counts.get(m[1]) ?? 0) + 1);
  }
  return [...counts].sort((a, b) => b[1] - a[1]);
}

/** Base family: "Family SemiBold" -> "Family". */
const family = (f: string) =>
  f.replace(/\s+(Light|Regular|Medium|SemiBold|Bold|ExtraBold|Black)$/i, "");

/** A PNG's width, read from its IHDR chunk; null for anything else. */
export function pngWidth(buf: Buffer): number | null {
  return buf.length >= 24 && buf.toString("latin1", 1, 4) === "PNG"
    ? buf.readUInt32BE(16)
    : null;
}

/** A wide image is a background; a small one or an SVG is a logo or mark. */
export function classifyMedia(file: string, buf: Buffer): "background" | "logo" {
  if (extname(file).toLowerCase() === ".svg") return "logo";
  const w = pngWidth(buf);
  return (w !== null ? w >= 1200 : buf.length >= 150_000) ? "background" : "logo";
}

/** Media the slide layouts and master point to, by file name. */
async function layoutMedia(ppt: string): Promise<string[]> {
  const names = new Set<string>();
  for (const dir of ["slideLayouts", "slideMasters"]) {
    const rels = join(ppt, dir, "_rels");
    if (!existsSync(rels)) continue;
    for (const f of (await readdir(rels)).sort())
      for (const m of (await read(join(rels, f))).matchAll(/Target="\.\.\/media\/([^"]+)"/g))
        names.add(m[1]);
  }
  return [...names];
}

export async function importDeck(
  src: string,
  packDir: string,
  extractTo?: string,
) {
  let root = src;
  let tmp: string | undefined;
  if (src.endsWith(".pptx")) {
    tmp = await mkdtemp(join(tmpdir(), "brand-deck-"));
    await $`unzip -q ${src} -d ${tmp}`;
    root = tmp;
  }
  try {
    const ppt = join(root, "ppt");
    const notes: string[] = [];
    await mkdir(packDir, { recursive: true });

    const backgrounds: string[] = [];
    let nb = 0,
      nl = 0;
    for (const name of await layoutMedia(ppt)) {
      const from = join(ppt, "media", name);
      if (!existsSync(from)) {
        notes.push(`layout image ${name} is missing from the deck`);
        continue;
      }
      if (![".png", ".jpg", ".jpeg", ".svg", ".webp"].includes(extname(name).toLowerCase()))
        continue;
      const kind = classifyMedia(name, readFileSync(from));
      const out =
        kind === "background"
          ? `background-${++nb}${extname(name).toLowerCase()}`
          : `logo-${++nl}${extname(name).toLowerCase()}`;
      const dir = join(packDir, kind === "background" ? "backgrounds" : "logos");
      await mkdir(dir, { recursive: true });
      await cp(from, join(dir, out));
      if (kind === "background") backgrounds.push(out.replace(/\.\w+$/, ""));
    }
    if (nl)
      notes.push(
        `copied ${nl} small layout image(s) to logos/: rename the right ones to wordmark-dark and wordmark-light (cards look for those names)`,
      );

    const slideFiles = (await readdir(join(ppt, "slides"))).filter((f) =>
      /^slide\d+\.xml$/.test(f),
    );
    const slides = await Promise.all(
      slideFiles.map(async (f) => ({
        f,
        xml: await read(join(ppt, "slides", f)),
      })),
    );

    let extracted = 0;
    if (extractTo) {
      for (const { f } of slides) {
        const n = Number(/\d+/.exec(f)![0]);
        const relsFile = join(ppt, "slides", "_rels", `${f}.rels`);
        if (!existsSync(relsFile)) continue;
        const media = [
          ...new Set(
            [...(await read(relsFile)).matchAll(/Target="\.\.\/media\/([^"]+)"/g)].map(
              (m) => m[1],
            ),
          ),
        ];
        let i = 0;
        for (const name of media) {
          i++;
          const to = join(
            extractTo,
            `s${String(n).padStart(3, "0")}-${String(i).padStart(2, "0")}${extname(name)}`,
          );
          await mkdir(extractTo, { recursive: true });
          await cp(join(ppt, "media", name), to);
          extracted++;
        }
      }
    }

    const themeXml = await read(join(ppt, "theme", "theme1.xml"));
    const theme = parseTheme(themeXml);
    const used = countFonts(slides.map((s) => s.xml));
    const families = [...new Set(used.map(([f]) => family(f)))];
    const named = themeFonts(themeXml);
    const headline = named.major ?? families[0] ?? "system-ui";
    const body = named.minor ?? families[1] ?? families[0] ?? "system-ui";

    const tokensPath = join(packDir, "tokens.json");
    let tokens: any;
    if (await stat(tokensPath).then(() => true, () => false)) {
      tokens = await Bun.file(tokensPath).json();
      for (const [slot, hex] of Object.entries(theme)) {
        if (tokens.theme?.[slot] && tokens.theme[slot] !== hex)
          notes.push(`theme ${slot} changed ${tokens.theme[slot]} -> ${hex}; update colors by hand if they follow it`);
      }
      for (const want of [tokens.fonts?.headline, tokens.fonts?.body])
        if (want && !families.includes(want))
          notes.push(`font ${want} is no longer used in slides; the deck uses: ${families.slice(0, 4).join(", ")}`);
      tokens.theme = theme;
      notes.push("kept the existing chart palette, looks and tiles; replaced theme only");
    } else {
      tokens = deriveTokens({ theme, headline, body, backgrounds });
      notes.push(
        `derived tokens.json from the theme (headline ${headline}, body ${body}); run check-palette.ts and review every color`,
      );
      notes.push("no font files were copied: add woff2 files to fonts/ and list them in fonts.faces to bundle them");
    }
    await Bun.write(tokensPath, `${JSON.stringify(tokens, null, 2)}\n`);
    await Bun.write(join(packDir, "tokens.css"), tokensCss(tokens));

    const pairs = deckPairs(root);
    await Bun.write(
      join(packDir, "deck-pairs.json"),
      `${JSON.stringify(pairs, null, 2)}\n`,
    );
    notes.push(
      `wrote deck-pairs.json (${pairs.length} pairs); run bun scripts/check-pairs.ts`,
    );

    return { theme, fonts: used.slice(0, 6), extracted, backgrounds, notes };
  } finally {
    if (tmp) await rm(tmp, { recursive: true, force: true });
  }
}

if (import.meta.main) {
  const args = Bun.argv.slice(2);
  const val = (flag: string) => {
    const i = args.indexOf(flag);
    return i >= 0 ? args[i + 1] : undefined;
  };
  const extractTo = val("--extract-assets");
  const out = val("--out") ?? join(SKILL_DIR, "local", "brand");
  const skip = new Set(
    ["--out", "--extract-assets"].flatMap((f) => {
      const i = args.indexOf(f);
      return i >= 0 ? [i, i + 1] : [];
    }),
  );
  const src = args.find((_, j) => !skip.has(j));
  if (!src) {
    console.error(
      "usage: bun scripts/import-pptx.ts <deck.pptx | unzipped-dir> [--out DIR] [--extract-assets DIR]",
    );
    process.exit(2);
  }
  const r = await importDeck(src, out, extractTo);
  console.log(`brand pack written to ${out}`);
  console.log(
    "top slide fonts:",
    r.fonts.map(([f, n]) => `${f} ${n}`).join(", "),
  );
  if (extractTo)
    console.log(`extracted ${r.extracted} slide images to ${extractTo}`);
  for (const n of r.notes) console.log(`CHECK ${n}`);
  console.log(
    "Next: bun scripts/check-palette.ts, then bun scripts/check-pairs.ts (BRAND_VISUALS_BRAND=DIR picks a pack outside local/brand).",
  );
}
