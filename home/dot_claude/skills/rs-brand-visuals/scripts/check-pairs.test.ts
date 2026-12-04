import { describe, expect, test } from "bun:test";
import { existsSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { visualPage } from "./lib/brand.ts";
import { checkPage, classify, isLarge, same } from "./check-pairs.ts";
import {
  backgroundOf,
  fillOf,
  readColor,
  slideRuns,
  themeMap,
} from "./deck-pairs.ts";

const deck = [
  {
    text: "#FEFEFE",
    bg: "#0F1A2E",
    slides: [4],
    minPx: 24,
    maxPx: 160,
    bold: true,
    contrast: 17.1,
  },
  {
    text: "#FEFEFE",
    bg: "#C2410C",
    slides: [1],
    minPx: 29,
    maxPx: 226,
    bold: true,
    contrast: 5.2,
  },
];
const d = (text: string, bg: string, px = 16, weight = 400) => ({
  text,
  bg,
  px,
  weight,
  where: ["x"],
});

describe("classify", () => {
  test("a deck pair passes; near-identical colors count as the same", () => {
    expect(same("#F5F6F8", "#F7F7F9")).toBe(true);
    expect(same("#D5D9E0", "#FEFEFE")).toBe(false);
    expect(classify(d("#FEFEFE", "#0F1A2E"), deck)).toBeNull();
  });

  test("a pair the deck never uses fails and names what the deck uses", () => {
    expect(classify(d("#D5D9E0", "#0F1A2E"), deck)).toBe(
      "the deck never sets #D5D9E0 on #0F1A2E; it uses #FEFEFE",
    );
    expect(classify(d("#14181F", "#9C6AD8"), deck)).toBe(
      "the deck never sets text on #9C6AD8",
    );
  });

  test("without deck pairs, only contrast is checked", () => {
    expect(classify(d("#14181F", "#9C6AD8"), null)).toBeNull();
    expect(classify(d("#D5D9E0", "#F5F6F8"), null)).toMatch(/^contrast 1\.\d+ < 4\.5/);
  });

  test("a deck pair still needs contrast for its size; tokens can allow an exception", () => {
    expect(isLarge(19, 700)).toBe(true);
    expect(isLarge(19, 600)).toBe(false);
    expect(classify(d("#FEFEFE", "#C2410C", 14, 600), [
      { ...deck[1], bg: "#E0A187" },
    ].concat(deck) as any)).toBeNull();
    expect(classify(d("#FEFEFE", "#E0A187", 14, 600), [
      { ...deck[1], bg: "#E0A187" },
    ] as any)).toMatch(/^contrast 2\.\d+ < 4\.5/);
    expect(classify(d("#FEFEFE", "#E0A187", 24), [
      { ...deck[1], bg: "#E0A187" },
    ] as any)).toMatch(/^contrast 2\.\d+ < 3/);
    expect(
      classify(d("#274472", "#E6EEFA"), deck, [
        { text: "#274472", bg: "#E6EEFA" },
      ]),
    ).toBeNull();
  });
});

describe("deck pairs", () => {
  const theme = themeMap(
    `<a:clrScheme name="x"><a:dk1><a:srgbClr val="1B2330"/></a:dk1><a:lt1><a:srgbClr val="FEFEFE"/></a:lt1><a:accent5><a:srgbClr val="0F1A2E"/></a:accent5></a:clrScheme>`,
    `<p:clrMap bg1="lt1" tx1="dk1"/>`,
  );
  test("theme names resolve through the master's clrMap, with lumMod", () => {
    expect(theme.tx1).toBe("#1B2330");
    expect(readColor(`<a:schemeClr val="accent5"/>`, theme)).toBe("#0F1A2E");
    expect(
      readColor(
        `<a:schemeClr val="lt1"><a:lumMod val="50000"/></a:schemeClr>`,
        theme,
      ),
    ).toBe("#7F7F7F");
  });

  test("a gradient shape fill reads as gradient, not as no fill", () => {
    const grad = `<a:gradFill><a:gsLst><a:gs pos="0"><a:srgbClr val="D4572B"/></a:gs></a:gsLst></a:gradFill>`;
    expect(fillOf(grad, theme)).toBe("gradient");
    expect(
      fillOf(
        `${grad}<a:ln><a:solidFill><a:srgbClr val="000001"/></a:solidFill></a:ln>`,
        theme,
      ),
    ).toBe("gradient");
    expect(
      fillOf(`<a:solidFill><a:srgbClr val="D4572B"/></a:solidFill>`, theme),
    ).toBe("#D4572B");
  });

  test("text takes its shape's fill, else the filled shape under it, else the slide", () => {
    const sp = (x: number, fill: string, text = "") =>
      `<p:sp><p:spPr><a:xfrm><a:off x="${x}" y="0"/><a:ext cx="1000000" cy="1000000"/></a:xfrm>${fill}</p:spPr>${
        text
          ? `<p:txBody><a:p><a:r><a:rPr sz="2400" b="1"><a:solidFill><a:schemeClr val="lt1"/></a:solidFill></a:rPr><a:t>${text}</a:t></a:r></a:p></p:txBody>`
          : ""
      }</p:sp>`;
    const xml = `<p:bg><p:bgPr><a:solidFill><a:schemeClr val="accent5"/></a:solidFill></p:bgPr></p:bg>${sp(0, `<a:solidFill><a:srgbClr val="D4572B"/></a:solidFill>`)}${sp(0, "", "on accent")}${sp(5000000, "", "on the slide")}`;
    const bg = backgroundOf(xml, theme, () => "")!;
    const none = { color: null, sz: null, b: false };
    const runs = slideRuns(7, xml, {
      theme,
      background: bg,
      layout: new Map(),
      master: new Map(),
      masterText: { title: none, body: none, other: none },
      media: () => "",
    });
    expect(runs).toEqual([
      { slide: 7, text: "#FEFEFE", bg: "#D4572B", px: 64, bold: true },
      { slide: 7, text: "#FEFEFE", bg: "#0F1A2E", px: 64, bold: true },
    ]);
  });
});

const chrome = [
  process.env.CHROME_PATH ?? "",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
].some((p) => p && existsSync(p));

// CI has no Chrome, so there this check cannot run; say so instead of passing quietly.
// The skill runs check-pairs before every handoff, where Chrome is present.
if (!chrome)
  console.warn(
    "WARNING: Chrome not found, so the contrast check of the visual page did NOT run.",
  );
test.skipIf(!chrome)(
  "the visual page built from the brand pack is readable in every look and layout",
  () => {
    const page = join(mkdtempSync(join(tmpdir(), "bv-pairs-")), "visual.html");
    writeFileSync(page, visualPage({ fonts: "embed" }));
    expect(checkPage(page)).toEqual([]);
  },
  120_000,
);
