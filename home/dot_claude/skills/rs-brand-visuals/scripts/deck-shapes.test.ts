import { describe, expect, test } from "bun:test";
import {
  emuToPx,
  groupXform,
  kid,
  parseFill,
  parseTheme,
  parseXml,
  resolveColor,
  szToPx,
} from "./deck-shapes";

const NS = 'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"';
const theme = parseTheme(
  `<a:theme ${NS}><a:themeElements><a:clrScheme name="t">` +
    `<a:dk1><a:srgbClr val="1B2330"/></a:dk1><a:lt1><a:srgbClr val="FEFEFE"/></a:lt1>` +
    `<a:dk2><a:srgbClr val="F4F1EA"/></a:dk2><a:accent1><a:srgbClr val="D4572B"/></a:accent1>` +
    `</a:clrScheme></a:themeElements></a:theme>`,
);
const first = (xml: string) => parseXml(xml).children[0];

describe("units", () => {
  test("EMU to px on a 9144000 EMU wide slide", () => {
    expect(emuToPx(9144000, 9144000)).toBe(1920);
    expect(emuToPx(4762.5, 9144000)).toBe(1);
    expect(emuToPx(5143500, 9144000)).toBe(1080);
  });
  test("EMU to px on a 12192000 EMU wide slide", () => {
    expect(emuToPx(6350, 12192000)).toBe(1);
  });
  test("font size: 66pt is 176px, 24pt is 64px", () => {
    expect(szToPx(6600, 9144000)).toBe(176);
    expect(szToPx(2400, 9144000)).toBe(64);
  });
});

describe("theme colors", () => {
  test("parses the color scheme", () => {
    expect(theme).toMatchObject({
      dk1: "#1B2330",
      dk2: "#F4F1EA",
      accent1: "#D4572B",
    });
  });
  test("schemeClr resolves through the clrMap", () => {
    const n = first(`<a:schemeClr ${NS} val="bg2"/>`);
    expect(resolveColor(n, theme, { bg2: "dk2" })).toEqual({
      hex: "#F4F1EA",
      theme: "bg2",
    });
    expect(
      resolveColor(first(`<a:schemeClr val="accent1"/>`), theme)?.hex,
    ).toBe("#D4572B");
  });
  test("srgbClr with alpha and lumMod", () => {
    expect(
      resolveColor(
        first(`<a:srgbClr val="2B5C6B"><a:alpha val="50000"/></a:srgbClr>`),
        theme,
      ),
    ).toEqual({
      hex: "#2B5C6B",
      alpha: 0.5,
    });
    expect(
      resolveColor(
        first(`<a:srgbClr val="FEFEFE"><a:lumMod val="50000"/></a:srgbClr>`),
        theme,
      )?.hex,
    ).toBe("#7F7F7F");
  });
});

describe("fills", () => {
  test("gradient stops, positions and angle", () => {
    const spPr = first(
      `<p:spPr><a:gradFill><a:gsLst>` +
        `<a:gs pos="0"><a:srgbClr val="E6EEFA"/></a:gs>` +
        `<a:gs pos="66000"><a:schemeClr val="accent1"/></a:gs>` +
        `<a:gs pos="100000"><a:srgbClr val="2E8B57"/></a:gs>` +
        `</a:gsLst><a:lin ang="2700000" scaled="0"/></a:gradFill></p:spPr>`,
    );
    expect(parseFill(spPr, theme)).toEqual({
      type: "gradient",
      angle: 45,
      stops: [
        { pos: 0, color: { hex: "#E6EEFA" } },
        { pos: 66, color: { hex: "#D4572B", theme: "accent1" } },
        { pos: 100, color: { hex: "#2E8B57" } },
      ],
    });
  });
  test("solid, none and image", () => {
    expect(
      parseFill(
        first(
          `<p:spPr><a:solidFill><a:schemeClr val="dk1"/></a:solidFill></p:spPr>`,
        ),
        theme,
      ),
    ).toEqual({
      type: "solid",
      color: { hex: "#1B2330", theme: "dk1" },
    });
    expect(parseFill(first(`<p:spPr><a:noFill/></p:spPr>`), theme)).toEqual({
      type: "none",
    });
    const bg = first(
      `<p:bgPr><a:blipFill><a:blip r:embed="rId2"/></a:blipFill></p:bgPr>`,
    );
    expect(
      parseFill(bg, theme, undefined, { rId2: "../media/image1.png" }),
    ).toEqual({ type: "image", target: "../media/image1.png" });
  });
});

describe("groups", () => {
  test("maps child space into the slide", () => {
    const xfrm = kid(
      first(
        `<p:grpSpPr><a:xfrm><a:off x="100" y="100"/><a:ext cx="200" cy="200"/><a:chOff x="0" y="0"/><a:chExt cx="100" cy="100"/></a:xfrm></p:grpSpPr>`,
      ),
      "a:xfrm",
    );
    const xf = groupXform(xfrm, (x, y, w, h) => [x, y, w, h]);
    expect(xf(50, 10, 10, 10)).toEqual([200, 120, 20, 20]);
  });
});
