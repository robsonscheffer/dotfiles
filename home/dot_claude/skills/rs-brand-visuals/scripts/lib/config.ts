/**
 * The user's config file and the output folder.
 *
 * Output folder, first match wins: $BRAND_VISUALS_DIR, then output_dir in
 * ~/.config/rs-brand-visuals/config.json, then ~/brand-visuals.
 */
import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
} from "node:fs";
import { homedir } from "node:os";
import { dirname, isAbsolute, join, resolve } from "node:path";

/** How a user calls this skill. Pages and replies show this, never a script path. */
export const CMD = "/rs-brand-visuals";

/** The skill's own folder: brand/, templates/, scripts/. */
export const SKILL_DIR = resolve(import.meta.dir, "..", "..");

const home = () => process.env.HOME || homedir();
export const configPath = () =>
  join(home(), ".config", "rs-brand-visuals", "config.json");
/**
 * An output folder from the env or config.json: absolute or from ~. A relative one would resolve
 * against each run's working directory, so visuals would scatter; it is refused instead.
 */
const expand = (p: string, from: string) => {
  if (p === "~") return home();
  if (p.startsWith("~/")) return join(home(), p.slice(2));
  if (isAbsolute(p)) return p;
  throw new Error(
    `output folder "${p}" from ${from} is relative; use an absolute path, or run: ${CMD} set output DIR`,
  );
};

export function readConfig(): Record<string, unknown> {
  const p = configPath();
  if (!existsSync(p)) return {};
  try {
    return JSON.parse(readFileSync(p, "utf8"));
  } catch {
    throw new Error(`${p} is not valid JSON`);
  }
}

export function resolveRoot(): { root: string; from: string } {
  const env = process.env.BRAND_VISUALS_DIR;
  if (env)
    return {
      root: expand(env, "BRAND_VISUALS_DIR"),
      from: "BRAND_VISUALS_DIR",
    };
  const dir = readConfig().output_dir;
  if (typeof dir === "string" && dir)
    return { root: expand(dir, configPath()), from: configPath() };
  return { root: join(home(), "brand-visuals"), from: "default" };
}

/** Merge keys into config.json; never drops keys it does not know. Writes a temp file, then renames it. */
export function writeConfig(patch: Record<string, unknown>): string {
  const p = configPath();
  const cfg = { ...readConfig(), ...patch };
  if (!cfg.output_dir) cfg.output_dir = "~/brand-visuals";
  mkdirSync(dirname(p), { recursive: true });
  const tmp = `${p}.${process.pid}.tmp`;
  writeFileSync(tmp, `${JSON.stringify(cfg, null, 2)}\n`);
  renameSync(tmp, p);
  return p;
}

/** A folder to save: kept if absolute or from ~, else made absolute against the cwd now, once. */
export const absoluteDir = (p: string) =>
  p.startsWith("~") || isAbsolute(p) ? p : resolve(p);

export const init = (outputDir?: string) =>
  writeConfig(outputDir ? { output_dir: absoluteDir(outputDir) } : {});
