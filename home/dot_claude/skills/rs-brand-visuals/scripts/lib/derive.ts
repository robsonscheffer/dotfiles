/**
 * A first brand pack from a deck's theme colors and fonts. import-pptx.ts uses it when the
 * pack has no tokens.json yet. The result is a starting point: every color is nudged until it
 * reads on the ground, and a person should still look at it and edit tokens.json.
 */
import { contrast } from "../contrast.ts";

type Rgb = [number, number, number];

const toRgb = (hex: string): Rgb => {
  const n = parseInt(hex.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
};
const toHex = (c: Rgb) =>
  `#${c.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, "0")).join("").toUpperCase()}`;

const BLACK: Rgb = [0, 0, 0];
const WHITE: Rgb = [255, 255, 255];

/** A color t of the way from a to b (0 is a, 1 is b). Either side is a hex or a channel list. */
export const mix = (a: string | Rgb, b: string | Rgb, t: number): string => {
  const x = typeof a === "string" ? toRgb(a) : a;
  const y = typeof b === "string" ? toRgb(b) : b;
  return toHex([0, 1, 2].map((i) => x[i] + (y[i] - x[i]) * t) as Rgb);
};

/** Moves fg toward black or white, whichever helps, until it reaches min contrast on bg. */
export function ensureContrast(fg: string, bg: string, min: number): string {
  if (contrast(fg, bg) >= min) return fg;
  const target = contrast(toHex(BLACK), bg) >= contrast(toHex(WHITE), bg) ? BLACK : WHITE;
  for (let t = 0.05; t <= 1.0001; t += 0.05) {
    const c = mix(fg, target, t);
    if (contrast(c, bg) >= min) return c;
  }
  return mix(fg, target, 1);
}

const lum = (hex: string) => contrast(hex, toHex(BLACK)) / 21;
const near = (a: string, b: string) =>
  toRgb(a).reduce((d, v, i) => d + Math.abs(v - toRgb(b)[i]), 0) < 60;

export type DeriveInput = {
  theme: Record<string, string>;
  headline: string;
  body: string;
  backgrounds: string[];
};

/** Full tokens.json content for a pack, from a deck's theme. */
export function deriveTokens({ theme, headline, body, backgrounds }: DeriveInput) {
  const white = theme.lt1 ?? toHex(WHITE);
  const ink = theme.dk1 ?? toHex(BLACK);
  const ground = [theme.dk2, theme.lt1, theme.lt2].find((c) => c && lum(c) > 0.7) ?? white;
  const line = theme.lt2 && lum(theme.lt2) > 0.5 ? theme.lt2 : mix(ground, ink, 0.12);
  const bodyColor = ensureContrast(mix(ink, ground, 0.25), ground, 4.5);
  const accent = ensureContrast(theme.accent1 ?? theme.hlink ?? ink, ground, 3);
  const primary = ensureContrast(theme.accent2 ?? ink, white, 4.5);
  const deep = mix(primary, BLACK, 0.45);
  const link = ensureContrast(theme.hlink ?? accent, ground, 4.5);

  const accents = ["accent3", "accent4", "accent5", "accent6", "folHlink"]
    .map((k) => theme[k])
    .filter(Boolean) as string[];
  const lightCat: string[] = [];
  for (const c of [primary, accent, bodyColor, link, ...accents, ink]) {
    const f = ensureContrast(c, ground, 3);
    if (!lightCat.some((x) => near(x, f))) lightCat.push(f);
    if (lightCat.length === 8) break;
  }
  for (let t = 0.25; lightCat.length < 4; t += 0.2)
    lightCat.push(ensureContrast(mix(ink, ground, t), ground, 3));

  const darkCat = lightCat.map((c) => ensureContrast(mix(c, WHITE, 0.35), deep, 3));
  const seq = (from: string, to: string) => [0.12, 0.35, 0.6, 0.8, 1].map((t) => mix(from, to, t));
  const tile = (c: string, strong = false) => {
    const fill = strong ? c : mix(c, ground, 0.86);
    return {
      fill,
      border: strong ? c : mix(c, ground, 0.5),
      text: ensureContrast(strong ? white : mix(c, BLACK, 0.5), fill, strong ? 4.5 : 7),
    };
  };
  const alt = (i: number) => accents[i] ?? mix(primary, ground, 0.3 + 0.2 * i);
  const tiles = {
    base: tile(primary),
    accent: { ...tile(accent, true), large: true },
    alt1: tile(alt(0)),
    alt2: tile(alt(1)),
    alt3: tile(alt(2)),
  };

  const [bgA, bgB] = [backgrounds[0], backgrounds[1] ?? backgrounds[0]];
  const looks = {
    default: "calm",
    note: "A look sets the ground, chart palette, tiles and card grounds for every visual. Chosen at setup.",
    calm: { label: "Calm", for: "Everyday updates.", ground, chart: "light", tiles: ["base"], titleCard: bgA ?? "deep", endCard: bgB ?? "gradient", tileOrder: "turn" },
    deep: { label: "Deep", for: "Leadership updates. The dark ground.", ground: deep, chart: "dark", tiles: ["base"], titleCard: bgA ?? "deep", endCard: bgA ?? "deep", tileOrder: "turn" },
    bold: { label: "Bold", for: "Announcements and launches.", ground, chart: "light", tiles: ["accent", "base"], titleCard: "accent", endCard: "accent", tileOrder: "first" },
    soft: { label: "Soft", for: "Test results and evidence.", ground, chart: "light", tiles: ["base", "alt1", "alt2", "alt3"], titleCard: bgA ?? "deep", endCard: bgB ?? "gradient", tileOrder: "turn" },
  };

  return {
    source: "Imported from a .pptx template by import-pptx.ts. A starting point: review every color.",
    theme,
    colors: { ground, ink, body: bodyColor, link, line, accent, primary, deep },
    fonts: {
      headline,
      body,
      faces: [],
      stack: {
        headline: `"${headline}", system-ui, sans-serif`,
        body: `"${body}", system-ui, sans-serif`,
      },
      note: "Add woff2 files to fonts/ and list them in faces to bundle a font. Without faces, the page uses the font if it is installed.",
    },
    typeScalePt: { h1: 60, h2: 48, h3: 36, h4: 24, subhead: 14, bodyLarge: 10, bodySmall: 9, detail: 8 },
    slidePx: [1920, 1080],
    chart: {
      status: "derived from the deck theme; check with check-palette.ts",
      minContrast: 3,
      light: {
        background: ground,
        text: ink,
        mutedText: bodyColor,
        grid: line,
        categorical: lightCat,
        sequential: seq(mix(primary, ground, 0.85), mix(primary, BLACK, 0.45)),
        diverging: { negative: accent, neutral: line, positive: primary },
        card: white,
      },
      roles: {
        context: "the comparison or base series",
        point: "the series the chart is about, used once; also the single-series color",
        third: "a third series",
        fourth: "a fourth series or 'other'",
      },
      dark: {
        background: deep,
        text: ground,
        mutedText: ground,
        grid: mix(deep, ground, 0.2),
        categorical: darkCat,
        sequential: seq(mix(deep, ground, 0.1), ground),
        diverging: { negative: darkCat[1] ?? darkCat[0], neutral: mix(deep, ground, 0.2), positive: darkCat[0] },
        card: deep,
      },
    },
    tints: {
      base: mix(primary, ground, 0.9),
      baseDeep: mix(primary, ground, 0.8),
      warm: mix(accent, ground, 0.88),
      neutral: mix(ground, ink, 0.06),
    },
    tiles,
    looks,
    patternColors: {
      note: "Colors for diagrams only (references/patterns.md).",
      edgeBase: { hex: mix(primary, ground, 0.5), use: "box and table header borders" },
      edgeNeutral: { hex: mix(ink, ground, 0.55), use: "neutral box border" },
      rowAlt: { hex: mix(ground, ink, 0.04), use: "alternate table rows" },
      gridAlt: { hex: mix(ground, ink, 0.08), use: "chart card gridlines" },
      tableEdge: { hex: mix(ground, ink, 0.15), use: "table borders" },
    },
  };
}
