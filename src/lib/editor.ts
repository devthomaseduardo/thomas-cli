import { accessSync, constants } from "node:fs";
import { delimiter } from "node:path";
import type { GlobalOpts } from "../types.js";
import { ThomasError } from "./errors.js";
import { run, type RunOptions } from "./run.js";

function isOnPath(bin: string): boolean {
  const pathEnv = process.env.PATH ?? "";
  for (const dir of pathEnv.split(delimiter)) {
    try {
      accessSync(`${dir}/${bin}`, constants.X_OK);
      return true;
    } catch {
      // continue
    }
  }
  return false;
}

/**
 * Resolve editor binary: configured → auto (cursor → code → $EDITOR → xdg-open).
 */
export function resolveEditor(configured: string): string {
  if (configured && configured !== "auto") {
    return configured;
  }
  if (isOnPath("cursor")) return "cursor";
  if (isOnPath("code")) return "code";
  if (process.env.EDITOR) return process.env.EDITOR;
  if (isOnPath("xdg-open")) return "xdg-open";
  throw new ThomasError(
    "Nenhum editor encontrado (cursor, code, $EDITOR, xdg-open).",
    1,
    "Defina editor em ~/.config/thomas/config.yml ou THOMAS_EDITOR",
  );
}

export async function openInEditor(
  path: string,
  editorConfig: string,
  opts?: GlobalOpts,
): Promise<void> {
  const editor = resolveEditor(editorConfig);
  const runOpts: RunOptions = opts !== undefined ? { opts } : {};
  await run(editor, [path], runOpts);
}
