import { describe, expect, test } from "bun:test";
import { checkData, readData } from "./check-data.ts";
import { visualPage } from "./lib/brand.ts";

const template = visualPage({ fonts: "embed" });
const filled = () => ({
  ...readData(template),
  eyebrow: "Brand · Growth",
  title: "Signups grew after the change.",
  source: "Orders dashboard, Oct 1 to Oct 28",
});

describe("check-data", () => {
  test("reads the template's DATA block, comments and all", () => {
    const d = readData(template);
    expect(d.chart.type).toBe("columns");
    expect(d.chart.series.map((s: any) => s.role)).toEqual([
      "context",
      "point",
    ]);
  });

  test("the unfilled template fails only on its placeholder text", () => {
    expect(checkData(readData(template))).toEqual([
      "the template's placeholder text is still there",
    ]);
  });

  test("a filled-in visual passes", () => {
    expect(checkData(filled())).toEqual([]);
  });

  test("catches the mistakes the template comments warn about", () => {
    const d = filled();
    d.look = "night";
    d.chart.series = [
      { name: "A", role: "point" },
      { name: "B", role: "point" },
    ];
    d.chart.rows[0].values = [1];
    d.stats[0].tint = "orange";
    d.chart.share = true;
    expect(checkData(d)).toEqual([
      "look must be one of calm, deep, bold, soft",
      "stat 1 tint must be base, sky, sand, rose, accent",
      'use role "point" (the accent) once at most',
      'row "Week 1" needs 2 numbers, one per series',
      "share works with bars only",
    ]);
  });

  test("a tile name from the pack is a valid tint", () => {
    const d = filled();
    d.stats[0].tint = "sand";
    expect(checkData(d)).toEqual([]);
  });

  test("rejects a second series on bars, which would not be drawn", () => {
    const d = filled();
    d.chart.type = "bars";
    expect(checkData(d)).toEqual(["bars draw one series; use columns for two"]);
  });

  test("rejects more bars than the image frame can fit", () => {
    const d = filled();
    d.chart.type = "bars";
    d.chart.series = [{ name: "Signups", role: "point" }];
    const rows = (n: number) =>
      Array.from({ length: n }, (_, i) => ({ label: `C${i}`, values: [i] }));
    d.chart.rows = rows(14);
    expect(checkData(d)).toEqual([]);
    d.chart.rows = rows(15);
    expect(checkData(d)).toEqual([
      'bars fit 14 rows at most; keep the top 13 and group the rest as "Other"',
    ]);
  });

  test("rejects a negative value, which would draw no bar", () => {
    const d = filled();
    d.chart.rows[0].values = [-3, 4];
    expect(checkData(d)).toEqual([
      'row "Week 1" has a negative value; the visual draws 0 and up only',
    ]);
  });
});
