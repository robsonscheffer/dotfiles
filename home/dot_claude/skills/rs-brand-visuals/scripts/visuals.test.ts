import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  writeFileSync,
  mkdirSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { configPath, init, resolveRoot } from "./lib/config.ts";
import { buildIndex } from "./lib/gallery.ts";
import {
  archive,
  create,
  find,
  load,
  restore,
  slugify,
  update,
} from "./lib/store.ts";

const script = join(import.meta.dir, "visuals.ts");
let home: string;
const saved = {
  HOME: process.env.HOME,
  DIR: process.env.BRAND_VISUALS_DIR,
};

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "gv-home-"));
  process.env.HOME = home;
  delete process.env.BRAND_VISUALS_DIR;
});
afterEach(() => {
  process.env.HOME = saved.HOME;
  if (saved.DIR === undefined) delete process.env.BRAND_VISUALS_DIR;
  else process.env.BRAND_VISUALS_DIR = saved.DIR;
});

describe("output folder", () => {
  test("defaults to ~/brand-visuals", () => {
    expect(resolveRoot()).toEqual({
      root: join(home, "brand-visuals"),
      from: "default",
    });
  });

  test("config.json beats the default, and ~ expands", () => {
    mkdirSync(join(home, ".config", "rs-brand-visuals"), {
      recursive: true,
    });
    writeFileSync(configPath(), JSON.stringify({ output_dir: "~/elsewhere" }));
    expect(resolveRoot().root).toBe(join(home, "elsewhere"));
  });

  test("BRAND_VISUALS_DIR beats config.json", () => {
    init("~/elsewhere");
    process.env.BRAND_VISUALS_DIR = join(home, "env");
    expect(resolveRoot()).toEqual({
      root: join(home, "env"),
      from: "BRAND_VISUALS_DIR",
    });
  });

  test("init merges and keeps unknown keys", () => {
    mkdirSync(join(home, ".config", "rs-brand-visuals"), {
      recursive: true,
    });
    writeFileSync(configPath(), JSON.stringify({ keep: 1 }));
    init("~/x");
    expect(JSON.parse(readFileSync(configPath(), "utf8"))).toEqual({
      keep: 1,
      output_dir: "~/x",
    });
  });
});

describe("visuals", () => {
  test("slugify", () => {
    expect(slugify("Weekly savers: with & without nudge!")).toBe(
      "weekly-savers-with-without-nudge",
    );
    expect(slugify("!!!")).toBe("untitled");
  });

  test("new makes a dated folder and an index line; same title gets -2", () => {
    const root = join(home, "out");
    const a = create(root, "visual", "Weekly savers", { mockup: true });
    const b = create(root, "visual", "Weekly savers");
    expect(a.id).toMatch(/^\d{4}-\d{2}-\d{2}\/visual-weekly-savers$/);
    expect(b.id).toBe(`${a.id}-2`);
    expect(existsSync(join(root, a.id, "visual.json"))).toBe(true);
    expect(load(root)).toHaveLength(2);
  });

  test("rejects unknown kinds", () => {
    expect(() => create(join(home, "out"), "deck", "x")).toThrow(
      "kind must be",
    );
    expect(() => create(join(home, "out"), "chart", "x")).toThrow(
      "kind must be",
    );
  });

  test("an old saved line with kind chart reads and filters as visual", () => {
    const root = join(home, "out");
    const v = create(root, "visual", "Old savers");
    const old = { ...v, kind: "chart" };
    writeFileSync(join(root, "visuals.jsonl"), `${JSON.stringify(old)}\n`);
    writeFileSync(join(root, v.id, "visual.json"), JSON.stringify(old));
    expect(load(root)[0].kind).toBe("visual");
    expect(find(load(root), [], "visual")).toHaveLength(1);
    expect(update(root, v.id, { status: "draft" }).kind).toBe("visual");
    expect(() => update(root, v.id, { status: "Done" as any })).toThrow(
      "status must be one of",
    );
  });

  test("restore puts back the status from before archive", () => {
    const root = join(home, "out");
    const v = create(root, "visual", "Draft one");
    archive(root, v);
    const [hidden] = load(root);
    expect(hidden.status).toBe("archived");
    expect(hidden.previous_status).toBe("draft");
    archive(root, hidden);
    expect(restore(root, load(root)[0]).status).toBe("draft");
    const old = update(root, v.id, { status: "archived" });
    expect(restore(root, { ...old, previous_status: undefined }).status).toBe(
      "done",
    );
  });

  test("update: later line wins, files stay inside the folder", () => {
    const root = join(home, "out");
    const v = create(root, "video", "QE film");
    expect(() => update(root, v.id, { status: "done" })).toThrow(
      "no file recorded",
    );
    expect(() => update(root, v.id, { files: ["film.mp4"] })).toThrow(
      "does not exist",
    );
    writeFileSync(join(root, v.id, "film.mp4"), "");
    update(root, v.id, { status: "done", files: ["film.mp4"], mockup: false });
    const [got] = load(root);
    expect(got.status).toBe("done");
    expect(got.files).toEqual(["film.mp4"]);
    expect(
      readFileSync(join(root, "visuals.jsonl"), "utf8").trim().split("\n"),
    ).toHaveLength(2);
    expect(() => update(root, v.id, { files: ["../../etc/passwd"] })).toThrow(
      "outside",
    );
  });

  test("a torn last line does not break load", () => {
    const root = join(home, "out");
    create(root, "card", "Intro");
    writeFileSync(
      join(root, "visuals.jsonl"),
      `${readFileSync(join(root, "visuals.jsonl"), "utf8")}{"id":`,
    );
    expect(load(root)).toHaveLength(1);
  });

  test("a torn update line is read back from the folder's visual.json", () => {
    const root = join(home, "out");
    const v = create(root, "card", "Outro");
    update(root, v.id, { status: "archived" });
    const index = readFileSync(join(root, "visuals.jsonl"), "utf8").trimEnd();
    writeFileSync(join(root, "visuals.jsonl"), index.slice(0, -20));
    expect(load(root).find((x) => x.id === v.id)?.status).toBe("archived");
  });

  test("find by words and kind", () => {
    const root = join(home, "out");
    create(root, "visual", "Weekly savers");
    create(root, "video", "Savers promo");
    expect(find(load(root), ["savers"])).toHaveLength(2);
    expect(find(load(root), ["savers"], "video").map((v) => v.title)).toEqual([
      "Savers promo",
    ]);
  });

  test("index.html lists every visual and escapes titles", async () => {
    const root = join(home, "out");
    create(root, "visual", "<b>bold</b> title");
    const html = readFileSync(await buildIndex(root), "utf8");
    expect(html).toContain("&lt;b&gt;bold&lt;/b&gt; title");
    expect(html).toContain("1 visuals in");
  });

  test("index.html hides archived visuals and says how many", async () => {
    const root = join(home, "out");
    create(root, "visual", "Kept");
    const gone = create(root, "visual", "Old test");
    update(root, gone.id, { status: "archived" });
    const html = readFileSync(await buildIndex(root), "utf8");
    expect(html).toContain("Kept");
    expect(html).not.toContain("Old test");
    expect(html).toContain("1 visuals in");
    expect(html).toContain("1 archived visual is hidden");
  });

  test("index.html plays a video and points to its HyperFrames project", async () => {
    const root = join(home, "out");
    const v = create(root, "video", "Savers promo", { mockup: true });
    const dir = join(root, v.id);
    for (const f of ["promo.mp4", "SPEC.md", "thumb.png"])
      writeFileSync(join(dir, f), "");
    mkdirSync(join(dir, "film"));
    writeFileSync(join(dir, "film", "hyperframes.json"), "{}");
    update(root, v.id, { files: ["promo.mp4", "SPEC.md", "film"] });
    const html = readFileSync(await buildIndex(root), "utf8");
    expect(html).toContain(
      `<video controls preload="none" src="${v.id}/promo.mp4"`,
    );
    expect(html).toContain(`poster="${v.id}/thumb.png"`);
    expect(html).toContain(`href="${v.id}/SPEC.md">spec</a>`);
    expect(html).toContain(
      `/rs-brand-visuals preview ${v.id}`,
    );
    expect(html).not.toContain("uppercase");
    expect(html.replace(/:root \{[^}]*\}/, "")).not.toMatch(/#[0-9A-Fa-f]{6}/);
  });
});

describe("cli", () => {
  const run = (...args: string[]) =>
    Bun.spawnSync(["bun", script, ...args], {
      env: { ...process.env, HOME: home, BRAND_VISUALS_NO_OPEN: "1" },
    });

  test("new prints the folder, open finds it by words", () => {
    const made = run("new", "visual", "Weekly", "savers")
      .stdout.toString()
      .trim();
    expect(made).toBe(
      join(
        home,
        "brand-visuals",
        made.split("brand-visuals/")[1],
      ),
    );
    expect(run("open", "weekly").stdout.toString().trim()).toBe(made);
  });

  test("open with no args opens the root and builds the gallery", () => {
    expect(run("open").stdout.toString().trim()).toBe(
      join(home, "brand-visuals"),
    );
    expect(
      existsSync(join(home, "brand-visuals", "index.html")),
    ).toBe(true);
  });

  test("a relative output folder in config can still be repaired", () => {
    mkdirSync(join(home, ".config", "rs-brand-visuals"), {
      recursive: true,
    });
    writeFileSync(configPath(), JSON.stringify({ output_dir: "rel/out" }));
    expect(run("list").exitCode).toBe(1);
    expect(run("where").stdout.toString()).toContain("is relative");
    expect(run("set", "output", "~/fixed").exitCode).toBe(0);
    expect(run("where").stdout.toString()).toContain(join(home, "fixed"));
    expect(run("init", "--output-dir", "rel/again").exitCode).toBe(0);
    expect(JSON.parse(readFileSync(configPath(), "utf8")).output_dir).toBe(
      join(process.cwd(), "rel/again"),
    );
  });

  test("a video needs videos on; settings lists video tools only then", () => {
    const off = run("new", "video", "Promo");
    expect(off.exitCode).toBe(1);
    expect(off.stderr.toString()).toContain("set video on");
    expect(run("settings").stdout.toString()).not.toContain("hyperframes skill");
    const on = run("set", "video", "on").stdout.toString();
    expect(on).toContain("Videos: on");
    expect(on).toContain("missing: the hyperframes skill");
    expect(run("new", "video", "Promo").exitCode).toBe(0);
  });

  test("open with no match exits 1", () => {
    expect(run("open", "nothing-here").exitCode).toBe(1);
  });

  test("an unknown flag is an error; a flag of another verb too", () => {
    const r = run("list", "--colour", "red");
    expect(r.exitCode).toBe(1);
    expect(r.stderr.toString()).toContain("--colour");
    expect(run("open", "--stop").exitCode).toBe(1);
    expect(run("setup", "--chart", "copy").exitCode).toBe(1);
  });
});

describe("snapshot", () => {
  test("image layout renders 1600x900 at 2x, page at 1x", async () => {
    const { chromeArgs } = await import("./snapshot.ts");
    const img = chromeArgs("a.html", "a.png", { image: true });
    expect(img).toContain("--window-size=1600,900");
    expect(img).toContain("--force-device-scale-factor=2");
    expect(img.at(-1)).toEndWith("a.html#export,image");
    const page = chromeArgs("a.html", "a.png");
    expect(page).toContain("--window-size=1000,1200");
    expect(page).toContain("--force-device-scale-factor=1");
    expect(page.at(-1)).toEndWith("a.html#export");
    const vid = chromeArgs("a.html", "a.png", { video: true });
    expect(vid).toContain("--window-size=1920,1080");
    expect(vid).toContain("--force-device-scale-factor=1");
    expect(vid.at(-1)).toEndWith("a.html#export,video");
    const studio = "http://localhost:3002/#project/film?t=13";
    expect(chromeArgs(studio, "a.png", { size: "1920x1080" }).at(-1)).toBe(
      studio,
    );
    expect(() => chromeArgs("a.html", "a.png", { size: "big" })).toThrow(
      "--size",
    );
  });
});
