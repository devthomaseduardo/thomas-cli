import {
  accessSync,
  constants,
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { dirname } from "node:path";
import { parse as parseYaml, stringify as stringifyYaml } from "yaml";

export function exists(path: string): boolean {
  return existsSync(path);
}

export function ensureDir(path: string): void {
  mkdirSync(path, { recursive: true });
}

export function isReadable(path: string): boolean {
  try {
    accessSync(path, constants.R_OK);
    return true;
  } catch {
    return false;
  }
}

export function readText(path: string): string {
  return readFileSync(path, "utf8");
}

export function writeText(path: string, content: string): void {
  ensureDir(dirname(path));
  writeFileSync(path, content, "utf8");
}

export function readYamlIfExists<T = unknown>(path: string): T | undefined {
  if (!exists(path)) return undefined;
  const raw = readText(path);
  return parseYaml(raw) as T;
}

export function writeYaml(path: string, data: unknown): void {
  const content = stringifyYaml(data, {
    lineWidth: 0,
    defaultStringType: "PLAIN",
  });
  writeText(path, content);
}
