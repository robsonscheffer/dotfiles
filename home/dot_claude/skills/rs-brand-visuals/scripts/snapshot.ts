#!/usr/bin/env bun
/**
 * Renders an HTML file to PNG with headless Chrome.
 *
 *   bun snapshot.ts PAGE.html OUT.png                 page layout: 1000 wide
 *   bun snapshot.ts PAGE.html OUT.png --image         image layout: 1600x900 at 2x = 3200x1800 (Slack, decks)
 *   bun snapshot.ts PAGE.html OUT.png --video         the chart alone, 1920x1080, for a film scene
 *   bun snapshot.ts PAGE.html OUT.png --size 1000x1400 --scale 1
 *   bun snapshot.ts http://localhost:3002/... OUT.png --size 1920x1080 --scale 2   a page as served
 *
 * Chrome: $CHROME_PATH, else Google Chrome or Chromium in the usual places.
 */
import { existsSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

export const CANDIDATES = [
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
];

export function findChrome(): string {
  const p = process.env.CHROME_PATH || CANDIDATES.find((c) => existsSync(c));
  if (!p) throw new Error("Chrome not found; set CHROME_PATH");
  return p;
}

export type Opts = {
  image?: boolean;
  video?: boolean;
  size?: string;
  scale?: number;
};

export const isUrl = (s: string) => /^https?:\/\//.test(s);

export function chromeArgs(html: string, out: string, o: Opts = {}): string[] {
  const size =
    o.size ?? (o.video ? "1920x1080" : o.image ? "1600x900" : "1000x1200");
  const [w, h] = size.split("x").map(Number);
  if (!w || !h) throw new Error(`--size must look like 1600x900, got ${size}`);
  const scale = o.scale ?? (o.image && !o.video ? 2 : 1);
  return [
    "--headless=new",
    "--disable-gpu",
    "--hide-scrollbars",
    `--window-size=${w},${h}`,
    `--force-device-scale-factor=${scale}`,
    "--virtual-time-budget=3000",
    `--screenshot=${resolve(out)}`,
    // A URL (a local server, the HyperFrames studio) is taken as given; a file gets the
    // visual.html FLAGS for its layout.
    isUrl(html)
      ? html
      : `${pathToFileURL(resolve(html)).href}#export${o.video ? ",video" : o.image ? ",image" : ""}`,
  ];
}

if (import.meta.main) {
  const args = Bun.argv.slice(2);
  const pos = args.filter(
    (a, i) =>
      !a.startsWith("--") && !["--size", "--scale"].includes(args[i - 1]),
  );
  const flag = (n: string) => args.includes(n);
  const val = (n: string) =>
    args.includes(n) ? args[args.indexOf(n) + 1] : undefined;
  const [html, out] = pos;
  if (!html || !out) {
    console.error(
      "usage: bun snapshot.ts PAGE.html|URL OUT.png [--image | --video] [--size WxH] [--scale N]",
    );
    process.exit(2);
  }
  if (!isUrl(html) && !existsSync(html)) {
    console.error(`error: ${html} does not exist`);
    process.exit(1);
  }
  const scaleArg = val("--scale");
  const before = existsSync(out) ? statSync(out).mtimeMs : -1;
  const r = Bun.spawnSync([
    findChrome(),
    ...chromeArgs(html, out, {
      image: flag("--image"),
      video: flag("--video"),
      size: val("--size"),
      scale: scaleArg ? Number(scaleArg) : undefined,
    }),
  ]);
  // A PNG from an earlier run must not pass as this one.
  if (r.exitCode !== 0 || !existsSync(out) || statSync(out).mtimeMs <= before) {
    console.error(
      `error: Chrome wrote no new file (exit ${r.exitCode}). ${r.stderr.toString().trim().split("\n").slice(-3).join(" ")}`,
    );
    process.exit(1);
  }
  console.log(resolve(out));
}
