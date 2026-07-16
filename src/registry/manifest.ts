import { join } from "node:path";
import type { ProjectManifest } from "../types.js";
import { exists, readYamlIfExists } from "../lib/fs.js";

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

export function loadManifest(projectDir: string): ProjectManifest | undefined {
  const path = join(projectDir, ".thomas.yml");
  if (!exists(path)) return undefined;
  const raw = readYamlIfExists<unknown>(path);
  if (!isRecord(raw)) return undefined;

  const manifest: ProjectManifest = {};
  if (typeof raw.name === "string") manifest.name = raw.name;
  if (typeof raw.editor === "string") manifest.editor = raw.editor;
  if (typeof raw.dev === "string") manifest.dev = raw.dev;
  if (typeof raw.url === "string") manifest.url = raw.url;
  if (Array.isArray(raw.infra)) {
    manifest.infra = raw.infra.filter((x): x is string => typeof x === "string");
  }
  if (typeof raw.install === "string") manifest.install = raw.install;
  if (typeof raw.browser === "boolean") manifest.browser = raw.browser;
  if (typeof raw.cwd === "string") manifest.cwd = raw.cwd;
  if (typeof raw.envFile === "string") manifest.envFile = raw.envFile;

  return manifest;
}
