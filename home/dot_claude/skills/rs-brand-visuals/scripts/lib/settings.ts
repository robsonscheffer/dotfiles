/**
 * The user's saved choices, asked once at first run (references/setup.md) and kept in
 * ~/.config/rs-brand-visuals/config.json next to output_dir.
 *
 *   look    a look from the brand pack (calm | deep | bold | soft in the bundled pack)
 *   review  preview | render                     before a video renders
 *   ready   any of copy, browser, folder, none    when a visual is ready
 *   video   on | off                             videos need HyperFrames; off keeps the skill free of it
 *   story   ask | walk-through | one-number | big-words | evidence   (not asked at setup)
 */
import { CMD, absoluteDir, readConfig, writeConfig } from "./config.ts";
import { lookNames, readTokens } from "./brand.ts";

export const STATIC_CHOICES = {
  review: ["preview", "render"],
  ready: ["copy", "browser", "folder"],
  story: ["ask", "walk-through", "one-number", "big-words", "evidence"],
  video: ["on", "off"],
} as const;
export type Key = "look" | keyof typeof STATIC_CHOICES;

/** The values each key takes. Looks come from the active brand pack. */
export const choices = (): Record<Key, readonly string[]> => ({
  look: lookNames(readTokens()),
  ...STATIC_CHOICES,
});

export type Settings = {
  look: string;
  review: string;
  ready: string[];
  story: string;
  video: string;
};

export const defaults = (): Settings => ({
  look: readTokens().looks.default,
  review: "preview",
  ready: ["copy", "browser"],
  story: "ask",
  video: "off",
});

const isKey = (k: string): k is Key =>
  k === "look" || Object.hasOwn(STATIC_CHOICES, k);

/** Turns "copy,folder" or "deep" into a checked value; throws on anything unknown. */
export function parseValue(key: Key, raw: string): string | string[] {
  const allowed = choices()[key];
  if (key === "ready") {
    const parts = raw === "none" ? [] : raw.split(",").map((s) => s.trim());
    for (const p of parts)
      if (!allowed.includes(p))
        throw new Error(`ready takes ${allowed.join(", ")} or none, not ${p}`);
    return [...new Set(parts)];
  }
  if (!allowed.includes(raw))
    throw new Error(`${key} takes ${allowed.join(", ")}, not ${raw}`);
  return raw;
}

export function readSettings(): { settings: Settings; setupDone: boolean } {
  const cfg = readConfig();
  const d = defaults();
  const settings: Settings = { ...d, ready: [...d.ready] };
  for (const key of Object.keys(choices()) as Key[]) {
    const v = cfg[key];
    try {
      if (key === "ready" && Array.isArray(v))
        settings.ready = parseValue("ready", v.join(",") || "none") as string[];
      else if (typeof v === "string")
        (settings as Record<string, unknown>)[key] = parseValue(key, v);
    } catch {
      // A bad value by hand-editing, or a look the active brand pack does not have: keep the default.
    }
  }
  return { settings, setupDone: Boolean(cfg.setup) };
}

export const MAX_LEARNINGS = 20;
const MAX_LEARNING_CHARS = 160;

/** One-line lessons from past runs, oldest first. Kept as `learnings` in config.json. */
export function readLearnings(): string[] {
  const v = readConfig().learnings;
  return Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
}

/** Adds one lesson: one line, at most 160 characters, no repeats; keeps the newest 20. */
export function addLearning(raw: string): string[] {
  const line = raw.replace(/\s+/g, " ").trim();
  if (!line) throw new Error("a learning needs text");
  if (line.length > MAX_LEARNING_CHARS)
    throw new Error(
      `keep a learning to one line of ${MAX_LEARNING_CHARS} characters or fewer (this one is ${line.length})`,
    );
  const all = readLearnings().filter(
    (l) => l.toLowerCase() !== line.toLowerCase(),
  );
  const next = [...all, line].slice(-MAX_LEARNINGS);
  writeConfig({ learnings: next });
  return next;
}

/** Removes lesson N (1-based, as `settings` numbers them). */
export function forgetLearning(n: number): string[] {
  const all = readLearnings();
  if (!Number.isInteger(n) || n < 1 || n > all.length)
    throw new Error(`no learning ${n}; there are ${all.length}`);
  const next = all.filter((_, i) => i !== n - 1);
  writeConfig({ learnings: next });
  return next;
}

export const listLearnings = (all = readLearnings()) =>
  all.length
    ? [
        "Learned from past runs:",
        ...all.map((l, i) => `  ${i + 1}. ${l}`),
      ].join("\n")
    : "Learned from past runs: nothing yet";

/** `set KEY VALUE`. `output` sets the output folder. */
export function setSetting(key: string, raw: string): string {
  // Saved absolute (or from ~), so every run finds the same folder whatever its working directory.
  if (key === "output") return writeConfig({ output_dir: absoluteDir(raw) });
  if (!isKey(key))
    throw new Error(
      `unknown setting ${key}; use look, review, ready, story, video or output`,
    );
  return writeConfig({ [key]: parseValue(key, raw) });
}

/** Saves the setup answers and marks setup done, so it is not asked again. */
export function saveSetup(answers: Partial<Record<Key, string>>): string {
  const patch: Record<string, unknown> = {
    setup: new Date().toISOString().slice(0, 10),
  };
  for (const [k, raw] of Object.entries(answers)) {
    if (raw === undefined) continue;
    if (!isKey(k)) throw new Error(`unknown setting ${k}`);
    patch[k] = parseValue(k, raw);
  }
  return writeConfig(patch);
}

const READY_WORDS: Record<string, string> = {
  copy: "copy it for Slack",
  browser: "open it in the browser",
  folder: "open its folder",
};

/** What the user sees after setup and in `settings`: their choices in words, and how to change them. */
export function describe(s: Settings, tokens: any): string {
  const look = tokens.looks[s.look]?.label ?? s.look;
  const review =
    s.review === "preview" ? "show it to me first" : "just render it";
  const ready = s.ready.length
    ? s.ready.map((c) => READY_WORDS[c]).join(", ")
    : "nothing";
  const story = {
    ask: "ask me each time",
    "walk-through": "walk-through",
    "one-number": "one number travels",
    "big-words": "big words",
    evidence: "evidence reel",
  }[s.story];
  const other = lookNames(tokens).find((n) => n !== s.look) ?? s.look;
  const videos =
    s.video === "on"
      ? "on"
      : `off (to turn them on: ${CMD} set video on)`;
  return [
    `Look: ${look}`,
    `Videos: ${videos}`,
    `Before a video renders: ${review}`,
    `When a visual is ready: ${ready}`,
    `How a video is told: ${story}`,
    "",
    `To change one: ${CMD} set look ${other}  (or review render, ready copy,folder, story walk-through)`,
    `To see the looks: ${CMD} looks`,
    `To run setup again: ${CMD} setup`,
  ].join("\n");
}

export const tokens = () => readTokens();
