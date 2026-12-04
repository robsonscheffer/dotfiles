import { describe, expect, test } from "bun:test";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  main,
  parseName,
  parsePr,
  renderSection,
  pngSize,
  sizeTableImages,
  spliceBody,
  type Size,
} from "../scripts/pr-images";

describe("parseName", () => {
  test("keeps underscores in the slug", () => {
    expect(parseName("01_before_login_page.png")).toEqual({
      file: "01_before_login_page.png",
      nn: "01",
      kind: "before",
      slug: "login_page",
    });
  });
  test("rejects loose names", () => {
    for (const f of [
      "shot.png",
      "12ab_only_x.png",
      "04_only_a b.png",
      "06_after_x.jpg",
    ])
      expect(parseName(f)).toBeNull();
  });
});

describe("renderSection", () => {
  test("labels each surface in NN order, side by side when narrow", () => {
    const { section, ignored } = renderSection([
      "02_after_menu.png",
      "01_after_login_page.png",
      "01_before_login_page.png",
      "03_only_new.png",
      "05_before_foo_after_bar.png",
      "shot.png",
    ]);
    expect(section).toBe(
      [
        "**login page**",
        "",
        "| Before | After |",
        "| - | - |",
        "| ![login page](./01_before_login_page.png) | ![login page](./01_after_login_page.png) |",
        "",
        "**menu**",
        "",
        "| Before | After |",
        "| - | - |",
        "|  | ![menu](./02_after_menu.png) |",
        "",
        "**new**",
        "",
        "![new](./03_only_new.png)",
        "",
        "**foo after bar**",
        "",
        "| Before | After |",
        "| - | - |",
        "| ![foo after bar](./05_before_foo_after_bar.png) |  |",
      ].join("\n"),
    );
    expect(ignored).toEqual(["shot.png"]);
  });
  test("stacks a surface when either shot is wide", () => {
    const sizes: Record<string, Size> = {
      "01_before_home.png": { width: 2560, height: 1600 },
      "01_after_home.png": { width: 2560, height: 1600 },
      "02_before_menu.png": { width: 780, height: 1688 },
      "02_after_menu.png": { width: 780, height: 1688 },
    };
    const { section } = renderSection(Object.keys(sizes), (f) => sizes[f]);
    expect(section).toBe(
      [
        "**home**",
        "",
        "_Before_",
        "",
        "![home](./01_before_home.png)",
        "",
        "_After_",
        "",
        "![home](./01_after_home.png)",
        "",
        "**menu**",
        "",
        "| Before | After |",
        "| - | - |",
        "| ![menu](./02_before_menu.png) | ![menu](./02_after_menu.png) |",
      ].join("\n"),
    );
  });
  test("no shots means no visual change", () => {
    expect(renderSection([]).section).toBe("_no UX/UI change_");
  });
});

describe("pngSize", () => {
  test("reads the IHDR size and rejects non-PNGs", () => {
    const dir = mkdtempSync(join(tmpdir(), "pr-images-size-"));
    const png = Buffer.alloc(24);
    png.write("\x89PNG\r\n\x1a\n", 0, "latin1");
    png.writeUInt32BE(13, 8);
    png.write("IHDR", 12, "latin1");
    png.writeUInt32BE(2560, 16);
    png.writeUInt32BE(1600, 20);
    writeFileSync(join(dir, "a.png"), png);
    writeFileSync(join(dir, "b.png"), "not a png");
    expect(pngSize(join(dir, "a.png"))).toEqual({ width: 2560, height: 1600 });
    expect(pngSize(join(dir, "b.png"))).toBeUndefined();
  });
});

describe("spliceBody", () => {
  const section =
    "| Before | After |\n| - | - |\n| ![a](./01_before_a.png) | ![a](./01_after_a.png) |";

  test("appends a section when there is none", () => {
    expect(spliceBody("Intro.", section)).toBe(
      `Intro.\n\n### Screenshot(s):\n\n${section}`,
    );
  });
  test("replaces an old section and keeps what follows", () => {
    const old =
      "Intro.\n\n### Screenshots:\n\n_no UX/UI change_\n\n![x](https://x/y.png)\n## Testing\nRan it.";
    expect(spliceBody(old, section)).toBe(
      `Intro.\n\n### Screenshot(s):\n\n${section}\n\n## Testing\nRan it.`,
    );
  });
  test("re-running replaces a labelled, stacked section", () => {
    const stacked =
      "**home**\n\n_Before_\n\n![home](./01_before_home.png)\n\n_After_\n\n![home](./01_after_home.png)";
    const once = spliceBody(
      "Intro.\n\n### Screenshot(s):\n\n" + stacked + "\n\n## Testing",
      section,
    );
    expect(once).toBe(
      `Intro.\n\n### Screenshot(s):\n\n${section}\n\n## Testing`,
    );
  });
  test("re-running replaces sized <img> rows", () => {
    const old =
      '### Screenshot(s):\n\n**menu**\n\n| Before | After |\n| - | - |\n| <img src="https://github.com/user-attachments/assets/a" alt="menu" width="300"> |  |\n\n## Testing';
    expect(spliceBody(old, section)).toBe(
      `### Screenshot(s):\n\n${section}\n\n## Testing`,
    );
  });
  test("re-running gives the same body", () => {
    const once = spliceBody("Intro.", section);
    expect(spliceBody(once, section)).toBe(once);
  });
});

describe("sizeTableImages", () => {
  const u = "https://github.com/user-attachments/assets/abc";
  test("sizes hosted table images in the section only", () => {
    const body = [
      "| other | table |",
      `| ![x](${u}1) | ![y](${u}2) |`,
      "### Screenshot(s):",
      "",
      "**home**",
      "",
      `![home](${u}3)`,
      "",
      "**menu**",
      "",
      "| Before | After |",
      "| - | - |",
      `| ![menu](${u}4) |  |`,
      "",
      "## Testing",
      `| ![z](${u}5) |`,
    ].join("\n");
    const out = sizeTableImages(body).split("\n");
    expect(out[1]).toBe(`| ![x](${u}1) | ![y](${u}2) |`);
    expect(out[6]).toBe(`![home](${u}3)`);
    expect(out[12]).toBe(`| <img src="${u}4" alt="menu" width="300"> |  |`);
    expect(out[15]).toBe(`| ![z](${u}5) |`);
  });
  test("leaves local refs alone and is idempotent", () => {
    const body = "### Screenshot(s):\n\n| ![a](./01_before_a.png) |";
    expect(sizeTableImages(body)).toBe(body);
    const sized = sizeTableImages(`### Screenshot(s):\n\n| ![a](${u}) |`);
    expect(sizeTableImages(sized)).toBe(sized);
  });
});

describe("parsePr", () => {
  test("takes the repo from a URL", () => {
    expect(parsePr("https://github.com/acme/app/pull/42")).toEqual({
      pr: "42",
      repo: "acme/app",
    });
  });
  test("keeps a number and the given repo", () => {
    expect(parsePr("42", "acme/app")).toEqual({ pr: "42", repo: "acme/app" });
  });
});

describe("main", () => {
  test("usage error exits 64", () => {
    expect(main([])).toBe(64);
    expect(main(["attach", "dir", "1", "--repo"])).toBe(64);
  });
  test("table on a missing dir exits 64", () => {
    expect(main(["table", "/nonexistent/pr-images"])).toBe(64);
  });
  test("table on a real dir exits 0", () => {
    const dir = mkdtempSync(join(tmpdir(), "pr-images-test-"));
    writeFileSync(join(dir, "01_only_x.png"), "");
    expect(main(["table", dir])).toBe(0);
  });
});
