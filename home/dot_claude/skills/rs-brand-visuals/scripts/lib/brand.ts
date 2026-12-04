/**
 * The brand pack: the one place that knows where tokens, fonts, logos and backgrounds live.
 *
 * Pack folder, first match wins:
 *   1. $BRAND_VISUALS_BRAND         a folder with tokens.json
 *   2. SKILL_DIR/local/brand/       your own pack (never committed)
 *   3. SKILL_DIR/brand/default/     the bundled neutral pack
 *
 * Every script reads colors, fonts, logos and backgrounds through this file. See
 * references/brand-pack.md for the layout of a pack.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { basename, extname, join, resolve } from "node:path";
import { SKILL_DIR } from "./config.ts";
import { fileUrl } from "./html.ts";

export type Pack = {
  dir: string;
  from: "BRAND_VISUALS_BRAND" | "local" | "default";
};

export const localPackDir = (skillDir = SKILL_DIR) =>
  join(skillDir, "local", "brand");
export const defaultPackDir = (skillDir = SKILL_DIR) =>
  join(skillDir, "brand", "default");

const expandHome = (p: string) =>
  p === "~"
    ? homedir()
    : p.startsWith("~/")
      ? join(process.env.HOME || homedir(), p.slice(2))
      : p;

function needTokens(dir: string, from: Pack["from"]): Pack {
  if (!existsSync(join(dir, "tokens.json")))
    throw new Error(
      `the brand pack ${dir} (from ${from}) has no tokens.json; fix it or remove it to fall back to the bundled brand`,
    );
  return { dir, from };
}

/** The active brand pack. Pass skillDir to look somewhere other than this skill's own folder. */
export function resolvePack(skillDir = SKILL_DIR): Pack {
  const env = process.env.BRAND_VISUALS_BRAND;
  if (env) return needTokens(resolve(expandHome(env)), "BRAND_VISUALS_BRAND");
  const local = localPackDir(skillDir);
  if (existsSync(local)) return needTokens(local, "local");
  return needTokens(defaultPackDir(skillDir), "default");
}

export const REQUIRED_COLORS = [
  "ground",
  "ink",
  "body",
  "link",
  "line",
  "accent",
  "primary",
  "deep",
] as const;

export const ROLES = [
  "context",
  "point",
  "third",
  "fourth",
  "fifth",
  "sixth",
  "seventh",
  "eighth",
] as const;

const isHex = (v: unknown): v is string =>
  typeof v === "string" && /^#[0-9A-Fa-f]{6}$/.test(v);

/** Problems that would break the templates, one line each. Empty when the pack is usable. */
export function validateTokens(t: any): string[] {
  const out: string[] = [];
  for (const k of REQUIRED_COLORS)
    if (!isHex(t.colors?.[k])) out.push(`colors.${k} must be a #RRGGBB color`);
  if (!isHex(t.theme?.lt1)) out.push("theme.lt1 must be a #RRGGBB color (white)");
  if (!t.fonts?.stack?.headline || !t.fonts?.stack?.body)
    out.push("fonts.stack.headline and fonts.stack.body are required");
  const modes = chartModes(t);
  if (!modes.includes("light")) out.push("chart.light is required");
  for (const m of modes)
    if ((t.chart[m].categorical ?? []).length < 4)
      out.push(`chart.${m}.categorical needs at least 4 colors`);
  const looks = lookNames(t);
  if (!looks.length) out.push("looks needs at least one look");
  if (looks.length && !looks.includes(t.looks.default))
    out.push(`looks.default "${t.looks.default}" is not a look`);
  for (const n of looks) {
    const l = t.looks[n];
    if (!modes.includes(l.chart)) out.push(`looks.${n}.chart "${l.chart}" is not a chart mode`);
    if (!isHex(l.ground)) out.push(`looks.${n}.ground must be a #RRGGBB color`);
    for (const tile of l.tiles ?? [])
      if (!t.tiles?.[tile]) out.push(`looks.${n}.tiles names "${tile}", which is not in tiles`);
  }
  return out;
}

export function readTokens(pack: Pack = resolvePack()): any {
  const t = JSON.parse(readFileSync(join(pack.dir, "tokens.json"), "utf8"));
  const bad = validateTokens(t);
  if (bad.length)
    throw new Error(
      `${join(pack.dir, "tokens.json")} is not usable:\n  ${bad.join("\n  ")}`,
    );
  return t;
}

/** The chart palettes in tokens.chart: every key whose value has a categorical list. */
export const chartModes = (t: any): string[] =>
  Object.keys(t.chart ?? {}).filter((k) => Array.isArray(t.chart[k]?.categorical));

/** The looks in tokens.looks, by name. */
export const lookNames = (t: any): string[] =>
  Object.keys(t.looks ?? {}).filter((k) => typeof t.looks[k] === "object");

/** The stat tile names in tokens.tiles. */
export const tileNames = (t: any): string[] =>
  Object.keys(t.tiles ?? {}).filter((k) => typeof t.tiles[k] === "object");

// ---------- fonts ----------

export type FontMode = "embed" | "relative" | "sibling" | "file";

/**
 * The @font-face rules for the pack's fonts (tokens.fonts.faces). A pack with no faces uses
 * system fonts and gets an empty string.
 *
 *   embed     base64 data URIs, for a single HTML file you will share
 *   relative  url("assets/fonts/..."), for a scene in a HyperFrames project
 *   sibling   url("fonts/..."), for assets/fonts.css next to the fonts folder
 *   file      file:// URLs into the pack, for pages opened on this machine
 */
export function fontFaceCss(
  { mode }: { mode: FontMode },
  pack: Pack = resolvePack(),
): string {
  const faces: { family: string; file: string; weight?: string }[] =
    readTokens(pack).fonts.faces ?? [];
  const rules = faces.map(({ family, file, weight }) => {
    const abs = join(pack.dir, file);
    if (!existsSync(abs))
      throw new Error(`font file ${abs} (fonts.faces in tokens.json) is missing`);
    const src =
      mode === "embed"
        ? `data:font/${extname(file).slice(1)};base64,${readFileSync(abs).toString("base64")}`
        : mode === "file"
          ? fileUrl(abs)
          : mode === "sibling"
            ? `fonts/${basename(file)}`
            : `assets/fonts/${basename(file)}`;
    const fmt = extname(file).slice(1) === "ttf" ? "truetype" : extname(file).slice(1);
    return `@font-face {
  font-family: "${family}";
  src: url("${src}") format("${fmt}");
  font-weight: ${weight ?? "400"};
  font-display: block;
}`;
  });
  return rules.length ? `${rules.join("\n")}\n` : "";
}

// ---------- logos and backgrounds ----------

const IMAGE = /\.(svg|png|jpe?g|webp)$/i;

const list = (dir: string) =>
  existsSync(dir) ? readdirSync(dir).filter((f) => IMAGE.test(f)).sort() : [];

export const logoFiles = (pack: Pack = resolvePack()) =>
  list(join(pack.dir, "logos"));
export const backgroundFiles = (pack: Pack = resolvePack()) =>
  list(join(pack.dir, "backgrounds"));

/** The path of logos/NAME.svg (or .png) in the pack, or null. NAME is e.g. wordmark-dark. */
export function logoPath(name: string, pack: Pack = resolvePack()): string | null {
  const f = logoFiles(pack).find((x) => x.replace(IMAGE, "") === name);
  return f ? join(pack.dir, "logos", f) : null;
}

/** A background's name: the file name without its extension and any -1920x1080 size. */
export const backgroundName = (file: string) =>
  file.replace(IMAGE, "").replace(/-\d+x\d+$/, "");

// ---------- card grounds ----------

/** Grounds every pack has, built from its colors. A pack's backgrounds/ add more by file name. */
export const GROUNDS: Record<string, string> = {
  paper: "var(--ground)",
  primary: "var(--primary)",
  deep: "var(--deep)",
  accent: "var(--accent)",
  gradient: "linear-gradient(135deg, var(--deep), var(--primary))",
};

/** Cards on this ground take the dark wordmark; every other ground takes the light one. */
export const wordmarkFor = (ground: string) =>
  ground === "paper" ? "wordmark-dark" : "wordmark-light";

/** The CSS background for a card ground name, for pages opened on this machine. */
export function groundCss(name: string, pack: Pack = resolvePack()): string {
  const bg = backgroundFiles(pack).find((f) => backgroundName(f) === name);
  if (bg)
    return `var(--deep) url('${fileUrl(join(pack.dir, "backgrounds", bg))}') center/cover`;
  return GROUNDS[name] ?? GROUNDS.deep;
}

// ---------- tokens.css ----------

const kebab = (s: string) => s.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

/** [name, value] for every token that becomes a CSS variable, in a stable order. */
export function colorVars(tokens: any): [string, string][] {
  const out: [string, string][] = [];
  if (isHex(tokens.theme?.lt1)) out.push(["white", tokens.theme.lt1]);
  for (const [k, v] of Object.entries(tokens.colors ?? {}))
    if (isHex(v)) out.push([kebab(k), v]);
  for (const [k, v] of Object.entries(tokens.tints ?? {}))
    if (isHex(v)) out.push([`tint-${kebab(k)}`, v]);
  for (const [k, t] of Object.entries<any>(tokens.tiles ?? {}))
    if (t && typeof t === "object")
      for (const part of ["fill", "border", "text"])
        if (isHex(t[part])) out.push([`tile-${kebab(k)}-${part}`, t[part]]);
  for (const [k, p] of Object.entries<any>(tokens.patternColors ?? {}))
    if (isHex(p?.hex)) out.push([`pattern-${kebab(k)}`, p.hex]);
  return out;
}

/** tokens.css: every color as a CSS variable, plus --font-head and --font-body. */
export function tokensCss(tokens: any): string {
  const lines = colorVars(tokens).map(([n, v]) => `  --${n}: ${v.toUpperCase()};`);
  lines.push(`  --font-head: ${tokens.fonts.stack.headline};`);
  lines.push(`  --font-body: ${tokens.fonts.stack.body};`);
  return `/* Generated from tokens.json. Do not edit: regenerate it with the tokens-css script. */\n:root {\n${lines.join("\n")}\n}\n`;
}

// ---------- the visual page ----------

/**
 * The CSS the visual template needs from the pack: role colors for each chart palette, each
 * look's ground, each stat tile. It sits after the token variables.
 */
export function visualCss(tokens: any): string {
  const modes = chartModes(tokens);
  const vars = (m: any) =>
    ROLES.map((r, i) => (m.categorical[i] ? `--${r}: ${m.categorical[i]};` : ""))
      .concat(m.categorical.map((c: string, i: number) => `--cat-${i + 1}: ${c};`))
      .filter(Boolean);
  const light = tokens.chart.light;
  const out: string[] = [
    ":root {",
    `  --surface: ${light.background};`,
    `  --card: ${light.card ?? tokens.theme.lt1};`,
    `  --grid: ${light.grid};`,
    "  --quip: var(--primary);",
    ...vars(light).map((l) => `  ${l}`),
    "}",
  ];
  const first = tileNames(tokens)[0];
  const tile = (n: string) =>
    `--tile: var(--tile-${kebab(n)}-fill); --tile-edge: var(--tile-${kebab(n)}-border); --tile-ink: var(--tile-${kebab(n)}-text);`;
  out.push(`.stat { ${tile(first)} }`);
  for (const n of tileNames(tokens)) {
    out.push(`.stat.${n} { ${tile(n)} }`);
    if (tokens.tiles[n].large)
      out.push(
        `.stat.${n} .l, .stat.${n} .n small { font-weight: 700; }`,
        `.stat.${n} .n small { font-size: max(19px, 0.32em); }`,
        `html.page .stat.${n} .l { font-size: 19px; }`,
      );
  }
  for (const m of modes.filter((x) => x !== "light")) {
    const c = tokens.chart[m];
    out.push(
      `html.chart-${m} {`,
      `  --line: ${c.grid};`,
      `  --grid: ${c.grid};`,
      `  --ink: ${c.text};`,
      `  --body: ${c.mutedText ?? c.text};`,
      `  --link: ${c.link ?? c.text};`,
      `  --quip: ${c.quip ?? c.text};`,
      ...vars(c).map((l) => `  ${l}`),
      "}",
    );
  }
  for (const n of lookNames(tokens)) {
    const l = tokens.looks[n];
    const dark = l.chart !== "light";
    out.push(
      `html.look-${n} { --surface: ${String(l.ground).toLowerCase()};${dark ? ` --card: ${String(l.ground).toLowerCase()};` : ""} }`,
    );
  }
  return out.join("\n");
}

/** What visual.html reads at run time: the looks, the tile names, the default look. */
export const brandJson = (tokens: any) =>
  JSON.stringify({
    default: tokens.looks.default,
    tiles: tileNames(tokens),
    looks: Object.fromEntries(
      lookNames(tokens).map((n) => {
        const l = tokens.looks[n];
        return [n, { chart: l.chart, tiles: l.tiles, tileOrder: l.tileOrder }];
      }),
    ),
  });

const CSS_MARK = /\/\* BRAND-CSS:[^*]*\*\//;
const JSON_MARK = /\/\* BRAND-JSON:[^*]*\*\/ \{\}/;

/**
 * templates/visual.html with the pack filled in: fonts, token variables, the look and tile
 * rules, and the looks as data. The template itself holds no color and no font name.
 */
export function visualPage(
  { fonts }: { fonts: FontMode },
  pack: Pack = resolvePack(),
  skillDir = SKILL_DIR,
): string {
  const t = readTokens(pack);
  const tpl = readFileSync(join(skillDir, "templates", "visual.html"), "utf8");
  if (!CSS_MARK.test(tpl) || !JSON_MARK.test(tpl))
    throw new Error("templates/visual.html lost its BRAND-CSS or BRAND-JSON marker");
  const css = [fontFaceCss({ mode: fonts }, pack), tokensCss(t), visualCss(t)]
    .join("\n")
    .replace(/\n{2,}/g, "\n");
  return tpl.replace(CSS_MARK, () => css).replace(JSON_MARK, () => brandJson(t));
}
