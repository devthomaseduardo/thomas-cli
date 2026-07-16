import { existsSync } from "node:fs";
import type { GlobalOpts, ThomasConfig } from "../types.js";
import { exists, writeYaml } from "../lib/fs.js";
import { log } from "../lib/logger.js";
import { SEED_ALIASES, getDefaults, serializeDefaultsForFile } from "./defaults.js";
import { aliasesFilePath, configFilePath, defaultConfigDir, expandPath } from "./paths.js";
import { deepMerge, normalizeConfig } from "./schema.js";
import { ensureDir, readYamlIfExists } from "../lib/fs.js";

export interface LoadFlags {
  /** Optional CLI overrides (machine-level only). */
  workspaceRoot?: string;
  infraDir?: string;
  editor?: string;
}

function envToPartial(env: NodeJS.ProcessEnv): Record<string, unknown> {
  const partial: Record<string, unknown> = {};
  if (env.THOMAS_WORKSPACE_ROOT) {
    partial.workspaceRoot = env.THOMAS_WORKSPACE_ROOT;
  }
  if (env.THOMAS_INFRA_DIR) {
    partial.infra = { dir: env.THOMAS_INFRA_DIR };
  }
  if (env.THOMAS_EDITOR) {
    partial.editor = env.THOMAS_EDITOR;
  }
  return partial;
}

function flagsToPartial(flags: LoadFlags): Record<string, unknown> {
  const partial: Record<string, unknown> = {};
  if (flags.workspaceRoot) partial.workspaceRoot = flags.workspaceRoot;
  if (flags.infraDir) partial.infra = { dir: flags.infraDir };
  if (flags.editor) partial.editor = flags.editor;
  return partial;
}

/**
 * Merge order (least → most specific):
 * defaults → machine file → env → CLI flags
 * Then normalize/expand paths.
 */
export function loadMachineConfig(
  flags: LoadFlags = {},
  env: NodeJS.ProcessEnv = process.env,
): ThomasConfig {
  const defaults = getDefaults();
  const filePath = configFilePath();
  const fileRaw = readYamlIfExists<Record<string, unknown>>(filePath) ?? {};
  const fromEnv = envToPartial(env);
  const fromFlags = flagsToPartial(flags);

  const merged = deepMerge(
    serializeDefaultsForFile() as Record<string, unknown>,
    fileRaw,
    fromEnv,
    fromFlags,
  );

  const { config, unknownKeys } = normalizeConfig(merged, defaults);
  if (unknownKeys.length > 0) {
    log.debug(`Chaves desconhecidas no config: ${unknownKeys.join(", ")}`);
  }

  // Prefer aliasesFile from merged config
  if (typeof fileRaw.aliasesFile === "string") {
    config.aliasesFile = expandPath(fileRaw.aliasesFile);
  } else {
    config.aliasesFile = aliasesFilePath();
  }

  return config;
}

/**
 * Create config dir + default files if missing. Never overwrites existing.
 */
export function ensureConfig(): void {
  const dir = defaultConfigDir();
  ensureDir(dir);

  const cfgPath = configFilePath();
  if (!exists(cfgPath)) {
    writeYaml(cfgPath, serializeDefaultsForFile());
    log.info(`Config criado em ${cfgPath} — edite se seus roots forem diferentes.`);
  }

  const alsPath = aliasesFilePath();
  if (!exists(alsPath)) {
    writeYaml(alsPath, SEED_ALIASES);
    log.info(`Aliases criados em ${alsPath}`);
  }
}

/** Warn if configured roots are missing on disk. */
export function warnMissingRoots(config: ThomasConfig): void {
  const missing = config.roots.filter((r) => !existsSync(r));
  if (missing.length > 0) {
    log.warn(
      `Roots não encontrados: ${missing.join(", ")}. Edite ~/.config/thomas/config.yml se necessário.`,
    );
  }
}

export function globalOptsFromEnvAndFlags(flags: {
  yes?: boolean;
  dryRun?: boolean;
  verbose?: boolean;
}): GlobalOpts {
  return {
    yes: Boolean(flags.yes) || process.env.THOMAS_YES === "1",
    dryRun: Boolean(flags.dryRun) || process.env.THOMAS_DRY_RUN === "1",
    verbose: Boolean(flags.verbose),
  };
}
