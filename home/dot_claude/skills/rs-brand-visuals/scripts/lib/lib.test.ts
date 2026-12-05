import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { configPath, writeConfig } from "./config.ts";
import { fontFaceCss, resolvePack } from "./brand.ts";
import { esc, fileUrl, html, raw, renderPage } from "./html.ts";
import { ManyMatches, create, pick } from "./store.ts";
import { clipArgs } from "./sys.ts";
import { hyperframesSkill, missing } from "./requirements.ts";
import { finish, previewHandoff, readyHandoff } from "./finish.ts";

let home: string;
const saved = process.env.HOME;
beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "gv-lib-"));
  process.env.HOME = home;
});
afterEach(() => {
  process.env.HOME = saved;
});

describe("html", () => {
  test("fileUrl round-trips a path with # and spaces", () => {
    const p = "/tmp/a dir/#1 chart?.html";
    const u = fileUrl(p);
    expect(u).toStartWith("file:///tmp/a%20dir/%231");
    expect(fileURLToPath(u)).toBe(p);
  });

  test("html escapes values, keeps raw and nested html, drops empty ones", () => {
    const inner = html`<b>${"<i>"}</b>`;
    // prettier-ignore
    const out = html`<p title="${'"x"'}">${inner}${raw("<br>")}${["a&", html`<u>b</u>`]}${undefined}${false}${0}</p>`;
    expect(out.value).toBe(
      '<p title="&quot;x&quot;"><b>&lt;i&gt;</b><br>a&amp;<u>b</u>0</p>',
    );
    expect(esc("<&>")).toBe("&lt;&amp;&gt;");
  });
});

describe("pages", () => {
  test("renderPage fills every slot and escapes strings", () => {
    expect(
      renderPage("<h1>{{a}}</h1>{{b}}{{a}}", { a: "<x>", b: raw("<i>") }),
    ).toBe("<h1>&lt;x&gt;</h1><i>&lt;x&gt;");
  });

  test("renderPage throws on a missing or an unknown slot", () => {
    expect(() => renderPage("{{a}}{{b}}", { a: "" })).toThrow("{{b}}");
    expect(() => renderPage("{{a}}", { a: "", c: "" })).toThrow("c");
  });
});

describe("fonts", () => {
  test("the bundled pack uses system fonts, so every mode prints nothing", () => {
    for (const mode of ["embed", "relative", "sibling", "file"] as const)
      expect(fontFaceCss({ mode })).toBe("");
  });

  test("a pack with font files gets one rule per face, in each mode", () => {
    const dir = mkdtempSync(join(tmpdir(), "bv-fonts-"));
    mkdirSync(join(dir, "fonts"));
    writeFileSync(join(dir, "fonts", "head.woff2"), "wOF2");
    const t = JSON.parse(
      readFileSync(join(resolvePack().dir, "tokens.json"), "utf8"),
    );
    t.fonts.faces = [{ family: "Head", file: "fonts/head.woff2", weight: "400" }];
    writeFileSync(join(dir, "tokens.json"), JSON.stringify(t));
    const pack = { dir, from: "BRAND_VISUALS_BRAND" as const };
    expect(fontFaceCss({ mode: "embed" }, pack)).toContain(
      'url("data:font/woff2;base64,',
    );
    expect(fontFaceCss({ mode: "relative" }, pack)).toContain(
      'url("assets/fonts/head.woff2")',
    );
    expect(fontFaceCss({ mode: "sibling" }, pack)).toContain(
      'url("fonts/head.woff2")',
    );
    expect(fontFaceCss({ mode: "file" }, pack)).toContain(
      fileUrl(join(dir, "fonts/head.woff2")),
    );
    expect(fontFaceCss({ mode: "file" }, pack)).toContain('font-family: "Head"');
  });

  test("a font file that is listed but missing is an error", () => {
    const dir = mkdtempSync(join(tmpdir(), "bv-fonts-"));
    const t = JSON.parse(
      readFileSync(join(resolvePack().dir, "tokens.json"), "utf8"),
    );
    t.fonts.faces = [{ family: "Head", file: "fonts/none.woff2" }];
    writeFileSync(join(dir, "tokens.json"), JSON.stringify(t));
    expect(() =>
      fontFaceCss({ mode: "embed" }, { dir, from: "BRAND_VISUALS_BRAND" }),
    ).toThrow("is missing");
  });
});

describe("config", () => {
  test("writeConfig leaves no temp file behind", () => {
    writeConfig({ look: "deep" });
    expect(readdirSync(dirname(configPath()))).toEqual(["config.json"]);
  });
});

describe("store", () => {
  test("pick throws ManyMatches with the matches", () => {
    const root = join(home, "out");
    create(root, "visual", "Savers one");
    create(root, "visual", "Savers two");
    let err: unknown;
    try {
      pick(root, ["savers"]);
    } catch (e) {
      err = e;
    }
    expect(err).toBeInstanceOf(ManyMatches);
    expect((err as ManyMatches).matches).toHaveLength(2);
    expect(pick(root, ["two"]).title).toBe("Savers two");
  });
});

describe("sys", () => {
  test("osascript gets the path as an argument, not inside the script", () => {
    const file = '/tmp/a "b".png';
    const args = clipArgs(file, "set the clipboard to (item 1 of argv)");
    expect(args.at(-1)).toBe(file);
    expect(args.slice(0, -1).join(" ")).not.toContain('a "b"');
  });
});

describe("handoffs", () => {
  const v = {
    id: "2026-11-18/video-reel",
    kind: "video",
    title: "Test fest reel",
    files: ["reel.mp4", "SPEC.md"],
  };
  test("preview and finish each print exactly three lines for the user", () => {
    const p = previewHandoff(
      "Test fest reel",
      "http://localhost:3004/#project/film",
    );
    expect(p).toHaveLength(3);
    expect(p[0]).toContain("http://localhost:3004/#project/film");
    expect(p[1]).toContain("Master");
    const r = readyHandoff(
      "/out/x",
      v,
      ["would copy reel.mp4", "opened the folder"],
      "/cmd",
    );
    expect(r).toEqual([
      "Test fest reel is ready: /out/x/reel.mp4",
      "It's on your clipboard: paste it into Slack. Its folder is open.",
      "See it with your other visuals: /cmd open --gallery",
    ]);
    expect(readyHandoff("/out/x", v, [], "/cmd")[1]).toBe(
      "Nothing else was set to happen when it's ready.",
    );
  });

  test("copy never hands over the gallery thumbnail as the Slack image", async () => {
    process.env.BRAND_VISUALS_NO_OPEN = "1";
    const card = { ...v, kind: "visual", files: ["thumb.png", "visual.html"] };
    const done = await finish(
      "/out/x",
      card as any,
      { ready: ["copy"] } as any,
    );
    delete process.env.BRAND_VISUALS_NO_OPEN;
    expect(done).toEqual(["no PNG to copy; make the Slack image first"]);
  });
});

describe("requirements", () => {
  test("names each missing tool with what it is for and how to get it", () => {
    const needs = [
      { tool: "here", for: "a", install: "x", found: () => true },
      {
        tool: "gone",
        for: "videos",
        install: "brew install gone",
        found: () => false,
      },
    ];
    expect(missing(needs)).toEqual([
      "missing: gone, for videos: brew install gone",
    ]);
  });

  test("tools only videos use are skipped while videos are off", () => {
    const needs = [
      { tool: "chrome", for: "PNGs", install: "x", found: () => false },
      {
        tool: "hyperframes",
        for: "videos",
        install: "y",
        found: () => false,
        video: true,
      },
    ];
    expect(missing(needs, { video: false })).toEqual([
      "missing: chrome, for PNGs: x",
    ]);
    expect(missing(needs, { video: true })).toHaveLength(2);
  });

  test("the hyperframes skill is found in ~/.claude/skills or ~/.agents/skills", () => {
    const saved = process.env.HOME;
    const home = mkdtempSync(join(tmpdir(), "gv-hf-"));
    process.env.HOME = home;
    try {
      expect(hyperframesSkill()).toBe(false);
      mkdirSync(join(home, ".agents", "skills", "hyperframes"), { recursive: true });
      writeFileSync(join(home, ".agents", "skills", "hyperframes", "SKILL.md"), "x");
      expect(hyperframesSkill()).toBe(true);
    } finally {
      process.env.HOME = saved;
    }
  });
});
