#!/usr/bin/env bun
/**
 * Checks the chart palettes in the active brand pack's tokens.json (light, and any dark mode),
 * or a palette you pass in.
 *
 *   bun scripts/check-palette.ts                  check the pack
 *   bun scripts/check-palette.ts '#F5F6F8' '#1F5FBF' '#C2410C'
 *                                                  first color is the background
 *
 * Rules: every categorical color reaches minContrast against its background
 * (WCAG 1.4.11, 3:1 for graphics), and sequential ramps get steadily further
 * from the background. Exits 1 on any failure.
 */
import { contrast } from "./contrast.ts";
import { chartModes, readTokens } from "./lib/brand.ts";

type Mode = {
  background: string;
  text: string;
  categorical: string[];
  sequential: string[];
};

export type Finding = { mode: string; color: string; problem: string };

export function checkMode(name: string, mode: Mode, min: number): Finding[] {
  const out: Finding[] = [];
  const bg = mode.background;
  if (contrast(mode.text, bg) < 4.5) {
    out.push({
      mode: name,
      color: mode.text,
      problem: `text contrast ${contrast(mode.text, bg).toFixed(2)} < 4.5`,
    });
  }
  for (const c of mode.categorical) {
    const r = contrast(c, bg);
    if (r < min)
      out.push({
        mode: name,
        color: c,
        problem: `categorical contrast ${r.toFixed(2)} < ${min}`,
      });
  }
  const ramp = mode.sequential.map((c) => contrast(c, bg));
  for (let i = 1; i < ramp.length; i++) {
    if (ramp[i] <= ramp[i - 1]) {
      out.push({
        mode: name,
        color: mode.sequential[i],
        problem:
          "sequential step is not further from the background than the one before",
      });
    }
  }
  return out;
}

if (import.meta.main) {
  const args = Bun.argv.slice(2);
  let findings: Finding[];
  if (args.length >= 2) {
    const [background, ...categorical] = args;
    const tokens = readTokens();
    findings = checkMode(
      "args",
      { background, text: tokens.colors.ink, categorical, sequential: [] },
      tokens.chart.minContrast ?? 3,
    ).filter((f) => !f.problem.startsWith("text"));
    for (const c of categorical)
      console.log(
        `${c} on ${background}: ${contrast(c, background).toFixed(2)}`,
      );
  } else {
    const { chart } = readTokens();
    findings = chartModes({ chart }).flatMap((m) =>
      checkMode(m, chart[m], chart.minContrast ?? 3),
    );
  }
  for (const f of findings)
    console.error(`FAIL ${f.mode} ${f.color}: ${f.problem}`);
  if (findings.length) process.exit(1);
  console.log("palette ok");
}
