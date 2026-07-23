import { homedir } from "node:os";
import { join, resolve } from "node:path";

export function homeDir(): string {
  return process.env.HOME ?? process.env.USERPROFILE ?? homedir();
}

export function expandHome(pathStr: string): string {
  if (pathStr === "~") return homeDir();
  if (pathStr.startsWith("~/")) return join(homeDir(), pathStr.slice(2));
  return pathStr;
}

export function expandPath(pathStr: string): string {
  return resolve(expandHome(pathStr));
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

const HOME = homeDir();

export const PATHS = {
  HOME,
  WORKSPACE: join(HOME, "workspace"),
  PERSONAL: join(HOME, "workspace/personal"),
  INFRA: join(HOME, "workspace/docker-base/infrastructure")
};
