/**
 * Every text color and background pair the deck uses, read from the slide XML.
 *
 *   bun scripts/deck-pairs.ts <unzipped-deck-dir>   prints the pairs as JSON
 *
 * import-pptx.ts writes the result to deck-pairs.json; check-pairs.ts compares what the skill
 * draws against it. A text's background is its own shape fill, else the topmost filled shape
 * under its center, else the slide background (slide, then layout, then master). Images and
 * gradients behind text are kept as "image:FILE" and "gradient".
 */
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { basename, join } from "node:path";
import { contrast } from "./contrast.ts";
import {
  parseTheme,
  parseXml,
  resolveColor,
  type XNode,
} from "./deck-shapes.ts";

export type Pair = {
  text: string;
  bg: string;
  slides: number[];
  minPx: number;
  maxPx: number;
  bold: boolean;
  contrast: number | null;
};

type Theme = Record<string, string>;
type Box = { x: number; y: number; w: number; h: number };

const EMU_PER_PX = 9144000 / 1920;
const PX_PER_PT = 1920 / 720;

const COLOR = /^a:(srgb|scheme|sys)Clr$/;
const firstColor = (n: XNode): XNode | undefined => {
  for (const c of n.children) {
    if (COLOR.test(c.name)) return c;
    const d = firstColor(c);
    if (d) return d;
  }
};

/** The first color inside a fill element, with lumMod and lumOff applied. */
export function readColor(xml: string, theme: Theme): string | null {
  const n = firstColor(parseXml(xml));
  // theme already holds the clrMap names (themeMap), so look names up as they are.
  return resolveColor(n, theme, {})?.hex ?? null;
}

/** Theme colors plus the master's clrMap names (bg1, tx1, ...). */
export function themeMap(themeXml: string, masterXml: string): Theme {
  const out: Theme = parseTheme(themeXml);
  const map = /<p:clrMap ([^>]*)\/>/.exec(masterXml)?.[1] ?? "";
  for (const m of map.matchAll(/(\w+)="(\w+)"/g))
    if (out[m[2]]) out[m[1]] = out[m[2]];
  return out;
}

/** A shape's own fill: a hex, "gradient", or null when it has none. */
export const fillOf = (spPr: string, theme: Theme) => {
  const own = spPr.replace(/<a:ln[\s>][\s\S]*?<\/a:ln>/g, "");
  const solid = /<a:solidFill>([\s\S]*?)<\/a:solidFill>/.exec(own);
  const grad = own.indexOf("<a:gradFill");
  if (grad >= 0 && (!solid || grad < solid.index)) return "gradient";
  return solid ? readColor(solid[1], theme) : null;
};

function boxOf(xml: string): Box | null {
  const off = /<a:off x="(-?\d+)" y="(-?\d+)"\/>/.exec(xml);
  const ext = /<a:ext cx="(\d+)" cy="(\d+)"\/>/.exec(xml);
  if (!off || !ext) return null;
  return {
    x: +off[1] / EMU_PER_PX,
    y: +off[2] / EMU_PER_PX,
    w: +ext[1] / EMU_PER_PX,
    h: +ext[2] / EMU_PER_PX,
  };
}

/** A slide's own background, or null to fall through to its layout or master. */
export function backgroundOf(
  xml: string,
  theme: Theme,
  media: (rid: string) => string,
): string | null {
  const bg = /<p:bg>([\s\S]*?)<\/p:bg>/.exec(xml)?.[1];
  if (!bg) return null;
  if (bg.includes("<a:blipFill")) {
    const rid = /r:embed="(\w+)"/.exec(bg)?.[1];
    return `image:${rid ? media(rid) : "?"}`;
  }
  if (bg.includes("<a:gradFill")) return "gradient";
  return readColor(bg, theme);
}

type Defaults = { color: string | null; sz: number | null; b: boolean };
const defaultsOf = (lst: string, theme: Theme): Defaults => {
  const lvl = /<a:lvl1pPr[\s\S]*?<a:defRPr([^>]*)>([\s\S]*?)<\/a:defRPr>/.exec(
    lst,
  );
  if (!lvl) return { color: null, sz: null, b: false };
  return {
    color: readColor(lvl[2], theme),
    sz: +(/sz="(\d+)"/.exec(lvl[1])?.[1] ?? 0) || null,
    b: /\bb="1"/.test(lvl[1]),
  };
};

/** Placeholder defaults from a layout or master, keyed by ph type and by idx. */
function placeholders(xml: string, theme: Theme) {
  const out = new Map<string, Defaults>();
  for (const sp of xml.match(/<p:sp>[\s\S]*?<\/p:sp>/g) ?? []) {
    const ph = /<p:ph([^>]*)\/>/.exec(sp)?.[1];
    if (ph === undefined) continue;
    const d = defaultsOf(
      /<a:lstStyle>([\s\S]*?)<\/a:lstStyle>/.exec(sp)?.[1] ?? "",
      theme,
    );
    const type = /type="(\w+)"/.exec(ph)?.[1] ?? "body";
    const idx = /idx="(\d+)"/.exec(ph)?.[1];
    if (!out.has(`type:${type}`)) out.set(`type:${type}`, d);
    if (idx) out.set(`idx:${idx}`, d);
  }
  return out;
}

export type Run = {
  slide: number;
  text: string;
  bg: string;
  px: number;
  bold: boolean;
};

/** The text runs on one slide, each with its resolved color, background and size. */
export function slideRuns(
  slide: number,
  xml: string,
  ctx: {
    theme: Theme;
    background: string;
    layout: Map<string, Defaults>;
    master: Map<string, Defaults>;
    masterText: { title: Defaults; body: Defaults; other: Defaults };
    media: (rid: string) => string;
  },
): Run[] {
  const { theme } = ctx;
  // Shapes and pictures in z-order; a picture counts as a background for text above it.
  const shapes = (
    xml.match(/<p:sp>[\s\S]*?<\/p:sp>|<p:pic>[\s\S]*?<\/p:pic>/g) ?? []
  ).map((sp) => {
    const spPr = /<p:spPr>([\s\S]*?)<\/p:spPr>/.exec(sp)?.[1] ?? "";
    const pic = sp.startsWith("<p:pic>");
    const rid = pic ? /r:embed="(\w+)"/.exec(sp)?.[1] : undefined;
    return {
      sp,
      box: boxOf(spPr),
      fill: pic ? `image:${rid ? ctx.media(rid) : "?"}` : fillOf(spPr, theme),
    };
  });
  const runs: Run[] = [];
  shapes.forEach(({ sp, box, fill }, i) => {
    const body = /<p:txBody>([\s\S]*?)<\/p:txBody>/.exec(sp)?.[1];
    if (!body) return;
    const ph = /<p:ph([^>]*)\/>/.exec(sp)?.[1];
    const type =
      ph !== undefined ? (/type="(\w+)"/.exec(ph)?.[1] ?? "body") : null;
    const idx = ph !== undefined ? /idx="(\d+)"/.exec(ph)?.[1] : undefined;
    const pick = (m: Map<string, Defaults>) =>
      (idx && m.get(`idx:${idx}`)) || (type && m.get(`type:${type}`)) || null;
    const chain: (Defaults | null)[] = [
      defaultsOf(
        /<a:lstStyle>([\s\S]*?)<\/a:lstStyle>/.exec(body)?.[1] ?? "",
        theme,
      ),
      type ? pick(ctx.layout) : null,
      type ? pick(ctx.master) : null,
      type === "title" || type === "ctrTitle"
        ? ctx.masterText.title
        : type
          ? ctx.masterText.body
          : ctx.masterText.other,
    ];
    const first = <K extends keyof Defaults>(k: K) =>
      chain.find((d) => d && d[k])?.[k] ?? null;
    let bg = fill;
    if (!bg && box) {
      const cx = box.x + box.w / 2,
        cy = box.y + box.h / 2;
      for (let j = i - 1; j >= 0 && !bg; j--) {
        const s = shapes[j];
        if (
          s.fill &&
          s.box &&
          cx >= s.box.x &&
          cx <= s.box.x + s.box.w &&
          cy >= s.box.y &&
          cy <= s.box.y + s.box.h
        )
          bg = s.fill;
      }
    }
    for (const r of body.matchAll(
      /<a:r>\s*(?:<a:rPr([^>]*?)(?:\/>|>([\s\S]*?)<\/a:rPr>))?\s*<a:t>([^<]*)<\/a:t>/g,
    )) {
      if (!r[3].trim() || r[3] === "‹#›") continue;
      const attrs = r[1] ?? "";
      const color =
        readColor(
          /<a:solidFill>([\s\S]*?)<\/a:solidFill>/.exec(r[2] ?? "")?.[1] ?? "",
          theme,
        ) ??
        (first("color") as string | null) ??
        theme.tx1;
      const sz =
        +(/sz="(\d+)"/.exec(attrs)?.[1] ?? 0) ||
        (first("sz") as number) ||
        1800;
      runs.push({
        slide,
        text: color,
        bg: bg ?? ctx.background,
        px: Math.round((sz / 100) * PX_PER_PT * 10) / 10,
        bold: /\bb="1"/.test(attrs) || Boolean(first("b")),
      });
    }
  });
  return runs;
}

const rels = (dir: string, file: string) => {
  const p = join(dir, "_rels", `${basename(file)}.rels`);
  const out: Record<string, string> = {};
  if (!existsSync(p)) return out;
  for (const m of readFileSync(p, "utf8").matchAll(
    /Id="(\w+)"[^>]*Target="([^"]+)"/g,
  ))
    out[m[1]] = m[2];
  return out;
};

/** Every distinct text/background pair in an unzipped deck, most used first. */
export function deckPairs(deck: string): Pair[] {
  const read = (p: string) =>
    existsSync(join(deck, p)) ? readFileSync(join(deck, p), "utf8") : "";
  const masterXml = read("ppt/slideMasters/slideMaster1.xml");
  const theme = themeMap(read("ppt/theme/theme1.xml"), masterXml);
  const style = (name: string) =>
    defaultsOf(
      new RegExp(`<p:${name}>([\\s\\S]*?)</p:${name}>`).exec(masterXml)?.[1] ??
        "",
      theme,
    );
  const masterText = {
    title: style("titleStyle"),
    body: style("bodyStyle"),
    other: style("otherStyle"),
  };
  const master = placeholders(masterXml, theme);
  const masterBg =
    backgroundOf(masterXml, theme, () => "master") ?? theme.bg1 ?? `#${"F".repeat(6)}`; // white
  const slidesDir = join(deck, "ppt/slides");
  const byKey = new Map<string, Pair>();
  const files = readdirSync(slidesDir).filter((f) => /^slide\d+\.xml$/.test(f));
  for (const f of files) {
    const n = +/\d+/.exec(f)![0];
    const xml = readFileSync(join(slidesDir, f), "utf8");
    const r = rels(slidesDir, f);
    const layoutFile = Object.values(r).find((t) => t.includes("slideLayout"));
    const layoutXml = layoutFile
      ? readFileSync(join(slidesDir, layoutFile), "utf8")
      : "";
    const lr = layoutFile
      ? rels(join(deck, "ppt/slideLayouts"), basename(layoutFile))
      : {};
    const media = (map: Record<string, string>) => (rid: string) =>
      basename(map[rid] ?? "?");
    const background =
      backgroundOf(xml, theme, media(r)) ??
      backgroundOf(layoutXml, theme, media(lr)) ??
      masterBg;
    const runs = slideRuns(n, xml, {
      theme,
      background,
      layout: placeholders(layoutXml, theme),
      master,
      masterText,
      media: media(r),
    });
    for (const run of runs) {
      const key = `${run.text} on ${run.bg}`;
      const p = byKey.get(key) ?? {
        text: run.text,
        bg: run.bg,
        slides: [],
        minPx: run.px,
        maxPx: run.px,
        bold: false,
        contrast: run.bg.startsWith("#")
          ? Math.round(contrast(run.text, run.bg) * 100) / 100
          : null,
      };
      if (!p.slides.includes(n)) p.slides.push(n);
      p.minPx = Math.min(p.minPx, run.px);
      p.maxPx = Math.max(p.maxPx, run.px);
      p.bold ||= run.bold;
      byKey.set(key, p);
    }
  }
  return [...byKey.values()]
    .map((p) => ({ ...p, slides: p.slides.sort((a, b) => a - b) }))
    .sort((a, b) => b.slides.length - a.slides.length);
}

if (import.meta.main) {
  const dir = Bun.argv[2];
  if (!dir) {
    console.error("usage: bun deck-pairs.ts <unzipped-deck-dir>");
    process.exit(2);
  }
  console.log(JSON.stringify(deckPairs(dir), null, 2));
}
