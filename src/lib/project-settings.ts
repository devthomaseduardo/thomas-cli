import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Project, ThomasConfig } from "../types.js";
import { exists } from "./fs.js";

export interface EffectiveProjectSettings {
  editor: string;
  dev?: string;
  url?: string;
  infra: string[];
  install?: string;
  browser: boolean;
  cwd: string;
}

function detectInstallCommand(
  projectPath: string,
  configPm: ThomasConfig["packageManager"],
  detectedPm?: string,
): string | undefined {
  if (!exists(join(projectPath, "package.json"))) return undefined;

  let pm = configPm === "auto" ? detectedPm : configPm;
  if (!pm || pm === "auto") {
    if (exists(join(projectPath, "pnpm-lock.yaml"))) pm = "pnpm";
    else if (exists(join(projectPath, "yarn.lock"))) pm = "yarn";
    else if (exists(join(projectPath, "package-lock.json"))) pm = "npm";
    else if (
      exists(join(projectPath, "bun.lockb")) ||
      exists(join(projectPath, "bun.lock"))
    ) {
      pm = "bun";
    } else {
      pm = "pnpm"; // fallback per design
    }
  }

  switch (pm) {
    case "yarn":
      return "yarn install";
    case "npm":
      return "npm install";
    case "bun":
      return "bun install";
    case "pnpm":
    default:
      return "pnpm install";
  }
}

function detectDevScript(projectPath: string, scripts?: string[]): string | undefined {
  if (scripts?.includes("dev")) return "npm run dev";
  // Prefer package manager aware later; npm run works across
  const pkgPath = join(projectPath, "package.json");
  if (!existsSync(pkgPath)) return undefined;
  try {
    const pkg = JSON.parse(readFileSync(pkgPath, "utf8")) as {
      scripts?: Record<string, string>;
    };
    if (pkg.scripts?.dev) {
      const pm = detectInstallCommand(projectPath, "auto")?.split(" ")[0] ?? "npm";
      if (pm === "pnpm") return "pnpm run dev";
      if (pm === "yarn") return "yarn dev";
      if (pm === "bun") return "bun run dev";
      return "npm run dev";
    }
  } catch {
    return undefined;
  }
  return undefined;
}

export function resolveProjectSettings(
  project: Project,
  config: ThomasConfig,
): EffectiveProjectSettings {
  const m = project.manifest ?? {};
  const cwd = join(project.path, m.cwd ?? ".");

  const settings: EffectiveProjectSettings = {
    editor: m.editor ?? config.editor,
    infra: m.infra ?? [],
    browser: m.browser ?? config.browser,
    cwd,
  };

  if (m.dev) settings.dev = m.dev;
  else {
    const dev = detectDevScript(project.path, project.detected?.scripts);
    if (dev) settings.dev = dev;
  }

  if (m.url) settings.url = m.url;
  if (m.install) settings.install = m.install;
  else {
    const install = detectInstallCommand(
      project.path,
      config.packageManager,
      project.detected?.packageManager,
    );
    if (install) settings.install = install;
  }

  return settings;
}

export function needsInstall(projectPath: string): boolean {
  const hasPkg = exists(join(projectPath, "package.json"));
  if (!hasPkg) return false;
  return !exists(join(projectPath, "node_modules"));
}

/** Split "pnpm install" → { cmd, args } */
export function splitCommand(command: string): { cmd: string; args: string[] } {
  const parts = command.trim().split(/\s+/);
  const cmd = parts[0] ?? command;
  return { cmd, args: parts.slice(1) };
}
