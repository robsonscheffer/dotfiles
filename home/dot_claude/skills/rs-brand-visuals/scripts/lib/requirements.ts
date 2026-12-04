/** The tools the skill calls, and which are missing on this machine. `settings` prints the gaps. */
import { CANDIDATES } from "../snapshot.ts";
import { existsSync } from "node:fs";

export type Need = {
  tool: string;
  for: string;
  install: string;
  found: () => boolean;
};

const has = (bin: string) => Bun.which(bin) !== null;

export const NEEDS: Need[] = [
  {
    tool: "Google Chrome",
    for: "PNGs for Slack, and the pairs check",
    install: "install Chrome, or set CHROME_PATH",
    found: () =>
      Boolean(process.env.CHROME_PATH) ||
      CANDIDATES.some((c) => c && existsSync(c)),
  },
  {
    tool: "npx",
    for: "videos (HyperFrames)",
    install: "install Node.js, and the hyperframes skill",
    found: () => has("npx"),
  },
  {
    tool: "ffprobe",
    for: "checking a video's length",
    install: "brew install ffmpeg",
    found: () => has("ffprobe"),
  },
  {
    tool: "osascript",
    for: "copying for Slack (macOS only)",
    install: "copy works on macOS only; elsewhere open the folder instead",
    found: () => has("osascript"),
  },
  {
    tool: "unzip",
    for: "importing a brand from a .pptx (import-pptx)",
    install: "install unzip",
    found: () => has("unzip"),
  },
];

/** One line per missing tool: what it is for and how to get it. Empty when all are present. */
export const missing = (needs = NEEDS) =>
  needs
    .filter((n) => !n.found())
    .map((n) => `missing: ${n.tool}, for ${n.for}: ${n.install}`);
