import { homedir } from "node:os";
import { join, resolve } from "node:path";

export function homeDir(): string {
  return process.env.HOME ?? process.env.USERPROFILE ?? homedir();
}

export function expandHome(path: string): string {
  if (path === "~") return homeDir();
  if (path.startsWith("~/")) return join(homeDir(), path.slice(2));
  return path;
}

export function expandPath(path: string): string {
  return resolve(expandHome(path));
}

export function defaultConfigDir(): string {
  const xdg = process.env.XDG_CONFIG_HOME;
  if (xdg) return join(xdg, "thomas");
  return join(homeDir(), ".config", "thomas");
}

export function configFilePath(override?: string): string {
  if (override) return expandPath(override);
  if (process.env.THOMAS_CONFIG) return expandPath(process.env.THOMAS_CONFIG);
  return join(defaultConfigDir(), "config.yml");
}

export function aliasesFilePath(fromConfig?: string): string {
  if (fromConfig) return expandPath(fromConfig);
  return join(defaultConfigDir(), "aliases.yml");
}
