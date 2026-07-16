import { exists } from "../lib/fs.js";
import { readYamlIfExists } from "../lib/fs.js";
import { log } from "../lib/logger.js";
import { expandPath } from "../config/paths.js";

export type AliasMap = Map<string, string>;

export function loadAliases(aliasesFile: string): AliasMap {
  const map: AliasMap = new Map();
  const raw = readYamlIfExists<Record<string, unknown>>(aliasesFile);
  if (!raw || typeof raw !== "object") return map;

  for (const [key, value] of Object.entries(raw)) {
    if (typeof value !== "string") continue;
    const name = key.toLowerCase();
    const path = expandPath(value);
    if (!exists(path)) {
      log.warn(`Alias "${key}" aponta para path inexistente: ${path}`);
    }
    map.set(name, path);
  }
  return map;
}
