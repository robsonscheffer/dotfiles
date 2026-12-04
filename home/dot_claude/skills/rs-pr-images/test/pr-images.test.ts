import { describe, expect, test } from "bun:test";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  main,
  parseName,
  parsePr,
  renderSection,
  spliceBody,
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
  test("pairs by NN and slug, lists _only_ first, keeps unpaired rows", () => {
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
        "![new](./03_only_new.png)",
        "",
        "| Before | After |",
        "| - | - |",
        "| ![login page](./01_before_login_page.png) | ![login page](./01_after_login_page.png) |",
        "|  | ![menu](./02_after_menu.png) |",
        "| ![foo after bar](./05_before_foo_after_bar.png) |  |",
      ].join("\n"),
    );
    expect(ignored).toEqual(["shot.png"]);
  });
  test("no shots means no visual change", () => {
    expect(renderSection([]).section).toBe("_no UX/UI change_");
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
  test("re-running gives the same body", () => {
    const once = spliceBody("Intro.", section);
    expect(spliceBody(once, section)).toBe(once);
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
