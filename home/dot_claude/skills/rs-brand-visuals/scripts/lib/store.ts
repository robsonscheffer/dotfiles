/**
 * The saved visuals. Layout under the output folder: visuals.jsonl (append-only, a later line
 * with the same id wins) and one folder per visual at YYYY-MM-DD/KIND-SLUG/ with visual.json.
 */
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { join, relative, resolve } from "node:path";

export const KINDS = ["visual", "video", "card"] as const;
export type Kind = (typeof KINDS)[number];
export const STATUSES = ["draft", "done", "archived"] as const;
export type Status = (typeof STATUSES)[number];

export type Visual = {
  id: string;
  kind: Kind;
  title: string;
  created: string;
  updated: string;
  status: Status;
  source: string;
  mockup: boolean;
  files: string[];
  /** The status before archive, so restore can put it back. */
  previous_status?: Exclude<Status, "archived">;
};

/**
 * Saved folders from before the rename have kind "chart"; they read as "visual". This is the
 * one place that knows the old name.
 */
export const normalize = (v: Visual): Visual =>
  (v.kind as string) === "chart" ? { ...v, kind: "visual" } : v;

export const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/[\s_-]+/g, "-")
    .slice(0, 48)
    .replace(/-+$/, "") || "untitled";

const today = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

const indexFile = (root: string) => join(root, "visuals.jsonl");

function record(root: string, v: Visual) {
  writeFileSync(
    join(root, v.id, "visual.json"),
    `${JSON.stringify(v, null, 2)}\n`,
  );
  appendFileSync(indexFile(root), `${JSON.stringify(v)}\n`);
}

/** All visuals, last line per id wins, newest first. */
export function load(root: string): Visual[] {
  if (!existsSync(indexFile(root))) return [];
  const byId = new Map<string, Visual>();
  const lines = readFileSync(indexFile(root), "utf8").split("\n");
  for (const [i, line] of lines.entries()) {
    if (!line.trim()) continue;
    try {
      const v = normalize(JSON.parse(line));
      byId.set(v.id, v);
    } catch {
      // A torn line from an interrupted write. visual.json is written before the index line,
      // so the folder holds the newest copy.
      const id = /^\{"id":"([^"]+)"/.exec(line)?.[1];
      const saved = id && join(root, id, "visual.json");
      if (saved && existsSync(saved)) {
        try {
          byId.set(id, normalize(JSON.parse(readFileSync(saved, "utf8"))));
          continue;
        } catch {}
      }
      console.error(
        `warning: visuals.jsonl line ${i + 1} is unreadable; skipped`,
      );
    }
  }
  return [...byId.values()].sort((a, b) => b.created.localeCompare(a.created));
}

export function create(
  root: string,
  kind: string,
  title: string,
  opts: { source?: string; mockup?: boolean } = {},
): Visual {
  if (!KINDS.includes(kind as Kind))
    throw new Error(`kind must be one of: ${KINDS.join(", ")}`);
  if (!title.trim()) throw new Error("title is required");
  const base = `${today()}/${kind}-${slugify(title)}`;
  let id = base;
  for (let n = 2; existsSync(join(root, id)); n++) id = `${base}-${n}`;
  mkdirSync(join(root, id), { recursive: true });
  const now = new Date().toISOString();
  const v: Visual = {
    id,
    kind: kind as Kind,
    title: title.trim(),
    created: now,
    updated: now,
    status: "draft",
    source: opts.source ?? "",
    mockup: opts.mockup ?? false,
    files: [],
  };
  record(root, v);
  return v;
}

export function update(
  root: string,
  id: string,
  patch: {
    status?: Status;
    files?: string[];
    source?: string;
    mockup?: boolean;
    previous_status?: Exclude<Status, "archived">;
  },
): Visual {
  if (patch.status !== undefined && !STATUSES.includes(patch.status))
    throw new Error(`status must be one of: ${STATUSES.join(", ")}`);
  const p = join(root, id, "visual.json");
  if (!existsSync(p)) throw new Error(`no visual ${id} under ${root}`);
  const v = normalize(JSON.parse(readFileSync(p, "utf8")));
  const dir = join(root, id);
  const files = (patch.files ?? []).map((f) => {
    const rel = relative(dir, resolve(dir, f));
    if (rel.startsWith(".."))
      throw new Error(`${f} is outside the visual's folder ${dir}`);
    if (!existsSync(join(dir, rel)))
      throw new Error(`${f} does not exist in ${dir}; make it first`);
    return rel;
  });
  const all = [...new Set([...v.files, ...files])];
  // Restore from archive puts the old status back as it was, so it is not checked again.
  if (patch.status === "done" && v.status !== "archived") {
    const missing = all.filter((f) => !existsSync(join(dir, f)));
    if (!all.length || missing.length)
      throw new Error(
        all.length
          ? `cannot mark done: missing ${missing.join(", ")}`
          : "cannot mark done: no file recorded; pass --file",
      );
  }
  const next: Visual = {
    ...v,
    ...(patch.status !== undefined && { status: patch.status }),
    ...(patch.source !== undefined && { source: patch.source }),
    ...(patch.mockup !== undefined && { mockup: patch.mockup }),
    ...(patch.previous_status !== undefined && {
      previous_status: patch.previous_status,
    }),
    files: all,
    updated: new Date().toISOString(),
  };
  record(root, next);
  return next;
}

export function find(
  visuals: Visual[],
  words: string[],
  kind?: string,
): Visual[] {
  const q = words.map((w) => w.toLowerCase());
  return visuals.filter(
    (v) =>
      (!kind || v.kind === kind) &&
      q.every((w) =>
        `${v.id} ${v.title} ${v.source}`.toLowerCase().includes(w),
      ),
  );
}

/** Hides a visual from the gallery and remembers its status. Archiving twice keeps the first. */
export const archive = (root: string, v: Visual) =>
  update(root, v.id, {
    status: "archived",
    previous_status:
      v.status === "archived" ? (v.previous_status ?? "done") : v.status,
  });

/** Puts back the status from before archive; "done" for visuals archived without one. */
export const restore = (root: string, v: Visual) =>
  update(root, v.id, {
    status: v.status === "archived" ? (v.previous_status ?? "done") : v.status,
  });

/** Thrown by pick when several visuals match; the CLI lists them. */
export class ManyMatches extends Error {
  constructor(readonly matches: Visual[]) {
    super(`${matches.length} visuals match; add words or pass an id:`);
  }
}

/** One visual by exact id or by words. Throws ManyMatches when several match. */
export function pick(root: string, words: string[], kind?: string): Visual {
  const visuals = load(root);
  const exact = visuals.find((v) => v.id === words[0]);
  const hits = exact ? [exact] : find(visuals, words, kind);
  if (hits.length === 1) return hits[0];
  if (!hits.length)
    throw new Error(`no visual matches "${words.join(" ")}" in ${root}`);
  throw new ManyMatches(hits);
}
