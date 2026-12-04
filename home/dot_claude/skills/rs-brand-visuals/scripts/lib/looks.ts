/** The looks page: each look on a sample visual, with its title and end cards. */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { CMD } from "./config.ts";
import {
  fontFaceCss,
  groundCss,
  logoPath,
  lookNames,
  readTokens,
  visualPage,
  wordmarkFor,
} from "./brand.ts";
import { fileUrl, html, raw } from "./html.ts";
import { page } from "./pages.ts";

const cardName = (c: string) => c.replace(/-/g, " ");

/** The color name for a look's ground ("ground", "deep"), or its hex when no color has that value. */
const groundWords = (tokens: any, hex: string) =>
  Object.keys(tokens.colors).find(
    (k) => String(tokens.colors[k]).toUpperCase() === String(hex).toUpperCase(),
  ) ?? hex;

/** The sample visual the looks page shows: the real template with the pack filled in, one DATA block. */
function sampleVisual(): string {
  return visualPage({ fonts: "embed" })
    .replace('eyebrow: "Brand · Team name"', 'eyebrow: "Brand · Growth"')
    .replace(
      '{ n: "0", small: "of 5,207", l: "errors" },',
      '{ n: "0", small: "of 5,207", l: "errors" }, { n: "18%", l: "more signups" }, { n: "4", small: "days", l: "to first order" },',
    )
    .replace(
      'title: "One line that states the point."',
      'title: "Signups grew\\nafter the change."',
    );
}

export function looksHtml(tokens: any, sampleFile: string): string {
  const wall = (c: string) => groundCss(c);
  // prettier-ignore
  const card = (bg: string, words: string) => {
    const mark = logoPath(wordmarkFor(bg));
    return html`<div class="tc" style="background:${wall(bg)};color:var(--${bg === 'paper' ? 'ink' : 'white'})">${mark ? html`<img src="${fileUrl(mark)}" alt="">` : ""}<span>${words}</span></div>`;
  };
  const looks = lookNames(tokens).map((name) => {
    const l = tokens.looks[name];
    const what = [
      `Ground: ${groundWords(tokens, l.ground)}`,
      `Tiles: ${l.tileOrder === "first" ? `${l.tiles[0]} first, then ${l.tiles[1]}` : l.tiles.join(", ")}`,
      `Cards: ${cardName(l.titleCard)}, then ${cardName(l.endCard)}`,
    ].join(" · ");
    // prettier-ignore
    return html`<section class="panel"><h2>${l.label}${name === tokens.looks.default ? html` <small>recommended</small>` : ""}</h2><p>${l.for}</p>
<div class="shots"><div class="frame"><iframe src="${fileUrl(sampleFile)}#export,image,look-${name}" tabindex="-1" loading="lazy"></iframe></div>
<div class="cards">${card(l.titleCard, "Title of the film")}${card(l.endCard, "Thank you.")}</div></div>
<p class="what">${what}</p><p><code>${CMD} set look ${name}</code></p></section>`;
  });
  return page("looks", {
    fonts: raw(fontFaceCss({ mode: "file" })),
    count: lookNames(tokens).length,
    looks: looks.flatMap((x, i) => (i ? ["\n", x] : [x])),
  });
}

/** Writes looks.html and its sample visual under OUTPUT/looks/ and returns the page. */
export async function buildLooks(root: string): Promise<string> {
  const dir = join(root, "looks");
  mkdirSync(dir, { recursive: true });
  const sample = join(dir, "sample-visual.html");
  writeFileSync(sample, sampleVisual());
  const out = join(dir, "looks.html");
  writeFileSync(out, looksHtml(readTokens(), sample));
  return out;
}
