#!/usr/bin/env bun
/**
 * Puts the active brand pack into a HyperFrames project: tokens, fonts, logos and backgrounds
 * under FILM_DIR/assets/, and the title and end cards under FILM_DIR/compositions/.
 *
 *   bun scripts/stage-assets.ts FILM_DIR [--look NAME]
 *
 * Writes assets/tokens.css, assets/fonts.css and assets/backgrounds.css, which the cards import,
 * and sets each card's ground and wordmark from the look (the saved look, unless --look names
 * one). A pack with no wordmark files gets the bundled neutral ones, and the script says so.
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { SKILL_DIR } from "./lib/config.ts";
import {
  backgroundFiles,
  backgroundName,
  defaultPackDir,
  fontFaceCss,
  logoFiles,
  logoPath,
  readTokens,
  resolvePack,
  tokensCss,
  wordmarkFor,
  type Pack,
} from "./lib/brand.ts";
import { readSettings } from "./lib/settings.ts";

/** Copies the pack into FILM_DIR and returns what it did, one line each. */
export function stage(film: string, lookName?: string, pack: Pack = resolvePack()): string[] {
  const t = readTokens(pack);
  const look = t.looks[lookName ?? readSettings().settings.look] ?? t.looks[t.looks.default];
  const notes: string[] = [];
  const assets = join(film, "assets");
  for (const d of ["fonts", "logos", "backgrounds"]) mkdirSync(join(assets, d), { recursive: true });
  mkdirSync(join(film, "compositions"), { recursive: true });

  writeFileSync(join(assets, "tokens.css"), tokensCss(t));
  writeFileSync(join(assets, "fonts.css"), fontFaceCss({ mode: "sibling" }, pack));
  for (const f of (t.fonts.faces ?? []) as { file: string }[])
    copyFileSync(join(pack.dir, f.file), join(assets, "fonts", basename(f.file)));

  for (const f of logoFiles(pack)) copyFileSync(join(pack.dir, "logos", f), join(assets, "logos", f));
  const fallback: Pack = { dir: defaultPackDir(SKILL_DIR), from: "default" };
  for (const name of ["wordmark-dark", "wordmark-light"]) {
    if (logoPath(name, pack)) continue;
    const alt = logoPath(name, fallback);
    if (alt) {
      copyFileSync(alt, join(assets, "logos", basename(alt)));
      notes.push(`the pack has no ${name}: used the bundled neutral one`);
    }
  }

  const bgs = backgroundFiles(pack);
  for (const f of bgs) copyFileSync(join(pack.dir, "backgrounds", f), join(assets, "backgrounds", f));
  writeFileSync(
    join(assets, "backgrounds.css"),
    bgs
      .map(
        (f) =>
          `#title-bg.${backgroundName(f)} #title-wall, #end-bg.${backgroundName(f)} #end-wall { background-image: url("backgrounds/${f}"); }\n`,
      )
      .join(""),
  );

  const card = (file: string, out: string, id: string, from: string, ground: string) => {
    let html = readFileSync(join(SKILL_DIR, "templates", file), "utf8");
    html = html.replace(`id="${id}" class="${from}"`, `id="${id}" class="${ground}"`);
    const mark = logoPath(wordmarkFor(ground), pack) ?? logoPath(wordmarkFor(ground), fallback);
    if (mark) html = html.replace("assets/logos/wordmark-light.svg", `assets/logos/${basename(mark)}`);
    writeFileSync(join(film, "compositions", out), html);
  };
  card("title-card.html", "title.html", "title-bg", "deep", look.titleCard);
  card("end-card.html", "endcard.html", "end-bg", "gradient", look.endCard);
  notes.push(`staged the ${pack.from} brand pack and the ${look.label ?? "default"} look into ${film}`);
  return notes;
}

if (import.meta.main) {
  const args = Bun.argv.slice(2);
  const i = args.indexOf("--look");
  const look = i >= 0 ? args[i + 1] : undefined;
  const film = args.find((a, j) => !a.startsWith("--") && j !== i + 1);
  if (!film) {
    console.error("usage: bun scripts/stage-assets.ts FILM_DIR [--look NAME]");
    process.exit(2);
  }
  for (const n of stage(film, look)) console.log(n);
}
