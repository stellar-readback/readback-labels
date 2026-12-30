import { spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { onTestFinished } from "vitest";

export const ROOT = fileURLToPath(new URL("../..", import.meta.url));

export const text = (...path: string[]): string => readFileSync(join(ROOT, ...path), "utf8");
export const json = (...path: string[]): unknown => JSON.parse(text(...path));
export const jsonFiles = (folder: string): string[] => readdirSync(join(ROOT, folder)).filter((name) => name.endsWith(".json")).sort();

/** A copy of this repo that a test can damage. The dependencies are links. */
export function copyRepo(whenDone: (cleanup: () => void) => void = onTestFinished): string {
  const path = mkdtempSync(join(tmpdir(), "readback-labels-"));
  whenDone(() => { rmSync(path, { recursive: true, force: true }); });
  cpSync(ROOT, path, {
    recursive: true,
    filter: (source) => !["node_modules", ".git", "dist", "tests"].some((name) => source === join(ROOT, name)),
  });
  symlinkSync(join(ROOT, "node_modules"), join(path, "node_modules"));
  return path;
}

export function run(script: "check" | "bundle", cwd: string): { code: number | null; output: string } {
  const result = spawnSync("npm", ["run", "--silent", script], { cwd, encoding: "utf8", timeout: 25_000 });
  return { code: result.status, output: `${result.stdout}${result.stderr}` };
}
