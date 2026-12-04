#!/usr/bin/env bun
// Put local screenshots into a GitHub PR body as a "### Screenshot(s):" section.
// Uploads with `gh pr edit --attach` (user-attachments assets, no image repo).
//
//   bun pr-images.ts table  <dir>
//   bun pr-images.ts attach <dir> <pr|url> [--repo owner/name] [--dry-run]
//
// PNGs in <dir> are named NN_<before|after|only>_<slug>.png. Files with the same NN and slug
// are one surface: a bold label, then before/after side by side, or stacked when wide.
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const NAME = /^(\d+)_(before|after|only)_([A-Za-z0-9._-]+)\.png$/;
const HEADING = /^### screenshot(\(s\)|s)?:/i;
// Lines that belong to a screenshot section: blank, image, table, _italic_ or **bold** label.
const SECTION_LINE =
  /^\s*$|^\s*(!\[|<img |\|)|^\s*_[^_].*_\s*$|^\s*\*\*[^*].*\*\*\s*$/;
const MAX_BYTES = 10 * 1024 * 1024;
const MAX_FILES = 50;

export class CliError extends Error {
  constructor(
    public code: number,
    message: string,
  ) {
    super(message);
  }
}

export type Shot = {
  file: string;
  nn: string;
  kind: "before" | "after" | "only";
  slug: string;
};

export function parseName(file: string): Shot | null {
  const m = NAME.exec(file);
  return m ? { file, nn: m[1], kind: m[2] as Shot["kind"], slug: m[3] } : null;
}

export const altFor = (s: Shot) => s.slug.replaceAll("_", " ");
const img = (s: Shot) => `![${altFor(s)}](./${s.file})`;

export type Size = { width: number; height: number };

// Width and height from the PNG IHDR chunk; undefined when the file is not a readable PNG.
export function pngSize(path: string): Size | undefined {
  try {
    const b = readFileSync(path).subarray(0, 24);
    if (b.length < 24 || b.toString("latin1", 12, 16) !== "IHDR")
      return undefined;
    return { width: b.readUInt32BE(16), height: b.readUInt32BE(20) };
  } catch {
    return undefined;
  }
}

// A desktop-shaped shot is unreadable at half the body width, so it stacks.
export const WIDE_RATIO = 1.3;
const isWide = (size?: Size) =>
  !!size && size.width / size.height >= WIDE_RATIO;

export function renderSection(
  files: string[],
  sizeOf: (file: string) => Size | undefined = () => undefined,
): {
  section: string;
  shots: Shot[];
  ignored: string[];
} {
  const shots: Shot[] = [];
  const ignored: string[] = [];
  for (const f of [...files].sort()) {
    const s = parseName(f);
    if (s) shots.push(s);
    else ignored.push(f);
  }
  if (shots.length === 0)
    return { section: "_no UX/UI change_", shots, ignored };

  // One block per surface, in NN order: a bold label, then the images.
  const rows = new Map<string, { before?: Shot; after?: Shot; only?: Shot }>();
  for (const s of shots) {
    const key = `${s.nn}_${s.slug}`;
    rows.set(key, { ...rows.get(key), [s.kind]: s });
  }
  const blocks: string[] = [];
  for (const key of [...rows.keys()].sort()) {
    const r = rows.get(key)!;
    const label = altFor((r.only ?? r.before ?? r.after)!);
    const lines = [`**${label}**`, ""];
    if (r.only) lines.push(img(r.only));
    if (r.before || r.after) {
      const wide = [r.before, r.after].some((s) => s && isWide(sizeOf(s.file)));
      if (wide) {
        if (r.before) lines.push("_Before_", "", img(r.before), "");
        if (r.after) lines.push("_After_", "", img(r.after), "");
      } else {
        lines.push(
          "| Before | After |",
          "| - | - |",
          `| ${r.before ? img(r.before) : ""} | ${r.after ? img(r.after) : ""} |`,
        );
      }
    }
    blocks.push(lines.join("\n").trimEnd());
  }
  return { section: blocks.join("\n\n"), shots, ignored };
}

// Replace the first screenshot section's blank/image/table/placeholder lines with `section`;
// the first other line ends the old section. With no section, append one.
export function spliceBody(body: string, section: string): string {
  const out: string[] = [];
  let done = false;
  let skip = false;
  for (const line of body.split("\n")) {
    if (!done && HEADING.test(line)) {
      out.push("### Screenshot(s):", "", section, "");
      done = skip = true;
      continue;
    }
    if (skip && SECTION_LINE.test(line)) continue;
    skip = false;
    out.push(line);
  }
  if (!done) out.push("", "### Screenshot(s):", "", section);
  return out.join("\n").trimEnd();
}

// Side-by-side cells fill half the body width, so a phone shot becomes ~900px tall. Markdown
// cannot size an image and gh rewrites only markdown refs, so after upload the hosted table
// images in the screenshot section become <img width>. Stacked (wide) images keep full width.
export const NARROW_WIDTH = 300;

export function sizeTableImages(body: string, width = NARROW_WIDTH): string {
  let inSection = false;
  return body
    .split("\n")
    .map((line) => {
      if (HEADING.test(line)) {
        inSection = true;
        return line;
      }
      if (inSection && !SECTION_LINE.test(line)) inSection = false;
      if (!inSection || !/^\s*\|/.test(line)) return line;
      return line.replace(
        /!\[([^\]]*)\]\((https:\/\/github\.com\/user-attachments\/[^)\s]+)\)/g,
        (_, alt: string, url: string) =>
          `<img src="${url}" alt="${alt.replaceAll('"', "&quot;")}" width="${width}">`,
      );
    })
    .join("\n");
}

export function parsePr(
  pr: string,
  repo?: string,
): { pr: string; repo?: string } {
  const m = /^https:\/\/github\.com\/([^/]+\/[^/]+)\/pull\/(\d+)/.exec(pr);
  return m ? { pr: m[2], repo: m[1] } : { pr, repo };
}

function gh(args: string[], cwd?: string): { ok: boolean; out: string } {
  const p = Bun.spawnSync(["gh", ...args], {
    cwd,
    stdout: "pipe",
    stderr: "inherit",
  });
  return { ok: p.exitCode === 0, out: p.stdout.toString() };
}

function listPngs(dir: string): string[] {
  if (!existsSync(dir) || !statSync(dir).isDirectory())
    throw new CliError(64, `not a directory: ${dir}`);
  return readdirSync(dir).filter((f) => statSync(join(dir, f)).isFile());
}

function table(dir: string): string {
  const { section, ignored } = renderSection(listPngs(dir), (f) =>
    pngSize(join(dir, f)),
  );
  for (const f of ignored)
    console.error(
      `pr-images: ignored ${f} (PNG only, named NN_<before|after|only>_<slug>.png, no spaces)`,
    );
  return section;
}

function attach(dirArg: string, prArg: string, flags: string[]): void {
  let repo: string | undefined;
  let dry = false;
  for (let i = 0; i < flags.length; i++) {
    if (flags[i] === "--dry-run") dry = true;
    else if (flags[i] === "--repo" && flags[i + 1]) repo = flags[++i];
    else
      throw new CliError(
        64,
        `bad flag: ${flags[i]}${flags[i] === "--repo" ? " needs owner/name" : ""}`,
      );
  }
  const dir = resolve(dirArg);
  const parsed = parsePr(prArg, repo);
  const pr = parsed.pr;
  repo = parsed.repo;

  if (!gh(["pr", "edit", "--help"]).out.includes("--attach"))
    throw new CliError(
      69,
      "this gh has no --attach (need 2.99+; brew upgrade gh)",
    );
  if (!repo) {
    const r = gh([
      "repo",
      "view",
      "--json",
      "nameWithOwner",
      "-q",
      ".nameWithOwner",
    ]);
    if (!r.ok || !r.out.trim())
      throw new CliError(64, "cannot resolve repo; pass --repo owner/name");
    repo = r.out.trim();
  }

  const section = table(dir);
  // Attach only referenced files: gh appends any other attachment to the end of the body.
  const shots = renderSection(listPngs(dir)).shots;
  if (shots.length > MAX_FILES)
    throw new CliError(
      65,
      `${shots.length} images; gh takes at most ${MAX_FILES} per command`,
    );
  const args: string[] = [];
  for (const s of shots) {
    if (statSync(join(dir, s.file)).size > MAX_BYTES)
      throw new CliError(65, `${s.file} is over 10MB; shrink it first`);
    // gh rewrites a body ref only when it matches the --attach path as written,
    // so attach `./file` and run gh from the image directory.
    args.push("--attach", `./${s.file}#${altFor(s)}`);
  }

  const view = gh([
    "pr",
    "view",
    pr,
    "-R",
    repo,
    "--json",
    "body",
    "-q",
    ".body",
  ]);
  if (!view.ok) throw new CliError(66, `cannot read PR ${pr} in ${repo}`);
  const body = spliceBody(view.out.replace(/\n$/, ""), section);

  if (dry) {
    console.log(
      `dry run: gh pr edit ${pr} -R ${repo} --body-file <body> ${args.map((a) => JSON.stringify(a)).join(" ")}`,
    );
    console.log("----- body -----");
    console.log(body);
    return;
  }

  const tmp = mkdtempSync(join(tmpdir(), "pr-images-"));
  try {
    const bodyFile = join(tmp, "body.md");
    writeFileSync(bodyFile, body);
    if (
      !gh(["pr", "edit", pr, "-R", repo, "--body-file", bodyFile, ...args], dir)
        .ok
    )
      throw new CliError(
        1,
        "gh pr edit failed; the body may be partly updated",
      );
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }

  const after = gh([
    "pr",
    "view",
    pr,
    "-R",
    repo,
    "--json",
    "body",
    "-q",
    ".body",
  ]).out;
  const hosted = after.match(/github\.com\/user-attachments\//g)?.length ?? 0;
  const left = shots.filter((s) => after.includes(`](./${s.file})`)).length;
  console.log(
    `pr-images: ${hosted} hosted image(s) in ${repo}#${pr}; ${left} of ${shots.length} local refs left`,
  );
  if (left > 0 || hosted < shots.length)
    throw new CliError(
      1,
      "a local ./ ref was not rewritten; the body was edited, re-run after fixing",
    );

  // Second edit, no upload: cap side-by-side images. If it fails, the markdown images still work.
  const current = after.replace(/\n$/, "");
  const sized = sizeTableImages(current);
  if (sized === current) return;
  const tmp2 = mkdtempSync(join(tmpdir(), "pr-images-"));
  try {
    const f = join(tmp2, "body.md");
    writeFileSync(f, sized);
    if (gh(["pr", "edit", pr, "-R", repo, "--body-file", f]).ok)
      console.log(
        `pr-images: side-by-side images set to width ${NARROW_WIDTH}`,
      );
    else
      console.error(
        "pr-images: width edit failed; images show at column width",
      );
  } finally {
    rmSync(tmp2, { recursive: true, force: true });
  }
}

const USAGE =
  "usage: pr-images.ts table <dir> | attach <dir> <pr|url> [--repo owner/name] [--dry-run]";

export function main(argv: string[]): number {
  try {
    const [cmd, ...rest] = argv;
    if (cmd === "table" && rest.length === 1) console.log(table(rest[0]));
    else if (cmd === "attach" && rest.length >= 2)
      attach(rest[0], rest[1], rest.slice(2));
    else throw new CliError(64, USAGE);
    return 0;
  } catch (e) {
    if (!(e instanceof CliError)) throw e;
    console.error(`pr-images: ${e.message}`);
    return e.code;
  }
}

if (import.meta.main) process.exit(main(Bun.argv.slice(2)));
