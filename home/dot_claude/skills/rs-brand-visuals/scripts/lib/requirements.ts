/**
 * The tools the skill calls, and which are missing on this machine. `settings` prints the gaps.
 * Tools only videos use are checked only when videos are on, so charts and cards never need them.
 */
import { CANDIDATES } from "../snapshot.ts";
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

export type Need = {
  tool: string;
  for: string;
  install: string;
  found: () => boolean;
  /** Needed for videos only. */
  video?: boolean;
};

const home = () => process.env.HOME || homedir();

/** The hyperframes skill, where Claude Code or the shared agents folder keeps skills. */
export const hyperframesSkill = () =>
  [".claude", ".agents"].some((d) =>
    existsSync(join(home(), d, "skills", "hyperframes", "SKILL.md")),
  );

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
    tool: "the hyperframes skill",
    for: "videos",
    install:
      "install it from https://github.com/heygen-com/hyperframes, or turn videos off",
    found: hyperframesSkill,
    video: true,
  },
  {
    tool: "npx",
    for: "videos (HyperFrames)",
    install: "install Node.js 22 or later",
    found: () => has("npx"),
    video: true,
  },
  {
    tool: "ffprobe",
    for: "checking a video's length",
    install: "brew install ffmpeg",
    found: () => has("ffprobe"),
    video: true,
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
export const missing = (needs: Need[] = NEEDS, { video = true } = {}) =>
  needs
    .filter((n) => video || !n.video)
    .filter((n) => !n.found())
    .map((n) => `missing: ${n.tool}, for ${n.for}: ${n.install}`);
