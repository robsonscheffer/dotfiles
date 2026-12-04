/** The OS: open a path, put a file on the macOS clipboard. */

/** Opens a path with the OS opener. BRAND_VISUALS_NO_OPEN=1 only prints it. */
export async function openPath(p: string, { quiet = false } = {}) {
  if (!quiet) console.log(p);
  if (process.env.BRAND_VISUALS_NO_OPEN) return;
  const opener = process.platform === "darwin" ? "open" : "xdg-open";
  const r = Bun.spawnSync([opener, p]);
  if (r.exitCode !== 0)
    throw new Error(`${opener} failed: ${r.stderr.toString().trim()}`);
}

/** Puts a PNG on the macOS clipboard as image data, ready to paste into Slack. */
export const copyPng = (file: string) =>
  clip(
    file,
    "set the clipboard to (read (POSIX file (item 1 of argv)) as «class PNGf»)",
  );

/** Puts a file on the macOS clipboard, as Finder's Copy does; pasting it in Slack attaches it. */
export const copyFile = (file: string) =>
  clip(file, "set the clipboard to (POSIX file (item 1 of argv))");

/** The osascript command line; the path goes in as an argument, never into the script text. */
export const clipArgs = (file: string, line: string) => [
  "osascript",
  "-e",
  "on run argv",
  "-e",
  line,
  "-e",
  "end run",
  file,
];

function clip(file: string, line: string): string {
  if (process.platform !== "darwin")
    return "copy needs macOS; open the folder and drag the file into Slack";
  const r = Bun.spawnSync(clipArgs(file, line));
  if (r.exitCode !== 0)
    return `could not copy: ${r.stderr.toString().trim()}; open the folder and drag the file into Slack`;
  return `copied ${file}; paste it into Slack`;
}
