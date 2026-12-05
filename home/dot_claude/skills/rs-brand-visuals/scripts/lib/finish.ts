import { existsSync } from "node:fs";
import { join } from "node:path";
import type { Settings } from "./settings.ts";
import type { Visual } from "./store.ts";
import { copyFile, copyPng, openPath } from "./sys.ts";

/** Runs the "ready" choices for a finished visual. BRAND_VISUALS_NO_OPEN=1 only reports. */
export async function finish(
  dir: string,
  v: Visual,
  s: Settings,
): Promise<string[]> {
  const dry = Boolean(process.env.BRAND_VISUALS_NO_OPEN);
  const done: string[] = [];
  // The Slack image only: thumb.png is a 1x gallery snapshot, too soft to paste.
  const png = v.files.find((f) => f.endsWith(".png") && f !== "thumb.png");
  const html = v.files.find((f) => f.endsWith(".html"));
  const still = v.kind !== "video";
  const mp4 = v.files.find((f) => f.endsWith(".mp4"));
  if (s.ready.includes("copy")) {
    if (!still) {
      if (!mp4) done.push("no MP4 to copy; render the film first");
      else done.push(dry ? `would copy ${mp4}` : copyFile(join(dir, mp4)));
    } else if (!png) done.push("no PNG to copy; make the Slack image first");
    else done.push(dry ? `would copy ${png}` : copyPng(join(dir, png)));
  }
  // A failed open is reported like a failed copy, so the rest of the handoff still prints.
  const open = async (p: string, ok: string, what: string) => {
    try {
      if (!dry) await openPath(p, { quiet: true });
      done.push(ok);
    } catch (e) {
      done.push(`could not open ${what}: ${(e as Error).message}`);
    }
  };
  if (still && s.ready.includes("browser") && html)
    await open(join(dir, html), `opened ${html}`, html);
  if (s.ready.includes("folder"))
    await open(dir, "opened the folder", "the folder");
  return done;
}

/** The reply for the user when a visual is done: three lines, printed by `finish`. */
export function readyHandoff(
  dir: string,
  v: Visual,
  done: string[],
  cmd: string,
): string[] {
  const main =
    v.files.find((f) => f.endsWith(".mp4")) ??
    v.files.find((f) => f.endsWith(".html")) ??
    v.files.find((f) => f.endsWith(".png"));
  const did = done
    .map((d) =>
      d.startsWith("copied ") || d.startsWith("would copy ")
        ? "It's on your clipboard: paste it into Slack."
        : d === "opened the folder"
          ? "Its folder is open."
          : d.startsWith("opened ")
            ? "It's open in your browser."
            : `${d[0].toUpperCase()}${d.slice(1)}.`,
    )
    .join(" ");
  return [
    `${v.title} is ready: ${main ? join(dir, main) : dir}`,
    did || "Nothing else was set to happen when it's ready.",
    `See it with your other visuals: ${cmd} open --gallery`,
  ];
}

/** The reply for the user when the studio opens: three lines, printed by `preview`. */
export const previewHandoff = (title: string, url: string) => [
  `${title} is open in HyperFrames: ${url}`,
  "To play it all, stay on Master (the bar under the preview) and press play.",
  'Say "render" when it\'s ready, or tell me what to change.',
];
