#!/usr/bin/env bun
/**
 * Prints the shapes on deck slides in 1920x1080 px, to rebuild them in HTML or SVG.
 *
 *   bun scripts/deck-shapes.ts <deck.pptx | unzipped-dir> [slide numbers...] [--json]
 *
 * For each shape: name, preset geometry, box in px, fill (solid hex, theme color
 * resolved to hex, or gradient stops and angle), line, and text runs with font,
 * size in px, weight and color. Also the slide background. Text style falls back
 * to the layout and master placeholders, then the master text styles.
 */
import { mkdtemp, readdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, basename } from "node:path";
import { $ } from "bun";

// ---------- a tiny XML tree ----------

export type XNode = {
  name: string;
  attrs: Record<string, string>;
  children: XNode[];
  text: string;
};

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
};
const decode = (s: string) =>
  s.replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, e: string) =>
    e[0] === "#"
      ? String.fromCodePoint(
          parseInt(e.slice(e[1] === "x" ? 2 : 1), e[1] === "x" ? 16 : 10),
        )
      : (ENTITIES[e] ?? m),
  );

export function parseXml(xml: string): XNode {
  const root: XNode = { name: "#root", attrs: {}, children: [], text: "" };
  const stack = [root];
  const re =
    /<(\/?)([\w:.-]+)([^>]*?)(\/?)>|([^<]+)|<\?[^>]*\?>|<!--[\s\S]*?-->/g;
  for (let m; (m = re.exec(xml)); ) {
    const top = stack[stack.length - 1];
    if (m[5] !== undefined) {
      top.text += decode(m[5]);
    } else if (m[2]) {
      if (m[1]) {
        stack.pop();
        continue;
      }
      const attrs: Record<string, string> = {};
      for (const a of m[3].matchAll(/([\w:.-]+)="([^"]*)"/g))
        attrs[a[1]] = decode(a[2]);
      const node: XNode = { name: m[2], attrs, children: [], text: "" };
      top.children.push(node);
      if (!m[4]) stack.push(node);
    }
  }
  return root;
}

export const kid = (n: XNode | undefined, name: string) =>
  n?.children.find((c) => c.name === name);
export const kids = (n: XNode | undefined, name: string) =>
  n?.children.filter((c) => c.name === name) ?? [];
export function deep(n: XNode | undefined, name: string): XNode | undefined {
  if (!n) return;
  for (const c of n.children) {
    if (c.name === name) return c;
    const d = deep(c, name);
    if (d) return d;
  }
}

// ---------- units ----------

/** Slide width in EMU. The template is 9144000 x 5143500 (10in x 5.625in). */
export let SLIDE_EMU = 9144000;
export const setSlideEmu = (cx: number) => (SLIDE_EMU = cx);
/** EMU to px on a 1920px-wide frame. 9144000 EMU / 1920 = 4762.5 EMU per px. */
export const emuToPx = (emu: number, slideEmu = SLIDE_EMU) =>
  Math.round(((emu * 1920) / slideEmu) * 10) / 10;
/** DrawingML sz (100ths of a point) to px. 10in = 720pt = 1920px, so 1pt = 2.667px. */
export const szToPx = (sz: number, slideEmu = SLIDE_EMU) =>
  Math.round((sz / 100) * (1920 / ((slideEmu / 914400) * 72)) * 10) / 10;

// ---------- colors ----------

export type Theme = Record<string, string>;
/** bg1 -> lt1 and so on, from the master's clrMap. */
export type ClrMap = Record<string, string>;
export const DEFAULT_CLRMAP: ClrMap = {
  bg1: "lt1",
  tx1: "dk1",
  bg2: "lt2",
  tx2: "dk2",
};

export function parseTheme(xml: string): Theme {
  const scheme = deep(parseXml(xml), "a:clrScheme");
  const out: Theme = {};
  for (const c of scheme?.children ?? []) {
    const v =
      kid(c, "a:srgbClr")?.attrs.val ?? kid(c, "a:sysClr")?.attrs.lastClr;
    if (v) out[c.name.replace("a:", "")] = `#${v.toUpperCase()}`;
  }
  return out;
}

function hexToRgb(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
}
const rgbToHex = (r: number, g: number, b: number) =>
  "#" +
  [r, g, b]
    .map((v) =>
      Math.max(0, Math.min(255, Math.round(v)))
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")
    .toUpperCase();

/** lumMod / lumOff in HSL, as PowerPoint applies them. */
function applyLum(hex: string, mod: number, off: number) {
  const [r, g, b] = hexToRgb(hex).map((v) => v / 255);
  const max = Math.max(r, g, b),
    min = Math.min(r, g, b);
  let h = 0,
    s = 0;
  let l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    h =
      max === r
        ? (g - b) / d + (g < b ? 6 : 0)
        : max === g
          ? (b - r) / d + 2
          : (r - g) / d + 4;
    h /= 6;
  }
  l = Math.max(0, Math.min(1, l * mod + off));
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s,
    p = 2 * l - q;
  const hue = (t: number) => {
    t = (t + 1) % 1;
    return t < 1 / 6
      ? p + (q - p) * 6 * t
      : t < 1 / 2
        ? q
        : t < 2 / 3
          ? p + (q - p) * (2 / 3 - t) * 6
          : p;
  };
  return s === 0
    ? rgbToHex(l * 255, l * 255, l * 255)
    : rgbToHex(hue(h + 1 / 3) * 255, hue(h) * 255, hue(h - 1 / 3) * 255);
}

export type Color = { hex: string; theme?: string; alpha?: number };

/** Resolves an a:srgbClr or a:schemeClr node (with lumMod, lumOff, alpha) to hex. */
export function resolveColor(
  n: XNode | undefined,
  theme: Theme,
  clrMap: ClrMap = DEFAULT_CLRMAP,
): Color | undefined {
  if (!n) return;
  let hex: string | undefined, name: string | undefined;
  if (n.name === "a:srgbClr") hex = `#${n.attrs.val.toUpperCase()}`;
  else if (n.name === "a:schemeClr") {
    name = n.attrs.val;
    hex = theme[clrMap[name] ?? name];
  } else if (n.name === "a:sysClr")
    hex = `#${(n.attrs.lastClr ?? "0".repeat(6)).toUpperCase()}`;
  if (!hex) return;
  const mod = kid(n, "a:lumMod"),
    off = kid(n, "a:lumOff");
  if (mod || off)
    hex = applyLum(
      hex,
      Number(mod?.attrs.val ?? 100000) / 1e5,
      Number(off?.attrs.val ?? 0) / 1e5,
    );
  const alpha = kid(n, "a:alpha")?.attrs.val;
  return {
    hex,
    ...(name && { theme: name }),
    ...(alpha && { alpha: Number(alpha) / 1e5 }),
  };
}

const colorChild = (n: XNode | undefined) =>
  n?.children.find((c) => /^a:(srgb|scheme|sys)Clr$/.test(c.name));

export type Fill =
  | { type: "none" }
  | { type: "solid"; color: Color }
  | {
      type: "gradient";
      angle?: number;
      path?: string;
      stops: { pos: number; color: Color }[];
    }
  | { type: "image"; target?: string };

/** Reads the fill child of an spPr, bgPr or tcPr node. */
export function parseFill(
  parent: XNode | undefined,
  theme: Theme,
  clrMap: ClrMap = DEFAULT_CLRMAP,
  rels: Record<string, string> = {},
): Fill | undefined {
  if (!parent) return;
  if (kid(parent, "a:noFill")) return { type: "none" };
  const solid = kid(parent, "a:solidFill");
  if (solid) {
    const color = resolveColor(colorChild(solid), theme, clrMap);
    return color && { type: "solid", color };
  }
  const grad = kid(parent, "a:gradFill");
  if (grad) {
    const stops = kids(kid(grad, "a:gsLst"), "a:gs").map((gs) => ({
      pos: Number(gs.attrs.pos) / 1000,
      color: resolveColor(colorChild(gs), theme, clrMap)!,
    }));
    const lin = kid(grad, "a:lin");
    return {
      type: "gradient",
      ...(lin && {
        angle: Math.round((Number(lin.attrs.ang ?? 0) / 60000) * 10) / 10,
      }),
      ...(kid(grad, "a:path") && { path: kid(grad, "a:path")!.attrs.path }),
      stops,
    };
  }
  const blip =
    kid(parent, "a:blipFill") ??
    (parent.name === "p:blipFill" ? parent : undefined);
  if (blip)
    return {
      type: "image",
      target: rels[kid(blip, "a:blip")?.attrs["r:embed"] ?? ""],
    };
}

export function fillText(f: Fill | undefined): string {
  if (!f) return "-";
  const c = (x: Color) =>
    `${x.hex}${x.theme ? ` (${x.theme})` : ""}${x.alpha !== undefined ? ` alpha ${x.alpha}` : ""}`;
  switch (f.type) {
    case "none":
      return "none";
    case "solid":
      return c(f.color);
    case "image":
      return `image ${f.target ?? "?"}`;
    case "gradient":
      return `gradient ${f.angle !== undefined ? `${f.angle}deg` : `path ${f.path}`}: ${f.stops.map((s) => `${c(s.color)} ${s.pos}%`).join(", ")}`;
  }
}

// ---------- the deck ----------

export type Run = {
  text: string;
  font?: string;
  px?: number;
  bold?: boolean;
  italic?: boolean;
  color?: string;
  caps?: boolean;
};
export type Para = {
  align?: string;
  lineSpacing?: number;
  bullet?: string;
  indentPx?: number;
  runs: Run[];
};
export type Shape = {
  kind: string;
  name: string;
  geom?: string;
  adj?: Record<string, number>;
  x: number;
  y: number;
  w: number;
  h: number;
  rot?: number;
  flip?: string;
  fill?: Fill;
  line?:
    | {
        color?: string;
        px: number;
        dash?: string;
        head?: string;
        tail?: string;
      }
    | "none";
  placeholder?: string;
  /** Text inset left, top, right, bottom in px, when the shape sets it. */
  inset?: number[];
  anchor?: string;
  paras: Para[];
  table?: {
    cols: number[];
    rows: { h: number; cells: { text: string; fill?: string }[] }[];
  };
};
export type Slide = {
  n: number;
  layout: string;
  background: string;
  shapes: Shape[];
};

type Xform = (
  x: number,
  y: number,
  w: number,
  h: number,
) => [number, number, number, number];
const identity: Xform = (x, y, w, h) => [x, y, w, h];

/** Maps a group's child space into its parent's, as a:chOff / a:chExt say. */
export function groupXform(xfrm: XNode | undefined, outer: Xform): Xform {
  const off = kid(xfrm, "a:off")?.attrs,
    ext = kid(xfrm, "a:ext")?.attrs;
  const chOff = kid(xfrm, "a:chOff")?.attrs,
    chExt = kid(xfrm, "a:chExt")?.attrs;
  if (
    !off ||
    !ext ||
    !chOff ||
    !chExt ||
    !Number(chExt.cx) ||
    !Number(chExt.cy)
  )
    return outer;
  const sx = Number(ext.cx) / Number(chExt.cx),
    sy = Number(ext.cy) / Number(chExt.cy);
  return (x, y, w, h) =>
    outer(
      Number(off.x) + (x - Number(chOff.x)) * sx,
      Number(off.y) + (y - Number(chOff.y)) * sy,
      w * sx,
      h * sy,
    );
}

type Ctx = {
  theme: Theme;
  clrMap: ClrMap;
  rels: Record<string, string>;
  inherit: (ph: XNode | undefined, lvl: number) => XNode[];
};

function runStyle(
  rPr: XNode | undefined,
  chain: XNode[],
  ctx: Ctx,
): Omit<Run, "text"> {
  const all = [rPr, ...chain].filter(Boolean) as XNode[];
  const pick = (k: string) =>
    all.find((n) => n.attrs[k] !== undefined)?.attrs[k];
  const font = all.map((n) => kid(n, "a:latin")?.attrs.typeface).find(Boolean);
  const colorNode = all.map((n) => kid(n, "a:solidFill")).find(Boolean);
  const sz = pick("sz");
  return {
    font,
    px: sz ? szToPx(Number(sz)) : undefined,
    bold: pick("b") === "1",
    ...(pick("i") === "1" && { italic: true }),
    ...(pick("cap") === "all" && { caps: true }),
    color: resolveColor(colorChild(colorNode), ctx.theme, ctx.clrMap)?.hex,
  };
}

function readText(
  txBody: XNode | undefined,
  ph: XNode | undefined,
  ctx: Ctx,
): Para[] {
  return kids(txBody, "a:p")
    .map((p) => {
      const pPr = kid(p, "a:pPr");
      const lvl = Number(pPr?.attrs.lvl ?? 0);
      const own = kid(kid(txBody, "a:lstStyle"), `a:lvl${lvl + 1}pPr`);
      const chain = [kid(own, "a:defRPr"), ...ctx.inherit(ph, lvl)].filter(
        Boolean,
      ) as XNode[];
      const runs = p.children
        .filter((c) => c.name === "a:r" || c.name === "a:fld")
        .map((r) => ({
          text: kid(r, "a:t")?.text ?? "",
          ...runStyle(kid(r, "a:rPr"), chain, ctx),
        }))
        .filter((r) => r.text.trim());
      const spc = kid(kid(pPr, "a:lnSpc"), "a:spcPct")?.attrs.val;
      const bu =
        kid(pPr, "a:buChar")?.attrs.char ?? (kid(pPr, "a:buAutoNum") && "1.");
      return {
        align: pPr?.attrs.algn,
        ...(spc && { lineSpacing: Number(spc) / 1000 }),
        ...(bu && { bullet: bu }),
        ...(pPr?.attrs.marL &&
          Number(pPr.attrs.marL) > 0 && {
            indentPx: emuToPx(Number(pPr.attrs.marL)),
          }),
        runs,
      };
    })
    .filter((p) => p.runs.length);
}

function readShape(n: XNode, xf: Xform, ctx: Ctx): Shape[] {
  if (n.name === "p:grpSp") {
    const inner = groupXform(kid(kid(n, "p:grpSpPr"), "a:xfrm"), xf);
    return n.children.flatMap((c) => readShape(c, inner, ctx));
  }
  if (!["p:sp", "p:cxnSp", "p:pic", "p:graphicFrame"].includes(n.name))
    return [];
  const nv = n.children.find((c) => c.name.startsWith("p:nv"));
  const name = kid(nv, "p:cNvPr")?.attrs.name ?? "";
  const ph = kid(kid(nv, "p:nvPr"), "p:ph");
  const spPr = kid(n, "p:spPr");
  const xfrm = kid(spPr, "a:xfrm") ?? kid(n, "p:xfrm");
  const off = kid(xfrm, "a:off")?.attrs ?? { x: "0", y: "0" };
  const ext = kid(xfrm, "a:ext")?.attrs ?? { cx: "0", cy: "0" };
  const [x, y, w, h] = xf(
    Number(off.x),
    Number(off.y),
    Number(ext.cx),
    Number(ext.cy),
  );
  const prst = kid(spPr, "a:prstGeom");
  const adj = Object.fromEntries(
    kids(kid(prst, "a:avLst"), "a:gd").map((g) => [
      g.attrs.name,
      Number(g.attrs.fmla.split(" ")[1]),
    ]),
  );
  const ln = kid(spPr, "a:ln");
  const rot = Number(xfrm?.attrs.rot ?? 0) / 60000;
  const flip = [
    xfrm?.attrs.flipH === "1" && "H",
    xfrm?.attrs.flipV === "1" && "V",
  ]
    .filter(Boolean)
    .join("");
  const shape: Shape = {
    kind: n.name.replace("p:", ""),
    name,
    geom: prst?.attrs.prst ?? (kid(spPr, "a:custGeom") ? "custom" : undefined),
    ...(Object.keys(adj).length && { adj }),
    x: emuToPx(x),
    y: emuToPx(y),
    w: emuToPx(w),
    h: emuToPx(h),
    ...(rot && { rot }),
    ...(flip && { flip }),
    fill:
      n.name === "p:pic"
        ? parseFill(kid(n, "p:blipFill"), ctx.theme, ctx.clrMap, ctx.rels)
        : parseFill(spPr, ctx.theme, ctx.clrMap, ctx.rels),
    ...(ph && { placeholder: ph.attrs.type ?? `body idx ${ph.attrs.idx}` }),
    paras: readText(kid(n, "p:txBody"), ph, ctx),
  };
  const body = kid(kid(n, "p:txBody"), "a:bodyPr")?.attrs;
  if (body && shape.paras.length) {
    const ins = ["lIns", "tIns", "rIns", "bIns"].map((k) =>
      body[k] === undefined ? 7.6 : emuToPx(Number(body[k])),
    );
    if (ins.some((v) => v !== 0)) shape.inset = ins;
    if (body.anchor && body.anchor !== "t") shape.anchor = body.anchor;
  }
  if (ln) {
    if (kid(ln, "a:noFill")) shape.line = "none";
    else {
      const head = kid(ln, "a:headEnd")?.attrs.type,
        tail = kid(ln, "a:tailEnd")?.attrs.type;
      shape.line = {
        color: resolveColor(
          colorChild(kid(ln, "a:solidFill")),
          ctx.theme,
          ctx.clrMap,
        )?.hex,
        px: emuToPx(Number(ln.attrs.w ?? 12700)),
        ...(kid(ln, "a:prstDash")?.attrs.val !== "solid" &&
          kid(ln, "a:prstDash") && { dash: kid(ln, "a:prstDash")!.attrs.val }),
        ...(head && head !== "none" && { head }),
        ...(tail && tail !== "none" && { tail }),
      };
    }
  }
  const tbl = deep(n, "a:tbl");
  if (tbl) {
    shape.table = {
      cols: kids(kid(tbl, "a:tblGrid"), "a:gridCol").map((c) =>
        emuToPx(Number(c.attrs.w)),
      ),
      rows: kids(tbl, "a:tr").map((tr) => ({
        h: emuToPx(Number(tr.attrs.h)),
        cells: kids(tr, "a:tc").map((tc) => {
          const paras = readText(kid(tc, "a:txBody"), undefined, ctx);
          const run = paras[0]?.runs[0];
          return {
            text: paras
              .map((p) => p.runs.map((r) => r.text).join(""))
              .join(" / "),
            fill: [
              fillText(parseFill(kid(tc, "a:tcPr"), ctx.theme, ctx.clrMap)),
              run && runText(run),
            ]
              .filter(Boolean)
              .join("; "),
          };
        }),
      })),
    };
  }
  return [shape];
}

async function readRels(
  dir: string,
  file: string,
): Promise<Record<string, string>> {
  const f = Bun.file(join(dir, "_rels", `${basename(file)}.rels`));
  if (!(await f.exists())) return {};
  const out: Record<string, string> = {};
  for (const r of kids(
    kid(parseXml(await f.text()), "Relationships"),
    "Relationship",
  ))
    out[r.attrs.Id] = r.attrs.Target;
  return out;
}

type Part = { tree: XNode; rels: Record<string, string>; file: string };
async function readPart(file: string): Promise<Part> {
  return {
    tree: parseXml(await Bun.file(file).text()),
    rels: await readRels(dirname(file), file),
    file,
  };
}

const findPh = (tree: XNode, ph: XNode) => {
  const type = ph.attrs.type ?? "body",
    idx = ph.attrs.idx;
  const sps = (function all(n: XNode): XNode[] {
    return n.children.flatMap((c) => (c.name === "p:sp" ? [c] : all(c)));
  })(tree);
  const phOf = (sp: XNode) => kid(kid(kid(sp, "p:nvSpPr"), "p:nvPr"), "p:ph");
  return (
    sps.find((sp) => idx !== undefined && phOf(sp)?.attrs.idx === idx) ??
    sps.find(
      (sp) =>
        (phOf(sp)?.attrs.type ?? (phOf(sp) ? "body" : undefined)) === type,
    )
  );
};

function background(parts: Part[], ctx: Ctx): string {
  for (const p of parts) {
    const bg = deep(kid(p.tree, p.tree.children[0].name), "p:bg");
    if (bg)
      return fillText(
        parseFill(kid(bg, "p:bgPr"), ctx.theme, ctx.clrMap, p.rels),
      );
  }
  return "-";
}

export async function readSlide(
  root: string,
  n: number,
  theme: Theme,
): Promise<Slide> {
  const slide = await readPart(join(root, "ppt/slides", `slide${n}.xml`));
  const layoutFile = join(
    root,
    "ppt/slides",
    Object.values(slide.rels).find((t) => t.includes("slideLayout"))!,
  );
  const layout = await readPart(layoutFile);
  const master = await readPart(
    join(
      dirname(layoutFile),
      Object.values(layout.rels).find((t) => t.includes("slideMaster"))!,
    ),
  );
  const clrMap = { ...deep(master.tree, "p:clrMap")?.attrs } as ClrMap;
  const txStyles = deep(master.tree, "p:txStyles");
  const ctx: Ctx = {
    theme,
    clrMap,
    rels: slide.rels,
    inherit: (ph, lvl) => {
      if (!ph)
        return [kid(kid(txStyles, "p:otherStyle"), `a:lvl${lvl + 1}pPr`)]
          .map((p) => kid(p, "a:defRPr"))
          .filter(Boolean) as XNode[];
      const lv = `a:lvl${lvl + 1}pPr`;
      const fromPart = (t: XNode) =>
        kid(
          kid(kid(kid(findPh(t, ph), "p:txBody"), "a:lstStyle"), lv),
          "a:defRPr",
        );
      const style = ["title", "ctrTitle"].includes(ph.attrs.type)
        ? "p:titleStyle"
        : "p:bodyStyle";
      return [
        fromPart(layout.tree),
        fromPart(master.tree),
        kid(kid(kid(txStyles, style), lv), "a:defRPr"),
      ].filter(Boolean) as XNode[];
    },
  };
  const spTree = deep(slide.tree, "p:spTree")!;
  return {
    n,
    layout: deep(layout.tree, "p:cSld")?.attrs.name ?? basename(layoutFile),
    background: background([slide, layout, master], {
      ...ctx,
      rels: slide.rels,
    }),
    shapes: spTree.children.flatMap((c) => readShape(c, identity, ctx)),
  };
}

// ---------- printing ----------

const runText = (r: Omit<Run, "text">) =>
  [
    r.font,
    r.px && `${r.px}px`,
    r.bold && "bold",
    r.italic && "italic",
    r.caps && "caps",
    r.color,
  ]
    .filter(Boolean)
    .join(" ");

export function printSlide(s: Slide): string {
  const out = [`slide ${s.n}  layout ${s.layout}  background ${s.background}`];
  for (const sh of s.shapes) {
    const adj = sh.adj
      ? ` adj ${Object.entries(sh.adj)
          .map(([k, v]) => `${k}=${v}`)
          .join(",")}`
      : "";
    const xf = `${sh.rot ? ` rot ${sh.rot}` : ""}${sh.flip ? ` flip${sh.flip}` : ""}`;
    out.push(
      `  ${sh.kind} ${sh.geom ?? ""}${adj} "${sh.name}"${sh.placeholder ? ` [${sh.placeholder}]` : ""}`,
    );
    out.push(`    box x ${sh.x} y ${sh.y} w ${sh.w} h ${sh.h}${xf}`);
    if (sh.inset || sh.anchor)
      out.push(
        `    text inset ${sh.inset?.join(" ") ?? "0"}${sh.anchor ? ` anchor ${sh.anchor}` : ""}`,
      );
    if (sh.fill) out.push(`    fill ${fillText(sh.fill)}`);
    if (sh.line)
      out.push(
        `    line ${sh.line === "none" ? "none" : [sh.line.color, `${sh.line.px}px`, sh.line.dash, sh.line.head && `head ${sh.line.head}`, sh.line.tail && `tail ${sh.line.tail}`].filter(Boolean).join(" ")}`,
      );
    for (const p of sh.paras) {
      const groups: Run[] = [];
      for (const r of p.runs) {
        const last = groups[groups.length - 1];
        if (last && runText(last) === runText(r)) last.text += r.text;
        else groups.push({ ...r });
      }
      const para = [
        p.align && `align ${p.align}`,
        p.lineSpacing && `line ${p.lineSpacing}%`,
        p.bullet && `bullet "${p.bullet}" at ${p.indentPx}px`,
      ]
        .filter(Boolean)
        .join(" ");
      for (const g of groups)
        out.push(
          `    text "${g.text.slice(0, 80)}"  ${runText(g)}${para ? `  ${para}` : ""}`,
        );
    }
    if (sh.table) {
      out.push(`    table cols ${sh.table.cols.join(", ")}`);
      for (const r of sh.table.rows)
        out.push(
          `      row h ${r.h}: ${r.cells.map((c) => `"${c.text.slice(0, 30)}" {${c.fill}}`).join(" | ")}`,
        );
    }
  }
  return out.join("\n");
}

async function main(argv: string[]) {
  const json = argv.includes("--json");
  const [src, ...nums] = argv.filter((a) => a !== "--json");
  if (!src) {
    console.error(
      "usage: bun deck-shapes.ts <deck.pptx | unzipped-dir> [slide numbers...] [--json]",
    );
    process.exit(1);
  }
  let root = src;
  if (src.endsWith(".pptx")) {
    root = await mkdtemp(join(tmpdir(), "deck-shapes-"));
    await $`unzip -qo ${src} -d ${root}`;
  }
  const pres = parseXml(
    await Bun.file(join(root, "ppt/presentation.xml")).text(),
  );
  setSlideEmu(Number(deep(pres, "p:sldSz")!.attrs.cx));
  const themeFile = (await readdir(join(root, "ppt/theme"))).sort()[0];
  const theme = parseTheme(
    await Bun.file(join(root, "ppt/theme", themeFile)).text(),
  );
  const all = (await readdir(join(root, "ppt/slides")))
    .map((f) => /^slide(\d+)\.xml$/.exec(f)?.[1])
    .filter(Boolean)
    .map(Number)
    .sort((a, b) => a - b);
  const picks = nums.length
    ? nums.flatMap((s) => {
        const [a, b] = s.split("-").map(Number);
        return b ? all.filter((n) => n >= a && n <= b) : [a];
      })
    : all;
  const slides = [];
  for (const n of picks) slides.push(await readSlide(root, n, theme));
  console.log(
    json
      ? JSON.stringify(slides, null, 2)
      : slides.map(printSlide).join("\n\n"),
  );
}

if (import.meta.main) await main(process.argv.slice(2));
