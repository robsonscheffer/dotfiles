import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import {
  mkdtempSync,
  readFileSync,
  writeFileSync,
  mkdirSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { configPath, resolveRoot } from "./lib/config.ts";
import { finish } from "./lib/finish.ts";
import { buildLooks, looksHtml } from "./lib/looks.ts";
import {
  defaults,
  addLearning,
  forgetLearning,
  listLearnings,
  readLearnings,
  describe as words,
  readSettings,
  saveSetup,
  setSetting,
  tokens,
} from "./lib/settings.ts";
import { create, update } from "./lib/store.ts";
import {
  GROUNDS,
  backgroundFiles,
  backgroundName,
  lookNames,
} from "./lib/brand.ts";

let home: string;
const saved = {
  HOME: process.env.HOME,
  NO: process.env.BRAND_VISUALS_NO_OPEN,
};
beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "gv-set-"));
  process.env.HOME = home;
  process.env.BRAND_VISUALS_NO_OPEN = "1";
});
afterEach(() => {
  process.env.HOME = saved.HOME;
  if (saved.NO === undefined) delete process.env.BRAND_VISUALS_NO_OPEN;
  else process.env.BRAND_VISUALS_NO_OPEN = saved.NO;
});

describe("settings", () => {
  test("before setup: defaults, and setup is needed", () => {
    expect(readSettings()).toEqual({ settings: defaults(), setupDone: false });
  });

  test("a relative output folder is saved absolute, so the cwd does not move it", () => {
    setSetting("output", "rel/out");
    const saved = JSON.parse(readFileSync(configPath(), "utf8")).output_dir;
    expect(saved).toBe(join(process.cwd(), "rel/out"));
    writeFileSync(configPath(), JSON.stringify({ output_dir: "rel/out" }));
    expect(() => resolveRoot()).toThrow("is relative");
    process.env.BRAND_VISUALS_DIR = "rel/env";
    expect(() => resolveRoot()).toThrow("is relative");
    delete process.env.BRAND_VISUALS_DIR;
  });

  test("setup saves the answers, marks it done, keeps output_dir", () => {
    setSetting("output", "~/elsewhere");
    saveSetup({ look: "deep", review: "render", ready: "copy,folder" });
    const cfg = JSON.parse(readFileSync(configPath(), "utf8"));
    expect(cfg.output_dir).toBe("~/elsewhere");
    expect(cfg.setup).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(readSettings()).toEqual({
      settings: {
        look: "deep",
        review: "render",
        ready: ["copy", "folder"],
        story: "ask",
        video: "off",
      },
      setupDone: true,
    });
  });

  test("videos are off until setup or set turns them on", () => {
    expect(readSettings().settings.video).toBe("off");
    expect(words(defaults(), tokens())).toContain(
      "Videos: off (to turn them on: /rs-brand-visuals set video on)",
    );
    saveSetup({ look: "calm", video: "on" });
    expect(readSettings().settings.video).toBe("on");
    setSetting("video", "off");
    expect(readSettings().settings.video).toBe("off");
    expect(() => setSetting("video", "maybe")).toThrow("on, off");
  });

  test("set rejects unknown keys and values; ready none is empty", () => {
    expect(() => setSetting("look", "purple")).toThrow(
      "calm, deep, bold, soft",
    );
    expect(() => setSetting("color", "x")).toThrow("unknown setting");
    expect(() => setSetting("ready", "copy,print")).toThrow("not print");
    expect(() => setSetting("chart", "none")).toThrow("unknown setting");
    setSetting("ready", "none");
    expect(readSettings().settings.ready).toEqual([]);
  });

  test("a hand-edited bad value falls back to the default", () => {
    mkdirSync(join(configPath(), ".."), { recursive: true });
    writeFileSync(
      configPath(),
      JSON.stringify({ look: "neon", review: "preview" }),
    );
    expect(readSettings().settings.look).toBe("calm");
  });

  test("the summary shows skill commands in words, never scripts", () => {
    const text = words({ ...defaults(), story: "one-number" }, tokens());
    expect(text).toContain("Look: Calm");
    expect(text).toContain("one number travels");
    expect(text).toContain("/rs-brand-visuals set look");
    expect(text).not.toMatch(/\.ts\b|\bbun /);
  });
});

describe("learnings", () => {
  test("one line each, no repeats, newest 20, numbered, forgettable", () => {
    expect(listLearnings()).toBe("Learned from past runs: nothing yet");
    addLearning("Keep scratch frames in snaps/;\n  never rm");
    addLearning("keep scratch frames in snaps/; never rm");
    expect(readLearnings()).toEqual([
      "keep scratch frames in snaps/; never rm",
    ]);
    expect(() => addLearning("x".repeat(161))).toThrow("one line of 160");
    expect(() => addLearning("  ")).toThrow("needs text");
    for (let i = 0; i < 25; i++) addLearning(`rule ${i}`);
    expect(readLearnings()).toHaveLength(20);
    expect(readLearnings()[0]).toBe("rule 5");
    forgetLearning(1);
    expect(listLearnings()).toContain("  1. rule 6");
    expect(() => forgetLearning(99)).toThrow("no learning 99");
    setSetting("look", "deep");
    expect(readLearnings()).toHaveLength(19);
  });
});

describe("finish", () => {
  test("does the chosen ready steps; a video copies its MP4 as a file", async () => {
    const root = join(home, "out");
    const c = create(root, "visual", "Savers");
    for (const f of ["visual.html", "savers.png"])
      writeFileSync(join(root, c.id, f), "");
    const chart = update(root, c.id, { files: ["visual.html", "savers.png"] });
    const all = { ...defaults(), ready: ["copy", "browser", "folder"] };
    expect(await finish(join(root, c.id), chart, all)).toEqual([
      "would copy savers.png",
      "opened visual.html",
      "opened the folder",
    ]);
    const v = create(root, "video", "Promo");
    expect(await finish(join(root, v.id), v, all)).toEqual([
      "no MP4 to copy; render the film first",
      "opened the folder",
    ]);
    writeFileSync(join(root, v.id, "promo.mp4"), "");
    const film = update(root, v.id, { files: ["promo.mp4"] });
    expect(await finish(join(root, v.id), film, all)).toEqual([
      "would copy promo.mp4",
      "opened the folder",
    ]);
    expect(
      await finish(join(root, c.id), chart, { ...defaults(), ready: [] }),
    ).toEqual([]);
  });
});

describe("looks", () => {
  test("every look uses colors, tiles and card grounds the brand pack has", () => {
    const t = tokens();
    const colors = new Set(
      [...Object.values(t.colors), ...Object.values(t.tints)]
        .filter((c) => typeof c === "string" && c.startsWith("#"))
        .map((c) => String(c).toUpperCase()),
    );
    const grounds = [...Object.keys(GROUNDS), ...backgroundFiles().map(backgroundName)];
    for (const name of lookNames(t)) {
      const l = t.looks[name];
      expect(colors.has(l.ground.toUpperCase())).toBe(true);
      expect(t.chart[l.chart]).toBeDefined();
      for (const tile of l.tiles) expect(t.tiles[tile]).toBeDefined();
      for (const card of [l.titleCard, l.endCard])
        expect(grounds).toContain(card);
    }
  });

  test("the looks page shows each look with its sample visual and set command", async () => {
    const page = await buildLooks(join(home, "out"));
    const html = readFileSync(page, "utf8");
    for (const name of lookNames(tokens())) {
      expect(html).toContain(`#export,image,look-${name}`);
      expect(html).toContain(`set look ${name}`);
    }
    expect(html).not.toMatch(/\.ts\b|\bbun /);
    // The :root block declares the variables; nothing else in the page types a color.
    expect(html.replace(/:root \{[^}]*\}/, "")).not.toMatch(/#[0-9A-Fa-f]{6}\b/);
    const chart = readFileSync(
      join(home, "out/looks/sample-visual.html"),
      "utf8",
    );
    expect(chart).not.toContain("BRAND-CSS");
    expect(chart).not.toContain("BRAND-JSON");
    expect(chart).toContain("--point:");
    expect(looksHtml(tokens(), "/x.html")).toContain("recommended");
  });
});
