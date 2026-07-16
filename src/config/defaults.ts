import type { ThomasConfig } from "../types.js";
import { aliasesFilePath, expandPath } from "./paths.js";

export const SEED_ALIASES: Record<string, string> = {
  portfolio: "~/workspace/personal/portfolio-professional",
  teron: "~/workspace/personal/teron-ai",
  studio: "~/workspace/personal/teron-studio",
  cli: "~/workspace/personal/thomas-cli",
};

export function getDefaults(): ThomasConfig {
  return {
    workspaceRoot: expandPath("~/workspace"),
    roots: [
      expandPath("~/workspace/personal"),
      expandPath("~/workspace/clients"),
      expandPath("~/workspace/playground"),
    ],
    infra: {
      dir: expandPath("~/workspace/docker-base/infrastructure"),
      composeFile: "docker-compose.yml",
    },
    editor: "auto",
    browser: true,
    packageManager: "auto",
    confirmDestructive: true,
    scan: {
      maxDepth: 3,
      followSymlinks: false,
      packageJsonOnly: true,
      ignore: ["node_modules", ".git", "dist", "build", ".next"],
    },
    aliasesFile: aliasesFilePath(),
  };
}

/** Serializable defaults for writing config.yml (with ~ paths for readability). */
export function serializeDefaultsForFile(): Record<string, unknown> {
  return {
    workspaceRoot: "~/workspace",
    roots: [
      "~/workspace/personal",
      "~/workspace/clients",
      "~/workspace/playground",
    ],
    infra: {
      dir: "~/workspace/docker-base/infrastructure",
      composeFile: "docker-compose.yml",
    },
    editor: "auto",
    browser: true,
    packageManager: "auto",
    confirmDestructive: true,
    scan: {
      maxDepth: 3,
      followSymlinks: false,
      packageJsonOnly: true,
      ignore: ["node_modules", ".git", "dist", "build", ".next"],
    },
    aliasesFile: "~/.config/thomas/aliases.yml",
  };
}
