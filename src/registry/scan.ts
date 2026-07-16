import { readdirSync, readFileSync, statSync } from "node:fs";
import { basename, join } from "node:path";
import type { Project, ProjectDetected, ThomasConfig } from "../types.js";
import { exists } from "../lib/fs.js";
import { loadManifest } from "./manifest.js";

function isDir(path: string): boolean {
  try {
    return statSync(path).isDirectory();
  } catch {
    return false;
  }
}

function detectPackageManager(dir: string): string | undefined {
  if (exists(join(dir, "pnpm-lock.yaml"))) return "pnpm";
  if (exists(join(dir, "yarn.lock"))) return "yarn";
  if (exists(join(dir, "package-lock.json"))) return "npm";
  if (exists(join(dir, "bun.lockb")) || exists(join(dir, "bun.lock"))) return "bun";
  return undefined;
}

function readPackageScripts(dir: string): string[] | undefined {
  const pkgPath = join(dir, "package.json");
  if (!exists(pkgPath)) return undefined;
  try {
    const pkg = JSON.parse(readFileSync(pkgPath, "utf8")) as {
      scripts?: Record<string, string>;
    };
    return pkg.scripts ? Object.keys(pkg.scripts) : [];
  } catch {
    return undefined;
  }
}

function isProjectDir(dir: string, packageJsonOnly: boolean): boolean {
  if (exists(join(dir, ".thomas.yml"))) return true;
  if (exists(join(dir, "package.json"))) return true;
  if (
    exists(join(dir, "docker-compose.yml")) ||
    exists(join(dir, "compose.yml"))
  ) {
    return true;
  }
  if (!packageJsonOnly && exists(join(dir, ".git"))) return true;
  return false;
}

function toProject(dir: string, aliasLookup: Map<string, string[]>): Project {
  const manifest = loadManifest(dir);
  const name = manifest?.name ?? basename(dir);
  const detected: ProjectDetected = {};
  const pm = detectPackageManager(dir);
  if (pm) detected.packageManager = pm;
  detected.hasDockerCompose =
    exists(join(dir, "docker-compose.yml")) || exists(join(dir, "compose.yml"));
  const scripts = readPackageScripts(dir);
  if (scripts) detected.scripts = scripts;

  const aliases = aliasLookup.get(dir) ?? [];

  const project: Project = {
    name,
    path: dir,
    aliases,
  };
  if (manifest) project.manifest = manifest;
  if (Object.keys(detected).length > 0) project.detected = detected;
  return project;
}

/**
 * Scan configured roots for projects.
 */
export function scanProjects(
  config: ThomasConfig,
  aliasPathByName: Map<string, string>,
): Project[] {
  // Invert aliases: path → list of alias names
  const aliasLookup = new Map<string, string[]>();
  for (const [alias, path] of aliasPathByName) {
    const list = aliasLookup.get(path) ?? [];
    list.push(alias);
    aliasLookup.set(path, list);
  }

  const found = new Map<string, Project>();
  const ignore = new Set(config.scan.ignore);

  function walk(dir: string, depth: number): void {
    if (depth > config.scan.maxDepth) return;
    if (!isDir(dir)) return;

    const base = basename(dir);
    if (ignore.has(base)) return;

    if (isProjectDir(dir, config.scan.packageJsonOnly)) {
      if (!found.has(dir)) {
        found.set(dir, toProject(dir, aliasLookup));
      }
      // Still walk children for monorepo packages
    }

    let entries: string[];
    try {
      entries = readdirSync(dir);
    } catch {
      return;
    }

    for (const entry of entries) {
      if (ignore.has(entry)) continue;
      if (entry.startsWith(".") && entry !== ".thomas.yml") {
        // skip hidden except we already handled markers above
        if (entry !== ".git") continue;
      }
      const child = join(dir, entry);
      if (!isDir(child)) continue;
      // skip .git directory contents
      if (entry === ".git") continue;
      walk(child, depth + 1);
    }
  }

  for (const root of config.roots) {
    if (!isDir(root)) continue;
    // children of root are depth 1
    let entries: string[];
    try {
      entries = readdirSync(root);
    } catch {
      continue;
    }
    for (const entry of entries) {
      if (ignore.has(entry)) continue;
      const child = join(root, entry);
      if (isDir(child)) walk(child, 1);
    }
  }

  // Ensure alias targets appear even if outside roots / scan miss
  for (const [alias, path] of aliasPathByName) {
    if (!exists(path) || !isDir(path)) continue;
    if (!found.has(path)) {
      found.set(path, toProject(path, aliasLookup));
    } else {
      const p = found.get(path)!;
      if (!p.aliases.includes(alias)) {
        p.aliases = [...p.aliases, alias];
      }
    }
  }

  return [...found.values()].sort((a, b) => a.name.localeCompare(b.name));
}
