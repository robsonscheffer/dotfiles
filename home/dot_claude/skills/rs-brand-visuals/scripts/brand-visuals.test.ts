import { describe, expect, test } from "bun:test";
import { cp, mkdtemp, mkdir, readdir, writeFile } from "node:fs/promises";
import { existsSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { checkMode } from "./check-palette.ts";
import { contrast } from "./contrast.ts";
import {
  classifyMedia,
  countFonts,
  importDeck,
  parseTheme,
  themeFonts,
} from "./import-pptx.ts";
import {
  readTokens,
  resolvePack,
  validateTokens,
  visualPage,
} from "./lib/brand.ts";
import { stage } from "./stage-assets.ts";

const skillDir = join(import.meta.dir, "..");
const fixture = join(import.meta.dir, "fixtures", "deck");

/** A PNG header with the given width. Enough for the importer, which reads only the width. */
const png = (width: number) => {
  const b = Buffer.alloc(32);
  b.write("\x89PNG\r\n\x1a\n", 0, "latin1");
  b.writeUInt32BE(13, 8);
  b.write("IHDR", 12, "latin1");
  b.writeUInt32BE(width, 16);
  b.writeUInt32BE(Math.round((width * 9) / 16), 20);
  return b;
};

/** The synthetic deck fixture in a temp folder, with its images generated. */
async function makeDeck() {
  const dir = await mkdtemp(join(tmpdir(), "bv-deck-"));
  await cp(fixture, dir, { recursive: true });
  const media = join(dir, "ppt", "media");
  await mkdir(media, { recursive: true });
  await writeFile(join(media, "image1.png"), png(1920));
  await writeFile(join(media, "image2.png"), png(120));
  await writeFile(join(media, "image3.png"), png(300));
  await writeFile(join(media, "image4.png"), png(300));
  return dir;
}

describe("contrast", () => {
  test("ink on a near-white ground is high", () =>
    expect(contrast("#000001", "#FEFEFE")).toBeGreaterThan(20));
  test("argument order is free", () =>
    expect(contrast("#274472", "#F5F6F8")).toBe(contrast("#F5F6F8", "#274472")));
  test("rejects bad input", () =>
    expect(() => contrast("blue", "#FEFEFE")).toThrow());
});

describe("the bundled brand pack", () => {
  test("is usable and its chart palettes pass", () => {
    const pack = resolvePack();
    const t = readTokens(pack);
    expect(validateTokens(t)).toEqual([]);
    expect(checkMode("light", t.chart.light, t.chart.minContrast)).toEqual([]);
    expect(checkMode("dark", t.chart.dark, t.chart.minContrast)).toEqual([]);
  });
  test("uses system fonts and no brand names", () => {
    const t = readTokens(resolvePack());
    expect(t.fonts.faces).toEqual([]);
    expect(t.fonts.stack.body).toContain("system-ui");
  });
  test("the visual template holds no color and no font name of its own", () => {
    const html = readFileSync(join(skillDir, "templates/visual.html"), "utf8");
    expect(html).not.toMatch(/#[0-9a-f]{6}\b|#[0-9a-f]{3}\b/i);
    expect(html).not.toContain("prefers-color-scheme");
    expect(html).not.toContain("uppercase");
    expect(html).not.toMatch(/Georgia|system-ui|Segoe/);
  });
  test("flags a color under 3:1", () => {
    const f = checkMode(
      "t",
      { background: "#F5F6F8", text: "#14181F", categorical: ["#C9D3E6"], sequential: [] },
      3,
    );
    expect(f).toHaveLength(1);
  });
  test("flags a ramp that turns back", () => {
    const f = checkMode(
      "t",
      { background: "#F5F6F8", text: "#14181F", categorical: [], sequential: ["#274472", "#C9D3E6"] },
      3,
    );
    expect(f).toHaveLength(1);
  });
});

describe("brand pack resolution", () => {
  const copyDefault = async (skill: string, to: string) =>
    cp(join(skillDir, "brand", "default"), join(skill, ...to.split("/")), {
      recursive: true,
    });

  test("with no local pack and no env, the bundled default wins", async () => {
    const skill = await mkdtemp(join(tmpdir(), "bv-skill-"));
    await copyDefault(skill, "brand/default");
    const prev = process.env.BRAND_VISUALS_BRAND;
    delete process.env.BRAND_VISUALS_BRAND;
    try {
      expect(resolvePack(skill)).toEqual({
        dir: join(skill, "brand", "default"),
        from: "default",
      });
    } finally {
      if (prev !== undefined) process.env.BRAND_VISUALS_BRAND = prev;
    }
  });

  test("local/brand takes precedence over the bundled default", async () => {
    const skill = await mkdtemp(join(tmpdir(), "bv-skill-"));
    await copyDefault(skill, "brand/default");
    await copyDefault(skill, "local/brand");
    const prev = process.env.BRAND_VISUALS_BRAND;
    delete process.env.BRAND_VISUALS_BRAND;
    try {
      expect(resolvePack(skill)).toEqual({
        dir: join(skill, "local", "brand"),
        from: "local",
      });
    } finally {
      if (prev !== undefined) process.env.BRAND_VISUALS_BRAND = prev;
    }
  });

  test("$BRAND_VISUALS_BRAND beats local/brand, and a folder without tokens.json is an error", async () => {
    const skill = await mkdtemp(join(tmpdir(), "bv-skill-"));
    await copyDefault(skill, "brand/default");
    await copyDefault(skill, "local/brand");
    const mine = await mkdtemp(join(tmpdir(), "bv-mine-"));
    const prev = process.env.BRAND_VISUALS_BRAND;
    process.env.BRAND_VISUALS_BRAND = mine;
    try {
      expect(() => resolvePack(skill)).toThrow("has no tokens.json");
      await copyDefault(mine, "");
      expect(resolvePack(skill)).toEqual({
        dir: mine,
        from: "BRAND_VISUALS_BRAND",
      });
    } finally {
      if (prev === undefined) delete process.env.BRAND_VISUALS_BRAND;
      else process.env.BRAND_VISUALS_BRAND = prev;
    }
  });

  test("a pack's own colors reach the page; the template stays neutral", async () => {
    const mine = await mkdtemp(join(tmpdir(), "bv-mine-"));
    await cp(join(skillDir, "brand", "default"), mine, { recursive: true });
    const t = JSON.parse(readFileSync(join(mine, "tokens.json"), "utf8"));
    t.colors.accent = "#D4572B";
    t.chart.light.categorical[1] = "#D4572B";
    await writeFile(join(mine, "tokens.json"), JSON.stringify(t));
    const page = visualPage({ fonts: "embed" }, { dir: mine, from: "BRAND_VISUALS_BRAND" });
    expect(page).toContain("--point: #D4572B;");
    expect(page).toContain("--accent: #D4572B;");
  });

  test("stage copies tokens, logos and cards, and picks the look's grounds", async () => {
    const film = await mkdtemp(join(tmpdir(), "bv-film-"));
    const notes = stage(film, "bold");
    expect(existsSync(join(film, "assets", "tokens.css"))).toBe(true);
    expect(existsSync(join(film, "assets", "logos", "wordmark-light.svg"))).toBe(true);
    const title = readFileSync(join(film, "compositions", "title.html"), "utf8");
    expect(title).toContain('id="title-bg" class="accent"');
    expect(notes.at(-1)).toContain("Bold");
    const end = stage(film, "calm");
    expect(readFileSync(join(film, "compositions", "endcard.html"), "utf8")).toContain(
      'id="end-bg" class="gradient"',
    );
    expect(end).toBeArray();
  });
});

describe("import-pptx", () => {
  test("parseTheme reads and uppercases the scheme", async () => {
    const t = parseTheme(
      await Bun.file(join(fixture, "ppt/theme/theme1.xml")).text(),
    );
    expect(t).toMatchObject({
      dk1: "#1B2330",
      accent1: "#D4572B",
      accent2: "#2B5C6B",
      hlink: "#2F6FA3",
    });
  });

  test("themeFonts reads the heading and body faces", async () => {
    expect(
      themeFonts(await Bun.file(join(fixture, "ppt/theme/theme1.xml")).text()),
    ).toEqual({ major: "Sora", minor: "Karla" });
    expect(themeFonts("<a:majorFont><a:latin typeface=\"+mj-lt\"/></a:majorFont>")).toEqual({
      major: undefined,
      minor: undefined,
    });
  });

  test("countFonts orders by use", () => {
    expect(countFonts(['typeface="A" typeface="B" typeface="B"'])).toEqual([
      ["B", 2],
      ["A", 1],
    ]);
  });

  test("classifyMedia: a wide PNG is a background, a small one or an SVG a logo", () => {
    expect(classifyMedia("a.png", png(1920))).toBe("background");
    expect(classifyMedia("a.png", png(200))).toBe("logo");
    expect(classifyMedia("a.svg", Buffer.alloc(900_000))).toBe("logo");
  });

  test("importDeck derives a usable pack from a deck with no pack yet", async () => {
    const deck = await makeDeck();
    const pack = await mkdtemp(join(tmpdir(), "bv-pack-"));
    const out = join(pack, "extracted");
    const r = await importDeck(deck, pack, out);

    expect(await readdir(join(pack, "backgrounds"))).toEqual(["background-1.png"]);
    expect(await readdir(join(pack, "logos"))).toEqual(["logo-1.png"]);
    expect(await readdir(out)).toEqual(["s006-01.png", "s006-02.png"]);
    expect(r.extracted).toBe(2);

    const tokens = await Bun.file(join(pack, "tokens.json")).json();
    expect(tokens.theme.accent1).toBe("#D4572B");
    expect(tokens.fonts.headline).toBe("Sora");
    expect(tokens.fonts.body).toBe("Karla");
    expect(validateTokens(tokens)).toEqual([]);
    expect(tokens.looks.calm.titleCard).toBe("background-1");
    for (const m of ["light", "dark"])
      expect(checkMode(m, tokens.chart[m], tokens.chart.minContrast)).toEqual([]);

    expect(existsSync(join(pack, "tokens.css"))).toBe(true);
    expect(Array.isArray(await Bun.file(join(pack, "deck-pairs.json")).json())).toBe(true);
    expect(r.notes.some((n) => n.includes("rename the right ones"))).toBe(true);
  });

  test("a second import keeps the pack's chart palette and replaces the theme", async () => {
    const deck = await makeDeck();
    const pack = await mkdtemp(join(tmpdir(), "bv-pack-"));
    await importDeck(deck, pack);
    const first = await Bun.file(join(pack, "tokens.json")).json();
    first.chart.light.categorical[0] = "#112233";
    await writeFile(join(pack, "tokens.json"), JSON.stringify(first));
    await writeFile(
      join(deck, "ppt/theme/theme1.xml"),
      readFileSync(join(deck, "ppt/theme/theme1.xml"), "utf8").replace("d4572b", "c2185b"),
    );
    const r = await importDeck(deck, pack);
    const again = await Bun.file(join(pack, "tokens.json")).json();
    expect(again.chart.light.categorical[0]).toBe("#112233");
    expect(again.theme.accent1).toBe("#C2185B");
    expect(r.notes.some((n) => n.startsWith("theme accent1 changed"))).toBe(true);
  });
});
